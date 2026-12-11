// Plano de Cargos (DP item 3.8) no cartão DES - Plano de Cargos (React: servidor/telas-site). A API é FINGIDA, com o contrato de
// servidor/api/src/dp/plano-cargos.controller.ts (regras, permissões e banco: servidor/tests/integracao/dp-plano-cargos.test.ts).
// Confere: o cartão no menu; nasce vazio; montar a carreira (faixa em centavos inteiros, regra do 2º degrau) com a recusa da tela; o
// salário de hoje só para leitura e o aviso de fora da faixa; quem pode subir (só sugestão) e o botão que abre o Cadastro Simples; editar
// com a versão e desativar; sem permissão de trocar posto; sem acesso; 390/768/1024/1440 px, tema escuro, sem rolagem para o lado e sem
// erro de JavaScript. Dados fictícios. Uso: node tests/plano-cargos-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const cargos = [
  { id: 'cg-1', nome: 'Padeiro I', salarioCentavos: 210000, salarioDesde: '2026-01-01' },
  { id: 'cg-2', nome: 'Padeiro II', salarioCentavos: 250050, salarioDesde: '2026-01-01' },
  { id: 'cg-3', nome: 'Padeiro III', salarioCentavos: null, salarioDesde: null },
];
const treinamentos = [{ id: 't1', titulo: 'Forno e fermentação' }];

let carreiras = [];
let modo = 'edita'; // 'edita' | 'sem-posto' | 'sem-acesso'
const pedidos = [];
const erro = (status, code, title) => [status, { title, status, code }];
const fora = (s, min, max) => (s === null ? null : min !== null && s < min ? 'abaixo' : max !== null && s > max ? 'acima' : null);
const linha = (c) => ({
  ...c,
  degraus: c.degraus.map((d, i) => {
    const g = cargos.find((x) => x.id === d.cargoId);
    return { ...d, ordem: i + 1, cargoNome: g.nome, salarioCentavos: g.salarioCentavos, salarioDesde: g.salarioDesde,
      foraDaFaixa: fora(g.salarioCentavos, d.faixaMinimaCentavos, d.faixaMaximaCentavos), pessoas: i === 0 ? 2 : 0 };
  }),
});
const plano = () => {
  const ativa = carreiras.find((c) => c.ativo);
  const sugestao = (id, nome, desde, meses, faltam) => ({ colaboradorId: id, nome, carreiraId: ativa.id, carreiraNome: ativa.nome,
    deCargoNome: 'Padeiro I', paraOrdem: 2, paraCargoNome: 'Padeiro II', desde, meses, faltam, avisoVaga: null });
  return {
    carreiras: carreiras.map(linha), cargos, treinamentos, hoje: HOJE, podeTrocarPosto: modo === 'edita',
    progressao: ativa ? [sugestao('col-ana', 'Ana Teste', '2020-01-01', 83, []),
      sugestao('col-bia', 'Bia Teste', HOJE, 0, ['Faltam 12 meses no degrau.', 'Falta o treinamento “Forno e fermentação”.'])] : [],
  };
};

function atender(metodo, url, corpo) {
  const caminho = url.pathname;
  if (caminho === '/api/dp/colaboradores' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores: [] } }];
  if (!caminho.startsWith('/api/dp/plano-cargos')) return erro(404, 'NOT_FOUND', 'Rota não fingida.');
  if (modo === 'sem-acesso') return erro(403, 'PLANO_CARGOS_SEM_ACESSO', 'O plano de cargos mostra salário: é de quem edita cargos e salários do DP.');
  if (metodo === 'GET') return [200, { ok: true, data: plano() }];
  pedidos.push({ metodo, caminho, corpo });
  if (caminho === '/api/dp/plano-cargos') {
    const nova = { ...corpo, id: 'c' + (carreiras.length + 1), versao: 1, atualizadoEm: new Date().toISOString() };
    carreiras.push(nova);
    return [201, { ok: true, data: { ...plano(), id: nova.id } }];
  }
  const c = carreiras.find((x) => x.id === decodeURIComponent(caminho.split('/').at(-1)));
  if (!c) return erro(404, 'PLANO_CARGOS_NAO_ENCONTRADA', 'Carreira não encontrada.');
  if (c.versao !== corpo.versao) return erro(409, 'PLANO_CARGOS_VERSAO', 'Outro aparelho mudou esta carreira agora.');
  Object.assign(c, { ...corpo, versao: c.versao + 1 });
  return [200, { ok: true, data: { ...plano(), id: c.id } }];
}

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message + (process.env.PILHA ? ' @ ' + e.stack : '')));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }) }));
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/(colaboradores|plano-cargos)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && typeof window.showPlanoCargos === 'function');

  ok(await s.evaluate(() => /\['DES - Plano de Cargos','Carreiras, faixas e quem pode subir','plano-cargos'\]/.test(document.documentElement.innerHTML)
    && /target==='plano-cargos'\)\{showPlanoCargos\(\)\}/.test(document.documentElement.innerHTML)), 'cartão DES - Plano de Cargos no menu, ligado a showPlanoCargos');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showPlanoCargos(); });
  const tela = s.locator('#plano-cargos-view');
  await tela.getByText('Nenhuma carreira cadastrada.', { exact: false }).waitFor();
  ok(true, 'nasce vazio: "Nenhuma carreira cadastrada."');
  ok(await tela.getByText('Ninguém está num degrau com próximo degrau', { exact: false }).isVisible(), 'quem pode subir vazio');

  // Nova carreira: a tela recusa valor inválido antes de ir ao servidor.
  await tela.getByRole('button', { name: 'Nova carreira', exact: true }).click();
  let dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Nova carreira' }).waitFor();
  await dlg.getByRole('textbox', { name: 'Nome da carreira' }).fill('Padeiro');
  await dlg.getByRole('combobox', { name: 'Cargo do 1º degrau' }).selectOption({ label: 'Padeiro I' });
  ok(/Salário de hoje: R\$\s?2\.100,00 \(desde 01\/01\/2026\)/.test(await dlg.innerText()), 'mostra o salário de hoje do cargo, só para leitura');
  ok((await dlg.getByRole('textbox', { name: 'Meses mínimos para chegar ao 1º degrau' }).count()) === 0, 'a entrada não tem regra para subir');
  await dlg.getByRole('textbox', { name: 'Faixa mínima do 1º degrau' }).fill('2.000,999');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await dlg.getByText('1º degrau: faixa mínima inválida', { exact: false }).waitFor();
  ok(pedidos.length === 0, 'faixa com três casas: recusa na tela, nada vai ao servidor');
  await dlg.getByRole('textbox', { name: 'Faixa mínima do 1º degrau' }).fill('2.000,00');
  await dlg.getByRole('textbox', { name: 'Faixa máxima do 1º degrau' }).fill('2.300,00');
  await dlg.getByRole('button', { name: 'Incluir degrau', exact: true }).click();
  ok((await dlg.getByRole('textbox', { name: 'Nome da carreira' }).inputValue()) === 'Padeiro', 'incluir degrau não apaga o que já foi escrito');
  await dlg.getByRole('combobox', { name: 'Cargo do 2º degrau' }).selectOption({ label: 'Padeiro II' });
  await dlg.getByRole('textbox', { name: 'Faixa máxima do 2º degrau' }).fill('2.400,00');
  await dlg.getByRole('textbox', { name: 'Meses mínimos para chegar ao 2º degrau' }).fill('12');
  await dlg.getByRole('textbox', { name: 'Nota mínima para chegar ao 2º degrau' }).fill('70');
  await dlg.getByRole('checkbox', { name: 'Forno e fermentação' }).check();
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  await tela.getByText('Carreira Padeiro salva. Nenhum salário foi alterado.').waitFor();
  const criado = pedidos.at(-1);
  ok(criado.metodo === 'POST' && criado.caminho === '/api/dp/plano-cargos' && criado.corpo.versao === null
    && JSON.stringify(criado.corpo.degraus) === JSON.stringify([
      { cargoId: 'cg-1', faixaMinimaCentavos: 200000, faixaMaximaCentavos: 230000, mesesMinimos: null, treinamentosExigidos: [], notaMinima: null },
      { cargoId: 'cg-2', faixaMinimaCentavos: null, faixaMaximaCentavos: 240000, mesesMinimos: 12, treinamentosExigidos: ['t1'], notaMinima: 70 },
    ]), 'POST com a faixa em centavos inteiros e a regra do 2º degrau: ' + JSON.stringify(criado.corpo.degraus).slice(0, 200));
  ok(pedidos.every((p) => !/salari|documentos/.test(p.caminho)), 'nenhuma gravação de salário');

  const tabela = tela.getByRole('region', { name: 'Carreira Padeiro' });
  // Os degraus em escada (10/12/2026): um item numerado por degrau, na ordem, com salário, faixa, regra e quem está.
  const degraus = tabela.getByRole('list', { name: 'Degraus da carreira Padeiro' }).getByRole('listitem');
  ok((await degraus.count()) === 2, 'escada com os 2 degraus');
  const d1 = await degraus.nth(0).innerText();
  const d2 = await degraus.nth(1).innerText();
  ok(/Padeiro I/.test(d1) && /2\.100,00/.test(d1) && /2\.000,00/.test(d1) && !/fora|abaixo|acima/i.test(d1), '1º degrau: salário dentro da faixa, sem aviso');
  ok(/Padeiro II/.test(d2) && /Salário acima da faixa/.test(d2) && /12 meses/.test(d2), '2º degrau: aviso "acima da faixa" e a regra: ' + d2.replace(/\s+/g, ' '));

  // Quem pode subir: só sugestão; o botão abre o Cadastro Simples da pessoa (troca de posto de sempre).
  const ana = tela.getByRole('row', { name: /Ana Teste/ });
  const bia = tela.getByRole('row', { name: /Bia Teste/ });
  ok(/Cumpre a regra/.test(await ana.innerText()) && /Ainda não/.test(await bia.innerText()) && /Forno e fermentação/.test(await bia.innerText()), 'Ana cumpre; Bia ainda não, com o que falta');
  ok((await bia.getByRole('button').count()) === 0, 'quem ainda não cumpre não tem botão');
  await s.evaluate(() => { window.CicluzSimpleForm = { edit: (id) => { window.__abriuCadastro = id; } }; });
  await ana.getByRole('button', { name: 'Trocar o posto de Ana Teste' }).click();
  ok((await s.evaluate(() => window.__abriuCadastro)) === 'col-ana', 'o botão abre o Cadastro Simples de Ana');
  ok(/Cadastro Simples de Ana Teste.*Padeiro II.*ConPlus/.test(await tela.getByRole('status').filter({ hasText: 'Cadastro Simples' }).innerText()), 'lembra de escolher o posto e avisar a ConPlus');
  ok(pedidos.length === 1, 'sugerir não grava nada');

  if (process.env.FOTO) await s.screenshot({ path: process.env.FOTO, fullPage: true });

  // Busca (o site recolhe a busca num botão redondo da barra).
  const abrirBusca = tela.getByRole('button', { name: 'Abrir busca: Buscar por pessoa, carreira ou cargo' });
  if (await abrirBusca.count()) await abrirBusca.click();
  await tela.getByLabel('Buscar por pessoa, carreira ou cargo', { exact: true }).fill('zzz');
  await tela.getByText('Nada encontrado nesta busca.').waitFor();
  await tela.getByLabel('Buscar por pessoa, carreira ou cargo', { exact: true }).fill('bia');
  ok(await bia.isVisible() && !(await ana.isVisible()), 'busca por nome');
  await tela.getByLabel('Buscar por pessoa, carreira ou cargo', { exact: true }).fill('');

  // Editar: abre com os valores gravados, desativa com a versão lida.
  await tela.getByRole('button', { name: 'Editar a carreira Padeiro' }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Carreira — Padeiro' }).waitFor();
  ok((await dlg.getByRole('textbox', { name: 'Faixa máxima do 1º degrau' }).inputValue()) === '2.300,00'
    && (await dlg.getByRole('checkbox', { name: 'Forno e fermentação' }).isChecked()), 'editar abre com a faixa e o treinamento gravados');
  await dlg.getByRole('combobox', { name: 'Situação' }).selectOption('inativo');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  await tela.getByText('Carreira Padeiro salva. Nenhum salário foi alterado.').waitFor();
  const editado = pedidos.at(-1);
  ok(editado.metodo === 'PUT' && editado.caminho === '/api/dp/plano-cargos/c1' && editado.corpo.versao === 1 && editado.corpo.ativo === false
    && editado.corpo.degraus[1].faixaMaximaCentavos === 240000, 'PUT com a versão, ativo=false e os mesmos centavos');
  ok(/Desativada/.test(await tabela.innerText()), 'selo "Desativada"');

  // 390/768/1024/1440 e tema escuro: tela e janela sem rolagem para o lado.
  carreiras[0].ativo = true;
  await s.evaluate(() => window.showPlanoCargos());
  await ana.waitFor();
  await s.evaluate(() => document.body.classList.add('dark-theme'));
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px, tema escuro: tela sem rolagem para o lado (${sobra})`);
    await tela.getByRole('button', { name: 'Editar a carreira Padeiro' }).click();
    const j = s.locator('dialog[open]').last();
    await j.getByRole('heading', { name: 'Carreira — Padeiro' }).waitFor();
    const sobraJ = await s.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth); });
    ok(sobraJ <= 0, `${largura}px, tema escuro: janela da carreira sem rolagem para o lado (${sobraJ})`);
    await j.getByRole('button', { name: 'Cancelar', exact: true }).filter({ visible: true }).first().click();
    await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Quem vê salário mas não edita pessoas: vê a sugestão, sem o botão de trocar posto.
  modo = 'sem-posto';
  await s.evaluate(() => window.showPlanoCargos());
  await ana.waitFor();
  ok((await tela.getByRole('button', { name: /Trocar o posto/ }).count()) === 0, 'sem "editar pessoas": sem botão de trocar posto');

  // Sem acesso a salário: a mensagem do servidor, sem tela.
  modo = 'sem-acesso';
  await s.evaluate(() => window.showPlanoCargos());
  await tela.getByRole('alert').filter({ hasText: 'cargos e salários' }).waitFor();
  ok(true, 'sem permissão: mostra o motivo');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
