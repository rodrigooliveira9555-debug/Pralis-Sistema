// EPI com CA (DP bloco 07d; Marco, 08/12/2026: CA vencido só avisa). A API é FINGIDA, com o contrato de servidor/shared/src/dp/uniformes.ts
// (banco em servidor/tests/integracao/dp-uniformes-epi.test.ts). Confere: a categoria EPI existe no cadastro; a peça EPI mostra o CA no
// Controle de estoque (em destaque quando vencido); o "Configurar" da peça EPI pede nº e validade juntos e manda ao servidor; a peça que
// não é EPI não mostra nem manda o CA; a entrega de EPI com CA vencido avisa e salva mesmo assim; o comprovante leva o nº do CA;
// 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/uniformes-epi-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const posto = { postoId: 'p-fax', inicio: '2026-10-01', localNome: 'Padaria', posto: { id: 'p-fax', localId: 's1', cargoId: 'ref:0', cargoNome: 'FAXINEIRO', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 1 } };
const colaboradores = [{
  id: 'c1', nome: 'Ana Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto,
  contato: { cpfMascarado: '•••.982.247-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf: '52998224725', admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
}];
const vazio = { estado: null, destino: null, motivo: null, percentualSugerido: null, valorSugeridoCentavos: null, contestacao: null };
// uni-05 vira EPI no teste, com CA vencido desde 2020; uni-01 continua uniforme comum.
const srv = {
  pecas: [
    { pecaId: 'uni-05', estoqueInicial: 10, custoCentavos: null, vendaCentavos: 3990, caNumero: '41987', caValidade: '2020-01-01', versao: 1 },
    { pecaId: 'uni-01', estoqueInicial: 5, custoCentavos: null, vendaCentavos: 2500, caNumero: null, caValidade: null, versao: 1 },
  ],
  cargos: [],
  movimentos: [],
  compras: [],
};
const pedidos = [];
let proximo = 1;
const estado = () => ({ hoje: HOJE, podeEditar: true, podeAutorizarExcecao: true, ...srv });
function atender(metodo, url, corpo) {
  const p = url.pathname.replace('/api/dp/uniformes', '').split('/').filter(Boolean);
  if (metodo !== 'GET') pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (metodo === 'GET' && !p.length) return [200, { ok: true, data: estado() }];
  if (p[0] === 'pecas' && metodo === 'PUT') {
    const atual = srv.pecas.find((x) => x.pecaId === p[1]);
    Object.assign(atual, { estoqueInicial: corpo.estoqueInicial, custoCentavos: corpo.custoCentavos, vendaCentavos: corpo.vendaCentavos, versao: atual.versao + 1 });
    if ('caNumero' in corpo) Object.assign(atual, { caNumero: corpo.caNumero, caValidade: corpo.caValidade });
    return [200, { ok: true, data: estado() }];
  }
  if (p[0] === 'movimentos' && metodo === 'POST' && p.length === 1) {
    const id = 'm' + proximo++;
    srv.movimentos.push({ id, tipo: corpo.tipo, data: corpo.data, colaboradorId: 'c1', colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: null, situacao: 'ativo', versao: 1, criadoEm: '2026-12-08T10:00:00Z', atualizadoEm: '2026-12-08T10:00:00Z', excecaoMotivo: null, termoAssinadoEm: null, itens: corpo.itens.map((i) => ({ ...vazio, ...i })) });
    return [201, { ok: true, data: { ...estado(), id } }];
  }
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}
const ultimo = (trecho) => [...pedidos].reverse().find((x) => x.caminho.includes(trecho));

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((sessao) => sessionStorage.setItem('cicluz-sync-aba', sessao), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route('**/api/dp/colaboradores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores } }) }));
  await s.route(/\/api\/dp\/uniformes/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzUniformStore?.carregado() && window.CicluzPeople.get().people.some((x) => x.name === 'Ana Teste'));

  // 1. A categoria EPI existe no cadastro; uni-05 vira EPI (como o Rodrigo faria em DES - Tipos de Uniforme)
  const nomes = await s.evaluate(() => {
    const D = window.CicluzUniformData;
    const t = D.base.map((u) => ({ ...u }));
    t.find((u) => u.id === 'uni-05').category = 'EPI';
    localStorage.setItem('cicluz-uniformes-tipos-v1', JSON.stringify({ version: 1, tipos: t }));
    D.recarregar();
    return { categorias: D.categories, epi: t.find((u) => u.id === 'uni-05').name, comum: t.find((u) => u.id === 'uni-01').name };
  });
  ok(nomes.categorias.includes('EPI'), 'a categoria EPI está no cadastro de Tipos de Uniforme');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showUniforms('stock'); });
  const tela = s.locator('#uniforms-view');
  const linhaEpi = tela.locator('tbody tr', { hasText: nomes.epi }).first();
  await linhaEpi.waitFor();

  // 2. Controle de estoque: a linha do CA embaixo da categoria, em destaque quando vencido
  ok(await linhaEpi.locator('.uniformes-epi-ca.tom-atencao', { hasText: 'CA 41987 · vencido em 01/01/2020' }).count() === 1, 'a peça EPI mostra o CA vencido em destaque');
  ok(await tela.locator('tbody tr', { hasText: nomes.comum }).first().locator('.uniformes-epi-ca').count() === 0, 'a peça comum não mostra CA');

  // 3. Configurar a peça EPI: nº e validade juntos
  await linhaEpi.getByRole('button', { name: 'Configurar ' + nomes.epi }).click();
  const dlg = s.locator('dialog[open]').last();
  const numero = dlg.getByLabel('Nº do CA (EPI)');
  // O site troca o campo de data por uma máscara DD/MM/AA (date-fields.js); o valor ISO fica no campo original, escondido.
  const validade = dlg.getByRole('textbox', { name: 'Validade do CA' });
  const validadeIso = dlg.locator('input[data-date-native][aria-label="Validade do CA"]');
  ok(await numero.inputValue() === '41987' && await validadeIso.inputValue() === '2020-01-01', 'o diálogo traz o CA gravado');
  ok(await dlg.getByText('Preencha o nº e a validade do CA juntos, ou deixe os dois vazios.').isVisible(), 'o diálogo avisa antes que nº e validade andam juntos');
  await numero.fill('CA 52.123');
  ok(await numero.inputValue() === '52123', 'o nº do CA aceita só números (' + (await numero.inputValue()) + ')');
  await validade.fill('');
  await validade.dispatchEvent('change');
  const antes = pedidos.length;
  await dlg.locator('button[type=submit]').first().click();
  await dlg.getByText('Informe o nº do CA e a validade juntos, ou deixe os dois vazios.').first().waitFor();
  ok(pedidos.length === antes, 'nº sem validade não sai do aparelho');
  await validade.fill('30/06/30');
  await validade.dispatchEvent('change');
  await dlg.locator('button[type=submit]').first().click();
  await tela.locator('.uniformes-epi-ca', { hasText: 'CA 52123 · válido até 30/06/2030' }).first().waitFor();
  const put = ultimo('/pecas/uni-05')?.corpo;
  ok(put?.caNumero === '52123' && put.caValidade === '2030-06-30', 'o CA vai ao servidor ' + JSON.stringify(put));
  ok(await tela.locator('.uniformes-epi-ca.tom-atencao').count() === 0, 'com o CA válido, a linha sai do destaque');

  // 4. Peça comum: sem campos de CA, e o envio não mexe no CA
  await tela.locator('tbody tr', { hasText: nomes.comum }).first().getByRole('button', { name: 'Configurar ' + nomes.comum }).click();
  const dlg2 = s.locator('dialog[open]').last();
  ok(await dlg2.getByLabel('Nº do CA (EPI)').count() === 0, 'a peça comum não pede CA');
  await dlg2.locator('button[type=submit]').first().click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  const put2 = ultimo('/pecas/uni-01')?.corpo;
  ok(put2 && !('caNumero' in put2) && !('caValidade' in put2), 'e não manda os campos do CA (o servidor mantém o gravado)');

  // 5. Entrega de EPI com CA vencido: avisa e salva
  srv.pecas[0].caValidade = '2020-01-01';
  srv.pecas[0].caNumero = '41987';
  await s.evaluate(() => window.showUniforms('launch'));
  await tela.locator('.shortcut-circle[aria-label="Novo lançamento"]').first().waitFor({ state: 'attached' });
  await s.evaluate(() => document.querySelector('#uniforms-view .shortcut-circle[aria-label="Novo lançamento"]')?.click());
  const j = s.locator('dialog[open]').last();
  await j.getByLabel('Colaborador', { exact: true }).selectOption('c1');
  await j.getByLabel('Tipo', { exact: true }).selectOption('ENTREGUE');
  // Desde 16/12/2026 o lançamento vai em etapas: a peça e o aviso do CA ficam na 2ª (Peças); a data, na 1ª.
  const avancar = () => j.getByRole('button', { name: 'Avançar', exact: true }).click();
  const voltar = () => j.locator('.compras-etapas-nav').getByRole('button', { name: 'Voltar', exact: true }).click();
  await avancar();
  await j.getByLabel('Selecionar ' + nomes.epi).check();
  const aviso = j.locator('.uniformes-epi-avisos.tom-atencao');
  await aviso.waitFor();
  ok(/o CA 41987 venceu em 01\/01\/2020\. A entrega não é bloqueada/.test(await aviso.innerText()), 'a entrega de EPI com CA vencido avisa');
  ok(await j.locator('.uniformes-epi-avisos-lugar[role=status] .uniformes-epi-avisos').count() === 1, 'o aviso fica numa região viva fixa (o leitor de tela anuncia a troca)');
  const data = j.getByRole('textbox', { name: 'Data', exact: true });
  await voltar();
  const dataHoje = await data.inputValue();
  await data.fill('31/12/19');
  await data.dispatchEvent('change');
  ok(/vence em 01\/01\/2020/.test(await aviso.textContent()), 'mudar a data refaz o aviso (na véspera: "vence em")');
  await data.fill(dataHoje);
  await data.dispatchEvent('change');
  await avancar();
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await j.evaluate((d) => d.scrollWidth - d.clientWidth);
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0 && pagina <= 0, `${largura}px: a janela da entrega sem rolagem para o lado (${sobra}/${pagina})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });
  await avancar();
  await j.locator('button[type=submit]').first().click();
  await tela.getByText(/Lançamento salvo: ENTREGUE/).first().waitFor();
  ok(ultimo('/movimentos')?.corpo.tipo === 'entregue', 'com o CA vencido, a entrega foi salva (só avisa)');

  // 6. O comprovante (termo da entrega) leva o nº do CA embaixo da peça EPI
  const linhas = await s.evaluate(() => { const st = window.CicluzUniformStore.get(); return window.CicluzUniformReceipt.lines(st.movements.find((x) => x.id === 'm1')).join('\n'); });
  ok(/CAMISA M — 1 un\..*\n◦ EPI · CA nº 41987 \(cadastro atual da peça\)/.test(linhas), 'o comprovante tem o nº do CA e diz que é o do cadastro atual');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
