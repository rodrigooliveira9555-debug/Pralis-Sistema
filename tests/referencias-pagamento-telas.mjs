// DES - Referências de Pagamento: cadastrar o valor de um setor, a vigência (vigente, programada, substituída), cancelar com confirmação,
// o documento ilegível e o que o Período de Teste lê (window.CicluzPaymentRefs.current). Mora no aparelho (cicluz-referencias-pagamento-v1).
// Dados fictícios. Uso: node tests/referencias-pagamento-telas.mjs [pasta]  (com a pasta, guarda retratos para comparar duas versões)
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';
import { abrirSite, contador, guardar, retratista, sobra } from './tela-do-site.mjs';

const PASTA = process.argv[2];
const KEY = 'cicluz-referencias-pagamento-v1';
const t = contador(), ok = t.ok.bind(t), retrato = retratista(PASTA), erros = [];
const navegador = await abrirNavegador();
const site = await iniciar();
const abrir = (doc) => abrirSite({
  navegador, url: site.url, erros, docs: doc ? { [KEY]: doc } : {}, globais: ['showPaymentRefs', 'CicluzPaymentRefs', 'CicluzPeople'],
  preparar: () => {
    const P = window.CicluzPeople, get = P.get;
    P.load = () => {};
    P.get = () => ({ ...get(), people: [{ id: 'c1', name: 'Ana Teste', sector: 'Copa' }, { id: 'c2', name: 'Bruno Teste', sector: 'Padaria' }, { id: 'c3', name: 'Caio Teste' }] });
  },
});
try {
  const { p, documento, ctx } = await abrir(null);
  const V = p.locator('#payment-refs-view');
  const campo = (n) => V.getByLabel(n, { exact: true });
  const salvar = () => V.locator('form.uniforms-form').evaluate((f) => f.requestSubmit());
  const erro = () => V.locator('form.uniforms-form [role=alert]').innerText();
  const linhas = async () => (await V.locator('tbody tr').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
  await p.evaluate(() => window.showPaymentRefs());
  ok((await p.locator('#crumb').innerText()).includes('DES - Referências de Pagamento') && (await p.locator('#title').innerText()) === 'DES - Referências de Pagamento', 'o topo mostra a tela');
  ok((await V.innerText()).includes('Nenhuma referência cadastrada.'), 'vazio: diz que aguarda a tabela oficial');
  ok((await V.locator('datalist option').evaluateAll((l) => l.map((o) => o.value))).join('|') === 'Copa|Padaria', 'sugere os setores dos colaboradores');
  ok((await campo('Tipo de pagamento').locator('option').allTextContents()).join('|') === 'Período de teste (por dia)|Diária (por dia)|Dobra (por dobra)|Hora extra (por hora)|Vale-transporte (por vale)', 'os cinco tipos, com a unidade');
  await retrato(p, 'vazio', V);
  await campo('Início da vigência').fill('');
  await salvar();
  ok((await erro()) === 'Informe o setor. Informe o valor da tabela oficial. Informe o início da vigência (DD/MM/AAAA). Informe a fonte da informação.', 'diz tudo o que falta: ' + (await erro()));
  const incluir = async (setor, tipo, valor, de, fonte, obs = '') => {
    await campo('Setor').fill(setor);
    await campo('Tipo de pagamento').selectOption(tipo);
    await campo('Valor').fill('');
    await campo('Valor').pressSequentially(valor);
    await campo('Início da vigência').fill('');
    await campo('Início da vigência').pressSequentially(de);
    await campo('Fonte da informação').fill(fonte);
    await campo('Observação').fill(obs);
    await salvar();
  };
  await incluir('copa', 'trial', '8000', '01112026', 'Tabela oficial', 'Obs. teste');
  ok((await V.locator('form.uniforms-form [role=status]').innerText()).replace(/\s+/g, ' ') === 'Referência salva. Período de teste de Copa: R$ 80,00 por dia a partir de 01/11/2026.', 'salva e usa o nome do setor já cadastrado: ' + (await V.locator('form.uniforms-form [role=status]').innerText()));
  ok((await campo('Setor').inputValue()) === '' && (await campo('Início da vigência').inputValue()) === '08/12/2026', 'limpa o formulário e volta a data de hoje');
  await incluir('Copa', 'trial', '9000', '01122026', 'Tabela nova');
  await incluir('Copa', 'trial', '9500', '01012027', 'Tabela nova');
  await incluir('Setor novo', 'overtime', '2550', '08122026', 'Tabela nova');
  const l = await linhas();
  ok(l.length === 4 && l[0].includes('Programada') && l[1].includes('R$ 90,00 por dia desde 01/12/2026') && l[1].includes('Vigente') && l[2].includes('Substituída') && l[3].includes('Setor Novo Hora extra R$ 25,50 por hora'), 'a situação de cada uma: ' + JSON.stringify(l));
  ok(await p.evaluate(() => { const C = window.CicluzPaymentRefs; return C.current('COPA', 'trial').valueCents === 9000 && C.current('Copa', 'trial', '2026-11-15').valueCents === 8000 && C.current('Copa', 'daily') === null; }), 'a ponte devolve o valor em vigor no dia (o Período de Teste lê daqui)');
  const doc = await documento(KEY);
  ok(Object.keys(doc.refs[0]).join() === 'id,sector,kind,valueCents,from,source,notes,createdAt' && doc.refs[0].notes === 'Obs. teste', 'o documento gravado tem o mesmo formato');
  guardar(PASTA, 'gravados.json', doc.refs.map(({ id, ...r }) => r));
  await retrato(p, 'lista', V);
  await V.getByRole('button', { name: 'Cancelar referência de Copa' }).nth(1).click();
  const janela = p.locator('dialog[open]');
  ok((await janela.innerText()).replace(/\s+/g, ' ').includes('Período de teste de Copa (R$ 90,00) deixa de valer. O registro fica no histórico.'), 'cancelar pede confirmação');
  await retrato(p, 'cancelar', janela);
  await janela.getByRole('button', { name: 'Cancelar referência', exact: true }).click();
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok((await linhas()).length === 3 && (await linhas())[1].includes('Vigente') && !!(await documento(KEY)).refs[1].cancelledAt, 'sai da lista, a anterior volta a valer e o registro fica no documento');
  await campo('Setor').fill('Rascunho');
  await V.locator('form.uniforms-form').getByRole('button', { name: 'Cancelar', exact: true }).click();
  ok((await campo('Setor').inputValue()) === '', 'Cancelar limpa o formulário');
  for (const w of [1440, 768, 390]) ok((await sobra(p, w)) <= 0, w + 'px sem rolagem para o lado');
  await ctx.close();

  const ruim = await abrir('{"version":9}');
  await ruim.p.evaluate(() => window.showPaymentRefs());
  const VR = ruim.p.locator('#payment-refs-view');
  ok((await VR.locator('.people-alert').innerText()).startsWith('Não foi possível ler as referências salvas'), 'documento ilegível: avisa');
  await retrato(ruim.p, 'ilegivel', VR);
  await VR.getByLabel('Setor', { exact: true }).fill('Copa');
  await VR.getByLabel('Valor', { exact: true }).pressSequentially('100');
  await VR.getByLabel('Fonte da informação', { exact: true }).fill('x');
  await VR.locator('form.uniforms-form').evaluate((f) => f.requestSubmit());
  ok((await VR.locator('form.uniforms-form [role=alert]').innerText()) === 'Não foi possível salvar neste navegador.' && (await ruim.documento(KEY)).version === 9, 'e não grava por cima');
  t.fim(erros);
} finally {
  await navegador.close();
  site.servidor.close();
}
