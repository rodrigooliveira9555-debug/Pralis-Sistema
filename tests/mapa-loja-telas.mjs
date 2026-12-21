// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO) no site, no navegador. A API é FINGIDA aqui, com o contrato de GET /api/dp/mapa-loja
// (servidor/tests/integracao/dp-mapa-loja.test.ts). Confere: o cartão de DES › Relatórios abre a tela no site, o selo de dados
// simulados, os vagos hoje com o motivo, a janela do posto com as reservas e o link wa.me, o convite pelo WhatsApp da empresa
// (Evolution, TESTE: POST /api/dp/mapa-loja/convites, servidor/tests/integracao/whatsapp-evolution.test.ts), o número fora da lista de
// teste, a reserva que aceitou cobrindo a vaga, a padaria de exemplo, sem acesso, as larguras 390/768/1024/1280/1440 e o tema escuro.
// Dados fictícios.
// Uso: node tests/mapa-loja-telas.mjs [pasta-dos-prints]
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const PRINTS = process.argv[2] || '';
const L = (id, paiId, nivel, ordem, nome) => ({ id, paiId, nivel, ordem, nome, sigla: null, cor: null });
const P = (id, localId, cargoNome, vagasPrevistas, hoje) => ({ id, localId, cargoId: 'ref:' + id, cargoNome, horarioId: null, horarioNome: 'Manhã', contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas, hoje });
const MANHA = { entrada: '06:00', saida: '14:00' };
const pessoa = (id, nome, postoId, marca, batida = null) => ({ id, nome, postoId, marca, batida });
const REAL = {
  hoje: '2026-12-10',
  agora: '09:40',
  fonte: 'simulada',
  exemplo: false,
  toleranciaMin: 5,
  lugares: [L('a1', null, 1, 0, 'Loja'), L('s2', 'a1', 2, 1, 'Caixa'), L('s1', 'a1', 2, 0, 'Padaria')],
  postos: [P('pad', 's1', 'Padeiro', 3, MANHA), P('cx', 's2', 'Operador de Caixa', 1, MANHA), P('fds', 's2', 'Caixa de Fim de Semana', 1, null), P('conf', 's1', 'Confeiteiro', 1, MANHA), P('cz', 's1', 'Cozinheiro', 1, MANHA)],
  pessoas: [
    pessoa('1', 'Ana Fictícia', 'pad', 'presente', '05:58'),
    pessoa('2', 'Bia Fictícia', 'pad', 'sem-entrada'),
    pessoa('3', 'Caio Fictício', 'cx', 'avisou'),
    pessoa('4', 'Dora Fictícia', 'fds', 'folga'),
    pessoa('5', 'Enzo Fictício', 'conf', 'atrasado', '06:22'),
    pessoa('6', 'Gil Fictício', 'cz', 'sem-entrada'),
  ],
  reservas: [
    { id: 'r2', nome: 'Gabi Reserva', situacao: 'candidato', turno: 'Tarde', whatsapp: null },
    { id: 'r1', nome: 'Fábio Reserva', situacao: 'candidato', turno: 'Manhã', whatsapp: '32999990001' },
    { id: 'r3', nome: 'Hugo Reserva', situacao: 'ativo', turno: 'Manhã', whatsapp: '32999990003' },
  ],
  coberturas: [],
  whatsapp: { ativo: false, podeConvidar: true },
};
// WhatsApp da empresa ligado (Evolution, TESTE): o convite sai pelo servidor. Depois do convite a Fábio, o mapa volta com ele convidado.
const LIGADO = { ...REAL, whatsapp: { ativo: true, podeConvidar: true } };
const CONVIDADO = { ...LIGADO, coberturas: [{ postoId: 'pad', vagas: 2, situacao: 'aberto', convites: [{ colaboradorId: 'r1', situacao: 'enviado', enviadoEm: '09:41', respondidoEm: null }] }] };
// Fábio aceitou: cobre a vaga do padeiro.
const COBERTO = {
  ...CONVIDADO,
  coberturas: [{ postoId: 'pad', vagas: 2, situacao: 'aberto', convites: [{ colaboradorId: 'r1', situacao: 'aceito', enviadoEm: '09:41', respondidoEm: '09:45' }] }],
  pessoas: [...REAL.pessoas, { ...pessoa('r1', 'Fábio Reserva', 'pad', 'aguardando'), cobertura: { aceitouEm: '09:45' } }],
};
const EXEMPLO = {
  ...REAL,
  exemplo: true,
  lugares: [L('ex-producao', null, 1, 0, 'Produção'), L('ex-padaria', 'ex-producao', 2, 0, 'Padaria'), L('ex-caixa', null, 1, 2, 'Caixa'), L('ex-pdv1', 'ex-caixa', 2, 0, 'PDV 1')],
  postos: [P('ex-p1', 'ex-padaria', 'Padeiro', 1, MANHA), P('ex-p2', 'ex-pdv1', 'Operador de Caixa', 1, MANHA)],
  pessoas: [pessoa('ex-1', 'Antônio S.', 'ex-p1', 'presente', '05:55'), pessoa('ex-2', 'Natália G.', 'ex-p2', 'presente', '05:59')],
  reservas: [],
};
let modo = 'real'; // 'real' | 'ponto' | 'ligado' | 'coberto' | 'exemplo' | 'sem-acesso' | 'erro' | 'vazio'
const convites = [];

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
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  await s.route('**/api/dp/mapa-loja', (r) => {
    if (modo === 'sem-acesso') return json(r, 403, { title: 'Sem permissão', status: 403, code: 'DP_MAPA_SEM_ACESSO' });
    if (modo === 'erro') return json(r, 500, { title: 'Erro interno', status: 500, code: 'ERRO' });
    if (modo === 'vazio') return json(r, 200, { ok: true, data: { ...REAL, lugares: [], postos: [], pessoas: [] } });
    if (modo === 'ponto') return json(r, 200, { ok: true, data: { ...REAL, fonte: 'ponto' } });
    if (modo === 'ligado') return json(r, 200, { ok: true, data: LIGADO });
    if (modo === 'coberto') return json(r, 200, { ok: true, data: COBERTO });
    return json(r, 200, { ok: true, data: modo === 'exemplo' ? EXEMPLO : REAL });
  });
  // Convite pelo servidor: Fábio está na lista de teste (sai pela Evolution); Hugo não (volta o link wa.me, nada sai).
  await s.route('**/api/dp/mapa-loja/convites', (r) => {
    const corpo = JSON.parse(r.request().postData() || '{}');
    convites.push(corpo);
    if (corpo.colaboradorId === 'r3') return json(r, 200, { ok: true, data: { resultado: { canal: 'link', motivo: 'fora_da_lista', link: 'https://wa.me/5532999990003?text=x' }, mapa: CONVIDADO } });
    return json(r, 200, { ok: true, data: { resultado: { canal: 'evolution', enviadoEm: '2026-12-10T12:41:00.000Z' }, mapa: CONVIDADO } });
  });
  // Patrimônio (GET /api/patrimonio/resumo): um bem no Caixa (s2), um na Padaria e um baixado, que não aparece.
  await s.route('**/api/patrimonio/resumo', (r) => json(r, 200, { ok: true, data: { tiposProcesso: [], bens: [
    { id: 'bem-1', numero: '0001', nome: 'Balcão do caixa (teste)', categoria: 'MOB', situacao: 'ativo', localId: 's2' },
    { id: 'bem-2', numero: '0002', nome: 'Mesa da padaria (teste)', categoria: 'MOB', situacao: 'ativo', localId: 's1' },
    { id: 'bem-3', numero: '0003', nome: 'Forno baixado (teste)', categoria: 'MAQ', situacao: 'baixado', localId: 's2' },
  ] } }));
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.showMapaLoja && window.CicluzComprasUI);

  // O cartão em DES › Relatórios, logo depois do Quadro de Lotação, abre a tela no site.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); menuBack(2, 'Relatórios')(); });
  const cartoes = await s.locator('#sector-content .section-card b').allTextContents();
  ok(cartoes.indexOf('DES - Mapa da Loja') === cartoes.indexOf('DES - Quadro de Lotação') + 1, 'cartão logo depois do Quadro de Lotação');
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Mapa da Loja' });
  ok((await cartao.locator('svg path').count()) === 2, 'cartão com o ícone próprio');
  await cartao.click();
  const tela = s.locator('#mapa-loja');

  // ===== Aba "Planta da loja" (21/12/2026): a planta 2D da TNP - Catedral, clicável (setor, móvel, posto, patrimônio). =====
  const svg = tela.locator('svg.planta-svg');
  await svg.waitFor();
  ok((await tela.getByRole('tab', { name: 'Planta da loja' }).getAttribute('aria-selected')) === 'true', 'abre na aba Planta da loja');
  ok((await tela.locator('.planta-andares button').allTextContents()).join('|') === 'Térreo|2º andar|3º andar', 'três andares da Catedral');
  ok((await svg.locator('polygon.planta-setor').count()) === 6 && (await svg.locator('rect.planta-peca').count()) === 84, 'térreo: 6 setores e 84 móveis clicáveis');
  ok((await svg.locator('polygon.planta-setor[data-tipo="atendimento"]').count()) === 4, 'setores de atendimento pintados na cor do tipo');
  if (PRINTS) await s.screenshot({ path: `${PRINTS}/planta-1280-inicio.png` });
  // Setor Caixa: o organograma tem "Caixa" (nível 2) → sugestão; confirmar liga e mostra os postos de hoje e o patrimônio do lugar.
  await svg.getByRole('button', { name: /^Setor Caixa/ }).click();
  const painel = tela.locator('.planta-painel');
  await painel.getByText('Sugerido: Caixa').waitFor();
  ok((await painel.locator('h3').first().innerText()) === 'Caixa', 'painel com o nome do setor');
  await painel.getByRole('button', { name: 'Confirmar' }).click();
  await painel.getByText('Quem trabalha aqui hoje').waitFor();
  const gravado = await s.evaluate(() => JSON.parse(localStorage.getItem('cicluz-planta-loja-v1')));
  ok(gravado.lojas.catedral.setores['catedral-caixa'] === 's2', 'vínculo setor → lugar gravado no documento sincronizado');
  ok(/Operador de Caixa/.test(await painel.innerText()), 'posto do lugar no painel');
  ok(/Balcão do caixa \(teste\)/.test(await painel.locator('.compras-lista[aria-label="Patrimônio neste lugar"]').innerText()), 'patrimônio do lugar no painel');
  ok((await svg.locator('polygon[aria-label^="Setor Caixa"]').getAttribute('data-alerta')) === 'true', 'setor com posto vago fica em âmbar');
  // Posto do painel abre a mesma janela da lista (reservas).
  await painel.locator('.compras-linha', { hasText: 'Operador de Caixa' }).click();
  const janelaPlanta = s.locator('dialog[open]');
  await janelaPlanta.getByText('Quem deveria estar').waitFor();
  ok(true, 'posto do setor abre a janela do posto');
  await janelaPlanta.locator('button.round-action[aria-label="Fechar"]').click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Móvel do setor: ligar ao bem do Patrimônio (os do setor primeiro); depois o painel mostra o bem e o alfinete marca o móvel.
  await svg.locator('rect.planta-peca[data-do-setor]').first().click();
  await painel.getByText('Sem patrimônio ligado').waitFor();
  await painel.getByRole('button', { name: 'Ligar' }).click();
  const escolha = s.locator('dialog[open]');
  const opcoes = await escolha.locator('select option').allTextContents();
  ok(opcoes[1] === 'Neste setor · Balcão do caixa (teste) (0001)', 'bens do setor primeiro: ' + opcoes.slice(0, 3).join(' | '));
  ok(!opcoes.some((o) => o.includes('Forno baixado')), 'bem baixado não aparece');
  await escolha.locator('select').selectOption('bem-1');
  await escolha.getByRole('button', { name: 'Ligar' }).click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  await painel.locator('h3', { hasText: 'Balcão do caixa (teste)' }).waitFor();
  ok((await svg.locator('rect.planta-peca[data-vinculada]').count()) === 1 && (await svg.locator('.planta-alfinete').count()) === 1, 'móvel ligado e marcado com o alfinete');
  if (PRINTS) await s.screenshot({ path: `${PRINTS}/planta-1280-movel.png` });
  // Teclado: Tab chega ao setor, Enter escolhe; o botão de cantos volta ao andar inteiro.
  await svg.locator('polygon[aria-label^="Setor Salão"]').focus();
  await s.keyboard.press('Enter');
  await painel.locator('h3', { hasText: 'Salão' }).waitFor();
  ok(true, 'Enter no setor escolhe');
  await tela.getByRole('button', { name: 'Ver o andar inteiro' }).click();
  await painel.getByText('Toque num setor ou num móvel').waitFor();
  ok(true, 'ver o andar inteiro solta a escolha');
  await tela.getByRole('button', { name: '2º andar' }).click();
  ok((await svg.locator('polygon.planta-setor').count()) === 9, '2º andar: 9 setores');
  await svg.getByRole('button', { name: /^Setor Cozinha/ }).focus();
  await s.keyboard.press('Enter');
  await painel.getByText('Sem lugar no organograma').waitFor();
  ok(true, 'setor sem lugar de mesmo nome pede para ligar');
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1280, 1440]) {
      await s.setViewportSize({ width: largura, height: 860 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `planta ${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem para o lado (${sobra})`);
      if (PRINTS && (largura === 390 || largura === 1280)) await s.screenshot({ path: `${PRINTS}/planta-${largura}-${escuro ? 'escuro' : 'claro'}.png` });
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });
  // A lista de sempre na outra aba; a aba escolhida fica ao reabrir a tela.
  await tela.getByRole('tab', { name: 'Hoje por posto' }).click();
  await tela.getByText('Loja › Padaria').first().waitFor();
  ok(!s.url().includes('/novo/'), 'continua no site');
  ok((await tela.locator('.head h2').innerText()) === 'DES - Mapa da Loja' && /Relatórios/.test(await tela.locator('.head p').innerText()), 'título e caminho no cabeçalho');
  ok(await tela.getByText('Dados simulados').isVisible(), 'selo de dados simulados à vista');
  ok(!/não há ponto eletrônico/.test(await tela.innerText()) && /ainda não entrou ponto do relógio/.test(await tela.innerText()), 'o selo não diz mais que não há ponto: diz que hoje não entrou ponto do relógio');
  ok((await tela.getByText('Padaria de exemplo').count()) === 0, 'estrutura real: sem o selo de exemplo');

  // Vagos hoje, em destaque e com o motivo para o gerente.
  const vagos = tela.locator('.compras-lista[aria-label="Vagos hoje"]');
  const textoVagos = await vagos.innerText();
  ok((await vagos.locator('.compras-linha').count()) === 3, 'três postos vagos hoje');
  ok(/Bia Fictícia sem entrada \(simulado\) · 1 vaga sem ninguém no posto/.test(textoVagos) && /Caio Fictício avisou que não vem/.test(textoVagos), 'motivo: sem entrada (simulado) / avisou que não vem / vaga sem ninguém');
  const titulos = await tela.locator('#mapa-loja-painel-hoje .compras-secao .compras-secao-cab h3').allTextContents();
  ok(titulos.join('|') === 'Vagos hoje|Hoje, 10/12 às 09:40 (simulado)|Legenda dos postos|Loja › Padaria|Loja › Caixa', 'seções na ordem: ' + titulos.join('|'));
  // Legenda (10/12/2026): aberta enquanto há vago, cada situação com quantos postos; presentes por lugar na ponta; atalho para o ponto.
  const legenda = tela.locator('.compras-lista[aria-label="Legenda dos postos"]');
  ok(await legenda.isVisible() && (await tela.getByRole('button', { name: 'Esconder a legenda' }).getAttribute('aria-expanded')) === 'true', 'legenda aberta com posto vago (aria-expanded)');
  const lg = (await legenda.innerText()).replace(/\s+/g, ' ');
  ok(/Vago hoje .*3/.test(lg) && /Folga hoje .*1/.test(lg) && /Completo/.test(lg) && /Sem vaga prevista/.test(lg), 'legenda com a contagem por situação: ' + lg.slice(0, 120));
  await tela.getByRole('button', { name: 'Esconder a legenda' }).click();
  ok(await legenda.isHidden(), 'legenda recolhe');
  ok((await tela.locator('.compras-secao', { hasText: 'Loja › Padaria' }).locator('.mapa-presentes').innerText()).includes('presentes'), 'presentes do lugar na ponta');
  ok(await tela.getByRole('button', { name: 'Abrir o ponto do dia' }).isVisible(), 'atalho para o ponto do dia');
  const resumo = (await tela.locator('.compras-lista[aria-label="Hoje, 10/12 às 09:40 (simulado)"]').innerText()).replace(/\s+/g, ' ');
  ok(/Vagas previstas hoje ?6 Presentes \(simulado\) ?2 Atrasados \(simulado\) ?1 Faltando \(simulado\) ?3 Postos vagos \(simulado\) ?3/.test(resumo), 'resumo marcado como simulado: ' + resumo);
  const padaria = tela.locator('.compras-lista[aria-label="Loja › Padaria"]');
  ok(/Atrasado: Enzo Fictício 06:22/.test(await padaria.innerText()), 'atrasado com a hora da batida');
  ok(/1 de 3 presentes/.test(await padaria.locator('.compras-linha', { hasText: 'Padeiro' }).innerText()), 'padeiro: 1 de 3 presentes');
  ok(await tela.locator('.compras-lista[aria-label="Loja › Caixa"]').getByText('Folga hoje').isVisible(), 'posto que não trabalha hoje: folga');

  // Janela do posto vago: quem deveria estar e as reservas, quem combina com o turno primeiro, com o link wa.me.
  await vagos.locator('.compras-linha', { hasText: 'Padeiro' }).click();
  const janela = s.locator('dialog[open]');
  await janela.getByText('Quem deveria estar').waitFor();
  const quem = await janela.locator('.compras-lista[aria-label="Quem deveria estar"]').innerText();
  ok(/Ana Fictícia\s+Presente \(simulado\) · entrada 05:58/.test(quem) && /Bia Fictícia\s+Sem entrada \(simulado\)/.test(quem), 'quem deveria estar, com a situação e o (simulado)');
  const reservas = janela.locator('.compras-lista[aria-label="Reservas sugeridas"] .compras-linha');
  ok((await reservas.first().innerText()).includes('Fábio Reserva'), 'reserva do turno da manhã vem primeiro');
  // O botão só abre o WhatsApp (CicluzUniformUI.openExternal, como nos Exames): guarda o endereço em vez de abrir a aba.
  await s.evaluate(() => { window.CicluzUniformUI.openExternal = (u) => { window.__aberto = u; }; });
  await reservas.first().getByRole('button', { name: 'Chamar no WhatsApp' }).click();
  const href = await s.evaluate(() => window.__aberto);
  ok(href === 'https://wa.me/5532999990001?text=' + encodeURIComponent('Você pode vir trabalhar hoje, das 06:00 às 14:00, no posto Padeiro (Loja › Padaria)?'), 'link wa.me com a mensagem da ESP §6.3: ' + href);
  ok((await reservas.filter({ hasText: 'Gabi Reserva' }).getByText('Sem WhatsApp').count()) === 1, 'reserva sem WhatsApp não tem link');
  ok(/Nada é enviado sozinho/.test(await janela.innerText()), 'a janela diz que nada é enviado');
  if (PRINTS) await s.screenshot({ path: `${PRINTS}/mapa-janela-1280.png` });
  await s.setViewportSize({ width: 390, height: 800 });
  const sobraJanela = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(sobraJanela <= 0, `janela a 390px sem rolagem para o lado (${sobraJanela})`);
  if (PRINTS) await s.screenshot({ path: `${PRINTS}/mapa-janela-390.png` });
  await janela.locator('button.round-action[aria-label="Fechar"]').click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Vaga que só existe na simulação (o único escalado "sem entrada"): sem reservas e sem WhatsApp.
  await vagos.locator('.compras-linha', { hasText: 'Cozinheiro' }).click();
  await janela.getByText('Quem deveria estar').waitFor();
  ok(/convite às reservas fica desligado/.test(await janela.innerText()) && (await janela.getByRole('button', { name: 'Chamar no WhatsApp' }).count()) === 0, 'vaga só simulada: convite desligado');
  await janela.locator('button.round-action[aria-label="Fechar"]').click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));

  // Teclado: a linha do posto é botão (foco + Enter abre); Esc fecha a janela. Posto completo não mostra reservas.
  await padaria.locator('.compras-linha', { hasText: 'Confeiteiro' }).focus();
  await s.keyboard.press('Enter');
  await janela.getByText('Quem deveria estar').waitFor();
  ok(true, 'Enter na linha do posto abre a janela');
  ok((await janela.getByText('Reservas sugeridas').count()) === 0, 'posto completo: sem reservas');
  await s.keyboard.press('Escape');
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok(true, 'Esc fecha a janela');

  // WhatsApp da empresa ligado: o mesmo botão manda o convite pelo servidor (nada abre fora) e a linha mostra a situação.
  modo = 'ligado';
  await s.evaluate(() => { window.__aberto = null; window.showMapaLoja(); });
  await vagos.locator('.compras-linha', { hasText: 'Padeiro' }).click();
  await janela.getByText('Quem deveria estar').waitFor();
  ok(/primeiro que responder SIM fica com a vaga/.test(await janela.innerText()), 'a janela explica o convite pela empresa');
  const fabio = janela.locator('.compras-lista[aria-label="Reservas sugeridas"] .compras-linha', { hasText: 'Fábio Reserva' });
  await fabio.getByRole('button', { name: 'Chamar no WhatsApp' }).click();
  await fabio.getByText('Convidado 09:41').waitFor();
  ok(convites.length === 1 && convites[0].postoId === 'pad' && convites[0].colaboradorId === 'r1', 'convite enviado ao servidor com o posto e a pessoa');
  ok((await s.evaluate(() => window.__aberto)) === null, 'nada abre fora quando sai pelo servidor');
  ok((await fabio.getByRole('button').count()) === 0, 'convidado: sem botão para convidar de novo');
  const hugo = janela.locator('.compras-lista[aria-label="Reservas sugeridas"] .compras-linha', { hasText: 'Hugo Reserva' });
  await hugo.getByRole('button', { name: 'Chamar no WhatsApp' }).click();
  await hugo.getByText('fora da lista de teste').waitFor();
  ok((await hugo.getByRole('link', { name: 'Abrir no WhatsApp' }).getAttribute('href')) === 'https://wa.me/5532999990003?text=x', 'fora da lista: link wa.me para chamar como antes');
  ok((await hugo.getByRole('button').count()) === 0 && (await hugo.getByRole('link').count()) === 1, 'fora da lista: o botão vira o link, nenhum duplicado');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `janela com convite a ${largura}px sem rolagem para o lado (${sobra})`);
    if (PRINTS && (largura === 390 || largura === 1440)) await s.screenshot({ path: `${PRINTS}/mapa-convite-${largura}.png` });
  }
  await s.setViewportSize({ width: 1280, height: 900 });
  await janela.locator('button.round-action[aria-label="Fechar"]').click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));

  // Reserva que aceitou cobre a vaga: aparece em "Quem deveria estar" com a hora do aceite.
  modo = 'coberto';
  await s.evaluate(() => window.showMapaLoja());
  await vagos.locator('.compras-linha', { hasText: 'Padeiro' }).click();
  await janela.getByText('Quem deveria estar').waitFor();
  ok(/Fábio Reserva\s+Cobre a vaga · aceitou às 09:45/.test(await janela.locator('.compras-lista[aria-label="Quem deveria estar"]').innerText()), 'cobertura com a hora do aceite');
  // A vaga sem ninguém foi coberta; o que sobra é só simulado (Bia sem entrada), então ninguém mais é chamado para ela.
  ok((await janela.getByRole('button', { name: 'Chamar no WhatsApp' }).count()) === 0, 'vaga coberta: sem novo convite');
  await janela.locator('button.round-action[aria-label="Fechar"]').click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  modo = 'real';
  await s.evaluate(() => window.showMapaLoja());
  await tela.getByText('Loja › Padaria').first().waitFor();

  // Larguras e tema escuro: sem rolagem para o lado.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1280, 1440]) {
      await s.setViewportSize({ width: largura, height: 800 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem para o lado (${sobra})`);
      if (PRINTS && (largura === 390 || largura === 1280)) {
        await s.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }));
        await s.screenshot({ path: `${PRINTS}/mapa-${largura}-${escuro ? 'escuro' : 'claro'}.png` });
      }
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Com ponto do relógio no dia (fonte "ponto"): sem o selo e sem "(simulado)" no resumo.
  modo = 'ponto';
  await s.evaluate(() => window.showMapaLoja());
  await tela.locator('.compras-lista[aria-label="Hoje, 10/12 às 09:40"]').waitFor();
  const resumoPonto = (await tela.locator('.compras-lista[aria-label="Hoje, 10/12 às 09:40"]').innerText()).replace(/\s+/g, ' ');
  ok((await tela.getByText('Dados simulados').count()) === 0 && !/simulado/.test(resumoPonto), 'ponto do relógio: sem selo e sem (simulado): ' + resumoPonto);

  // Estrutura vazia: a padaria de exemplo, com o selo.
  modo = 'exemplo';
  await s.evaluate(() => window.showMapaLoja());
  await tela.getByText('Padaria de exemplo').waitFor();
  ok(await tela.getByText('Produção › Padaria').isVisible() && await tela.getByText('Caixa › PDV 1').isVisible(), 'exemplo com produção e caixa');
  ok(await tela.getByText('Dados simulados').isVisible(), 'exemplo também com o selo de simulado');
  ok((await tela.locator('.compras-lista[aria-label="Vagos hoje"]').count()) === 0, 'sem vago, sem a seção de vagos');
  if (PRINTS) await s.screenshot({ path: `${PRINTS}/mapa-exemplo-1280.png`, fullPage: true });

  // Sem acesso: mensagem clara, sem "Tentar de novo".
  modo = 'sem-acesso';
  await s.evaluate(() => window.showMapaLoja());
  await tela.getByRole('alert').waitFor();
  ok(await tela.getByText('Você não tem acesso ao mapa da loja').isVisible(), 'sem acesso explica o que pedir');
  ok((await tela.getByRole('button', { name: 'Tentar de novo' }).count()) === 0, 'sem acesso não oferece "Tentar de novo"');

  // Erro do servidor: mensagem e "Tentar de novo", que relê.
  modo = 'erro';
  await s.evaluate(() => window.showMapaLoja());
  await tela.getByRole('button', { name: 'Tentar de novo' }).waitFor();
  ok(await tela.getByRole('alert').isVisible(), 'erro aparece como alerta');
  modo = 'real';
  await tela.getByRole('button', { name: 'Tentar de novo' }).click();
  ok(await tela.getByText('Dados simulados').waitFor().then(() => true, () => false), '"Tentar de novo" relê o mapa');

  // Estrutura real com lugares mas sem posto (o servidor só manda o exemplo quando não há nenhum posto): aviso do vazio.
  modo = 'vazio';
  await s.evaluate(() => window.showMapaLoja());
  ok(await tela.getByText('Nenhum cargo vinculado a setor ou local.').waitFor().then(() => true, () => false), 'vazio aponta o Organograma');
  await ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
