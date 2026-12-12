// DES - Ficha de Cargos: "Rotina do setor na Agenda" (DP 14.5), no navegador. A API é FINGIDA aqui, com o contrato de
// servidor/api/src/dp/rotina-setor.controller.ts (banco, Agenda e permissões: servidor/tests/integracao/dp-rotina-setor.test.ts).
// Confere: a situação de cada setor da ficha, Levar (manda os setores e as atividades primárias da ficha), a ficha que muda depois
// (incluir uma sugestão das etapas pede Atualizar), Tirar com confirmação e foco, teclado, quem só vê, sem acesso, falha ao ler e ao
// gravar, 390/768/1024/1440 nos temas claro e escuro sem rolagem para o lado e nenhum erro de JavaScript. Desde 10/12/2026: o selo
// de cada setor, a linha de números, as atividades que vão (details) e o atalho "Abrir a Agenda" na lista "Rotina do setor".
// Dados fictícios. Uso: node tests/fichas-rotina-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = (() => {
  let n = 0;
  const no = (name, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: name.slice(0, 3), name, color: '#2563eb', children: filhos });
  return [no('Operação de Loja', [no('Caixa', [no('Principal')]), no('Limpeza')])];
})();
const NOMES = { o1: 'Operação de Loja', o2: 'Caixa', o3: 'Principal', o4: 'Limpeza' };
const CHAVE = 'cicluz-job-profiles-v1';
const ETAPAS = { o2: { nome: 'Caixa', etapas: [7], produtos: { transformar: [{ produto: 'Café', cozinha: 'Copa' }], venda: [] } } };
let modo = 'ok'; // 'ok' | 'leitor' | 'sem-acesso' | 'falha-ler' | 'falha-gravar'
let naAgenda = []; // as rotinas "no servidor"
const puts = [];

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
const resposta = () => ({ ok: true, data: { podeEditar: modo !== 'leitor', rotinas: naAgenda } });

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, o]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!localStorage.getItem('cicluz-org-seed-v1')) {
      localStorage.setItem('cicluz-location-tree-v1', o);
      localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 }));
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify({ tree: ARVORE, history: [] })]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/setor-etapas/**', (r) => {
    const localId = decodeURIComponent(new URL(r.request().url()).pathname.split('/').at(-1));
    const e = ETAPAS[localId] || { nome: NOMES[localId] || localId, etapas: [], produtos: { transformar: [], venda: [] } };
    return json(r, 200, { ok: true, data: { localId, ...e, podeEditar: true } });
  });
  await s.route('**/api/dp/rotina-setor/**', async (r) => {
    const req = r.request();
    const cargoId = decodeURIComponent(new URL(req.url()).pathname.split('/').at(-1));
    if (req.method() === 'GET') {
      if (modo === 'sem-acesso') return json(r, 403, { title: 'Sem permissão', status: 403, code: 'DP_ROTINA_SETOR_SEM_ACESSO' });
      if (modo === 'falha-ler') return json(r, 500, { title: 'Erro interno.', status: 500, code: 'ERRO' });
      return json(r, 200, resposta());
    }
    const corpo = JSON.parse(req.postData() || '{}');
    puts.push({ cargoId, ...corpo });
    if (modo === 'falha-gravar') return json(r, 409, { title: 'A Agenda ainda está sendo levada para o servidor. Volte em alguns minutos.', status: 409, code: 'AGENDA_NAO_TRANSFERIDA' });
    const vistas = new Set();
    const atividades = corpo.atividades.map((t) => t.trim()).filter((t) => t && !vistas.has(t.toLowerCase()) && vistas.add(t.toLowerCase()));
    naAgenda = corpo.setores.map((localId, i) => ({ localId, setor: NOMES[localId] || localId, compromissoId: 'rotsetor-' + i, atividades, pessoas: i === 0 ? 2 : 0, atualizadoEm: '2026-12-10T10:00:00.000Z', hoje: '2026-12-10',
      // Progresso de hoje (fictício): no primeiro setor, uma pessoa já fez e outra ficou para trás.
      progresso: i === 0 ? [
        { usuarioId: 'u-ana', nome: 'Ana Teste', situacao: 'atrasada', feitas: 1, total: atividades.length, dia: '2026-12-08', concluidaEm: '' },
        { usuarioId: 'u-bia', nome: 'Bia Teste', situacao: 'feita', feitas: atividades.length, total: atividades.length, dia: '2026-12-10', concluidaEm: '2026-12-10T12:42:00.000Z' },
      ] : [] }));
    return json(r, 200, resposta());
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.CicluzJobCards && window.CicluzComprasUI);
  const dados = () => s.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), CHAVE);
  const tela = s.locator('#job-profiles-view');
  const bloco = tela.locator('.profiles-rotina');
  const abrirCaixa = async () => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showJobProfiles(); });
    await tela.locator('.profiles-job-link', { hasText: /Caixa/ }).first().click();
    await bloco.getByRole('heading', { name: 'Rotina do setor na Agenda' }).waitFor();
  };
  const foco = () => s.evaluate(() => document.activeElement?.textContent?.trim());

  const d0 = await dados();
  const caixa = d0.roles.find((r) => r.jobName === 'Operador de Caixa');
  const ficha0 = d0.cards[caixa.sourceId];
  ok(Array.isArray(ficha0.unitIds) && ficha0.unitIds.length > 0 && (ficha0.primary || []).length > 0, 'a ficha semeada tem setores e atividades primárias');
  // Setor dentro de outro também marcado na ficha recebe pela rotina do de cima: só os de topo vão para a Agenda.
  const topo = await s.evaluate((ids) => {
    const f = window.CicluzOrg.flat();
    const pai = (id) => (f.find((u) => u.id === id) || {}).parentId || null;
    const marcados = new Set(ids);
    return ids.filter((id) => {
      for (let p = pai(id), v = new Set(); p && !v.has(p); p = pai(p)) {
        if (marcados.has(p)) return false;
        v.add(p);
      }
      return true;
    });
  }, ficha0.unitIds);
  ok(topo.length > 0, 'a ficha tem setor de topo (' + topo.length + ' de ' + ficha0.unitIds.length + ')');

  // Nada na Agenda: cada setor da ficha "ainda não está", e o botão é Levar.
  await abrirCaixa();
  await bloco.getByRole('button', { name: 'Levar para a Agenda' }).waitFor();
  const t0 = await bloco.innerText();
  ok((t0.match(/Ainda não está na Agenda/g) || []).length === topo.length, 'cada setor de topo da ficha aparece fora da Agenda');
  ok(/dentro\s+de outro também marcado/.test(t0) === topo.length < ficha0.unitIds.length, 'avisa os setores cobertos pelo de cima');
  ok((await bloco.getByRole('button', { name: 'Tirar da Agenda' }).count()) === 0, 'sem rotina, não oferece Tirar');

  // Levar pelo teclado: manda o cargo, os setores e as atividades primárias da ficha, e avisa quantos recebem.
  await bloco.getByRole('button', { name: 'Levar para a Agenda' }).focus();
  await s.keyboard.press('Enter');
  await bloco.getByRole('status').getByText(/Rotina na Agenda em/).waitFor();
  const p1 = puts.at(-1);
  ok(/^ref:/.test(p1.cargoId) || p1.cargoId.length > 0, 'o pedido vai com o id do cargo (' + p1.cargoId + ')');
  ok(JSON.stringify(p1.setores) === JSON.stringify(topo), 'manda só os setores de topo da ficha');
  ok(JSON.stringify(p1.atividades) === JSON.stringify(ficha0.primary), 'manda as atividades primárias como estão na ficha');
  ok(p1.cargoNome.length > 0, 'manda o nome do cargo (' + p1.cargoNome + ')');
  ok(/2 pessoas recebem todo dia/.test(await bloco.getByRole('status').innerText()), 'o aviso diz quantas pessoas recebem');
  ok(/Na Agenda · \d+ atividades · 2 pessoas recebem/.test(await bloco.innerText()), 'o setor mostra atividades e pessoas');
  ok(/ninguém com este cargo no setor ainda/.test(await bloco.innerText()) === (topo.length > 1), 'setor sem ninguém do cargo diz isso');
  await bloco.getByRole('button', { name: 'Atualizar na Agenda' }).waitFor();
  ok(true, 'depois de levar, o botão vira Atualizar na Agenda');
  ok((await bloco.locator('.pill', { hasText: 'Em dia' }).count()) === topo.length, 'cada setor levado ganha o selo "Em dia"');
  ok(new RegExp('Na Agenda em ' + topo.length + ' de ' + topo.length + ' setor(es)? · 2 pessoas recebem todo dia · ' + ficha0.primary.length + ' atividades? na ficha').test(await bloco.locator('.rotina-resumo').innerText()), 'linha de números: ' + (await bloco.locator('.rotina-resumo').innerText()));
  await bloco.locator('.rotina-atividades summary').click();
  ok((await bloco.locator('.rotina-atividades li').allInnerTexts()).join('|') === ficha0.primary.join('|'), 'ver as atividades lista as primárias da ficha, na ordem');
  await bloco.locator('.rotina-atividades summary').click();
  // Progresso de hoje: a linha de números à vista (em âmbar com atrasada); abrir lista cada pessoa, a atrasada primeiro.
  const prog = bloco.locator('.rotina-progresso');
  ok((await prog.locator('summary').innerText()) === 'Hoje, 10/12: 1 de 2 pessoas concluíram · 1 atrasada', 'progresso de hoje: ' + (await prog.locator('summary').innerText()));
  ok((await prog.locator('summary .compras-alerta-texto').count()) === 1, 'com atrasada, a linha do progresso fica em âmbar');
  await prog.locator('summary').focus();
  await s.keyboard.press('Enter');
  const linhasP = await prog.getByRole('list', { name: 'Progresso de hoje de cada pessoa' }).locator('li').allInnerTexts();
  ok(linhasP.length === 2 && /Ana Teste[\s\S]*Atrasada desde 08\/12/.test(linhasP[0]) && /Bia Teste[\s\S]*concluiu às \d{2}:\d{2}[\s\S]*Feita/.test(linhasP[1]), 'cada pessoa com o selo, a atrasada primeiro (teclado abre): ' + linhasP.join(' | '));
  await s.keyboard.press('Enter');
  await s.evaluate(() => { window.__agenda = []; window.CicluzAgenda = { ...window.CicluzAgenda, abrir: (id) => window.__agenda.push(id) }; });
  await bloco.getByRole('button', { name: 'Abrir a Agenda' }).click();
  ok(JSON.stringify(await s.evaluate(() => window.__agenda)) === '["lista-rotina-do-setor"]', 'Abrir a Agenda abre a lista "Rotina do setor"');

  // A ficha muda (inclui uma sugestão das etapas): o setor pede atualizar; Atualizar manda a atividade nova.
  const sug = tela.locator('.profiles-sugestoes');
  await sug.getByRole('button', { name: 'Incluir nas atividades primárias: Preparar Café' }).click();
  await bloco.getByText(/a ficha mudou depois: atualize/).first().waitFor();
  ok(true, 'incluir uma atividade na ficha deixa a rotina desatualizada');
  ok((await bloco.locator('.pill', { hasText: 'Desatualizada' }).count()) > 0, 'o setor fica com o selo "Desatualizada"');
  await bloco.getByRole('button', { name: 'Atualizar na Agenda' }).click();
  await bloco.getByText(/a ficha mudou depois/).first().waitFor({ state: 'detached' });
  ok(puts.at(-1).atividades.at(-1) === 'Preparar Café', 'Atualizar leva a atividade nova');

  // Tirar: pede confirmação com o foco no Sim; Cancelar devolve o foco; Sim tira tudo.
  await bloco.getByRole('button', { name: 'Tirar da Agenda' }).click();
  await bloco.getByRole('group', { name: 'Confirmar tirar da Agenda' }).waitFor();
  ok((await foco()) === 'Sim, tirar da Agenda', 'o foco vai para a confirmação');
  await bloco.getByRole('button', { name: 'Cancelar' }).click();
  await s.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Tirar da Agenda');
  ok(puts.length === 2, 'Cancelar não grava e devolve o foco a Tirar da Agenda');
  await bloco.getByRole('button', { name: 'Tirar da Agenda' }).click();
  await bloco.getByRole('button', { name: 'Sim, tirar da Agenda' }).click();
  await bloco.getByRole('status').getByText(/Rotina tirada da Agenda/).waitFor();
  ok(puts.at(-1).setores.length === 0 && puts.at(-1).atividades.length === 0, 'Tirar manda setores vazios');
  await bloco.getByRole('button', { name: 'Levar para a Agenda' }).waitFor();

  // Falha ao gravar: a mensagem do servidor em alerta; nada muda na tela.
  modo = 'falha-gravar';
  await bloco.getByRole('button', { name: 'Levar para a Agenda' }).click();
  await bloco.getByRole('alert').getByText(/A Agenda ainda está sendo levada/).waitFor();
  ok((await bloco.getByRole('button', { name: 'Levar para a Agenda' }).count()) === 1, 'falha ao gravar: avisa e o botão continua');
  modo = 'ok';
  await bloco.getByRole('button', { name: 'Levar para a Agenda' }).click();
  await bloco.getByRole('button', { name: 'Atualizar na Agenda' }).waitFor();

  // Larguras e temas: sem rolagem para o lado.
  for (const largura of [390, 768, 1024, 1440]) {
    for (const escuro of [false, true]) {
      await s.setViewportSize({ width: largura, height: 800 });
      await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${escuro ? 'escuro' : 'claro'} sem rolagem para o lado (${sobra})`);
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Quem só vê pessoas: vê a situação, sem botões.
  modo = 'leitor';
  await abrirCaixa();
  await bloco.getByText('Levar a rotina para a Agenda é de quem edita pessoas.').waitFor();
  ok((await bloco.getByRole('button', { name: /Levar|Atualizar|Tirar/ }).count()) === 0, 'quem só vê não tem botão de gravar');
  ok((await bloco.getByRole('button', { name: 'Abrir a Agenda' }).count()) === 1, 'quem só vê tem o atalho para a Agenda');
  ok(/Na Agenda/.test(await bloco.innerText()), 'quem só vê enxerga a situação');
  ok((await bloco.locator('.rotina-progresso summary').count()) === 1, 'quem só vê também vê o progresso de hoje');

  // Falha ao ler: alerta com Tentar de novo, que busca outra vez.
  modo = 'falha-ler';
  await abrirCaixa();
  await bloco.getByRole('alert').waitFor();
  modo = 'ok';
  await bloco.getByRole('button', { name: 'Tentar de novo' }).click();
  await bloco.getByRole('button', { name: 'Atualizar na Agenda' }).waitFor();
  ok(true, 'falha ao ler: Tentar de novo recupera');

  // Sem acesso: diz isso e não quebra a ficha.
  modo = 'sem-acesso';
  await abrirCaixa();
  await bloco.getByText('Você não tem acesso à rotina do setor.').waitFor();
  ok(true, 'sem acesso: avisa no bloco');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
