// Patrimônio no servidor, de ponta a ponta (passo 2 da Ficha do Produto): navegador + API de verdade + Postgres limpo.
// Dados 100% fictícios. Rodar: (cd servidor && npm run build:telas) && node tests/patrimonio-servidor-navegador.mjs (precisa do Docker).
import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';
import { iniciarApi } from './servidor-api.mjs';

const api = await iniciarApi();
const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

/* ---------- O que estava no aparelho antes (formato de hoje) ---------- */
const PATRIMONIO = {
  versao: 1,
  tipos: [{ id: 'tipo-forno', nome: 'Forno', ativo: true, grupoId: '' }],
  tiposIniciais: true, tiposAnexoA: true,
  bens: [
    { id: 'bem-assadeira', nome: 'ASSADEIRA 70X60', categoria: 'UTS', ativo: true, situacaoPatrimonial: 'ativo', numeroPatrimonio: 'PAT-000001', medidas: { largura: 70, comprimento: 60 }, pecas: [] },
    { id: 'bem-forno', nome: 'FORNO TURBO', categoria: 'MAC', ativo: true, situacaoPatrimonial: 'ativo', numeroPatrimonio: 'PAT-000002', usadoNaProducao: true, energia: 'eletrica', potenciaW: 9000,
      utensiliosIds: ['bem-assadeira'], ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-assadeira', maximo: 8, minimo: null, tempoMin: 20, tempoPor: 'ciclo' }], pecas: [], nomeMaquina: '' },
    { id: 'bem-pc', nome: 'COMPUTADOR CAIXA', categoria: 'MAC', ativo: true, situacaoPatrimonial: 'ativo', numeroPatrimonio: '', nomeMaquina: 'TNP-PC-TESTE-1', pecas: [] },
  ],
};

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-patrimonio-v1': PATRIMONIO });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducaoDados && window.CicluzPatrimonioApi);
const S = 'CicluzProducaoDados';

try {
  /* ---------- 1) Transferência automática pelo aparelho do administrador ---------- */
  await p.waitForFunction(() => CicluzProducaoDados.patrimonio.noServidor && CicluzProducaoDados.patrimonio.dados.bens.length === 3, null, { timeout: 60000 });
  ok(true, 'transferência concluída: o Patrimônio passou a vir do servidor');
  const noServidor = await p.evaluate(async () => (await CicluzSync.api('/patrimonio/resumo')).bens.map((b) => [b.id, b.numero, b.utensilioIds.join('+')]).sort());
  ok(JSON.stringify(noServidor) === JSON.stringify([['bem-assadeira', 'PAT-000001', ''], ['bem-forno', 'PAT-000002', 'bem-assadeira'], ['bem-pc', null, '']]),
    'no servidor: os 3 bens com o mesmo id e número, e o forno ligado à assadeira: ' + JSON.stringify(noServidor));
  const doc = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-v1')));
  ok(Boolean(doc.bensNoServidor) && doc.bens.length === 3 && doc.tipos.length === 1, 'documento: ganhou a marca e guarda os bens antigos e os tipos como estavam');
  const forno = await p.evaluate((s) => window[s].bem('bem-forno'), S);
  ok(forno.ciclos[0].maximo === 8 && forno.potenciaW === 9000 && forno.utensiliosIds[0] === 'bem-assadeira', 'o bem lido pela tela tem o cadastro completo (ciclos, potência, utensílios)');
  ok(await p.evaluate(() => CicluzProducaoServico.nomeDaMaquina('bem-pc')) === 'TNP-PC-TESTE-1', 'Caixa e Vendas continuam achando o nome da máquina');

  /* ---------- 2) Gravar pela tela vai para o servidor ---------- */
  // Espera de verdade: avalia na página (função síncrona ou assíncrona) até dar verdadeiro, por até 15 s.
  // (waitForFunction aceitaria a promessa de uma função assíncrona como verdadeira, sem esperar.)
  async function espere(fn, arg) {
    const fim = Date.now() + 15000;
    for (;;) {
      if (await p.evaluate(fn, arg).catch(() => false)) return;
      if (Date.now() > fim) throw new Error('Esperou 15 s e não aconteceu: ' + fn.toString().slice(0, 160));
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  const r1 = await p.evaluate(() => CicluzProducaoServico.definirNomeMaquina('bem-pc', 'TNP-PC-TESTE-2'));
  ok(r1.ok, 'nome da máquina trocado (a ponte do Grupo de Vendas)');
  await espere(async () => (await CicluzSync.api('/patrimonio/bens/bem-pc')).dados.nomeMaquina === 'TNP-PC-TESTE-2');
  ok(true, 'o nome novo da máquina chegou ao servidor');

  const r2 = await p.evaluate(() => { const b = CicluzProducaoDados.bem('bem-forno'); return CicluzProducaoServico.salvarBem({ ...b, nome: 'forno turbo 2' }); });
  ok(r2.ok, 'bem editado pelo serviço da tela');
  await espere(async () => (await CicluzSync.api('/patrimonio/bens/bem-forno')).nome === 'FORNO TURBO 2');
  const v = await p.evaluate(async () => (await CicluzSync.api('/patrimonio/bens/bem-forno')).versao);
  const log = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-resumo-v1')));
  ok(v === 2, 'o servidor guardou a versão 2 do forno (veio ' + v + '; fila ' + JSON.stringify(log.pendentes) + ')');
  // Duas edições seguidas: a fila manda uma de cada vez com a versão certa (sem 409).
  await p.evaluate(() => { for (const n of ['FORNO A', 'FORNO B']) { const b = CicluzProducaoDados.bem('bem-forno'); CicluzProducaoServico.salvarBem({ ...b, nome: n }); } });
  await espere(async () => (await CicluzSync.api('/patrimonio/bens/bem-forno')).nome === 'FORNO B');
  ok(true, 'duas edições seguidas chegaram em ordem, sem conflito de versão');

  const r3 = await p.evaluate(() => CicluzProducaoServico.salvarBem({ nome: 'Masseira', categoria: 'MAC', pecas: [], situacaoPatrimonial: 'ativo' }, { categoriaObrigatoria: true }));
  ok(r3.ok, 'bem novo cadastrado');
  await espere(async (id) => { try { return (await CicluzSync.api('/patrimonio/bens/' + id)).nome === 'MASSEIRA'; } catch (e) { return false; } }, r3.id);
  ok(true, 'o bem novo chegou ao servidor com o mesmo id da tela');

  // UT.03: pelo utensílio, escolher em quais equipamentos ele entra. Grava no vínculo do equipamento (o mesmo do PT.04) e chega ao servidor.
  const ligou = await p.evaluate((id) => CicluzProducaoServico.ligarUtensilioAosEquipamentos('bem-assadeira', ['bem-forno', id]), r3.id);
  ok(ligou.ok, 'utensílio ligado ao forno e à masseira pela tela do utensílio');
  await espere(async (id) => { try { return (await CicluzSync.api('/patrimonio/bens/' + id)).utensilioIds.includes('bem-assadeira'); } catch (e) { return false; } }, r3.id);
  ok(await p.evaluate(async () => (await CicluzSync.api('/patrimonio/bens/bem-forno')).utensilioIds.includes('bem-assadeira')), 'UT.03: no servidor, a masseira passou a ter a assadeira e o forno continuou com ela');
  await p.evaluate((id) => CicluzProducaoServico.ligarUtensilioAosEquipamentos('bem-assadeira', ['bem-forno']), r3.id);
  await espere(async (id) => { try { return !(await CicluzSync.api('/patrimonio/bens/' + id)).utensilioIds.includes('bem-assadeira'); } catch (e) { return false; } }, r3.id);
  ok(true, 'UT.03: desmarcar tira o utensílio do equipamento');

  /* ---------- 3) O servidor recusa: a tela volta ao que está lá ---------- */
  // A assadeira entra no forno: o servidor não deixa excluir (RI03) e a tela volta a mostrá-la.
  await p.evaluate(() => CicluzProducaoServico.excluirBem('bem-assadeira'));
  await espere(() => CicluzProducaoDados.patrimonio.dados.bens.some((b) => b.id === 'bem-assadeira'));
  ok(await p.evaluate(async () => (await CicluzSync.api('/patrimonio/resumo')).bens.some((b) => b.id === 'bem-assadeira')), 'utensílio em uso continua no servidor e volta na tela');

  // Uma recusa desfaz só aquele bem: o número repetido do computador volta, e a mudança da masseira, feita junto, chega.
  await p.evaluate((idMasseira) => {
    const pc = CicluzProducaoDados.bem('bem-pc');
    CicluzProducaoDados.patrimonio.transacao((d) => { d.bens.find((b) => b.id === 'bem-pc').numeroPatrimonio = 'PAT-000001'; d.bens.find((b) => b.id === idMasseira).nome = 'MASSEIRA ESPIRAL'; });
    return pc;
  }, r3.id);
  await espere(async (id) => (await CicluzSync.api('/patrimonio/bens/' + id)).nome === 'MASSEIRA ESPIRAL', r3.id);
  await espere(() => (CicluzProducaoDados.bem('bem-pc') || {}).numeroPatrimonio === '' && JSON.parse(localStorage.getItem('cicluz-patrimonio-resumo-v1')).pendentes.length === 0);
  ok(true, 'recusa de um bem (número repetido) volta só ele; a outra mudança da mesma vez chegou ao servidor');

  // "Tipo do bem" fica no documento (não no servidor) e continua sendo salvo no modo servidor.
  // (o mesmo caminho de salvarTipoDoBem: d.tipos.push dentro da transação, com tiposIniciais já marcado)
  await p.evaluate(() => CicluzProducaoDados.patrimonio.transacao((d) => { d.tipos.push({ id: 'tipo-teste', nome: 'Masseira de teste', ativo: true, grupoId: '' }); d.tiposIniciais = true; }));
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-v1')).tipos.some((t) => t.nome === 'Masseira de teste')), 'tipo do bem novo fica salvo no documento no modo servidor');

  /* ---------- 4) Rede fora: a mudança fica guardada e vai quando volta ---------- */
  await contexto.setOffline(true);
  const r4 = await p.evaluate(() => { const b = CicluzProducaoDados.bem('bem-pc'); return CicluzProducaoServico.salvarBem({ ...b, nome: 'Computador do caixa' }); });
  ok(r4.ok, 'sem rede, a mudança é aceita na tela');
  await espere(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-resumo-v1')).pendentes.includes('bem-pc'));
  ok(true, 'a mudança ficou na fila guardada no aparelho');
  await contexto.setOffline(false);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await espere(async () => (await CicluzSync.api('/patrimonio/bens/bem-pc')).nome === 'COMPUTADOR DO CAIXA');
  ok(true, 'com a rede de volta, a mudança chegou ao servidor');

  /* ---------- 5) Tela nova: Tipos de processo (React, /novo/) e a pergunta no equipamento ---------- */
  const t = await contexto.newPage();
  t.on('pageerror', (e) => erros.push('telas novas: ' + e.message));
  await t.goto(api.url + '/novo/tipos-processo');
  await t.getByRole('heading', { name: 'Tipos de processo' }).waitFor();
  for (const nome of ['Assa', 'Frita']) {
    await t.getByLabel('Novo processo').fill(nome);
    await t.getByRole('button', { name: 'Adicionar' }).click();
    try { await t.getByText(nome + ' cadastrado.').waitFor({ timeout: 10000 }); }
    catch (e) { throw new Error('Cadastro de ' + nome + ' não confirmou. Na tela: ' + (await t.locator('main').innerText())); }
  }
  await t.getByLabel('Novo processo').fill('assa');
  await t.getByRole('button', { name: 'Adicionar' }).click();
  await t.getByRole('alert').filter({ hasText: 'Já existe o processo' }).waitFor();
  ok(true, 'tela nova cadastra processos e recusa nome repetido');
  await t.getByRole('button', { name: 'Inativar' }).last().click();
  await t.getByText('Frita inativado.').waitFor();
  // A lista recarrega depois da mensagem: espera o item inativo aparecer antes de contar.
  await t.locator('.item-inativo').first().waitFor();
  ok(await t.locator('.item-inativo').count() === 1, 'inativar não apaga: o processo fica na lista, marcado como inativo');
  const largura = await t.evaluate(() => { document.documentElement.style.width = '320px'; return document.documentElement.scrollWidth - document.documentElement.clientWidth; });
  ok(largura <= 0, 'tela de Tipos de processo sem rolagem horizontal');
  await t.close();

  // O equipamento passa a dizer quais processos faz (PT.01): grava o vínculo em tabela.
  await p.evaluate(() => CicluzPatrimonioApi.atualizar());
  const assa = await p.evaluate(() => CicluzPatrimonioApi.tiposProcesso().find((x) => x.nome === 'Assa').id);
  await p.evaluate((id) => { const b = CicluzProducaoDados.bem('bem-forno'); return CicluzProducaoServico.salvarBem({ ...b, processoIds: [id] }); }, assa);
  await espere(async (id) => (await CicluzSync.api('/patrimonio/bens/bem-forno')).processoIds.includes(id), assa);
  ok(true, 'o forno ficou ligado ao processo Assa no servidor');

  // O formulário do forno (tela nova desde a parte 6 da migração, 09/12/2026) mostra a pergunta com os processos ativos, e o Assa marcado.
  await p.goto(api.url + '/novo/patrimonios/bem-forno', { waitUntil: 'load' });
  const grupo = p.getByRole('group', { name: 'Processos que este equipamento faz' });
  await grupo.waitFor({ timeout: 30000 });
  const cartoes = await grupo.locator('label.marcar').evaluateAll((l) => l.map((x) => x.textContent.trim() + '=' + x.querySelector('input').checked));
  // Catálogo único (10/12/2026): os 19 da carga inicial, na ordem da produção, e depois os da empresa (o Assa marcado; o Frita inativo some).
  ok(cartoes.length === 20 && cartoes[0] === 'Pré-pesar=false' && cartoes[19] === 'Assa=true' && !cartoes.some((c) => c.startsWith('Frita=')) && cartoes.filter((c) => c.endsWith('=true')).length === 1,
    'formulário do forno: pergunta "Quais processos este equipamento faz?" com o catálogo e o Assa marcado (o Frita inativo não aparece): ' + cartoes);

  ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
  console.log(`\n${verificacoes} verificações do Patrimônio no servidor passaram.`);
} finally {
  await navegador.close();
  api.parar();
}
