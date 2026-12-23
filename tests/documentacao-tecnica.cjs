// Menu Desenvolvimento do Sistema. Desde 22/12/2026 (migração, frente 2) as quatro telas dele são React: os dois documentos (entrega 24,
// /novo/arquitetura-software e /novo/padrao-cadastro-cliente, texto em servidor/telas/src/paginas/documentos/, conferido pelo Vitest
// das telas) e o protótipo do Quadro de Tarefas (entrega 25, /novo/quadro-tarefas e /novo/processo-desenvolvimento). Aqui fica o que é
// do site antigo: os cartões do menu levam às telas novas e o caminho antigo saiu (arquivos, index, quadro dentro do menu, vercel.json).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dist = path.join(__dirname, '..', 'dist');
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// A tela de leitura antiga saiu: pasta, estilo e scripts.
ok(!fs.existsSync(path.join(dist, 'documentacao')), 'a pasta dist/documentacao saiu');
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
ok(!index.includes('documentacao/'), 'index: não carrega mais nada de documentacao/');
const menu = fs.readFileSync(path.join(dist, 'desenvolvimento-menu.js'), 'utf8');
ok(!/desenharDoc|documentacao-view|CicluzDocs/.test(menu), 'menu: sem a tela de leitura antiga');
ok(!fs.existsSync(path.join(dist, 'prototipo-quadro')) && !/iframe|prototipo-quadro|quadro-tarefas-view/.test(menu), 'o protótipo antigo (dist/prototipo-quadro e o quadro dentro do menu) saiu');
ok(!fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8').includes('prototipo-quadro'), 'vercel.json: sem a exceção de quadro (SAMEORIGIN) do protótipo');

// Roda o menu com uma página mínima (só o que ele usa) para ler os cartões e o que o toque faz.
const fake = () => { const e = { className: '', id: '', innerHTML: '', style: { cssText: '', setProperty() {} }, classList: { add() {}, remove() {}, contains: () => false }, append() {}, prepend() {}, querySelector: () => fake(), addEventListener() {}, setAttribute() {}, getBoundingClientRect: () => ({ top: 0 }) }; return e; };
const abertas = [];
const pagina = { menuTree: {}, window: { CicluzComprasUI: { abrirTelaNova: (c) => abertas.push(c) } }, document: { querySelector: (s) => (s === 'main' ? fake() : null), createElement: fake, querySelectorAll: () => [], getElementById: () => null, body: { classList: { contains: () => false } } } };
pagina.window.addEventListener = () => {};
pagina.window.innerHeight = 800;
vm.createContext(pagina);
vm.runInContext(menu.replace('(()=>{', '(()=>{const window=globalThis.window;'), pagina);
const D = pagina.window.CicluzDesenvolvimento;
const cartoes = (g) => D.cards(g).map((c) => c[0] + '|' + c[2]);
ok(JSON.stringify(cartoes('Equipe de Desenvolvedores')) === JSON.stringify(['Quadro de Tarefas|desenvolvimento:quadro', 'Processo de Desenvolvimento|desenvolvimento:processo']), 'menu: Equipe de Desenvolvedores: ' + cartoes('Equipe de Desenvolvedores').join(', '));
ok(JSON.stringify(cartoes('Arquitetura de Software / Stack Tecnológica')) === JSON.stringify(['Padrão Técnico de Arquitetura de Software|desenvolvimento:arquiteturaSoftware']), 'menu: Arquitetura de Software tem só o documento único');
ok(JSON.stringify(cartoes('Arquitetura de Design / Design System')) === '[]' && JSON.stringify(cartoes('Componentes de Tela')) === JSON.stringify(['Padrão do Cadastro de Cliente|desenvolvimento:designsystem']), 'menu: o documento do Design System mora em Componentes de Tela (Rodrigo, 17/12/2026)');
ok(JSON.stringify(Object.keys(pagina.menuTree[7])) === JSON.stringify(['Equipe de Desenvolvedores', 'Arquitetura de Software / Stack Tecnológica', 'Arquitetura de Design / Design System']), 'menu: menuTree com os três grupos');
for (const id of ['quadro', 'processo', 'arquiteturaSoftware', 'designsystem']) D.abrir(id);
ok(JSON.stringify(abertas) === JSON.stringify(['/novo/quadro-tarefas', '/novo/processo-desenvolvimento', '/novo/arquitetura-software', '/novo/padrao-cadastro-cliente']), 'os quatro cartões abrem as telas novas: ' + abertas.join(', '));

// O menu saiu do script do index para a base em TypeScript (23/12/2026): confere o arquivo que a página carrega.
ok(index.includes('<script src="react/base-navegacao.js'), 'index: carrega o menu (react/base-navegacao.js)');
const base = fs.readFileSync(path.join(dist, 'react', 'base-navegacao.js'), 'utf8');
ok(base.includes('["Desenvolvimento do Sistema",["Equipe de Desenvolvedores","Arquitetura de Software / Stack Tecnológica","Arquitetura de Design / Design System"]]'), 'base: o menu Desenvolvimento do Sistema tem os 3 tópicos');
const agendaMenu = fs.readFileSync(path.join(dist, 'agenda-menu.js'), 'utf8');
// Toda tela registrada em acessos/ (A.registrar) precisa estar no index: uma juncao com a main tirou o ds-modelos.js da lista (17/12/2026).
for (const arq of fs.readdirSync(path.join(dist, 'acessos')).filter((a) => a.endsWith('.js'))) { const src = fs.readFileSync(path.join(dist, 'acessos', arq), 'utf8'); if (/A\.registrar\(/.test(src)) ok(index.includes('<script src="acessos/' + arq), 'index: carrega acessos/' + arq); }
ok(agendaMenu.includes("if(dev)other.after(dev)") && agendaMenu.includes("section('desenvolvimento','Sistema'"), 'menu lateral: Desenvolvimento do Sistema depois das Configurações');

console.log(n + ' documentation checks passed');
