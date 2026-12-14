#!/usr/bin/env python3
"""
Bella's Cabeleireiros - preparacao de assets visuais
-----------------------------------------------------
1) Gera as variantes de logo (claro = fundos escuros, escuro = fundos claros)
2) Gera um favicon com a marca
3) Gera imagens de LAYOUT elegantes para hero, banner promocional e sobre,
   usadas enquanto o administrador nao envia as fotos reais do salao.
   ( Sao placeholders visuais neutros, substituidos pelo painel administrativo. )
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(BASE, "assets")
IMG = os.path.join(ASSETS, "img")
os.makedirs(IMG, exist_ok=True)

LOGO_TRANSP = os.path.join(BASE, "Logo_Bella's_Cabeleireiro_Fundo_Transp.png")

BLUSH = (248, 227, 231)
LIGHT = (252, 239, 241)
ROSE = (199, 91, 122)
ROSE_DARK = (168, 61, 96)
GOLD = (213, 177, 109)
DARK = (33, 23, 25)


def load_logo():
    if not os.path.exists(LOGO_TRANSP):
        return None
    return Image.open(LOGO_TRANSP).convert("RGBA")


def has_real_alpha(img):
    """Verifica se a imagem possui fundo transparente de verdade."""
    alpha = img.getchannel("A")
    lo, hi = alpha.getextrema()
    return lo < 250


def build_logos(logo):
    if logo is None:
        print("! Logo original nao encontrado - variantes nao criadas.")
        return

    # Remove fundo solido (preto/branco) se a imagem nao for transparente
    if not has_real_alpha(logo):
        rgba = logo.convert("RGBA")
        data = []
        px = rgba.load()
        w, h = rgba.size
        # Amostra os cantos para identificar a cor de fundo
        corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
        br = sum(c[0] for c in corners) // 4
        bg_is_light = br > 128
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if bg_is_light:
                    # fundo claro: vira transparente onde e claro e uniforme
                    if r > 205 and g > 205 and b > 205:
                        data.append((r, g, b, 0))
                    else:
                        data.append((r, g, b, a))
                else:
                    # fundo escuro: vira transparente onde e escuro e uniforme
                    if r < 60 and g < 60 and b < 60:
                        data.append((r, g, b, 0))
                    else:
                        data.append((r, g, b, a))
        rgba.putdata(data)
        logo = rgba

    # Versao CLARA (prata original) - para fundos escuros
    claro = logo.copy()
    claro.save(os.path.join(ASSETS, "logo-bella-claro.png"), "PNG", optimize=True)

    # Versao ESCURA - escurece o metal para leitura em fundos claros
    escuro = logo.copy()
    px = escuro.load()
    w, h = escuro.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0:
                px[x, y] = (int(r * 0.30), int(g * 0.30), int(b * 0.30), a)
    escuro.save(os.path.join(ASSETS, "logo-bella-escuro.png"), "PNG", optimize=True)

    # Favicon: quadrado escuro com a marca
    size = 512
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=96, fill=DARK + (255,))
    marca = claro.copy()
    marca.thumbnail((int(size * 0.82), int(size * 0.82)), Image.LANCZOS)
    canvas.alpha_composite(marca, ((size - marca.width) // 2, (size - marca.height) // 2))
    canvas.save(os.path.join(ASSETS, "favicon.png"), "PNG", optimize=True)

    print("OK logos + favicon gerados.")


def vertical_gradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(h - 1, 1)
        d.line(
            [(0, y), (w, y)],
            fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)),
        )
    return img


def add_elegance(img, seed_offset=0):
    """Adiciona detalhes discretos: brilho suave, linhas douradas e vinheta."""
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    # Brilho diagonal suave
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(0, w + h, 4):
        alpha = max(0, 26 - abs(i - (w // 2 + seed_offset)) // 12)
        gd.line([(i, 0), (i - h, h)], fill=GOLD + (alpha,), width=2)
    glow = glow.filter(ImageFilter.GaussianBlur(38))
    overlay.alpha_composite(glow)

    # Vinheta discreta
    vign = Image.new("L", (w, h), 0)
    vd = ImageDraw.Draw(vign)
    vd.ellipse([-w * 0.25, -h * 0.35, w * 1.25, h * 1.35], fill=90)
    vign = vign.filter(ImageFilter.GaussianBlur(120))
    black = Image.new("RGBA", (w, h), DARK + (0,))
    black.putalpha(vign.point(lambda p: int(p * 0.55)))
    overlay.alpha_composite(black)

    # Moldura fina dourada
    m = max(6, w // 160)
    d.rounded_rectangle(
        [m * 4, m * 4, w - m * 4, h - m * 4],
        radius=28,
        outline=GOLD + (120,),
        width=m,
    )

    base = img.convert("RGBA")
    base.alpha_composite(overlay)
    return base.convert("RGB")


def placeholder(name, w, h, top, bottom, seed=0):
    img = vertical_gradient(w, h, top, bottom)
    img = add_elegance(img, seed)
    path = os.path.join(IMG, name)
    if not os.path.exists(path):  # nunca sobrescreve uma foto real enviada
        img.save(path, "JPEG", quality=86, optimize=True, progressive=True)
        print(f"OK placeholder {name} ({w}x{h})")
    else:
        print(f"-- {name} ja existe, mantido.")


if __name__ == "__main__":
    build_logos(load_logo())
    placeholder("hero-salon.jpg", 1920, 1080, ROSE_DARK, BLUSH, seed=0)
    placeholder("promo-banner.jpg", 1800, 900, BLUSH, ROSE, seed=180)
    placeholder("sobre-1.jpg", 1000, 1250, LIGHT, ROSE, seed=90)
    placeholder("sobre-2.jpg", 1000, 1250, BLUSH, ROSE_DARK, seed=270)
    print("Concluido.")
