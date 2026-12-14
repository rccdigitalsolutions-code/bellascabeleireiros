/* ============================================================================
   BELLA'S CABELEIREIROS - HELPERS DAS FUNCOES SERVERLESS (VERCEL)
   ----------------------------------------------------------------------------
   Todas as escritas administrativas passam por aqui com a chave service_role,
   que fica SOMENTE no ambiente da Vercel (nunca chega ao navegador).
   ========================================================================== */

import { createClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Cliente Supabase com privilegio total (uso interno do servidor). */
export function adminClient() {
  if (!URL || !CHAVE) {
    throw new Error(
      'Variaveis SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY nao configuradas na Vercel.'
    );
  }
  return createClient(URL, CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-application-name': 'bellas-cabeleireiros-api' } }
  });
}

/** Responde JSON com status HTTP. */
export function json(res, status, corpo) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(corpo));
}

/** Le o corpo JSON da requisicao com limite de tamanho. */
export function lerCorpo(req, limiteMb = 25) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const pedacos = [];
    req.on('data', pedaco => {
      tamanho += pedaco.length;
      if (tamanho > limiteMb * 1024 * 1024) {
        reject(new Error('Corpo da requisicao muito grande.'));
        req.destroy();
        return;
      }
      pedacos.push(pedaco);
    });
    req.on('end', () => {
      if (!pedacos.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(pedacos).toString('utf8')));
      } catch {
        reject(new Error('JSON invalido.'));
      }
    });
    req.on('error', reject);
  });
}

/** Garante um metodo HTTP; responde 405 caso contrario. */
export function exigirMetodo(req, res, metodo) {
  if (req.method !== metodo) {
    if (req.method === 'OPTIONS') {
      res.setHeader('Allow', metodo);
      json(res, 204, {});
      return false;
    }
    json(res, 405, { erro: `Metodo nao permitido. Use ${metodo}.` });
    return false;
  }
  return true;
}

/**
 * Exige uma sessao autenticada de administrador.
 * Devolve { cliente, usuario } ou null (ja respondeu 401/403).
 */
export async function exigirAdmin(req, res) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) {
    json(res, 401, { erro: 'Sessao nao encontrada. Faca login novamente.' });
    return null;
  }

  const sb = adminClient();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) {
    json(res, 401, { erro: 'Sessao invalida ou expirada.' });
    return null;
  }

  const { data: perfil } = await sb
    .from('usuarios_perfis')
    .select('papel, nome')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!perfil || perfil.papel !== 'admin') {
    json(res, 403, { erro: 'Acesso restrito a administradores.' });
    return null;
  }

  return { cliente: sb, usuario: data.user, perfil };
}

/** Trata erros inesperados sem vazar detalhes internos. */
export function tratarErro(res, erro, contexto) {
  console.error(`[API ${contexto}]`, erro);
  json(res, 500, { erro: 'Erro interno. Tente novamente em instantes.' });
}
