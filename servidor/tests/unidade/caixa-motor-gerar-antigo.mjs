// Caixa — gera caixa-motor-antigo.json: roda o roteiro (caixa-motor-roteiro.mjs) no motor ANTIGO, em JavaScript, como ele estava no commit
// f8df18c6 (dist/caixa/dados.js, modulo.js e inicio-vendas.js, com as regras de 7a06eaca), lido do git. Só precisa rodar de novo se o
// roteiro mudar. Uso (na pasta servidor/tests): node unidade/caixa-motor-gerar-antigo.mjs
/* global console, URL */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import vm from 'node:vm';
import { roteiro } from './caixa-motor-roteiro.mjs';
import { relogio, SESSAO, PDVS } from './caixa-motor-relogio.mjs';

const doGit = (commit, caminho) => execFileSync('git', ['show', commit + ':' + caminho], { encoding: 'utf8' });
const fontes = [
  doGit('7a06eaca', 'dist/caixa/abertura-regras.js'),
  doGit('7a06eaca', 'dist/caixa/primeira-venda-regras.js'),
  doGit('7a06eaca', 'dist/caixa/comandas-regras.js'),
  doGit('f8df18c6', 'dist/caixa/dados.js'),
  doGit('f8df18c6', 'dist/caixa/modulo.js'),
  doGit('f8df18c6', 'dist/caixa/inicio-vendas.js'),
];

const r = relogio();
const DataReal = Date;
class DataFixa extends DataReal {
  constructor(...a) { super(...(a.length ? a : [r.agoraMs()])); }
  static now() { return r.agoraMs(); }
  toLocaleTimeString() { return r.hora(); }
  toLocaleDateString() { return r.hoje(); }
}
const guardado = { 'cicluz-sync-aba': JSON.stringify({ perfil: SESSAO }) };
const armazem = { getItem: (k) => guardado[k] ?? null, setItem: () => { throw new Error('o Caixa não grava nada'); } };
const sessao = { perfil: { papel: 'administrador' } };
const ctx = {
  Date: DataFixa, Intl, Math, JSON, String, Number, Boolean, Array, Object, Map, Set, Error, RegExp, parseInt, console,
  localStorage: armazem, sessionStorage: armazem,
  financialGroups: { computadores: [{ id: 'g-pc', name: 'Computadores', children: PDVS.map((n, i) => ({ id: 'pc-' + (i + 1), name: n })) }], vendas: [] },
  telaIcone: { computador: 'M0 0' }, menuBack: () => () => {},
  CicluzComprasUI: { svg: (x) => '<svg>' + x + '</svg>' },
  CicluzSessao: sessao,
};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of fontes) vm.runInContext(f, ctx);
const passos = roteiro(ctx.CicluzCaixa, (p) => { sessao.perfil.papel = p; });
fs.writeFileSync(new URL('./caixa-motor-antigo.json', import.meta.url), JSON.stringify(passos, null, 1) + '\n');
console.log('caixa-motor-antigo.json: ' + passos.length + ' passos, ' + r.chamadas() + ' leituras da hora');
