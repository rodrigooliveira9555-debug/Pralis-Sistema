// Roda, um por um, os testes de tela de "test:telas-api" e "test:telas" que usam a API FINGIDA (page.route) e não sobem a API de
// verdade (tests/servidor-api.mjs, que precisa de Postgres via Docker). É o que a CI roda em .github/workflows/telas-navegador.yml.
// A lista sai do package.json: teste novo entra sozinho, sem uma segunda lista para manter.
// Uso: node tests/telas-sem-api.mjs            (todos)
//      node tests/telas-sem-api.mjs --listar   (só mostra quais rodam e quais ficam de fora)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { scripts } = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
// DP/Acessos (22/12/2026): também as listas próprias de cada frente (test:telas-<frente>), para as frentes não disputarem a mesma linha.
const listas = ['test:telas-api', 'test:telas', ...Object.keys(scripts).filter((s) => s.startsWith('test:telas-') && s !== 'test:telas-api')];
const arquivos = [...new Set(listas.flatMap((s) => scripts[s].match(/tests\/[\w.-]+\.mjs/g) ?? []))];
const precisaApi = (f) => fs.readFileSync(path.join(raiz, f), 'utf8').includes('servidor-api.mjs');
// Testes que hoje falham na main por bug JÁ CONHECIDO da tela, com o motivo. Quem corrige a tela tira a linha daqui no mesmo PR.
const QUEBRADOS_NA_MAIN = {};
const rodam = arquivos.filter((f) => !precisaApi(f) && !QUEBRADOS_NA_MAIN[f]);
const fora = arquivos.filter(precisaApi);

console.log(`${rodam.length} testes de tela com API fingida; ${fora.length} ficam de fora (sobem a API com Postgres).`);
for (const [f, motivo] of Object.entries(QUEBRADOS_NA_MAIN)) console.log(`FORA POR BUG CONHECIDO: ${f} (${motivo})`);
if (process.argv.includes('--listar')) {
  for (const f of rodam) console.log('  roda   ' + f);
  for (const f of fora) console.log('  fora   ' + f);
  process.exit(0);
}

const falharam = [];
for (const f of rodam) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [f], { cwd: raiz, encoding: 'utf8', timeout: 300000 });
  const segundos = Math.round((Date.now() - t0) / 1000);
  const passou = r.status === 0;
  console.log(`${passou ? 'ok    ' : 'FALHOU'} ${f} (${segundos}s)`);
  if (!passou) {
    falharam.push(f);
    console.log(((r.stdout ?? '') + (r.stderr ?? '')).split('\n').slice(-40).join('\n'));
  }
}
console.log(falharam.length ? `\n${falharam.length} teste(s) de tela falharam: ${falharam.join(', ')}` : '\nTodos os testes de tela passaram.');
process.exit(falharam.length ? 1 : 0);
