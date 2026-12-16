// Ocorrências no servidor (DP bloco 08a; SQL aprovado pelo Marco em 08/12/2026). A API é FINGIDA, com o contrato de
// servidor/shared/src/dp/ocorrencias.ts (banco em servidor/tests/integracao/dp-ocorrencias.test.ts). Confere: o que estava no navegador
// (cicluz-ocorrencias-v1) vai uma vez ao servidor e a chave local some (o áudio continua ligado à ocorrência no aparelho); a ocorrência
// nova vai ao servidor com o código do tipo e da situação e os dados médicos; nada mais é gravado no navegador; as regras da tela são as
// do servidor (suspensão até 30 dias); não há Excluir, só Cancelar (que vai ao servidor); quem não vê saúde não vê nem manda dado
// médico; 4 larguras e sem erro de JavaScript. Dados fictícios.
// Bloco 08c: o catálogo (DES - Tipos de Ocorrência) vem do servidor fingido (tests/ocorrencias-catalogo-fingido.mjs): a carga inicial
// vai ao servidor com grupo; o lançamento mostra a sugestão da escada (mesma categoria e nível) e os avisos (abono, INSS, exame de
// retorno, imediatidade), que só avisam.
// WhatsApp da empresa (Evolution, TESTE desde 10/12/2026; servidor/tests/integracao/whatsapp-evolution.test.ts): com o canal ligado,
// "Confirmar pelo WhatsApp" e "Lembrar pelo WhatsApp" saem pelo servidor (POST /api/dp/ocorrencias/:id/whatsapp) só com a ocorrência
// gravada; fora da lista de teste o mesmo botão vira o wa.me; "Usar mensagem recebida" trava a hora do aviso na da chegada.
// Desde 16/12/2026 a tela é React (servidor/telas-site/src/telas/ocorrencias): o lançamento em cinco etapas (o anel do Novo cliente) e
// a lista em linhas que abrem a ocorrência com o que fazer com ela (Editar, Cancelar, Lançar medida, Lembrar pelo WhatsApp).
// Uso: node tests/ocorrencias-telas.mjs [pasta-dos-prints]
import { mkdirSync } from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { catalogoFingido } from './ocorrencias-catalogo-fingido.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaBR = (iso) => iso.split('-').reverse().join('/');
const menosDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
// 09a: antecedência do aviso de falta diferente do padrão (30), para provar que a tela usa a do servidor.
const cat = catalogoFingido({ hoje: HOJE, avisoFaltaMin: 25, atestadoPrazoH: 36 });
const somaH = (dt, h) => new Date(Date.parse(dt + ':00Z') + h * 36e5).toISOString().slice(0, 16);
const colaboradores = [{
  id: 'c1', nome: 'Ana Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.982.247-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf: '52998224725', admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
}, {
  // Candidato em período de teste: recebe ocorrência (Marco, 08/12/2026). O candidato sem período de teste não aparece.
  id: 'c2', nome: 'Bia Período', situacao: 'candidato', turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.111.111-••', whatsapp: '32999990002', email: null, nascimento: '1995-01-10' }, cpf: null,
  admissao: { periodoTeste: { inicio: '2026-12-02', fim: '2026-12-31', dias: 30, cancelado: false, observacoes: '', decisao: null, decididoEm: null, versao: 1, criadoEm: '2026-12-02T10:00:00Z', atualizadoEm: '2026-12-02T10:00:00Z' }, completoEm: null, ativadoEm: null, desligamento: null },
}, {
  id: 'c3', nome: 'Caio Sem Período', situacao: 'candidato', turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.222.222-••', whatsapp: '32999990003', email: null, nascimento: '1996-01-10' }, cpf: null,
  admissao: { periodoTeste: null, completoEm: null, ativadoEm: null, desligamento: null },
}];
// O que ficou no aparelho antes do 08a: uma falta com histórico e áudio, e uma sem tipo conhecido (fica de fora).
const LOCAL = { version: 1, records: [
  { id: 'loc1', date: '2026-11-03', days: 1, collaboratorId: 'c1', collaboratorName: 'Ana Teste', type: 'FALTA INJUSTIFICADA', status: 'Não justificada', communicated: 'NÃO', reason: 'Ônibus quebrou', note: '', decisions: [{ at: '2026-11-03T12:00:00.000Z', by: 'Rodrigo', from: '', to: 'Pendente' }, { at: '2026-11-04T12:00:00.000Z', by: 'Rodrigo', from: 'Pendente', to: 'Não justificada' }], audio: { id: 'aud-1', seconds: 5 }, createdAt: '2026-11-03T12:00:00.000Z', updatedAt: '2026-11-04T12:00:00.000Z' },
  { id: 'loc2', date: '2026-11-05', collaboratorId: 'c1', type: 'TIPO ANTIGO', status: 'Pendente', communicated: 'SIM' },
] };

const pedidos = [];
let proximo = 1;
const srv = [];
let saude = true;
const semMedico = (o) => (saude ? o : (({ dadosMedicos, ...resto }) => resto)(o));
const estado = () => ({ podeEditar: true, podeVerSaude: saude, ocorrencias: srv.map(semMedico) });
const agora = () => new Date().toISOString();
// WhatsApp da empresa (fingido): mensagens recebidas da Ana e a resposta do envio ('evolution' ou 'fora' da lista de teste).
const RECEBIDAS = [{ id: 'm1', chegouEm: HOJE + 'T06:50', texto: 'Bom dia, hoje não consigo ir', textoOculto: false }];
let zapModo = 'evolution';
function gravada(id, c, historico) {
  // Com a mensagem recebida, o servidor fixa a hora da chegada e o canal WhatsApp.
  const msg = c.avisoMensagemId ? RECEBIDAS.find((m) => m.id === c.avisoMensagemId) : null;
  return { id, colaboradorId: c.colaboradorId, tipo: c.tipo, data: c.data, dias: c.dias, matrizLinhaId: c.matrizLinhaId, matrizCategoriaId: c.matrizCategoriaId, matrizSubcategoriaId: c.matrizSubcategoriaId, categoriaNome: c.categoriaNome, subcategoriaNome: c.subcategoriaNome, documentoNome: c.documentoNome, situacao: c.situacao, comunicado: c.comunicado, motivo: c.motivo, observacao: c.observacao, avisoEm: msg ? msg.chegouEm : (c.avisoEm ?? null), avisoCanal: msg ? 'whatsapp' : (c.avisoCanal ?? null), avisoMensagemId: msg ? msg.id : null, entradaPrevista: c.entradaPrevista ?? null, excecaoGrave: !!c.excecaoGrave, excecaoJustificativa: c.excecaoJustificativa ?? null, atestadoCienciaEm: c.atestadoCienciaEm ?? null, atestadoCienciaCanal: c.atestadoCienciaCanal ?? null, atestadoPrazoEm: c.atestadoCienciaEm ? somaH(c.atestadoCienciaEm, 36) : null, atestadoEntregueEm: c.atestadoEntregueEm ?? null, temDadosMedicos: !!c.dadosMedicos, dadosMedicos: c.dadosMedicos ?? null, historico, versao: 1, criadoEm: agora(), atualizadoEm: agora() };
}
function atender(metodo, url, corpo) {
  if (url.pathname.startsWith('/api/dp/ocorrencias-catalogo')) return cat.atender(metodo, url.pathname, corpo);
  const p = url.pathname.replace('/api/dp/ocorrencias', '').split('/').filter(Boolean);
  if (metodo !== 'GET') pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (metodo === 'GET' && !p.length) return [200, { ok: true, data: estado() }];
  if (p[0] === 'importacao') {
    for (const o of corpo.ocorrencias) srv.push(gravada(o.id, o, o.historico));
    return [200, { ok: true, data: { ...estado(), recebidos: corpo.ocorrencias.length, jaExistiam: 0, semColaborador: 0, recusados: 0 } }];
  }
  if (metodo === 'POST' && !p.length) {
    const id = 'o' + proximo++;
    srv.push(gravada(id, corpo, [{ de: null, para: corpo.situacao, por: 'Marco', em: agora() }]));
    return [201, { ok: true, data: { ...estado(), id } }];
  }
  if (metodo === 'PUT' && p.length === 1) {
    const atual = srv.find((x) => x.id === p[0]);
    const mantido = atual.dadosMedicos;
    Object.assign(atual, gravada(atual.id, corpo, atual.historico), { versao: atual.versao + 1 });
    if (!('dadosMedicos' in corpo)) Object.assign(atual, { dadosMedicos: mantido, temDadosMedicos: !!mantido });
    return [200, { ok: true, data: { ...estado(), id: atual.id } }];
  }
  if (metodo === 'POST' && p[1] === 'whatsapp') {
    const data = zapModo === 'fora' ? { canal: 'link', motivo: 'fora_da_lista', link: 'https://wa.me/5532999990001?text=x' } : { canal: 'evolution', enviadoEm: agora() };
    return [200, { ok: true, data }];
  }
  if (p[1] === 'cancelar') {
    const atual = srv.find((x) => x.id === p[0]);
    atual.historico = [...atual.historico, { de: atual.situacao, para: 'cancelado', por: 'Marco', em: agora() }];
    Object.assign(atual, { situacao: 'cancelado', versao: atual.versao + 1 });
    return [200, { ok: true, data: estado() }];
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
async function abrir(semente) {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript(([sessao, local]) => {
    sessionStorage.setItem('cicluz-sync-aba', sessao);
    if (local && !sessionStorage.getItem('semeado')) { localStorage.setItem('cicluz-ocorrencias-v1', local); sessionStorage.setItem('semeado', '1'); }
  }, [JSON.stringify(SESSAO_LOCAL), semente ? JSON.stringify(semente) : null]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route('**/api/dp/colaboradores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: saude, colaboradores } }) }));
  await s.route(/\/api\/dp\/ocorrencias/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Ana Teste'));
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showOccurrences(); });
  await s.waitForFunction(() => window.CicluzOccurrences.list().length > 0 || document.querySelector('#occurrences-view .compras-vazio')?.textContent.includes('Nenhuma'));
  return { ctx, s };
}
const janela = (s) => s.locator('dialog[open]').last();
// O lançamento mostra uma etapa por vez (todas montadas): a etapa à vista e a do campo.
const etapaAtual = (j) => j.locator('form > .compras-etapa').evaluateAll((l) => l.findIndex((e) => e.style.display !== 'none'));
const etapaDo = (loc) => loc.evaluate((n) => { const e = n.closest('form > .compras-etapa'); return e ? [...e.parentElement.querySelectorAll(':scope > .compras-etapa')].indexOf(e) : -1; });
/** Vai à etapa i: pelo anel (que só libera a etapa cujas anteriores estão certas) ou, sem ele, pelo Avançar (que para na etapa com erro). */
async function irPara(j, i) {
  if ((await etapaAtual(j)) === i) return;
  const b = j.locator(`.stepper-anel button[aria-label^="Etapa ${i + 1}"]`);
  if (await b.count() && await b.isEnabled() && (await b.getAttribute('aria-disabled')) !== 'true') await b.click();
  for (let k = 0; k < 5 && (await etapaAtual(j)) < i; k++) {
    const antes = await etapaAtual(j);
    await j.getByRole('button', { name: 'Avançar' }).click();
    if ((await etapaAtual(j)) === antes) break;
  }
}
/** O campo pelo nome, já na etapa dele. */
async function campo(j, rotulo) {
  const c = (typeof rotulo === 'string' ? j.getByLabel(rotulo, { exact: true }) : j.getByLabel(rotulo)).first();
  const i = await etapaDo(c);
  if (i >= 0) await irPara(j, i);
  return c;
}
/** Salvar Ocorrência: na revisão (ou já, editando); com erro, o Avançar para na etapa e mostra o que falta. */
async function salvar(j) {
  for (let k = 0; k < 6; k++) {
    const b = j.getByRole('button', { name: 'Salvar Ocorrência' });
    if (await b.isVisible()) return b.click();
    const antes = await etapaAtual(j);
    await j.getByRole('button', { name: 'Avançar' }).click();
    if ((await etapaAtual(j)) === antes) return;
  }
}
const erroDe = (j) => j.locator('.profiles-error').allInnerTexts();
async function preencher(s, { tipo, dias, comunicado }) {
  await s.evaluate(() => window.CicluzOccurrences.show({ collaboratorId: 'c1' }));
  const j = janela(s);
  await (await campo(j, 'Tipo de ocorrência')).selectOption(tipo);
  // Categoria e subcategoria da matriz (DES - Tipos de Ocorrência): a primeira cadastrada para o tipo.
  for (const nome of ['Categoria', 'Subcategoria']) {
    const sel = await campo(j, nome);
    if (await sel.count() && await sel.isVisible() && await sel.isEnabled()) {
      const valor = await sel.evaluate((n) => [...n.options].find((o) => o.value)?.value || '');
      if (valor) await sel.selectOption(valor);
    }
  }
  if (dias !== undefined) await (await campo(j, 'Quantidade de dias')).fill(String(dias));
  await (await campo(j, 'Foi comunicado?')).selectOption(comunicado);
  return j;
}
/** A linha da ocorrência na lista; tocar abre a ocorrência com o que fazer com ela. */
const linhas = (tela) => tela.locator('.ocorrencias-lista > .compras-linha');
async function acao(s, linha, nome) {
  await linha.click();
  await janela(s).getByRole('button', { name: nome }).click();
}

try {
  // 1. Transferência do aparelho: uma vez, e a chave local some
  const { ctx, s } = await abrir(LOCAL);
  const tela = s.locator('#occurrences-view');
  await linhas(tela).filter({ hasText: 'FALTA INJUSTIFICADA' }).first().waitFor();
  const imp = ultimo('/importacao')?.corpo;
  const o1 = imp?.ocorrencias[0];
  ok(imp?.ocorrencias.length === 1 && o1.id === 'loc1' && o1.tipo === 'falta_injustificada' && o1.situacao === 'nao_justificada' && o1.comunicado === false, 'a ocorrência do aparelho vai ao servidor com os códigos (a sem tipo conhecido fica de fora)');
  ok(o1?.historico.length === 2 && o1.historico[1].de === 'pendente' && o1.historico[1].para === 'nao_justificada' && o1.historico[1].por === 'Rodrigo', 'o histórico de decisões vai junto');
  const local = await s.evaluate(() => ({ chave: localStorage.getItem('cicluz-ocorrencias-v1'), reserva: JSON.parse(localStorage.getItem('cicluz-ocorrencias-v1-nao-transferidas') || '{"records":[]}'), audio: JSON.parse(localStorage.getItem('cicluz-ocorrencias-audio-v1') || '{}') }));
  ok(local.chave === null, 'depois da transferência a chave local some');
  ok(local.reserva.records.length === 1 && local.reserva.records[0].id === 'loc2', 'a que não entrou fica na cópia de segurança do navegador (nunca some)');
  ok(local.audio.loc1?.id === 'aud-1', 'o áudio continua ligado à ocorrência neste aparelho');
  ok(/transferidas ao servidor: 1\./.test(await tela.locator('[role=status]', { hasText: 'transferidas ao servidor' }).innerText()), 'o sucesso da transferência é um aviso de status');
  ok(/^1 ocorrência do navegador não entrou no servidor.*cópia de segurança/.test(await tela.locator('[role=alert]', { hasText: 'não entrou' }).innerText()), 'o que ficou de fora é avisado como alerta, com o que fazer');
  const nomes = await tela.locator('form select').first().evaluate((s) => [...s.options].map((o) => o.text));
  ok(nomes.includes('Bia Período (em período de teste)') && !nomes.some((n) => n.startsWith('Caio')), 'candidato em período de teste aparece para receber ocorrência; sem período, não ' + JSON.stringify(nomes));
  // A falta que veio do aparelho (Não justificada); a falta com aviso do 09a, de hoje, fica acima dela na lista.
  const linhaLoc = linhas(tela).filter({ hasText: 'FALTA INJUSTIFICADA' }).filter({ hasText: 'Não justificada' }).first();
  ok(!cat.ultimo('/importacao'), 'sem catálogo no servidor, nada é criado sozinho (a carga inicial é por clique do administrador)');
  const cargaErro = await s.evaluate(async () => { try { const r = await window.CicluzOcorrenciasCatalogoApi.criarCargaInicial(); return r.erro || ''; } catch (e) { return 'exceção: ' + e.message; } });
  ok(!cargaErro, 'a carga inicial vai ao servidor sem erro ' + cargaErro);
  const carga = cat.ultimo('/importacao')?.corpo.linhas || [];
  ok(carga.length > 0 && carga.every((l) => /^[A-E]$/.test(l.grupo) && l.nivel === null) && carga.filter((l) => l.tipo === 'falta_justificada').every((l) => l.grupo === 'E'), 'a carga inicial vai ao servidor com o grupo de cada linha (' + carga.length + ')');
  ok(await s.evaluate(() => localStorage.getItem('cicluz-ocorrencias-catalogo-v1')) === null, 'o catálogo não é gravado no navegador');
  // O DP define o nível (Leve) nas linhas com punição; a tela relê o catálogo.
  for (const l of cat.linhas) if (l.grupo !== 'E') l.nivel = 'leve';
  await s.evaluate(() => window.CicluzOccurrenceCatalog.carregar());
  ok(/Não justificada/.test(await linhaLoc.innerText()) && /Ana Teste/.test(await linhaLoc.innerText()), 'a lista mostra o rótulo da situação e o nome da pessoa');

  // 2. Nova falta justificada com dados médicos: vai ao servidor; nada no navegador
  let j = await preencher(s, { tipo: 'FALTA JUSTIFICADA', dias: 2, comunicado: 'SIM' });
  await (await campo(j, 'CID Nº')).fill('J11');
  await (await campo(j, 'CRM')).fill('12345-mg');
  await (await campo(j, 'Clínica / Posto / Hospital')).fill('UPA Centro');
  await salvar(j);
  await s.getByText(/Ocorrência salva: FALTA JUSTIFICADA · Ana Teste/).first().waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('não salvou: ' + (await erroDe(j)).join(' | '));
  });
  const post = ultimo('/api/dp/ocorrencias')?.corpo;
  ok(post?.tipo === 'falta_justificada' && post.situacao === 'pendente' && post.dias === 2 && post.comunicado === true && post.versao === null, 'a ocorrência nova vai com tipo, situação, dias e comunicado ' + JSON.stringify(post && { tipo: post.tipo, situacao: post.situacao }));
  ok(post?.dadosMedicos?.cid === 'J11' && post.dadosMedicos.crm === '12345-MG' && post.dadosMedicos.clinica === 'UPA Centro' && post.dadosMedicos.medico === null, 'os dados médicos vão ao servidor (quem vê saúde)');
  ok(await s.evaluate(() => localStorage.getItem('cicluz-ocorrencias-v1')) === null, 'nada é gravado no navegador');

  // 2b. Avisos e escada (só avisam e sugerem; nada é aplicado nem bloqueado)
  j = await preencher(s, { tipo: 'FALTA JUSTIFICADA', dias: 30, comunicado: 'SIM' });
  const regras = j.locator('.occurrences-rules');
  await irPara(j, 1);
  await regras.getByText(/exame de retorno é obrigatório/).waitFor({ timeout: 3000 }).catch(() => {});
  let aviso = await regras.innerText();
  ok(/exame de retorno é obrigatório/.test(aviso) && /32 dias de atestado em 60 dias/.test(aviso), 'falta justificada de 30 dias avisa o exame de retorno e o INSS (somando o atestado anterior) ' + JSON.stringify(aviso));
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Bloco 08d: afastamento pede dias, aceita dado médico e avisa o exame de retorno a partir de 30 dias
  j = await preencher(s, { tipo: 'AFASTAMENTO', dias: 35, comunicado: 'SIM' });
  await regras.getByText(/Afastamento de 35 dias/).waitFor({ timeout: 3000 }).catch(() => {});
  ok(/Afastamento de 35 dias: o exame de retorno é obrigatório/.test(await regras.innerText()), 'afastamento de 35 dias avisa o exame de retorno');
  await irPara(j, 1);
  ok(/Afastamento de 35 dias: o exame de retorno é obrigatório/.test(await regras.innerText()), 'na etapa Categoria e dias, o aviso aparece');
  ok(await (await campo(j, 'Quantidade de dias')).isVisible() && await (await campo(j, 'CID Nº')).isVisible(), 'afastamento mostra os dias e os dados médicos');
  await (await campo(j, 'Tipo de ocorrência')).selectOption('RECONHECIMENTO');
  await irPara(j, 1);
  ok(!(await j.getByLabel('Quantidade de dias', { exact: true }).isVisible()), 'reconhecimento não pede dias');
  await irPara(j, 2);
  ok(!(await j.getByLabel('CID Nº', { exact: true }).isVisible()), 'nem dados médicos');
  // Fechar e abrir outra na mesma hora (o close da janela fechada chega depois): a janela nova continua aberta (CI de 16/12/2026).
  await s.evaluate(() => { document.querySelector('dialog[open]').close(); window.CicluzOccurrences.show({ collaboratorId: 'c1' }); });
  await s.waitForTimeout(300);
  ok(await janela(s).getByLabel('Tipo de ocorrência', { exact: true }).first().isVisible(), 'fechar e abrir na mesma hora: a janela nova não fecha sozinha');
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  j = await preencher(s, { tipo: 'ADVERTÊNCIA', comunicado: 'SIM' });
  await (await campo(j, /^Data da ocorrência/)).fill(diaBR(menosDias(HOJE, 40)));
  await irPara(j, 1);
  aviso = await regras.innerText();
  ok(/Sugestão da escada \(Leve\): Comunicado formal/.test(aviso) && /Nenhuma medida anterior/.test(aviso), 'sem medida anterior, a escada Leve sugere o comunicado formal ' + JSON.stringify(aviso));
  ok(/40 dias depois do fato \(limite configurado: 30\)/.test(aviso), 'medida lançada 40 dias depois do fato avisa a imediatidade');
  ok(/Leve/.test(await j.locator('.matrix-panel').innerText()), 'o apoio à decisão mostra o nível do cadastro');
  await salvar(j);
  await s.getByText(/Ocorrência salva: ADVERTÊNCIA/).first().waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('advertência não salvou: ' + (await erroDe(j)).join(' | '));
  });
  j = await preencher(s, { tipo: 'ADVERTÊNCIA', comunicado: 'SIM' });
  await irPara(j, 1);
  await regras.getByText(/Sugestão da escada/).waitFor({ timeout: 3000 }).catch(() => {});
  aviso = await regras.innerText();
  ok(/Sugestão da escada \(Leve\): Advertência escrita\.\s+1 medida anterior nesta categoria e nível/.test(aviso), 'com 1 medida anterior na mesma categoria e nível, sugere o passo seguinte ' + JSON.stringify(aviso));
  ok(/atestado cobrindo este dia e a ausência foi comunicada/.test(aviso), 'há atestado cobrindo o dia: avisa que o atestado abona a falta');
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));

  // 2c. Bloco 09a: aviso de falta 20 min antes da entrada → fora do prazo → medida sugerida (só sugere)
  j = await preencher(s, { tipo: 'ADVERTÊNCIA', comunicado: 'SIM' });
  ok(!(await j.getByLabel('Entrada prevista no dia', { exact: true }).isVisible()), 'fora da falta, os campos do aviso não aparecem');
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  j = await preencher(s, { tipo: 'FALTA INJUSTIFICADA', dias: 1, comunicado: 'SIM' });
  await (await campo(j, /^Data do aviso/)).fill(diaBR(HOJE));
  await (await campo(j, 'Hora do aviso')).fill('07:40');
  await (await campo(j, 'Por onde avisou')).selectOption('whatsapp');
  await (await campo(j, 'Entrada prevista no dia')).fill('08:00');
  const notaAviso = await j.locator('.occurrences-aviso').innerText();
  ok(/Aviso fora do prazo: precisava ser até \d\d\/\d\d às 07h35 \(25 min antes da entrada, Parâmetros de DES - Tipos de Ocorrência\)/.test(notaAviso) && /Veio 20 min antes/.test(notaAviso) && /Cabe medida pela falta de aviso/.test(notaAviso), 'aviso 20 min antes com prazo de 25 min (do servidor): fora do prazo, cabe medida ' + JSON.stringify(notaAviso));
  ok(await j.getByRole('button', { name: 'Confirmar pelo WhatsApp' }).isVisible(), 'com o aviso preenchido, aparece a confirmação pelo WhatsApp (link wa.me)');
  ok(!(await j.getByLabel('Justificativa da exceção grave', { exact: true }).isVisible()), 'a justificativa só aparece com a exceção grave marcada');
  await salvar(j);
  await s.getByText(/Ocorrência salva: FALTA INJUSTIFICADA/).first().waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('falta com aviso não salvou: ' + (await erroDe(j)).join(' | '));
  });
  const postAviso = ultimo('/api/dp/ocorrencias')?.corpo;
  ok(postAviso?.avisoEm === HOJE + 'T07:40' && postAviso.avisoCanal === 'whatsapp' && postAviso.entradaPrevista === '08:00' && postAviso.excecaoGrave === false && postAviso.excecaoJustificativa === null, 'o aviso vai ao servidor em hora local ' + JSON.stringify(postAviso && { em: postAviso.avisoEm, canal: postAviso.avisoCanal }));
  const linhaAviso = linhas(tela).filter({ hasText: 'fora do prazo' }).first();
  ok(await linhaAviso.count() === 1, 'a linha mostra "Comunicado: SIM · fora do prazo"');
  const qtdAntes = pedidos.length;
  await acao(s, linhaAviso, 'Lançar medida pela falta de aviso');
  j = janela(s);
  ok((await j.getByLabel('Tipo de ocorrência', { exact: true }).inputValue()) === 'ADVERTÊNCIA' && /Falta de .* sem aviso no prazo da empresa\./.test(await j.getByLabel('Motivo declarado pelo colaborador', { exact: true }).inputValue()), 'o botão abre uma advertência nova, com a mesma pessoa, data e o motivo preenchidos');
  ok(pedidos.length === qtdAntes, 'nada é gravado sozinho');
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Edição: exceção grave tira a sugestão
  await acao(s, linhaAviso, 'Editar ocorrência');
  j = janela(s);
  ok((await j.getByLabel('Hora do aviso', { exact: true }).inputValue()) === '07:40', 'ao editar, o aviso gravado volta para os campos');
  await (await campo(j, 'Exceção grave (situação grave e atípica)?')).selectOption('SIM');
  await (await campo(j, 'Justificativa da exceção grave')).fill('Internação do filho');
  ok(/Exceção grave registrada/.test(await j.locator('.occurrences-aviso').innerText()) && !/Cabe medida/.test(await j.locator('.occurrences-aviso').innerText()), 'com a exceção grave, a tela não sugere medida');
  await salvar(j);
  await s.getByText(/Ocorrência atualizada: FALTA INJUSTIFICADA/).first().waitFor({ timeout: 5000 });
  const putAviso = ultimo('/api/dp/ocorrencias/')?.corpo;
  ok(putAviso?.excecaoGrave === true && putAviso.excecaoJustificativa === 'Internação do filho', 'a exceção vai ao servidor com a justificativa');

  // 2d. Bloco 09b: atestado pendente na falta. Prazo de 36 h (do servidor), ciência há 3 dias → vencido; entregue → no prazo.
  j = await preencher(s, { tipo: 'FALTA INJUSTIFICADA', dias: 1, comunicado: 'NÃO' });
  ok(await j.getByLabel('Vai entregar atestado?', { exact: true }).isVisible() && !(await j.getByLabel('Hora da ciência', { exact: true }).isVisible()), 'na falta aparece "Vai entregar atestado?"; os campos só com Sim');
  await j.getByLabel('Vai entregar atestado?', { exact: true }).selectOption('SIM');
  const dCiencia = menosDias(HOJE, 3);
  await (await campo(j, /^Data da ocorrência/)).fill(diaBR(dCiencia));
  await (await campo(j, /^Ciência do prazo em/)).fill(diaBR(dCiencia));
  await (await campo(j, 'Hora da ciência')).fill('09:00');
  await (await campo(j, 'Por onde foi avisada')).selectOption('ligacao');
  const notaAt = await j.locator('.occurrences-atestado').innerText();
  ok(/Prazo do atestado vencido em \d\d\/\d\d às 21h00 sem entrega: a falta segue sem justificativa/.test(notaAt) && /Prazo de 36 h a partir da ciência/.test(notaAt), 'ciência há 3 dias com prazo de 36 h (do servidor): vencido, só sugere ' + JSON.stringify(notaAt));
  ok(!(await j.getByRole('button', { name: 'Lembrar pelo WhatsApp' }).isVisible()), 'antes de salvar o prazo é prévia: sem lembrete');
  await salvar(j);
  await s.getByText(/Ocorrência salva: FALTA INJUSTIFICADA/).first().waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('falta com atestado não salvou: ' + (await erroDe(j)).join(' | '));
  });
  const postAt = ultimo('/api/dp/ocorrencias')?.corpo;
  ok(postAt?.atestadoCienciaEm === dCiencia + 'T09:00' && postAt.atestadoCienciaCanal === 'ligacao' && postAt.atestadoEntregueEm === null && !('atestadoPrazoEm' in postAt), 'a ciência vai ao servidor; o prazo não (é do servidor) ' + JSON.stringify(postAt && { c: postAt.atestadoCienciaEm }));
  ok(await tela.locator('.dp-painel').getByText('Vencido', { exact: true }).count() === 1, 'os atestados pendentes mostram o vencido (a lista não repete)');
  const linhaAt = linhas(tela).filter({ hasText: 'atestado vencido' }).first();
  ok(await linhaAt.count() === 1, 'a linha mostra "Atestado vencido"');
  await acao(s, linhaAt, 'Editar ocorrência');
  j = janela(s);
  ok((await j.getByLabel('Hora da ciência', { exact: true }).inputValue()) === '09:00', 'ao editar, a ciência gravada volta para os campos');
  await irPara(j, 3);
  ok(await j.getByRole('button', { name: 'Lembrar pelo WhatsApp' }).isVisible(), 'com o prazo gravado e vencido, aparece o lembrete pelo WhatsApp (link wa.me)');
  await (await campo(j, /^Atestado entregue em/)).fill(diaBR(menosDias(HOJE, 2)));
  await (await campo(j, 'Hora da entrega')).fill('10:00');
  ok(/Atestado entregue no prazo/.test(await j.locator('.occurrences-atestado').innerText()) && !(await j.getByRole('button', { name: 'Lembrar pelo WhatsApp' }).isVisible()), 'entregue antes do prazo: no prazo, sem lembrete');
  await salvar(j);
  await s.getByText(/Ocorrência atualizada: FALTA INJUSTIFICADA/).first().waitFor({ timeout: 5000 });
  ok(ultimo('/api/dp/ocorrencias/')?.corpo?.atestadoEntregueEm === menosDias(HOJE, 2) + 'T10:00', 'a entrega vai ao servidor');
  ok(await linhas(tela).filter({ hasText: 'atestado entregue' }).count() >= 1 && await tela.locator('.dp-painel').getByText('Vencido', { exact: true }).count() === 0, 'a linha mostra "Atestado entregue" e o painel não mostra mais o vencido');

  // 2e. WhatsApp da empresa ligado (Evolution, TESTE). Até aqui a situação não respondia (canal desligado: wa.me, como antes).
  const PASTA = process.argv[2];
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const json = (data) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });
  const pedidasRecebidas = [];
  // Sem "Dado de saúde" o servidor manda só a hora (P-88): textoOculto e texto null.
  let recebidasOcultas = false;
  const recebidasDaVez = () => (recebidasOcultas ? RECEBIDAS.map((m) => ({ ...m, texto: null, textoOculto: true })) : RECEBIDAS);
  await s.route('**/api/whatsapp/situacao', (r) => r.fulfill(json({ ativo: true })));
  await s.route('**/api/whatsapp/recebidas**', (r) => { pedidasRecebidas.push(new URL(r.request().url()).search); return r.fulfill(json({ ativo: true, mensagens: recebidasDaVez() })); });
  j = await preencher(s, { tipo: 'FALTA INJUSTIFICADA', dias: 1, comunicado: 'SIM' });
  await j.getByRole('button', { name: 'Usar mensagem recebida' }).waitFor({ timeout: 3000 });
  await (await campo(j, /^Data do aviso/)).fill(diaBR(HOJE));
  await (await campo(j, 'Hora do aviso')).fill('07:00');
  ok(!(await j.getByRole('button', { name: 'Confirmar pelo WhatsApp' }).isVisible()) && await j.getByText('Salve a ocorrência para confirmar pelo WhatsApp da empresa.').isVisible(), 'canal ligado: sem ocorrência gravada, a confirmação espera o salvar (nada de wa.me)');
  await j.getByRole('button', { name: 'Usar mensagem recebida' }).click();
  const recebida = j.locator('.occurrences-recebidas .compras-linha', { hasText: 'Bom dia, hoje não consigo ir' });
  await recebida.waitFor({ timeout: 3000 });
  ok(pedidasRecebidas.at(-1) === '?colaboradorId=c1&dia=' + HOJE, 'as recebidas são pedidas pela pessoa e pelo dia da falta ' + pedidasRecebidas.at(-1));
  await recebida.getByRole('button', { name: 'Usar esta' }).click();
  const horaAviso = j.getByLabel('Hora do aviso', { exact: true });
  ok((await horaAviso.inputValue()) === '06:50' && await horaAviso.isDisabled() && (await j.getByLabel('Por onde avisou', { exact: true }).inputValue()) === 'whatsapp' && await j.getByLabel('Por onde avisou', { exact: true }).isDisabled(), 'a mensagem escolhida trava a hora (a da chegada) e o canal WhatsApp');
  ok(/a hora é a da chegada/.test(await j.locator('.occurrences-aviso').innerText()), 'a nota diz que a hora é a da chegada');
  await j.getByLabel('Entrada prevista no dia', { exact: true }).fill('08:00');
  await salvar(j);
  await s.getByText(/Ocorrência salva: FALTA INJUSTIFICADA/).first().waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('falta pela mensagem não salvou: ' + (await erroDe(j)).join(' | '));
  });
  const postMsg = ultimo('/api/dp/ocorrencias')?.corpo;
  ok(postMsg?.avisoMensagemId === 'm1' && postMsg.avisoEm === HOJE + 'T06:50' && postMsg.avisoCanal === 'whatsapp', 'a mensagem escolhida vai ao servidor como o aviso ' + JSON.stringify(postMsg && { id: postMsg.avisoMensagemId, em: postMsg.avisoEm }));
  const linhaMsg = linhas(tela).filter({ hasText: 'no prazo' }).first();
  await acao(s, linhaMsg, 'Editar ocorrência');
  j = janela(s);
  await irPara(j, 3);
  ok(await j.getByLabel('Hora do aviso', { exact: true }).isDisabled() && await j.getByRole('button', { name: 'Não usar a mensagem' }).isVisible(), 'ao editar, o aviso pela mensagem volta travado, com "Não usar a mensagem"');
  recebidasOcultas = true;
  await j.getByRole('button', { name: 'Não usar a mensagem' }).click();
  await j.getByRole('button', { name: 'Usar mensagem recebida' }).click();
  const oculta = j.locator('.occurrences-recebidas .compras-linha', { hasText: 'Texto visível só com' });
  await oculta.waitFor({ timeout: 3000 });
  ok(!/Bom dia/.test(await j.locator('.occurrences-recebidas').innerText()), 'sem Dado de saúde a lista mostra só a hora, sem o texto');
  await oculta.getByRole('button', { name: 'Usar esta' }).click();
  ok((await j.getByLabel('Hora do aviso', { exact: true }).inputValue()) === '06:50', 'escolhida pela hora, a mensagem trava o aviso do mesmo jeito');
  recebidasOcultas = false;
  const idMsg = postMsg && srv.find((x) => x.avisoMensagemId === 'm1')?.id;
  await j.getByRole('button', { name: 'Confirmar pelo WhatsApp' }).click();
  await j.getByText(/Enviado pelo WhatsApp da empresa às \d\d:\d\d\./).waitFor({ timeout: 3000 }).catch(() => {});
  ok(ultimo('/' + idMsg + '/whatsapp')?.corpo?.finalidade === 'aviso_confirmacao' && await j.getByText(/Enviado pelo WhatsApp da empresa às \d\d:\d\d\./).isVisible(), 'gravada: a confirmação sai pelo servidor e a tela diz a hora');
  zapModo = 'fora';
  await j.getByRole('button', { name: 'Confirmar pelo WhatsApp' }).click();
  await j.getByText(/fora da lista de teste/).waitFor({ timeout: 3000 }).catch(() => {});
  const ferramentas = j.locator('.people-banner-tools', { hasText: 'fora da lista de teste' });
  ok(await ferramentas.getByRole('button', { name: 'Abrir no WhatsApp' }).isVisible() && (await ferramentas.getByRole('button', { name: 'Confirmar pelo WhatsApp' }).count()) === 0, 'fora da lista: o mesmo botão vira "Abrir no WhatsApp" (wa.me), sem botão duplicado');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    await ferramentas.scrollIntoViewIfNeeded();
    const sobra = await j.evaluate((d) => d.scrollWidth - d.clientWidth);
    ok(sobra <= 0, `${largura}px: o aviso pelo WhatsApp sem rolagem para o lado (${sobra})`);
    if (PASTA) await s.screenshot({ path: `${PASTA}/ocorrencias-whatsapp-${largura}.png` });
  }
  await s.setViewportSize({ width: 1024, height: 900 });
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Lembrete do atestado pelos detalhes da ocorrência gravada (prazo vencido).
  zapModo = 'evolution';
  j = await preencher(s, { tipo: 'FALTA INJUSTIFICADA', dias: 1, comunicado: 'NÃO' });
  await j.getByLabel('Vai entregar atestado?', { exact: true }).selectOption('SIM');
  await (await campo(j, /^Data da ocorrência/)).fill(diaBR(dCiencia));
  await (await campo(j, /^Ciência do prazo em/)).fill(diaBR(dCiencia));
  await (await campo(j, 'Hora da ciência')).fill('09:00');
  await (await campo(j, 'Por onde foi avisada')).selectOption('ligacao');
  await salvar(j);
  await s.getByText(/Ocorrência salva: FALTA INJUSTIFICADA/).first().waitFor({ timeout: 5000 });
  const idAt = srv.at(-1).id;
  await linhas(tela).filter({ hasText: 'atestado vencido' }).first().click();
  j = janela(s);
  await j.getByRole('button', { name: 'Lembrar pelo WhatsApp' }).click();
  await j.getByText(/Enviado pelo WhatsApp da empresa às/).waitFor({ timeout: 3000 }).catch(() => {});
  ok(ultimo('/' + idAt + '/whatsapp')?.corpo?.finalidade === 'atestado_lembrete' && await j.getByText(/Enviado pelo WhatsApp da empresa às/).isVisible(), 'o lembrete do atestado sai pelo servidor a partir dos detalhes');
  if (PASTA) { await s.setViewportSize({ width: 390, height: 800 }); await s.screenshot({ path: `${PASTA}/ocorrencias-lembrete-390.png` }); await s.setViewportSize({ width: 1024, height: 900 }); }
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));

  // 3. As regras da tela são as do servidor: suspensão até 30 dias, sem pedido ao servidor
  const antes = pedidos.length;
  // Os dias por último: com 31, o Avançar para na etapa dos dias.
  j = await preencher(s, { tipo: 'SUSPENSÃO', dias: 2, comunicado: 'SIM' });
  await (await campo(j, 'Quantidade de dias')).fill('31');
  await salvar(j);
  await j.getByText(/A suspensão não pode passar de 30 dias consecutivos/).first().waitFor();
  ok(pedidos.length === antes && (await etapaAtual(j)) === 1, 'suspensão de 31 dias não sai do aparelho: o Avançar para na etapa dos dias');
  // Formalizar suspensão é do DP: sem a permissão (podeFormalizar falso no servidor fingido), a tela recusa antes de enviar.
  await (await campo(j, 'Quantidade de dias')).fill('2');
  await (await campo(j, /^Status da ocorrência/)).selectOption({ label: 'Aprovado para formalização' });
  await salvar(j);
  ok(await j.getByText(/da formalização em diante, são do DP/).first().waitFor({ timeout: 3000 }).then(() => true, () => false) && pedidos.length === antes, 'formalizar suspensão sem a permissão do DP é recusado na tela');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await j.evaluate((d) => d.scrollWidth - d.clientWidth);
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0 && pagina <= 0, `${largura}px: a janela da ocorrência sem rolagem para o lado (${sobra}/${pagina})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));

  // 4. Sem Excluir; Cancelar vai ao servidor e a ocorrência fica no histórico
  ok(await tela.getByRole('button', { name: 'Excluir ocorrência' }).count() === 0, 'não há botão Excluir (a ocorrência não se apaga)');
  await acao(s, linhaLoc, 'Cancelar ocorrência');
  await janela(s).getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await s.getByText('Ocorrência cancelada.').first().waitFor();
  ok(!!ultimo('/loc1/cancelar') && ultimo('/loc1/cancelar').corpo.versao === 1, 'cancelar vai ao servidor com a versão');
  ok((await linhas(tela).filter({ hasText: 'FALTA INJUSTIFICADA' }).filter({ hasText: 'Cancelada' }).count()) === 1, 'a cancelada continua na lista');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(pagina <= 0, `${largura}px: a lista sem rolagem da página para o lado (${pagina})`);
  }
  // 5. Quem não vê saúde: não vê os campos médicos, vê o aviso, e editar não manda dado médico (o servidor mantém). Mesmo navegador
  // (a matriz de categorias é a mesma; no site ela sincroniza entre aparelhos).
  saude = false;
  await s.reload({ waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Ana Teste'));
  // A ficha do colaborador, aberta antes da tela de ocorrências, mostra as ocorrências quando o servidor responde.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showCollaborators({ personId: 'c1' }); });
  ok(await s.locator('#collaborators-view, .view.show').getByText(/Ocorrência FALTA JUSTIFICADA de/).first().waitFor({ timeout: 5000 }).then(() => true, () => false), 'a ficha do colaborador mostra as ocorrências sem abrir a tela delas');
  await s.evaluate(() => window.showOccurrences());
  await s.waitForFunction(() => window.CicluzOccurrences.list().length > 1);
  const b = { s, ctx };
  const tela2 = b.s.locator('#occurrences-view');
  const linhaJ = linhas(tela2).filter({ hasText: 'FALTA JUSTIFICADA' }).first();
  await linhaJ.waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('lista depois de recarregar: ' + JSON.stringify(await b.s.evaluate(() => ({ visivel: document.getElementById('occurrences-view').classList.contains('show'), linhas: [...document.querySelectorAll('#occurrences-view .ocorrencias-lista > .compras-linha')].map((t) => t.innerText.slice(0, 80)), nota: document.querySelector('#occurrences-view [role=alert]')?.textContent }))));
  });
  await acao(b.s, linhaJ, 'Editar ocorrência');
  const j2 = janela(b.s);
  await irPara(j2, 2);
  ok(await j2.getByLabel('CID Nº', { exact: true }).isHidden(), 'sem "Dado de saúde", os campos médicos ficam escondidos');
  ok(await j2.getByText(/só quem edita pessoas e tem “Dado de saúde” liberado na conta vê e preenche/).isVisible(), 'e a tela explica por quê');
  await (await campo(j2, 'Quantidade de dias')).fill('3');
  await salvar(j2);
  await b.s.getByText(/Ocorrência atualizada: FALTA JUSTIFICADA/).first().waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('não salvou: ' + (await j2.locator('.profiles-error').allInnerTexts()).join(' | '));
  });
  const put = ultimo('/api/dp/ocorrencias/o1')?.corpo;
  ok(put && put.dias === 3 && !('dadosMedicos' in put) && put.versao === 1, 'editar sem "Dado de saúde" não manda dado médico ' + JSON.stringify(put && { dias: put.dias, versao: put.versao }));
  ok(srv.find((x) => x.id === 'o1').dadosMedicos?.cid === 'J11', 'e o dado médico gravado continua lá');
  await b.ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
