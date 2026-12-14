// ============================================================================
// BELLA'S CABELEIREIROS - VERIFICACAO DE SINTAXE DE TODOS OS ARQUIVOS JS
// ----------------------------------------------------------------------------
// Uso: npm run check
// Roda `node --check` em cada arquivo JS do projeto (frontend, APIs e painel).
// ============================================================================

import { readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { spawnSync } from 'node:child_process';

const RAIZES = ['assets/js', 'api', 'admin', 'scripts'];
const PERMITIDOS = new Set(['.js', '.mjs']);

function coletar(dir, saida = []) {
  let entradas;
  try {
    entradas = readdirSync(dir);
  } catch {
    return saida;
  }
  for (const nome of entradas) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      coletar(caminho, saida);
    } else if (PERMITIDOS.has(extname(nome))) {
      saida.push(caminho);
    }
  }
  return saida;
}

const arquivos = RAIZES.flatMap(raiz => coletar(raiz));

if (!arquivos.length) {
  console.error('Nenhum arquivo JS encontrado para verificar.');
  process.exit(1);
}

let falhas = 0;

for (const arquivo of arquivos.sort()) {
  const r = spawnSync(process.execPath, ['--check', arquivo], { encoding: 'utf8' });
  if (r.status === 0) {
    console.log(`  ok   ${arquivo}`);
  } else {
    falhas++;
    console.error(`  FALHA ${arquivo}\n${r.stderr}`);
  }
}

console.log(`\n${arquivos.length - falhas}/${arquivos.length} arquivos com sintaxe válida.`);
process.exit(falhas ? 1 : 0);
