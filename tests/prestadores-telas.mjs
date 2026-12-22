// DES - Prestadores de Serviços: o cadastro das clínicas e dos endereços, a edição na janela, desativar e reativar, o que não deixa
// salvar, o prestador semeado na primeira abertura, a chave antiga dos exames e o documento ilegível. O documento
// (cicluz-prestadores-v1) mora no aparelho e é sincronizado. Dados fictícios.
// Uso: node tests/prestadores-telas.mjs [arquivo.json]  (com o arquivo, grava o documento final, para comparar duas versões da tela)
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const KEY = 'cicluz-prestadores-v1';
const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
async function abrirSite(doc, largura = 1024) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 1400 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript(([s, d, KEY]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (sessionStorage.getItem('semeado')) return;
    sessionStorage.setItem('semeado', '1');
    if (d) localStorage.setItem(KEY, d);
  }, [JSON.stringify(SESSAO_LOCAL), doc, KEY]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000);
  await p.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.route(/\/api\//, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"title":"Não fingida","status":404}' }));
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.showPrestadores && window.CicluzProviders && window.showExamTypes);
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showPrestadores(); });
  await p.waitForSelector('#prestadores-view.show form.uniforms-form');
  return { ctx, p };
}
const documento = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const V = '#prestadores-view';
const erro = (p) => p.locator(`${V} form.uniforms-form [role=alert]`).innerText();
const aviso = (p) => p.locator(`${V} form.uniforms-form [role=status]`).innerText();
const linhas = (p) => p.locator(`${V} tbody tr`).evaluateAll((l) => l.map((t) => [...t.children].slice(0, 5).map((c) => c.textContent).join(' | ')));
const campo = (p, nome) => p.locator(`${V} form.uniforms-form`).getByLabel(nome, { exact: true });
const botao = (p, nome) => p.locator(V).getByRole('button', { name: nome, exact: true });

try {
  // ---------- Primeira abertura ----------
  {
    const { ctx, p } = await abrirSite(null);
    const d = await documento(p);
    ok(d.seeded === true && d.providers.length === 1 && d.providers[0].name === 'AcessaMed+ Trabalho', 'a primeira abertura grava o prestador que a tela de exames já usava');
    ok(d.providers[0].addresses.map((a) => a.legacyKey).join() === 'CENTRO,BENFICA' && d.providers[0].addresses.every((a) => a.id && a.active), 'com as duas unidades e as chaves antigas');
    const velha = await p.evaluate(() => { const r = window.CicluzProviders.resolve('BENFICA'); return r && r.provider.name + ' / ' + r.address.label; });
    ok(velha === 'AcessaMed+ Trabalho / Benfica', 'o exame antigo acha o endereço pela chave antiga');
    const nova = await p.evaluate(() => { const x = window.CicluzProviders.list()[0]; const r = window.CicluzProviders.resolve(x.id + '|' + x.addresses[0].id); return [r?.address.label, window.CicluzProviders.resolve(x.id + '|nada'), window.CicluzProviders.resolve('NADA'), window.CicluzProviders.resolve(''), window.CicluzProviders.byId('nada')]; });
    ok(JSON.stringify(nova) === '["Centro",null,null,null,null]', 'e o exame novo, por prestador e endereço; chave que não existe não acha nada');

    // ---------- O que não deixa salvar ----------
    ok((await p.locator('#crumb').innerText()).includes('DES - Prestadores de Serviços') && (await p.locator('#title').innerText()) === 'DES - Prestadores de Serviços', 'o topo mostra a tela e o caminho');
    await botao(p, 'Salvar prestador').click();
    ok((await erro(p)) === 'Informe o nome do prestador. Cadastre ao menos um endereço.', 'vazio: pede o nome e um endereço');
    await campo(p, 'Nome do prestador').fill('acessamed+ trabalho');
    await campo(p, 'Unidade 1').fill('Sede');
    await campo(p, 'Telefone').fill('3299');
    await campo(p, 'Celular').fill('32');
    await botao(p, 'Salvar prestador').click();
    ok((await erro(p)) === 'Cada endereço precisa de unidade, endereço completo e cidade. Já existe um prestador com este nome e tipo de serviço. Telefone inválido. Use DDD + número. Celular inválido. Use DDD + número.', 'endereço incompleto, nome repetido e telefones errados aparecem juntos');
    ok((await documento(p)).providers.length === 1, 'e nada é gravado');

    // ---------- Endereços do formulário ----------
    await botao(p, 'Adicionar endereço').click();
    await botao(p, 'Adicionar endereço').click();
    ok((await p.locator(`${V} .prestadores-addr`).count()) === 3 && (await campo(p, 'Unidade 1').inputValue()) === 'Sede', 'acrescentar endereço mantém o que já foi digitado');
    await campo(p, 'Unidade 3').fill('Terceira');
    await botao(p, 'Remover endereço 2 ainda não salvo').click();
    ok((await p.locator(`${V} .prestadores-addr`).count()) === 2 && (await campo(p, 'Unidade 2').inputValue()) === 'Terceira', 'remover tira só o endereço escolhido');
    await botao(p, 'Cancelar').click();
    ok((await aviso(p)) === 'Edição descartada.' && (await campo(p, 'Nome do prestador').inputValue()) === '' && (await p.locator(`${V} .prestadores-addr`).count()) === 1 && (await campo(p, 'Unidade 1').inputValue()) === '', 'Cancelar limpa o formulário');

    // ---------- Cadastro ----------
    await campo(p, 'Nome do prestador').fill('Clínica Teste');
    await campo(p, 'Tipo de serviço').selectOption('Segurança do Trabalho');
    await campo(p, 'Telefone').pressSequentially('3233334444');
    ok((await campo(p, 'Telefone').inputValue()) === '(32) 3333-4444', 'o telefone ganha a máscara enquanto se digita');
    await campo(p, 'Celular').pressSequentially('32999990001');
    await campo(p, 'Site').fill('www.clinicateste.com.br');
    await campo(p, 'Horário de atendimento').fill('Das 8h às 17h');
    await campo(p, 'Observações e condições').fill('Boleto em dez dias.');
    await campo(p, 'Unidade 1').fill('Matriz');
    await campo(p, 'Endereço 1').fill('Rua Um, 10');
    await campo(p, 'Cidade 1').fill('Juiz de Fora — MG');
    await botao(p, 'Adicionar endereço').click();
    await botao(p, 'Salvar prestador').click();
    ok((await aviso(p)) === 'Prestador cadastrado: Clínica Teste.' && (await erro(p)) === '', 'cadastra e avisa; o endereço em branco fica de fora');
    let doc = await documento(p);
    const c = doc.providers[1];
    ok(c.name === 'Clínica Teste' && c.service === 'Segurança do Trabalho' && c.mobile === '(32) 99999-0001' && c.addresses.length === 1 && c.addresses[0].legacyKey === '' && c.active && c.history.length === 0, 'grava os campos como foram digitados');
    ok((await campo(p, 'Nome do prestador').inputValue()) === '', 'o formulário volta vazio');
    ok((await linhas(p))[1] === 'Clínica Teste | Segurança do Trabalho | (32) 3333-4444 | Matriz — Rua Um, 10, Juiz de Fora — MG | Ativo', 'e a lista mostra o novo, em ordem alfabética');

    // ---------- Edição na janela ----------
    await botao(p, 'Editar prestador Clínica Teste').click();
    ok((await p.locator('dialog[open] h2').innerText()) === 'Editar prestador: Clínica Teste' && (await p.locator('dialog[open] form h3').innerText()) === 'Editar prestador: Clínica Teste', 'editar abre a janela com o nome');
    ok((await campo(p, 'Cidade 1').inputValue()) === 'Juiz de Fora — MG' && (await p.locator('dialog[open]').getByRole('button', { name: /^Remover endereço/ }).count()) === 0, 'endereço salvo não pode ser removido, só desativado');
    await campo(p, 'Site').fill('descartar');
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog[open]', { state: 'detached' });
    ok((await campo(p, 'Site').inputValue()) === '' && (await documento(p)).providers[1].site === 'www.clinicateste.com.br', 'fechar com Esc descarta e devolve o formulário vazio à tela');
    // A sincronização tira o prestador do documento com a janela aberta: salvar não pode criar outro no lugar.
    await botao(p, 'Editar prestador Clínica Teste').click();
    const inteiro = await p.evaluate((k) => { const s = localStorage.getItem(k), d = JSON.parse(s); d.providers.length = 1; localStorage.setItem(k, JSON.stringify(d)); return s; }, KEY);
    await botao(p, 'Salvar alterações').click();
    ok((await erro(p)) === 'Não foi possível salvar neste navegador.' && (await documento(p)).providers.length === 1, 'prestador que sumiu durante a edição: avisa e não cria outro');
    await p.evaluate(([k, s]) => { localStorage.setItem(k, s); window.CicluzProviders.list(); }, [KEY, inteiro]);
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog[open]', { state: 'detached' });
    await p.evaluate(() => window.showPrestadores());
    await botao(p, 'Editar prestador Clínica Teste').click();
    await campo(p, 'Telefone').fill('');
    await botao(p, 'Adicionar endereço').click();
    await campo(p, 'Unidade 2').fill('Filial');
    await campo(p, 'Endereço 2').fill('Rua Dois, 20');
    await campo(p, 'Cidade 2').fill('Matias Barbosa — MG');
    await campo(p, 'Situação do endereço 1').selectOption('0');
    await botao(p, 'Salvar alterações').click();
    await p.waitForSelector('dialog[open]', { state: 'detached' });
    ok((await aviso(p)) === 'Prestador atualizado: Clínica Teste.', 'salvar fecha a janela e avisa');
    doc = await documento(p);
    const e = doc.providers[1];
    ok(e.addresses[0].id === c.addresses[0].id && e.addresses[0].active === false && e.addresses[1].active === true && e.id === c.id && e.updatedAt, 'mantém o endereço antigo (desativado) e acrescenta o novo');
    ok(e.history.length === 1 && e.history[0].before.phone === '(32) 3333-4444' && e.history[0].before.addresses.length === 1, 'guarda no histórico como era antes');
    ok((await linhas(p))[1] === 'Clínica Teste | Segurança do Trabalho | (32) 99999-0001 | Filial — Rua Dois, 20, Matias Barbosa — MG | Ativo', 'a lista mostra só o endereço ativo e, sem telefone, o celular');

    // ---------- Desativar e reativar ----------
    await botao(p, 'Desativar prestador AcessaMed+ Trabalho').click();
    ok((await p.locator('dialog[open] h2').innerText()) === 'Desativar prestador?' && (await p.locator('dialog[open] .uniforms-confirm-text').innerText()).startsWith('"AcessaMed+ Trabalho" deixa de aparecer'), 'desativar pede confirmação e explica');
    await p.locator('dialog[open]').getByRole('button', { name: 'Cancelar' }).click();
    ok((await documento(p)).providers[0].active === true, 'cancelar não muda nada');
    await botao(p, 'Desativar prestador AcessaMed+ Trabalho').click();
    await p.locator('dialog[open]').getByRole('button', { name: 'Desativar', exact: true }).click();
    await p.waitForSelector('dialog[open]', { state: 'detached' });
    doc = await documento(p);
    ok(doc.providers[0].active === false && doc.providers[0].history[0].before.active === true && (await p.locator(`${V} tbody tr`).last().getAttribute('class')) === 'is-cancelled', 'desativado, vai para o fim da lista e nada é apagado');
    ok(await p.evaluate(() => { const P = window.CicluzProviders; return P.list().length === 1 && P.list({ activeOnly: false }).length === 2 && P.list({ service: 'Medicina do Trabalho' }).length === 0 && !!P.resolve('CENTRO'); }), 'sai dos agendamentos novos, e o exame antigo continua achando');
    await botao(p, 'Reativar prestador AcessaMed+ Trabalho').click();
    ok((await documento(p)).providers[0].active === true && !(await p.locator('dialog[open]').count()), 'reativar é direto');

    // ---------- Sair e voltar ----------
    await campo(p, 'Nome do prestador').fill('Rascunho');
    await p.evaluate(() => window.showExamTypes());
    await p.evaluate(() => window.showPrestadores());
    ok((await campo(p, 'Nome do prestador').inputValue()) === '' && (await linhas(p)).length === 2, 'abrir de novo começa com o formulário limpo e a lista de agora');
    if (process.argv[2]) {
      const ids = new Map();
      const texto = JSON.stringify(await documento(p), (k, v) => (k === 'id' ? (ids.has(v) || ids.set(v, 'id' + (ids.size + 1)), ids.get(v)) : v), 1);
      fs.writeFileSync(process.argv[2], texto);
    }
    await ctx.close();
  }

  // ---------- Documento ilegível, lista vazia e celular ----------
  {
    const { ctx, p } = await abrirSite('{"version":9}');
    ok((await p.locator(`${V} .people-alert`).innerText()).startsWith('Não foi possível ler os prestadores salvos'), 'documento ilegível: avisa');
    await campo(p, 'Nome do prestador').fill('Clínica Teste');
    await campo(p, 'Unidade 1').fill('A'); await campo(p, 'Endereço 1').fill('B'); await campo(p, 'Cidade 1').fill('C');
    await botao(p, 'Salvar prestador').click();
    ok((await erro(p)) === 'Não foi possível salvar neste navegador.' && (await p.evaluate((k) => localStorage.getItem(k), KEY)) === '{"version":9}', 'e nada é gravado por cima');
    await ctx.close();
  }
  {
    const { ctx, p } = await abrirSite(JSON.stringify({ version: 1, seeded: true, providers: [] }), 390);
    ok((await p.locator(V).innerText()).includes('Nenhum prestador cadastrado.'), 'sem prestador, a lista diz que está vazia (e não semeia de novo)');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no celular, nada passa da largura da tela');
    await ctx.close();
  }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
