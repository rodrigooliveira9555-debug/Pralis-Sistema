// RET - Patrimônios: o formulário do bem em React (migração entrega 4, partes 3 a 5, 09/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): bem novo com o bloco 1 obrigatório e ciclo de produção; editar com peça
// (próxima troca calculada), manutenção, movimentação e local; utensílio que entra no equipamento; fotos, documentos, ficha técnica e
// áudio no próprio formulário (parte 5, guardados neste aparelho); larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/patrimonio-form-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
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
const tiposDoGrupo = await p.getByLabel('Tipo *', { exact: true }).locator('option').allTextContents();
ok(tiposDoGrupo.includes('Masseira') && tiposDoGrupo.includes('Forno turbo') && !tiposDoGrupo.includes('Assadeira 60x70'), 'O tipo mostra só os do grupo escolhido: ' + tiposDoGrupo.join('|'));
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

/* ---------- 3b) Catálogo único de processos (A2) e o aviso das fichas quando o ciclo muda (A6), 10/12/2026 ---------- */
// Uma ficha técnica do site antigo usa a masseira numa etapa (documento da Produção, no servidor), de um produto que existe e com a
// quantidade-base, como a ficha antiga sempre gravava (a ficha sem produto ou sem quantidade fica só no documento: Bloco C).
const criouProduto = await contexto.request.post(api.url + '/api/produtos', { data: { id: 'p-x', nome: 'Pao teste', descricao: 'PAO TESTE', tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, dados: {} }, headers: { origin: api.url } });
if (!criouProduto.ok()) throw new Error('Produto de teste não entrou: ' + criouProduto.status() + ' ' + (await criouProduto.text()));
const produtoX = (await criouProduto.json()).data.id;
const docProducao = { versao: 1, produtos: [], pedidos: [], fichas: [{ id: 'ft-1', produtoId: produtoX, nome: 'Massa do pão', quantidadeBase: 10, etapas: [{ processo: 'misturar', recursos: [{ patrimonioId: masseira.id }] }] }] };
const gravouDoc = await contexto.request.put(api.url + '/api/documentos', { data: { itens: [{ chave: 'cicluz-producao-v1', valor: JSON.stringify(docProducao), versaoBase: 0 }] }, headers: { origin: api.url } });
if (!gravouDoc.ok()) throw new Error('Documento da Produção de teste não entrou: ' + gravouDoc.status() + ' ' + (await gravouDoc.text()));
await p.goto(api.url + '/novo/patrimonios/' + masseira.id, { waitUntil: 'load' });
const grupoProc = p.getByRole('group', { name: 'Processos que este equipamento faz' });
await grupoProc.waitFor({ timeout: 30000 });
const nomesProc = (await grupoProc.locator('label.marcar').allTextContents()).map((x) => x.trim());
ok(nomesProc.length === 19 && nomesProc[0] === 'Pré-pesar' && nomesProc[4] === 'Misturar' && nomesProc[18] === 'Armazenar', 'A2: "Quais processos este equipamento faz?" mostra o catálogo único (19, na ordem da produção): ' + nomesProc.join('|'));
const colunasProc = await grupoProc.locator('.marcar-grade').evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length);
ok(colunasProc >= 2, 'A2: os processos em colunas (' + colunasProc + '), não uma fila de 19');
await grupoProc.getByLabel('Misturar', { exact: true }).check();
await p.getByRole('group', { name: 'Ciclo 1' }).getByLabel('Máximo por ciclo *', { exact: true }).fill('45');
await salvar();
await p.waitForURL(/\/novo\/patrimonios(\?|$)/, { timeout: 30000 });
const alertaFichas = p.locator('.aviso-alerta');
await alertaFichas.waitFor({ timeout: 15000 });
ok((await alertaFichas.innerText()).includes('O ciclo ou a capacidade mudou') && (await alertaFichas.innerText()).includes('Ficha Técnica: Massa do pão'), 'A6: salvar a masseira com outro máximo avisa a ficha técnica que a usa: ' + (await alertaFichas.innerText()));
const masseira45 = await bemNoServidor((b) => b.id === masseira.id);
ok(masseira45.processoIds.includes('proc-misturar') && masseira45.dados.ciclos[0].maximo === 45, 'O processo Misturar (id do catálogo) e o ciclo novo ficaram gravados');
// Salvar de novo sem mudar o ciclo: aviso comum, sem a lista de fichas.
await p.getByRole('link', { name: 'Editar MASSEIRA 40 KG' }).click();
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
await salvar();
await p.getByText('Patrimônio salvo.').waitFor({ timeout: 15000 });
ok(await p.locator('.aviso-alerta').count() === 0, 'A6: sem mudar o ciclo, não há aviso de fichas');

/* ---------- 4) Fotos, documentos, ficha técnica e áudio no formulário novo (ficam neste aparelho) ---------- */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const escolher = async (botao, arquivos) => {
  const [seletor] = await Promise.all([p.waitForEvent('filechooser'), botao.click()]);
  await seletor.setFiles(arquivos);
};
await p.getByRole('link', { name: 'Editar FORNO TURBO' }).click();
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
ok(await p.getByRole('button', { name: 'Fotos, documentos e áudio' }).count() === 0, 'O formulário novo não manda mais para o formulário do site');
await escolher(p.getByRole('button', { name: 'Adicionar imagens' }), [{ name: 'frente.png', mimeType: 'image/png', buffer: PNG }, { name: 'lado.png', mimeType: 'image/png', buffer: PNG }]);
const fotos = p.getByRole('list', { name: 'Fotos do patrimônio' });
await fotos.locator('li').nth(1).waitFor({ timeout: 15000 });
ok(await fotos.locator('li').count() === 2 && await fotos.locator('li').first().getByText('Principal').count() > 0 && await fotos.locator('img').count() === 2, 'Duas fotos anexadas: a primeira é a principal e as miniaturas aparecem');
await fotos.locator('li').nth(1).getByRole('button', { name: 'Definir como principal' }).click();
await fotos.locator('li').nth(1).getByLabel('Tipo da imagem 2', { exact: true }).selectOption('frontal');
await escolher(p.getByRole('button', { name: 'Adicionar imagens' }), [{ name: 'nota.pdf', mimeType: 'application/pdf', buffer: PDF }]);
ok((await bloco('1. Dados do patrimônio').getByRole('alert').innerText()).includes('nota.pdf: use JPEG, PNG ou WebP.'), 'PDF não entra como foto');
await escolher(p.getByRole('button', { name: 'Adicionar imagens' }), [{ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('não é imagem') }]);
ok((await bloco('1. Dados do patrimônio').getByRole('alert').innerText()).includes('falsa.png: não foi possível ler o arquivo'), 'Arquivo que não abre como imagem é recusado');
// Áudio: grava pelo microfone (falso, no teste) e guarda neste aparelho.
await p.getByRole('button', { name: 'Gravar áudio' }).click();
await p.getByRole('button', { name: 'Parar gravação' }).waitFor({ timeout: 15000 });
await salvar();
ok((await p.getByRole('alert').first().innerText()).includes('Pare a gravação do áudio antes de salvar.'), 'Não salva com a gravação aberta');
await p.waitForTimeout(1200);
await p.getByRole('button', { name: 'Parar gravação' }).click();
await p.getByText(/Áudio gravado \(\d+ s\)/).waitFor({ timeout: 15000 });
ok(await p.locator('audio[controls]').count() === 1, 'O áudio gravado aparece para ouvir');
// Documentos (bloco 4) e ficha técnica (bloco 2).
await ligar('4. Aquisição', 'Informar aquisição?');
await escolher(p.getByRole('button', { name: 'Anexar documento' }).last(), [{ name: 'nota.pdf', mimeType: 'application/pdf', buffer: PDF }]);
const docs = p.getByRole('list', { name: 'Documentos do patrimônio' });
await docs.locator('li').first().waitFor({ timeout: 15000 });
await docs.getByLabel('Tipo do documento 1', { exact: true }).selectOption('nota-fiscal');
await docs.getByLabel('Data do documento 1', { exact: true }).fill('2026-11-30');
await docs.getByLabel('Descrição do documento 1', { exact: true }).fill('Compra do forno');
await escolher(p.getByRole('button', { name: 'Anexar documento' }).last(), [{ name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('isto não é pdf') }]);
ok((await bloco('4. Aquisição').getByRole('alert').innerText()).includes('falso.pdf: o conteúdo não é um PDF válido'), 'PDF falso é recusado');
await bloco('4. Aquisição').getByRole('switch', { name: 'Possui garantia?' }).click();
ok(await bloco('4. Aquisição').getByLabel('Documento da garantia', { exact: true }).locator('option', { hasText: 'Nota fiscal — nota.pdf' }).count() === 1, 'O documento anexado já aparece para escolher na garantia, antes de salvar');
await bloco('4. Aquisição').getByLabel('Documento da garantia', { exact: true }).selectOption({ label: 'Nota fiscal — nota.pdf' });
await ligar('2. Dados técnicos', 'Informar dados técnicos?');
await escolher(p.getByRole('button', { name: 'Anexar ficha técnica' }), [{ name: 'ficha.pdf', mimeType: 'application/pdf', buffer: PDF }]);
await bloco('2. Dados técnicos').getByText('ficha.pdf').waitFor({ timeout: 15000 });
await p.getByRole('button', { name: 'Escanear Documento' }).click();
ok(await p.locator('dialog[open]').count() === 1, 'Escanear Documento abre o escâner na tela nova');
await p.locator('dialog[open]').getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
ok(await p.locator('dialog[open]').count() === 0, 'O escâner fecha sem mexer no bem');
await salvar();
await p.waitForURL(/\/novo\/patrimonios(\?|$)/, { timeout: 30000 });
await p.getByText('Patrimônio salvo.').waitFor({ timeout: 15000 });
const comArquivos = (await bemNoServidor((b) => b.id === 'bem-forno')).dados;
ok(comArquivos.imagens.length === 2 && comArquivos.imagens[1].principal && !comArquivos.imagens[0].principal && comArquivos.imagens[1].tipo === 'frontal' && comArquivos.imagens.every((x) => x.id && x.type === 'image/png'), 'Fotos salvas (referência no bem): principal e tipo escolhidos');
const d1 = comArquivos.documentos[0];
ok(comArquivos.documentos.length === 1 && d1.name === 'nota.pdf' && d1.tipo === 'nota-fiscal' && d1.data === '2026-11-30' && d1.descricao === 'Compra do forno' && comArquivos.garantia.documentoId === d1.id, 'Documento salvo com tipo, data e descrição, e escolhido na garantia');
ok(comArquivos.fichaTecnica && comArquivos.fichaTecnica.name === 'ficha.pdf' && comArquivos.audio && comArquivos.audio.seconds >= 1 && comArquivos.audio.type.startsWith('audio/'), 'Ficha técnica e áudio salvos');
const guardados = await p.evaluate(async (ids) => {
  const db = await new Promise((ok) => { const r = indexedDB.open('cicluz-documentos', 1); r.onsuccess = () => ok(r.result); });
  return Promise.all(ids.map((id) => new Promise((ok) => { const g = db.transaction('arquivos').objectStore('arquivos').get(id); g.onsuccess = () => ok(g.result instanceof Blob && g.result.size > 0); })));
}, [...comArquivos.imagens.map((x) => x.id), d1.id, comArquivos.fichaTecnica.id, comArquivos.audio.id]);
ok(guardados.every(Boolean), 'Os arquivos ficaram guardados neste aparelho (o mesmo banco do site)');
// Editar de novo: o que foi anexado aparece; remover documento tira também a escolha da garantia.
await p.getByRole('link', { name: 'Editar FORNO TURBO' }).click();
await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
ok(await p.getByRole('list', { name: 'Fotos do patrimônio' }).locator('li').count() === 2 && (await p.getByText(/Áudio guardado \(\d+ s\)/).count()) === 1, 'Ao editar, as fotos e o áudio guardado aparecem');
await p.getByRole('button', { name: 'Remover documento 1' }).click();
await p.getByRole('button', { name: 'Descartar áudio' }).click();
await salvar();
await p.getByText('Patrimônio salvo.').waitFor({ timeout: 15000 });
const semDoc = (await bemNoServidor((b) => b.id === 'bem-forno')).dados;
ok(semDoc.documentos.length === 0 && semDoc.garantia.documentoId === '' && semDoc.audio === null && semDoc.imagens.length === 2, 'Documento removido some da garantia; áudio descartado sai do bem; as fotos continuam');
/* ---------- 4b) Parte 6 (09/12/2026): prévia, link de cadastro e a aba do "Novo bem" do VND, tudo no formulário novo ---------- */
const bloco1 = async (pg, nome, numero) => {
  await pg.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
  await pg.getByLabel('Nome simplificado *', { exact: true }).fill(nome);
  await pg.getByLabel('Grupo *', { exact: true }).selectOption('ret-g0s3');
  await pg.getByLabel('Tipo *', { exact: true }).selectOption('tipo-forno');
  await pg.getByLabel('Número do patrimônio (plaqueta) *', { exact: true }).fill(numero);
  await pg.getByLabel('Descrição *', { exact: true }).fill(nome + ' de teste');
  await pg.getByRole('radio', { name: 'Bom', exact: true }).click();
};
// Prévia: "Visualizar formulário" do link abre o formulário novo, que não salva nada.
await p.goto(api.url + '/novo/patrimonios', { waitUntil: 'load' });
await p.getByRole('button', { name: 'Link de cadastro' }).click();
await p.getByRole('link', { name: 'Visualizar formulário' }).click();
await p.waitForURL(/\/novo\/patrimonios\/previa/, { timeout: 30000 });
await bloco1(p, 'Forno da prévia', 'T-900');
const antesDaPrevia = (await bens()).length;
await salvar();
await p.getByText('Isto é só uma prévia do formulário: nada é salvo.').first().waitFor({ timeout: 10000 });
ok((await bens()).length === antesDaPrevia && await p.getByText('Prévia — Novo patrimônio').count() > 0, 'Prévia: o formulário novo aparece inteiro e não salva nada');
// Link de cadastro (simulação): chega "Recebido", inativo, à espera de conferência; o link antigo do site leva para cá.
await p.goto(api.url + '/index.html?cadastro-teste=patrimonio', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/patrimonios\/link/, { timeout: 60000 });
ok(true, 'O link antigo (?cadastro-teste=patrimonio) leva ao formulário novo');
await bloco1(p, 'Forno do link', 'T-901');
await salvar();
await p.getByText('Recebemos o seu cadastro. Ele será conferido antes de ser ativado.').waitFor({ timeout: 15000 });
const doLink = await bemNoServidor((b) => b.numero === 'T-901');
ok(doLink && doLink.situacao === 'inativo' && doLink.dados.statusCadastro === 'recebido' && doLink.dados.origem === 'link-teste', 'Cadastro pelo link: chega Recebido, inativo, à espera de conferência');
// "Novo bem" do VND: a aba do formulário avisa quem a abriu (postMessage) e fecha.
await p.goto(api.url + '/novo/patrimonios', { waitUntil: 'load' });
await p.evaluate(() => { window.__avisos = []; window.addEventListener('message', (e) => window.__avisos.push(e.data)); });
const [aba] = await Promise.all([p.waitForEvent('popup'), p.evaluate(() => { window.open('/novo/patrimonios/novo?janela=1', '_blank'); })]);
aba.on('pageerror', (e) => erros.push('aba: ' + e.message));
await bloco1(aba, 'Forno da aba', 'T-902');
await Promise.all([aba.waitForEvent('close', { timeout: 30000 }), aba.getByRole('button', { name: 'Salvar patrimônio' }).first().click()]);
const avisos = await p.evaluate(() => window.__avisos);
const daAba = await bemNoServidor((b) => b.numero === 'T-902');
ok(daAba && avisos.length === 1 && avisos[0].tipo === 'cicluz-bem-salvo' && avisos[0].id === daAba.id, 'A aba do "Novo bem" salva, avisa quem abriu com o id do bem e fecha');
// A tela dos grupos mora no bundle React desde a P-92 (antes dist/groups.js).
const vnd = await p.evaluate(async () => (await fetch('/dp/react/telas-dp.js', { cache: 'no-store' })).text());
ok(vnd.includes('/novo/patrimonios/novo?janela=1') && !vnd.includes('CicluzProducaoPatrimonioForm'), 'VND - Grupos de Vendas: "Novo bem" abre a aba do formulário novo (o formulário do site saiu)');
/* ---------- 5) Larguras e temas ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/patrimonios/' + masseira.id, { waitUntil: 'load' });
    await p.getByLabel('Nome simplificado *', { exact: true }).waitFor({ timeout: 30000 });
    await ligar('7. Manutenção periódica', 'Informar manutenção periódica?');
    let lateralArq = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    // O forno tem fotos e ficha técnica: os cartões e quadros de arquivo também cabem.
    await p.goto(api.url + '/novo/patrimonios/bem-forno', { waitUntil: 'load' });
    await p.getByRole('list', { name: 'Fotos do patrimônio' }).locator('img').first().waitFor({ timeout: 30000 });
    await ligar('2. Dados técnicos', 'Informar dados técnicos?');
    await ligar('4. Aquisição', 'Informar aquisição?');
    lateralArq = Math.max(lateralArq, await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
    const lateral = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    ok(lateral <= 0 && lateralArq <= 0 && fonte >= 16, `Sem rolagem lateral (também com fotos) e campo com 16 px: formulário ${largura}px ${tema} (${lateral}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do formulário do patrimônio passaram.`);
