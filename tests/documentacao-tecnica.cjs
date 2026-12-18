// Documentos do menu Desenvolvimento do Sistema: cada documento carrega, tem os blocos certos e está ligado no menu e no index.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dist = path.join(__dirname, '..', 'dist');
// O quadro de migração carrega antes: o documento único de Arquitetura de Software usa os blocos dele como Anexo A.
const ARQUIVOS = { quadroTarefas: 'quadro-tarefas-migracao.js', arquiteturaSoftware: 'arquitetura-software.js', designSystem: 'design-system-padrao.js' };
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
const A = texto(D.arquiteturaSoftware);
// Documento único (11/12/2026): o que vinha da Arquitetura Técnica, dos Padrões de Desenvolvimento e do quadro de migração.
ok(A.includes('O sistema é uma casa com três alas'), 'arquitetura: visão geral (da Arquitetura Técnica)');
ok(A.includes('Todas as vendas e todos os produtos ficam no mesmo banco'), 'arquitetura: fiscais e não fiscais');
ok(A.includes('Revisão por advogado especialista em LGPD antes do lançamento.'), 'arquitetura: cuidados da Cicluz');
ok(A.includes('Teste de invasão feito por empresa externa.'), 'arquitetura: antes de abrir para todas as lojas');
ok(A.includes('É proibido criar telas novas em JavaScript puro ou em Vue.'), 'arquitetura: regra principal (dos Padrões)');
ok(A.includes('PostgreSQL + Drizzle, com migrations numeradas'), 'arquitetura: tabela de tecnologias');
ok(A.includes('Toda rota do servidor confere login, cargo e empresa.'), 'arquitetura: regras de código');
ok(A.includes('(Compras por último)'), 'arquitetura: prioridades');
ok(A.includes('com teste de restauração mensal'), 'arquitetura: consolidação do backup');
ok(A.includes('Anexo A — Plano de Migração de Saldos e Quadro de Tarefas') && A.includes('MER – Mercadorias (resp.: Zé)') && A.includes('main().finally(() => prisma.$disconnect());'), 'arquitetura: o quadro de migração inteiro no Anexo A');
ok(texto(D.quadroTarefas).includes('MER – Mercadorias (resp.: Zé)'), 'quadro: etapas com responsável');
ok(texto(D.quadroTarefas).includes('Grupo › Área (6 por grupo) › Menu de acesso › Tela'), 'quadro: hierarquia em cascata');
ok(texto(D.quadroTarefas).includes('Saídas – Retiradas / Investimentos'), 'quadro: menus atuais');
ok(texto(D.quadroTarefas).includes('export default function PainelDesenvolvimento()'), 'quadro: código da tela');
ok(texto(D.quadroTarefas).includes('@@index([telaId, ordem])'), 'quadro: schema Prisma');
ok(texto(D.quadroTarefas).includes('main().finally(() => prisma.$disconnect());'), 'quadro: seed');
ok(texto(D.quadroTarefas).includes('trocar os e-mails provisórios pelos reais'), 'quadro: pendente do fim');
ok(texto(D.designSystem).includes('Altura fixa de 52 px'), 'design system: linha de campo');
ok(texto(D.designSystem).includes('Formato na tela: DD/MM/AA'), 'design system: datas');
ok(texto(D.designSystem).includes('Roteiro para aplicar numa tela'), 'design system: roteiro');

// Ligados no menu (Rodrigo, 11/12/2026): três grupos, sem a antiga Documentação Técnica.
const menu = fs.readFileSync(path.join(dist, 'desenvolvimento-menu.js'), 'utf8');
for (const id of ['arquiteturaSoftware', 'designSystem']) ok(menu.includes(`doc:'${id}'`), 'menu: o documento ' + id + ' está na lista');
ok(!menu.includes('Documentação Técnica') || !/NOME_DOC|TOPICO_DOC/.test(menu), 'menu: sem a Documentação Técnica');
// Roda o menu com uma página mínima (só o que ele usa) para ler os cartões de verdade.
const fake = () => { const e = { className: '', id: '', innerHTML: '', style: { cssText: '', setProperty() {} }, classList: { add() {}, remove() {}, contains: () => false }, append() {}, prepend() {}, querySelector: () => fake(), addEventListener() {}, setAttribute() {} }; return e; };
const pagina = { menuTree: {}, window: {}, document: { querySelector: (s) => (s === 'main' ? fake() : null), createElement: fake, querySelectorAll: () => [], getElementById: () => null, body: { classList: { contains: () => false } } } };
pagina.window.addEventListener = () => {};
pagina.window.innerHeight = 800;
vm.createContext(pagina);
vm.runInContext(fs.readFileSync(path.join(dist, 'desenvolvimento-menu.js'), 'utf8').replace('(()=>{', '(()=>{const window=globalThis.window;window.CicluzDocs=undefined;'), pagina);
const cartoes = (g) => pagina.window.CicluzDesenvolvimento.cards(g).map((c) => c[0] + '|' + c[2]);
ok(JSON.stringify(cartoes('Equipe de Desenvolvedores')) === JSON.stringify(['Quadro de Tarefas|desenvolvimento:quadro', 'Processo de Desenvolvimento|desenvolvimento:processo']), 'menu: Equipe de Desenvolvedores: ' + cartoes('Equipe de Desenvolvedores').join(', '));
ok(JSON.stringify(cartoes('Arquitetura de Software / Stack Tecnológica')) === JSON.stringify(['Padrão Técnico de Arquitetura de Software|desenvolvimento:arquiteturaSoftware']), 'menu: Arquitetura de Software tem só o documento único');
ok(JSON.stringify(cartoes('Arquitetura de Design / Design System')) === '[]' && JSON.stringify(cartoes('Componentes de Tela')) === JSON.stringify(['Padrão do Cadastro de Cliente|desenvolvimento:designsystem']), 'menu: o documento do Design System mora em Componentes de Tela (Rodrigo, 17/12/2026)');
ok(JSON.stringify(Object.keys(pagina.menuTree[7])) === JSON.stringify(['Equipe de Desenvolvedores', 'Arquitetura de Software / Stack Tecnológica', 'Arquitetura de Design / Design System']), 'menu: menuTree com os três grupos');
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
// Com ou sem a versão (?v=) que o scripts/atualizar-versoes.cjs mantém.
for (const f of Object.values(ARQUIVOS)) ok(new RegExp(`<script src="documentacao/${f.replace(/\./g, '\\.')}(\\?v=[0-9a-f]+)?"></script>`).test(index), 'index: carrega ' + f);
ok(index.includes("['Desenvolvimento do Sistema',['Equipe de Desenvolvedores','Arquitetura de Software / Stack Tecnológica','Arquitetura de Design / Design System']]"), 'index: o menu Desenvolvimento do Sistema tem os 3 tópicos');
ok(!/arquitetura-tecnica.js|padroes-desenvolvimento.js/.test(index) && !fs.existsSync(path.join(dist, 'documentacao', 'arquitetura-tecnica.js')) && !fs.existsSync(path.join(dist, 'documentacao', 'padroes-desenvolvimento.js')), 'os documentos antigos saíram (arquivo e index)');
ok(index.indexOf('quadro-tarefas-migracao.js') < index.indexOf('arquitetura-software.js'), 'index: o quadro carrega antes do documento único');
const agendaMenu = fs.readFileSync(path.join(dist, 'agenda-menu.js'), 'utf8');
// Toda tela registrada em acessos/ (A.registrar) precisa estar no index: uma juncao com a main tirou o ds-modelos.js da lista (17/12/2026).
for (const arq of fs.readdirSync(path.join(dist, 'acessos')).filter((a) => a.endsWith('.js'))) { const src = fs.readFileSync(path.join(dist, 'acessos', arq), 'utf8'); if (/A\.registrar\(/.test(src)) ok(index.includes('<script src="acessos/' + arq), 'index: carrega acessos/' + arq); }
ok(agendaMenu.includes("if(dev)other.after(dev)") && agendaMenu.includes("section('desenvolvimento','Sistema'"), 'menu lateral: Desenvolvimento do Sistema depois das Configurações');

console.log(n + ' documentation checks passed');
