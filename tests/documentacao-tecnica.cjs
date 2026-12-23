// Menu Desenvolvimento do Sistema. Desde 22/12/2026 (migração, frente 2) as quatro telas dele são React: os dois documentos (entrega 24,
// /novo/arquitetura-software e /novo/padrao-cadastro-cliente, texto em servidor/telas/src/paginas/documentos/, conferido pelo Vitest
// das telas) e o protótipo do Quadro de Tarefas (entrega 25, /novo/quadro-tarefas e /novo/processo-desenvolvimento). Aqui fica o que é
// do site antigo: os cartões do menu levam às telas novas e o caminho antigo saiu (arquivos, index, quadro dentro do menu, vercel.json).
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// A tela de leitura antiga saiu: pasta, estilo e scripts.
ok(!fs.existsSync(path.join(dist, 'documentacao')), 'a pasta dist/documentacao saiu');
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
ok(!index.includes('documentacao/'), 'index: não carrega mais nada de documentacao/');
// O menu é TypeScript desde 23/12/2026 (era dist/desenvolvimento-menu.js); o site carrega o pacote dist/react/base-pecas-menu.js.
const menuTs = path.join(__dirname, '..', 'servidor', 'telas-site', 'src', 'base', 'pecas', 'menu-desenvolvimento.ts');
const menu = fs.readFileSync(menuTs, 'utf8');
ok(!/desenharDoc|documentacao-view|CicluzDocs/.test(menu), 'menu: sem a tela de leitura antiga');
ok(!fs.existsSync(path.join(dist, 'prototipo-quadro')) && !/iframe|prototipo-quadro|quadro-tarefas-view/.test(menu), 'o protótipo antigo (dist/prototipo-quadro e o quadro dentro do menu) saiu');
ok(!fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8').includes('prototipo-quadro'), 'vercel.json: sem a exceção de quadro (SAMEORIGIN) do protótipo');

// Roda o menu com uma página mínima (só o que ele usa) para ler os cartões e o que o toque faz.
const fake = () => { const e = { className: '', id: '', innerHTML: '', style: { cssText: '', setProperty() {} }, classList: { add() {}, remove() {}, contains: () => false }, append() {}, prepend() {}, querySelector: () => fake(), addEventListener() {}, setAttribute() {}, getBoundingClientRect: () => ({ top: 0 }) }; return e; };
const abertas = [];
const pagina = { menuTree: {}, window: { CicluzComprasUI: { abrirTelaNova: (c) => abertas.push(c) } }, document: { querySelector: (s) => (s === 'main' ? fake() : null), createElement: fake, querySelectorAll: () => [], getElementById: () => null, body: { classList: { contains: () => false } } } };
pagina.window.addEventListener = () => {};
pagina.window.innerHeight = 800;
Object.assign(globalThis, pagina);
require(menuTs).ligarMenuDesenvolvimento();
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
const agendaMenu = fs.readFileSync(path.join(__dirname, '../servidor/telas-site/src/base/agenda/menu.ts'), 'utf8');
// Toda tela registrada em acessos/ (A.registrar) precisa estar no index: uma juncao com a main tirou o ds-modelos.js da lista (17/12/2026).
for (const arq of fs.readdirSync(path.join(dist, 'acessos')).filter((a) => a.endsWith('.js'))) { const src = fs.readFileSync(path.join(dist, 'acessos', arq), 'utf8'); if (/A\.registrar\(/.test(src)) ok(index.includes('<script src="acessos/' + arq), 'index: carrega acessos/' + arq); }
// O mesmo para os pacotes da base em TypeScript (dist/react), onde o Design System e os Modelos de Tela moram desde 23/12/2026.
// Os de página própria (entrar.html, celular.html, cadastro-fornecedor.html) são procurados nela.
const paginas = fs.readdirSync(dist).filter((a) => a.endsWith('.html')).map((a) => fs.readFileSync(path.join(dist, a), 'utf8')).join('');
const PAGINA_PROPRIA = /^base-(entrada|entrada-tema|celular|cadastro-fornecedor)\.js$/;
for (const arq of fs.readdirSync(path.join(dist, 'react')).filter((a) => a.endsWith('.js'))) ok((PAGINA_PROPRIA.test(arq) ? paginas : index).includes('src="react/' + arq), 'index: carrega react/' + arq);
const designSystem = fs.readFileSync(path.join(dist, 'react', 'base-design-system.js'), 'utf8');
for (const id of ['ds-modelo-financeiro', 'ds-modelo-preenchimento', 'ds-modelo-avaliacoes']) ok(new RegExp('\\.registrar\\(["\'`]' + id).test(designSystem), 'react/base-design-system.js registra a tela ' + id);
for (const arq of ['design-system.js', 'ds-modelos.js', 'ds-conferencia.js']) ok(!fs.existsSync(path.join(dist, 'acessos', arq)) && !index.includes('acessos/' + arq), 'o caminho antigo saiu: acessos/' + arq);
ok(agendaMenu.includes("if (desenvolvimento) configuracoes.after(desenvolvimento)") && agendaMenu.includes('quadro("desenvolvimento", "Sistema"'), 'menu lateral: Desenvolvimento do Sistema depois das Configurações');

// A montagem da API (servidor/Dockerfile) leva telas/ e shared/, mas não telas-site/: um import de lá derruba a publicação (23/12/2026).
for (const pasta of ['telas/src', 'shared/src']) for (const arq of fs.readdirSync(path.join(__dirname, '../servidor', pasta), { recursive: true }).filter((a) => /\.tsx?$/.test(a))) if (/(?:from|import)\s*\(?\s*["'][^"']*telas-site\//.test(fs.readFileSync(path.join(__dirname, '../servidor', pasta, arq), 'utf8'))) ok(false, pasta + '/' + arq + ' não pode importar de telas-site');
const semVersao = [...index.matchAll(/(?:src|href)="((?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:js|css))"/g)].map((m) => m[1]);
ok(!semVersao.length, 'index: arquivo sem ?v= (rode npm run versoes): ' + semVersao.join(', '));
console.log(n + ' documentation checks passed');
