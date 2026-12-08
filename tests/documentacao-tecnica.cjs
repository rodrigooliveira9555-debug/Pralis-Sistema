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

// Ligados no menu (cartões do grupo Documentação Técnica) e no index
const menu = fs.readFileSync(path.join(dist, 'desenvolvimento-menu.js'), 'utf8');
ok(menu.includes("GRUPO_DOC='Documentação Técnica'"), 'menu: grupo Documentação Técnica');
for (const id of Object.keys(ARQUIVOS)) ok(menu.includes(`doc:'${id}'`), 'menu: cartão do documento ' + id);
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
for (const f of Object.values(ARQUIVOS)) ok(index.includes(`<script src="documentacao/${f}"></script>`), 'index: carrega ' + f);
ok(index.includes("['Quadro de Tarefas','Documentação Técnica']") && !index.includes("'Quadro de Tarefas','Documentação']"), 'index: grupo renomeado, sem o nome antigo');

console.log(n + ' documentation checks passed');
