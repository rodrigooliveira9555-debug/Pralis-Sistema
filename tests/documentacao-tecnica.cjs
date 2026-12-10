// Documentação Técnica (menu Desenvolvimento e Migração): cada documento carrega, tem os blocos certos e está ligado no menu e no index.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dist = path.join(__dirname, '..', 'dist');
const ARQUIVOS = { arquitetura: 'arquitetura-tecnica.js', padroes: 'padroes-desenvolvimento.js', quadroTarefas: 'quadro-tarefas-migracao.js' };
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of Object.values(ARQUIVOS)) vm.runInContext(fs.readFileSync(path.join(dist, 'documentacao', f), 'utf8'), ctx);
const D = ctx.window.CicluzDocs;
const TIPOS = new Set(['h2', 'h3', 'rotulo', 'p', 'ul', 'ol', 'tabela', 'codigo']);
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

for (const id of Object.keys(ARQUIVOS)) {
  const d = D[id];
  ok(d && typeof d.titulo === 'string' && d.titulo && typeof d.fonte === 'string', id + ': título e fonte');
  ok(Array.isArray(d.blocos) && d.blocos.length > 5, id + ': tem blocos');
  for (const [i, b] of d.blocos.entries()) {
    const onde = `${id} bloco ${i}`;
    ok(TIPOS.has(b.t), onde + ': tipo conhecido (' + b.t + ')');
    if (b.t === 'tabela') {
      ok(b.cab.length > 1 && b.linhas.length > 0, onde + ': tabela com cabeçalho e linhas');
      for (const l of b.linhas) ok(l.length === b.cab.length && l.every((c) => typeof c === 'string'), onde + ': linha com as colunas do cabeçalho');
    } else if (['ul', 'ol', 'codigo'].includes(b.t)) {
      ok(Array.isArray(b.x) && b.x.length > 0 && b.x.every((s) => typeof s === 'string'), onde + ': lista de textos');
      if (b.t === 'codigo') ok(b.x.every((s) => !s.includes('\t')), onde + ': código sem tabulação');
    } else ok(typeof b.x === 'string' && b.x.trim().length > 0, onde + ': texto');
  }
}

// Conteúdo que não pode sumir (uma frase de cada parte dos documentos do Rodrigo)
const texto = (d) => JSON.stringify(d.blocos);
ok(texto(D.padroes).includes('É proibido criar telas novas em JavaScript puro ou em Vue.'), 'padrões: regra principal');
ok(texto(D.padroes).includes('PostgreSQL + Drizzle, com migrations numeradas'), 'padrões: tabela de tecnologias');
ok(texto(D.padroes).includes('(Compras por último)'), 'padrões: prioridades');
ok(texto(D.quadroTarefas).includes('MER – Mercadorias (resp.: Zé)'), 'quadro: etapas com responsável');
ok(texto(D.quadroTarefas).includes('Grupo › Área (6 por grupo) › Menu de acesso › Tela'), 'quadro: hierarquia em cascata');
ok(texto(D.quadroTarefas).includes('Saídas – Retiradas / Investimentos'), 'quadro: menus atuais');
ok(texto(D.quadroTarefas).includes('export default function PainelDesenvolvimento()'), 'quadro: código da tela');
ok(texto(D.quadroTarefas).includes('@@index([telaId, ordem])'), 'quadro: schema Prisma');
ok(texto(D.quadroTarefas).includes('main().finally(() => prisma.$disconnect());'), 'quadro: seed');
ok(texto(D.quadroTarefas).includes('trocar os e-mails provisórios pelos reais'), 'quadro: pendente do fim');

// Ligados no menu (pedido do Zé, 08/12/2026): a Documentação Técnica é um cartão DENTRO do Quadro de Tarefas, não um grupo próprio.
const menu = fs.readFileSync(path.join(dist, 'desenvolvimento-menu.js'), 'utf8');
for (const id of Object.keys(ARQUIVOS)) ok(menu.includes(`doc:'${id}'`), 'menu: o documento ' + id + ' está na lista');
// Roda o menu com uma página mínima (só o que ele usa) para ler os cartões de verdade.
const fake = () => { const e = { className: '', id: '', innerHTML: '', style: { cssText: '', setProperty() {} }, classList: { add() {}, remove() {}, contains: () => false }, append() {}, prepend() {}, querySelector: () => fake(), addEventListener() {}, setAttribute() {} }; return e; };
const pagina = { menuTree: {}, window: {}, document: { querySelector: (s) => (s === 'main' ? fake() : null), createElement: fake, querySelectorAll: () => [], getElementById: () => null, body: { classList: { contains: () => false } } } };
pagina.window.addEventListener = () => {};
pagina.window.innerHeight = 800;
vm.createContext(pagina);
vm.runInContext(fs.readFileSync(path.join(dist, 'desenvolvimento-menu.js'), 'utf8').replace('(()=>{', '(()=>{const window=globalThis.window;window.CicluzDocs=undefined;'), pagina);
const cartoes = pagina.window.CicluzDesenvolvimento.cards('Quadro de Tarefas').map((c) => c[0]);
ok(JSON.stringify(cartoes) === JSON.stringify(['Quadro de Tarefas', 'Processo de Desenvolvimento', 'Documentação Técnica']), 'menu: Quadro de Tarefas tem 3 cartões, com a Documentação Técnica: ' + cartoes.join(', '));
const docs = pagina.window.CicluzDesenvolvimento.cards('Documentação Técnica').map((c) => c[2]);
ok(JSON.stringify(docs) === JSON.stringify(['desenvolvimento:arquitetura', 'desenvolvimento:padroes', 'desenvolvimento:migracao']), 'menu: a página da Documentação Técnica lista os 3 documentos');
ok(pagina.window.CicluzDesenvolvimento.cards('Quadro de Tarefas').every((c) => !['desenvolvimento:arquitetura', 'desenvolvimento:padroes', 'desenvolvimento:migracao'].includes(c[2])), 'menu: os documentos não aparecem soltos no Quadro de Tarefas');
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
// Com ou sem a versão (?v=) que o scripts/atualizar-versoes.cjs mantém.
for (const f of Object.values(ARQUIVOS)) ok(new RegExp(`<script src="documentacao/${f.replace(/\./g, '\\.')}(\\?v=[0-9a-f]+)?"></script>`).test(index), 'index: carrega ' + f);
// Grupos do menu lateral: Quadro de Tarefas e, desde 10/12/2026, Design System e Design System Referência (vindos de Configurações). A Documentação Técnica fica dentro do Quadro de Tarefas.
ok(index.includes("['Desenvolvimento e Migração',['Quadro de Tarefas','Design System','Design System Referência']]"), 'index: o menu lateral não tem o grupo Documentação Técnica (Quadro de Tarefas, Design System e Design System Referência)');
ok(index.includes("['Configurações',['Empresa','Permissões','Usuários','Senhas','Diversos']]"), 'index: Design System e Design System Referência saíram de Configurações');

console.log(n + ' documentation checks passed');
