// Prova de "design idêntico" de VND - Clientes ao passar de dist/compras/clientes.js (JavaScript) para React (servidor/telas-site/src/telas/
// clientes/). Tira prints da janela em 320/390/1024, claro e escuro, em cada estado (lista, visualizar, Novo cliente PF e PJ, Editar na
// Revisão e numa etapa, e a lista do servidor para quem não vê os dados pessoais), e guarda o HTML da tela e da janela aberta.
//   node tests/clientes-prints.mjs <pasta>                        → <pasta>/<estado>-<largura>-<tema>.png e .html
//   node tests/clientes-prints.mjs --comparar <antes> <depois> [<saida>] → mesma comparação de tests/dp-react-prints.mjs (pixel e HTML)
// Servidor de teste em porta livre (tests/servidor.mjs, nunca 8011/8012). Dados fictícios. A API de clientes é FINGIDA (o mesmo contrato de
// tests/clientes-servidor-navegador.mjs). Cliques pelo DOM (element.click()), sem mover o mouse: nenhum estado de passar o mouse entra no print.
import fs from 'node:fs';
import path from 'node:path';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const LARGURAS = [320, 390, 1024];
const TEMAS = ['luz', 'sombra'];
const ALTURA = 1400;
const LIMITE = 48;
const agora = '2026-12-08T10:00:00.000Z';

// Clientes fictícios: uma PF simples, uma PJ em etapas (cliente mensal, quem assina = o responsável financeiro) e uma PF inativa.
const CLIENTES = [
  { id: 'cl-pf', tipoPessoa: 'fisica', cadastro: 'simples', situacao: 'ativo', nome: 'Ana Exemplo', whatsapp: '(31) 98888-0000', email: 'ana@exemplo.test', aniversario: '08-15',
    endereco: { cep: '36000-000', logradouro: 'Rua das Flores', numero: '10', complemento: 'Casa', bairro: 'Centro', cidade: 'Cidade Exemplo', uf: 'MG' }, criadoEm: agora, atualizadoEm: agora },
  { id: 'cl-pj', tipoPessoa: 'juridica', cadastro: 'completo', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Alfa Exemplo Ltda', nomeFantasia: 'Alfa Exemplo', regimeTributario: 'simples',
    endereco: { cep: '36000-000', logradouro: 'Avenida Exemplo', numero: '200', complemento: 'Sala 1', bairro: 'Centro', cidade: 'Cidade Exemplo', uf: 'MG' },
    whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test', contatoNome: 'Bia Exemplo', contatoAniversario: '03-10',
    financeiro: { mesmo: true, nome: 'Bia Exemplo', whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test' },
    representante: { mesmo: true, nome: 'Bia Exemplo', whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test', cargo: 'financeiro', aniversario: '03-10' },
    contrato: { tem: true, clienteMensal: true, formaPagamento: 'boleto', vencimentoDia: 10 }, criadoEm: agora, atualizadoEm: agora },
  { id: 'cl-pf2', tipoPessoa: 'fisica', cadastro: 'simples', situacao: 'inativo', nome: 'Caio Exemplo', whatsapp: '(31) 96666-0000', email: 'caio@exemplo.test', aniversario: '01-20', criadoEm: agora, atualizadoEm: agora },
  // PJ com contrato ("Terá contrato?" = Sim: temDocumento), para o bloco completo de quem assina e a etapa Contrato.
  { id: 'cl-pj3', tipoPessoa: 'juridica', cadastro: 'completo', situacao: 'ativo', cnpj: '11.444.777/0001-61', razaoSocial: 'Gama Exemplo Ltda', nomeFantasia: 'Gama Exemplo', regimeTributario: 'mei',
    endereco: { cep: '36000-000', logradouro: 'Rua Exemplo', numero: '5', complemento: 'Loja', bairro: 'Centro', cidade: 'Cidade Exemplo', uf: 'MG' },
    whatsapp: '(31) 95555-0000', email: 'contato@gama.test', contatoNome: 'Dani Exemplo', contatoAniversario: '05-05',
    financeiro: { mesmo: true, nome: 'Dani Exemplo', whatsapp: '(31) 95555-0000', email: 'contato@gama.test' },
    representante: { mesmo: false, nome: 'Edu Exemplo', whatsapp: '(31) 94444-0000', email: 'edu@gama.test', cargoEmpresa: 'proprietario', aniversario: '06-06' },
    contrato: { tem: true, temDocumento: true, clienteMensal: false }, criadoEm: agora, atualizadoEm: agora },
];

// API fingida (só para os estados do servidor): quem cadastra sem a permissão dos dados pessoais.
function atender(metodo, url) {
  const c = url.pathname.replace(/^\/api/, '');
  if (c === '/clientes' && metodo === 'GET') return [200, { podeCadastrar: true, podeVerDadosPessoais: false, clientes: CLIENTES.map((x) => ({
    id: x.id, tipoPessoa: x.tipoPessoa, cadastro: x.cadastro, situacao: x.situacao, nome: x.nome || x.nomeFantasia, email: null, emailOculto: Boolean(x.email),
    whatsapp: null, whatsappOculto: Boolean(x.whatsapp), temContrato: false, recebido: false, versao: 1 })) }];
  if (c === '/clientes/transferencia' && metodo === 'GET') return [200, { situacao: 'concluida', esperados: 3, recebidos: 3, quarentena: 0 }];
  const m = c.match(/^\/clientes\/item\/([^/]+)$/);
  if (m && metodo === 'GET') {
    const x = { ...CLIENTES.find((y) => y.id === m[1]) }; const ocultos = [];
    ['cpf', 'whatsapp', 'email', 'aniversario', 'razaoSocial', 'nascimento', 'endereco', 'contatoNome', 'contatoAniversario', 'financeiro', 'representante'].forEach((k) => { if (x[k] !== undefined) { ocultos.push(k); delete x[k]; } });
    if (x.tipoPessoa === 'juridica') { ocultos.splice(ocultos.indexOf('endereco'), 1); x.endereco = CLIENTES.find((y) => y.id === m[1]).endereco; }
    return [200, { cliente: x, versao: 1, ocultos, podeCadastrar: true, podeVerDadosPessoais: false, avisos: [] }];
  }
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}

// Estados: abrir a tela e, em ordem, os passos (clicar por texto/rótulo, dois toques na linha, botão do anel).
const ESTADOS = [
  { nome: 'lista' },
  { nome: 'visualizar', passos: [['linha', 'Ana Exemplo']], janela: true },
  { nome: 'novo-pf', passos: [['botao', 'Cadastrar cliente']], janela: true },
  { nome: 'novo-pj', passos: [['botao', 'Cadastrar cliente'], ['tipo', 'PJ']], janela: true },
  { nome: 'editar-pj-revisao', passos: [['duas', 'Alfa Exemplo']], janela: true },
  { nome: 'editar-pj-assina', passos: [['duas', 'Alfa Exemplo'], ['botao', 'Editar Quem assina pela empresa']], janela: true },
  { nome: 'editar-pf', passos: [['duas', 'Ana Exemplo'], ['botao', 'Editar Endereço']], janela: true },
  // Pedidos da revisão de design (14/12/2026): contrato, erro, mensal, link, troca de tipo, gaveta e confirmação.
  { nome: 'editar-pj-contrato-assina', passos: [['duas', 'Gama Exemplo'], ['botao', 'Editar Quem assina pela empresa']], janela: true },
  { nome: 'editar-pj-contrato-etapa', passos: [['duas', 'Gama Exemplo'], ['botao', 'Editar Contrato']], janela: true },
  { nome: 'editar-pj-mensal', passos: [['duas', 'Alfa Exemplo'], ['botao', 'Editar Informações de cobrança']], janela: true },
  { nome: 'novo-pf-contrato', passos: [['botao', 'Cadastrar cliente'], ['botao', 'Terá contrato?']], janela: true },
  { nome: 'novo-pj-erro', passos: [['botao', 'Cadastrar cliente'], ['tipo', 'PJ'], ['botao', 'Avançar']], janela: true },
  { nome: 'externo-pf', passos: [['externo', 'pf-simples']], janela: true },
  { nome: 'externo-pj', passos: [['externo', 'pj-completo']], janela: true },
  { nome: 'trocar-tipo', passos: [['botao', 'Cadastrar cliente'], ['escrever', 'Nome completo *', 'Teste Exemplo'], ['tipo', 'PJ']], janela: true },
  { nome: 'gaveta', passos: [['gaveta', 'Ana Exemplo']] },
  { nome: 'confirmar-desativar', passos: [['gaveta', 'Ana Exemplo'], ['botao', 'Desativar Ana Exemplo']], janela: true },
  { nome: 'servidor-lista', servidor: true },
  { nome: 'servidor-visualizar', servidor: true, passos: [['linha', 'Ana Exemplo']], janela: true },
];

async function fotografar(pasta) {
  fs.mkdirSync(pasta, { recursive: true });
  const navegador = await abrirNavegador();
  const site = await iniciar();
  const erros = [];
  const so = process.env.SO_ESTADOS ? process.env.SO_ESTADOS.split('|') : null;
  try {
    for (const tema of TEMAS) {
      for (const largura of LARGURAS) {
        for (const e of ESTADOS.filter((x) => !so || so.some((p) => x.nome.startsWith(p)))) {
          const ctx = await navegador.newContext({ viewport: { width: largura, height: ALTURA }, deviceScaleFactor: 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
          const sessao = e.servidor
            ? { ...SESSAO_LOCAL, perfil: { usuarioId: 'u-teste', nome: 'Atendente Teste', papel: 'usuario', permissoes: ['clientes_visualizar', 'clientes_cadastrar'], empresa: { id: 'e1', nome: 'Empresa Teste' } } }
            : SESSAO_LOCAL;
          await ctx.addInitScript(([s, t]) => { sessionStorage.setItem('cicluz-sync-aba', s); localStorage.setItem('cicluz-tema', t); }, [JSON.stringify(sessao), tema]);
          const s = await ctx.newPage();
          await s.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
          s.on('pageerror', (x) => erros.push(`${e.nome} ${tema} ${largura}: ${x.message}`));
          await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
          await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
          await s.route(/\/api\/clientes/, async (r) => {
            const [status, dados] = atender(r.request().method(), new URL(r.request().url()));
            await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? { ok: true, data: dados } : dados) });
          });
          // CLIENTES_DIST=<pasta dist>: os arquivos do site vêm de lá (para fotografar a tela antiga, de um commit anterior).
          if (process.env.CLIENTES_DIST)
            await s.route(site.url + '**', async (rr) => {
              const u = new URL(rr.request().url());
              if (u.pathname.startsWith('/api/')) return rr.fallback();
              const f = path.join(process.env.CLIENTES_DIST, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
              if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return rr.fallback();
              const tipo = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' }[path.extname(f)];
              await rr.fulfill({ status: 200, contentType: tipo || 'application/octet-stream', body: fs.readFileSync(f) });
            });
          await s.goto(site.url, { waitUntil: 'load' });
          await s.waitForFunction(() => window.CicluzCompras && window.CicluzComprasDados && window.CicluzComprasClientes);
          // O documento do aparelho só nos estados locais (no do servidor ficaria "só neste aparelho" na explicação).
          if (!e.servidor) await s.evaluate((lista) => window.CicluzComprasDados.transacao((d) => { d.clientes = lista; }), CLIENTES);
          await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzCompras.abrir('clientes-vnd'); });
          await s.waitForFunction(() => { const v = document.querySelector('.view.show'); return v && v.textContent.includes('Alfa Exemplo'); });
          for (const [tipo, alvo, valor] of e.passos || []) {
            await s.evaluate(([tipo, alvo, valor]) => {
              const v = document.querySelector('.view.show');
              const linha = () => [...v.querySelectorAll('.compras-linha.com-acoes')].find((r) => r.textContent.includes(alvo));
              const raiz = document.querySelector('dialog[open]') || v;
              if (tipo === 'linha') linha().click();
              else if (tipo === 'duas') { linha().click(); linha().click(); }
              else if (tipo === 'externo') window.CicluzComprasClientes.abrirExterno(window.CicluzComprasClientes.MODELOS_LINK.find((m) => m.id === alvo).modelo);
              else if (tipo === 'gaveta') linha().querySelector('.account-action-toggle').click();
              else if (tipo === 'escrever') { const i = raiz.querySelector('[aria-label="' + alvo + '"]'); i.value = valor; i.dispatchEvent(new Event('input', { bubbles: true })); }
              else if (tipo === 'tipo') [...raiz.querySelectorAll('.compras-tipo-cab')].find((b) => b.textContent.includes(alvo)).click();
              else {
                const b = [...raiz.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === alvo || x.textContent.trim() === alvo);
                if (!b) throw new Error('botão não achado: ' + alvo);
                b.click();
              }
            }, [tipo, alvo, valor]);
            await s.waitForTimeout(tipo === 'linha' ? 600 : 300);
          }
          if (e.janela) await s.locator('dialog[open]').last().waitFor();
          await s.evaluate(() => { document.activeElement?.blur?.(); });
          await s.waitForTimeout(400);
          const base = path.join(pasta, `${e.nome}-${largura}-${tema}`);
          await s.screenshot({ path: base + '.png', animations: 'disabled', caret: 'hide' });
          const html = await s.evaluate(() => {
            const limpa = (n) => (n ? n.outerHTML : '');
            return limpa(document.querySelector('.view.show')) + '\n<!-- janela -->\n' + [...document.querySelectorAll('dialog[open]')].map(limpa).join('\n');
          });
          fs.writeFileSync(base + '.html', html.replace(/ stroke-dashoffset="[^"]*"/g, ''));
          await ctx.close();
        }
        console.log(`${tema} ${largura}px: pronto`);
      }
    }
  } finally {
    await navegador.close();
    site.servidor.close();
  }
  if (erros.length) { console.error('Erros de JavaScript:\n' + erros.join('\n')); process.exit(1); }
}

/** Põe os atributos de cada tag em ordem alfabética (o React grava alguns atributos em outra ordem; a ordem não muda CSS nem comportamento). */
function ordenarAtributos(html) {
  return html.replace(/<([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)+)\s*(\/?)>/g, (_, tag, attrs, fecha) => {
    const lista = attrs.match(/[^\s=>]+(?:="[^"]*")?/g) || [];
    return `<${tag} ${lista.sort().join(' ')}${fecha}>`;
  });
}

async function compararPar(pagina, a, b) {
  return pagina.evaluate(async ([a, b, limite]) => {
    const img = (src) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = 'data:image/png;base64,' + src; });
    const [ia, ib] = [await img(a), await img(b)];
    const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
    const dados = (i) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const [da, db] = [dados(ia), dados(ib)];
    const c = new OffscreenCanvas(w, h), x = c.getContext('2d'), out = x.createImageData(w, h);
    let dif = 0, visivel = 0, maior = 0;
    for (let p = 0; p < da.length; p += 4) {
      const delta = Math.max(Math.abs(da[p] - db[p]), Math.abs(da[p + 1] - db[p + 1]), Math.abs(da[p + 2] - db[p + 2]), Math.abs(da[p + 3] - db[p + 3]));
      if (delta) dif++;
      if (delta > limite) visivel++;
      if (delta > maior) maior = delta;
      out.data[p] = delta ? 255 : 235; out.data[p + 1] = delta ? 0 : 235; out.data[p + 2] = delta ? 0 : 235; out.data[p + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    const jpg = async (i) => { const k = new OffscreenCanvas(i.width, i.height); k.getContext('2d').drawImage(i, 0, 0); return [...new Uint8Array(await (await k.convertToBlob({ type: 'image/jpeg', quality: 0.82 })).arrayBuffer())]; };
    const difPng = dif ? [...new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())] : null;
    return { dif, visivel, maior, total: w * h, tamanhoIgual: ia.width === ib.width && ia.height === ib.height, ja: await jpg(ia), jb: await jpg(ib), difPng };
  }, [a, b, LIMITE]);
}

async function comparar(antes, depois, saida) {
  fs.mkdirSync(saida, { recursive: true });
  const navegador = await abrirNavegador();
  const pagina = await navegador.newPage();
  const linhas = [];
  try {
    for (const arquivo of fs.readdirSync(antes).filter((a) => a.endsWith('.png')).sort()) {
      const nome = arquivo.replace(/\.png$/, '');
      const bArq = path.join(depois, arquivo);
      if (!fs.existsSync(bArq)) { linhas.push({ nome, falta: true }); console.log(`FALTA     ${nome}`); continue; }
      const r = await compararPar(pagina, fs.readFileSync(path.join(antes, arquivo)).toString('base64'), fs.readFileSync(bArq).toString('base64'));
      fs.writeFileSync(path.join(saida, nome + '-antigo.jpg'), Buffer.from(r.ja));
      fs.writeFileSync(path.join(saida, nome + '-novo.jpg'), Buffer.from(r.jb));
      if (r.difPng) fs.writeFileSync(path.join(saida, nome + '-diferenca.png'), Buffer.from(r.difPng));
      const ler = (p) => (fs.existsSync(p) ? ordenarAtributos(fs.readFileSync(p, 'utf8')) : null);
      const htmlIgual = ler(path.join(antes, nome + '.html')) === ler(path.join(depois, nome + '.html'));
      const igual = r.tamanhoIgual && !r.visivel;
      linhas.push({ nome, ...r, htmlIgual, igual });
      console.log(`${igual ? 'igual    ' : 'DIFERENTE'} ${nome}: ${r.visivel} visíveis · ${r.dif} com qualquer diferença (maior ${r.maior}/255) de ${r.total}${r.tamanhoIgual ? '' : ' · TAMANHO DIFERENTE'} · HTML ${htmlIgual ? 'igual' : 'diferente'}`);
    }
  } finally {
    await navegador.close();
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fig = (rotulo, src) => `<figure><figcaption>${rotulo}</figcaption><a href="${esc(src)}"><img loading="lazy" src="${esc(src)}" alt="${rotulo}: ${esc(src)}"></a></figure>`;
  const cartoes = linhas.map((l) => (l.falta ? `<section><h2>${esc(l.nome)}</h2><p class="ruim">Falta o print novo.</p></section>` : `
<section id="${esc(l.nome)}"><h2>${esc(l.nome)} <span class="${l.igual ? 'bom' : 'ruim'}">${l.igual ? 'idêntico' : 'DIFERENTE'}</span></h2>
<p>${l.visivel} pixels com diferença visível · ${l.dif} com qualquer diferença (maior ${l.maior} de 255) em ${l.total.toLocaleString('pt-BR')}${l.tamanhoIgual ? '' : ' · tamanho diferente'} · HTML ${l.htmlIgual ? 'idêntico' : 'diferente'}</p>
<div class="par">${fig('Antes (JavaScript)', l.nome + '-antigo.jpg')}${fig('Depois (React)', l.nome + '-novo.jpg')}${l.dif ? fig('Onde mudou algum pixel (vermelho)', l.nome + '-diferenca.png') : ''}</div></section>`)).join('\n');
  const iguais = linhas.filter((l) => l.igual).length;
  fs.writeFileSync(path.join(saida, 'index.html'), `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VND - Clientes em React: antes × depois</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f4f4f5;color:#18181b}h1{margin:0 0 4px}section{background:#fff;border-radius:12px;padding:16px;margin:16px 0}h2{font-size:16px;margin:0;display:flex;gap:12px;flex-wrap:wrap}p{margin:4px 0 12px}.bom{color:#15803d}.ruim{color:#b91c1c}.par{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;align-items:start}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}img{width:100%;border:1px solid #d4d4d8;border-radius:6px}</style>
<h1>VND - Clientes em React: antes × depois</h1>
<p><b>${iguais} de ${linhas.length}</b> prints idênticos (320/390/1024, claro e escuro): nenhum pixel com diferença visível (acima de ${LIMITE}/255).</p>
${cartoes}</html>`);
  console.log(`\n${iguais} de ${linhas.length} idênticos. Página: ${path.join(saida, 'index.html')}`);
  process.exit(iguais === linhas.length ? 0 : 1);
}

const args = process.argv.slice(2);
if (args[0] === '--comparar') await comparar(args[1], args[2], args[3] || path.join(args[2], 'comparacao'));
else if (args[0]) await fotografar(args[0]);
else { console.error('Uso: node tests/clientes-prints.mjs <pasta> | --comparar <antes> <depois> [<saida>]'); process.exit(2); }
