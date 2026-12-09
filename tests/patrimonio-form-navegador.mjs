// RET - Patrimônios: o formulário do bem em React (migração entrega 4, partes 3 e 4, 09/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): bem novo com o bloco 1 obrigatório e ciclo de produção; editar com peça
// (próxima troca calculada), manutenção, movimentação e local; utensílio que entra no equipamento; fotos e documentos pelo formulário do
// site, voltando para o formulário novo; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/patrimonio-form-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const LISTAS_COMPRAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = { versao: 1, ...Object.fromEntries(LISTAS_COMPRAS.map((c) => [c, []])), fornecedores: [{ id: 'f-1', nome: 'FORNECEDOR TESTE', situacao: 'ativo' }], empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }] };
const GRUPOS = { retiradas: [{ id: 'ret-g0', name: 'INVESTIMENTO', active: true, children: [{ id: 'ret-g0s3', name: 'MÁQUINAS', active: true }, { id: 'ret-g0s5', name: 'UTENSÍLIOS', active: true }] }] };
const ARVORE = { tree: [{ id: 'a-loja', name: 'LOJA', children: [{ id: 's-cozinha', name: 'COZINHA', children: [] }] }], history: [] };
const PATRIMONIO = {
  bens: [], bensNoServidor: '2026-12-01T00:00:00.000Z', tiposIniciais: true, tiposAnexoA: true,
  tipos: [{ id: 'tipo-masseira', nome: 'Masseira', ativo: true, grupoId: 'ret-g0s3' }, { id: 'tipo-forno', nome: 'Forno turbo', ativo: true, grupoId: 'ret-g0s3' }, { id: 'tipo-assadeira', nome: 'Assadeira 60x70', ativo: true, grupoId: 'ret-g0s5' }],
};
const BLOCO1 = { grupoRetId: 'ret-g0', descricao: 'Bem de teste', conservacao: 'bom', situacaoPatrimonial: 'ativo', ativo: true };
const BENS = [
  { id: 'bem-forno', numero: 'T-010', nome: 'FORNO TURBO', categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: { ...BLOCO1, subgrupoRetId: 'ret-g0s3', tipoId: 'tipo-forno' } },
  { id: 'bem-assadeira', numero: 'T-011', nome: 'ASSADEIRA 60X70', categoria: 'UTS', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: { ...BLOCO1, subgrupoRetId: 'ret-g0s5', tipoId: 'tipo-assadeira' } },
];

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS, 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-location-tree-v1': ARVORE, 'cicluz-patrimonio-v1': PATRIMONIO });
for (const b of BENS) {
  const r = await contexto.request.post(api.url + '/api/patrimonio/bens', { data: b, headers: { origin: api.url } });
  if (!r.ok()) throw new Error('Bem de teste não entrou: ' + r.status() + ' ' + (await r.text()));
}
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const bens = async () => (await (await contexto.request.get(api.url + '/api/patrimonio/resumo')).json()).data.bens;
const bemNoServidor = async (filtro) => (await bens()).find(filtro);
const salvar = () => p.getByRole('button', { name: 'Salvar patrimônio' }).first().click();
const bloco = (titulo) => p.getByRole('region', { name: titulo });
const ligar = async (titulo, chave) => { const s = bloco(titulo).getByRole('switch', { name: chave }); if ((await s.getAttribute('aria-checked')) !== 'true') await s.click(); };

/* ---------- 1) Bem novo: o bloco 1 é obrigatório; ciclo de produção ---------- */
await p.goto(api.url + '/novo/patrimonios', { waitUntil: 'load' });
await p.getByRole('link', { name: 'Novo patrimônio' }).click();
await p.waitForURL(/\/novo\/patrimonios\/novo/, { timeout: 30000 });
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
ok(await p.locator('.bloco-bem-titulo').allTextContents().then((t) => t.join('|')) === '1. Dados do patrimônio|2. Dados técnicos|3. Características|4. Aquisição|5. Depreciação|6. Localização e responsável|7. Manutenção periódica', 'O formulário tem os 7 blocos do cadastro, na ordem');
await p.getByLabel('Nome simplificado *', { exact: true }).fill('Masseira 40 kg');
await salvar();
await p.getByText('Escolha o grupo.').first().waitFor({ timeout: 10000 });
ok(true, 'Bloco 1 obrigatório: sem o grupo não salva');
await p.getByLabel('Grupo *', { exact: true }).selectOption('ret-g0s3');
await p.getByLabel('Tipo *', { exact: true }).selectOption('tipo-masseira');
await p.getByRole('button', { name: 'Gerar', exact: true }).click();
ok(await p.getByLabel('Número do patrimônio (plaqueta) *', { exact: true }).inputValue() === 'PAT-000001', 'Gerar traz o próximo número de patrimônio');
await p.getByLabel('Descrição *', { exact: true }).fill('Masseira espiral de 40 kg');
await p.getByRole('radio', { name: 'Bom', exact: true }).click();
await p.getByLabel('Categoria', { exact: true }).selectOption('MAC');
await p.getByRole('switch', { name: 'Este equipamento ou mobiliário é utilizado na produção?' }).click();
await p.getByRole('button', { name: 'Adicionar ciclo' }).click();
const ciclo = p.getByRole('group', { name: 'Ciclo 1' });
await ciclo.getByLabel('Unidade *', { exact: true }).selectOption('KG');
await ciclo.getByLabel('Mínimo por ciclo', { exact: true }).fill('3');
await ciclo.getByLabel('Máximo por ciclo *', { exact: true }).fill('40');
await ciclo.getByLabel('Tempo (minutos)', { exact: true }).fill('12');
ok((await ciclo.locator('[aria-live]').textContent()) === 'Por batida/fornada: 3 a 40 kg · 12 min por ciclo', 'O ciclo se resume numa linha enquanto é preenchido');
await salvar();
await p.waitForURL(/\/novo\/patrimonios(\?|$)/, { timeout: 30000 });
await p.getByText('Patrimônio salvo.').waitFor({ timeout: 15000 });
const masseira = await bemNoServidor((b) => b.numero === 'PAT-000001');
ok(masseira && masseira.nome === 'MASSEIRA 40 KG' && masseira.categoria === 'MAC' && masseira.dados.ciclos[0].maximo === 40 && masseira.dados.ciclos[0].tempoMin === 12 && masseira.dados.usadoNaProducao === true && masseira.dados.ativo === true && masseira.dados.criadoEm, 'Salvo no servidor: nome em maiúsculas, ciclo, uso na produção, ativo e data de criação');

/* ---------- 2) Editar: peça (próxima troca calculada), manutenção, movimentação e local ---------- */
await p.getByRole('link', { name: 'Editar MASSEIRA 40 KG' }).click();
await p.waitForURL(new RegExp('/novo/patrimonios/' + masseira.id), { timeout: 30000 });
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
ok(await p.getByLabel('Nome simplificado *', { exact: true }).inputValue() === 'MASSEIRA 40 KG' && await p.getByRole('group', { name: 'Ciclo 1' }).count() === 1, 'Editar traz o bem como foi salvo');
await ligar('7. Manutenção periódica', 'Informar manutenção periódica?');
await p.getByRole('button', { name: 'Adicionar peça' }).click();
const peca = p.getByRole('group', { name: 'Nova peça' });
await peca.getByLabel('Peça *', { exact: true }).fill('correia');
await peca.getByLabel('Última troca', { exact: true }).fill('2026-06-20');
await peca.getByLabel('A cada (meses)', { exact: true }).fill('6');
ok(await peca.getByLabel('Substituir em', { exact: true }).inputValue() === '2026-12-20' && await peca.getByLabel('Substituir em', { exact: true }).evaluate((i) => i.readOnly), 'Próxima troca = última + 6 meses, calculada');
await peca.getByLabel('Valor unitário', { exact: true }).fill('45,50');
await peca.getByLabel('Quantidade *', { exact: true }).fill('2');
await peca.getByLabel('Unidade', { exact: true }).selectOption('UN');
ok((await peca.getByLabel('Valor total (quantidade × valor unitário)', { exact: true }).inputValue()).replace(/ /g, ' ') === 'R$ 91,00', 'Valor total da peça = quantidade × valor unitário');
await peca.getByRole('button', { name: 'Salvar peça' }).click();
ok(await p.getByRole('list', { name: 'Peças e componentes' }).locator('li').count() === 1, 'A peça entra na lista de componentes');
await p.getByRole('button', { name: 'Registrar manutenção' }).click();
const man = p.getByRole('group', { name: 'Registrar manutenção' });
await man.getByRole('button', { name: 'Salvar manutenção' }).click();
ok((await man.innerText()).includes('Informe a data da manutenção.'), 'Manutenção sem data é recusada');
await man.getByLabel('Data *', { exact: true }).fill('2026-11-30');
await man.getByLabel('Tipo *', { exact: true }).selectOption({ index: 1 });
await man.getByLabel('Descrição do serviço *', { exact: true }).fill('Troca de óleo');
await man.getByRole('button', { name: 'Salvar manutenção' }).click();
await ligar('6. Localização e responsável', 'Informar localização e responsável?');
await p.getByRole('button', { name: 'Local do patrimônio', exact: true }).click();
await p.locator('dialog.janela[open] label.arvore-item', { hasText: 'COZINHA' }).click();
await p.getByRole('button', { name: 'Registrar movimentação' }).click();
const mov = p.getByRole('group', { name: 'Registrar movimentação' });
await mov.getByLabel('Tipo *', { exact: true }).selectOption({ index: 1 });
await mov.getByLabel('Data *', { exact: true }).fill('2999-01-01');
await mov.getByRole('button', { name: 'Registrar', exact: true }).click();
ok((await mov.innerText()).includes('A data da movimentação não pode ser futura.'), 'Movimentação no futuro é recusada');
await mov.getByLabel('Data *', { exact: true }).fill('2026-12-01');
await mov.getByRole('button', { name: 'Registrar', exact: true }).click();
ok(await p.getByRole('list', { name: 'Movimentações' }).locator('li').count() === 1, 'A movimentação entra na lista (e pode ser tirada antes de salvar)');
await salvar();
await p.waitForURL(/\/novo\/patrimonios(\?|$)/, { timeout: 30000 });
await p.getByText('Patrimônio salvo.').waitFor({ timeout: 15000 });
const editada = await bemNoServidor((b) => b.id === masseira.id);
const pc = editada.dados.pecas[0];
ok(pc && pc.nome === 'CORREIA' && pc.proximaTroca === '2026-12-20' && pc.valor === 45.5 && pc.quantidade === 2 && pc.id.startsWith('peca-') && !pc.id.startsWith('peca-tmp'), 'Peça salva: nome em maiúsculas, próxima troca, valor e quantidade, com id definitivo');
ok(editada.dados.manutencoes.length === 1 && editada.dados.movimentacoes.length === 1 && editada.localId === 's-cozinha' && editada.dados.movimentacoes[0].nova === undefined, 'Manutenção, movimentação e local salvos (a marca "nova" é só da tela)');
ok(editada.versao === 2 && editada.dados.historico.at(-1).campos.includes('pecas'), 'Versão nova e histórico de alterações com o que mudou');

/* ---------- 3) Utensílio: em quais equipamentos entra ---------- */
await p.getByRole('link', { name: 'Editar ASSADEIRA 60X70' }).click();
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
await ligar('2. Dados técnicos', 'Informar dados técnicos?');
await p.getByRole('group', { name: 'Equipamentos em que este utensílio entra' }).getByLabel(/FORNO TURBO/).check();
await p.getByLabel('Largura (cm)', { exact: true }).fill('60');
await p.getByLabel('Comprimento (cm)', { exact: true }).fill('70');
await salvar();
await p.getByText('Patrimônio salvo.').waitFor({ timeout: 15000 });
const forno = await bemNoServidor((b) => b.id === 'bem-forno');
const assadeira = await bemNoServidor((b) => b.id === 'bem-assadeira');
ok(forno.utensilioIds.includes('bem-assadeira') && assadeira.dados.medidas.largura === 60, 'O utensílio entra no forno (gravado no equipamento) e as medidas ficam no utensílio');

/* ---------- 4) Fotos e documentos: o formulário do site, voltando para o formulário novo ---------- */
await p.getByRole('link', { name: 'Editar ASSADEIRA 60X70' }).click();
await p.getByRole('button', { name: 'Fotos, documentos e áudio' }).first().click();
await p.waitForURL(/\/index\.html/, { timeout: 30000 });
const dialogo = p.locator('dialog.compras-dialog[open]').last();
await dialogo.locator('h2', { hasText: 'Editar patrimônio' }).waitFor({ timeout: 60000 });
await dialogo.locator('.people-close-control').click();
await p.waitForURL(/\/novo\/patrimonios\/bem-assadeira/, { timeout: 60000 });
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
ok(true, 'Fotos, documentos e áudio abrem o formulário do site e fechar volta para o formulário novo do mesmo bem');

/* ---------- 5) Larguras e temas ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/patrimonios/' + masseira.id, { waitUntil: 'load' });
    await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
    await ligar('7. Manutenção periódica', 'Informar manutenção periódica?');
    const lateral = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    ok(lateral <= 0 && fonte >= 16, `Sem rolagem lateral e campo com 16 px: formulário ${largura}px ${tema} (${lateral}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do formulário do patrimônio passaram.`);
