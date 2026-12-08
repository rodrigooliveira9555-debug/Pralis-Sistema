// DES - Tipos de Ocorrência no servidor (DP bloco 08c; SQL 0053 aprovado pelo Marco em 08/12/2026). A API é FINGIDA
// (tests/ocorrencias-catalogo-fingido.mjs, com o contrato de servidor/shared/src/dp/ocorrencias.ts). Confere: o que estava no navegador
// (cicluz-ocorrencias-catalogo-v1) vai uma vez ao servidor com grupo e nível ("Moderado" vira Médio; falta justificada vai para o grupo E);
// a categoria sem grupo conhecido fica de fora e o original fica numa cópia de segurança; a lista mostra grupo e nível; o cadastro novo vai
// ao servidor; o grupo E recusa advertência antes de enviar; desativar vai ao servidor com a versão; o painel recolhível mostra a escada
// por nível com o período dos Parâmetros do DP e a edição vai ao servidor; quem não edita não vê os botões; 4 larguras; sem erro de
// JavaScript. Dados fictícios.
// Uso: node tests/ocorrencias-catalogo-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { catalogoFingido } from './ocorrencias-catalogo-fingido.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const LOCAL = {
  version: 1, seeded: true, linked: true,
  categories: [
    { id: 'l1', type: 'ADVERTÊNCIA', name: 'Cumprimento de Horários e Disciplina', subcategory: 'Atraso', catId: 'mc1', subId: 'ms1', docCatId: 'none', active: true, config: { severity: 'Moderado', lookbackDays: 90, alertRecurrences: 2, needsDP: true, needsLegal: false, guidance: 'Conversar antes' } },
    { id: 'l2', type: 'FALTA JUSTIFICADA', name: 'Cumprimento de Horários e Disciplina', subcategory: 'Falta justificada', catId: 'mc1', subId: 'ms2', docCatId: 'none', active: true, config: { severity: 'Leve' } },
    { id: 'l3', type: 'ADVERTÊNCIA', name: 'Categoria Criada Pela Loja', subcategory: 'Outro', catId: 'mc9', subId: 'ms9', docCatId: 'none', active: true, config: {} },
  ],
  rules: [], suspensionDays: [1, 2, 3], disc: [{ id: 'd1', catId: 'mc1', warnCount: 3, suspCount: 2, active: true }],
};

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
async function abrir(cat, semente) {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript(([sessao, local]) => {
    sessionStorage.setItem('cicluz-sync-aba', sessao);
    if (local && !sessionStorage.getItem('semeado')) { localStorage.setItem('cicluz-ocorrencias-catalogo-v1', local); sessionStorage.setItem('semeado', '1'); }
  }, [JSON.stringify(SESSAO_LOCAL), semente ? JSON.stringify(semente) : null]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route(/\/api\/dp\/ocorrencias-catalogo/, async (r) => {
    const req = r.request();
    const [status, corpo] = cat.atender(req.method(), new URL(req.url()).pathname, req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showOccurrenceCatalog(); });
  return { ctx, s, tela: s.locator('#occurrence-catalog-view') };
}
const janela = (s) => s.locator('dialog[open]').last();
const linhaCom = (tela, texto) => tela.locator('.compras-lista [aria-label^="Visualizar "]', { hasText: texto }).first();

try {
  // 1. Transferência do aparelho: uma vez, com grupo e nível
  const cat = catalogoFingido({ hoje: HOJE });
  const { ctx, s, tela } = await abrir(cat, LOCAL);
  await tela.getByText(/transferidos ao servidor: 2\./).waitFor({ timeout: 5000 });
  const imp = cat.ultimo('/importacao')?.corpo.linhas || [];
  const l1 = imp.find((l) => l.id === 'l1'), l2 = imp.find((l) => l.id === 'l2');
  ok(imp.length === 2 && l1?.grupo === 'A' && l1.nivel === 'medio' && l1.tipo === 'advertencia' && l1.exigeDp === true && l1.orientacao === 'Conversar antes', 'o cadastro do aparelho vai ao servidor com grupo A e "Moderado" vira Médio ' + JSON.stringify(l1));
  ok(l2?.grupo === 'E' && l2.nivel === null && l2.tipo === 'falta_justificada', 'falta justificada vai para o grupo E, sem nível de punição');
  const local = await s.evaluate(() => ({ chave: localStorage.getItem('cicluz-ocorrencias-catalogo-v1'), copia: localStorage.getItem('cicluz-ocorrencias-catalogo-v1-copia-de-seguranca') }));
  ok(local.chave === null && JSON.parse(JSON.parse(local.copia || '[]')[0]?.original || '{}').disc?.length === 1, 'a chave local some e o original inteiro (com as regras antigas) fica na cópia de segurança');
  ok(/não entraram no servidor: 1 sem grupo conhecido \(categoria criada pela empresa\).*escolhendo o grupo/.test(await tela.locator('[role=alert]').first().innerText()), 'a categoria sem grupo conhecido fica de fora, com aviso do que fazer');
  ok(await linhaCom(tela, 'Atraso').innerText().then((t) => /A · Disciplina e pontualidade/.test(t) && /Médio/.test(t)), 'a lista mostra o grupo e o nível');
  ok(await tela.getByText('Regra para suspensão ou justa causa').count() === 0 && await tela.getByRole('button', { name: /Nova regra/ }).count() === 0, 'as regras antigas por categoria saíram da tela');

  // 2. Cadastro novo: grupo sugerido pela categoria; grupo E recusa advertência sem pedir ao servidor
  await tela.getByRole('button', { name: /Novo cadastro de tipo de ocorrência/ }).click();
  let j = janela(s);
  await j.getByLabel('Tipo de ocorrência', { exact: true }).selectOption('SUSPENSÃO');
  const primeira = await j.getByLabel('Nome da categoria', { exact: true }).evaluate((n) => [...n.options].find((o) => o.value && o.value !== '__new__')?.value);
  await j.getByLabel('Nome da categoria', { exact: true }).selectOption(primeira);
  ok(await j.getByLabel('Grupo', { exact: true }).inputValue() === 'A', 'o grupo é sugerido pela categoria (Cumprimento de Horários → A)');
  const sub = await j.getByLabel('Subcategoria', { exact: true }).evaluate((n) => [...n.options].find((o) => o.value && o.value !== '__new__')?.value);
  await j.getByLabel('Subcategoria', { exact: true }).selectOption(sub);
  await j.getByLabel('Tipo de documento', { exact: true }).selectOption('none');
  const antes = cat.pedidos.length;
  await j.getByLabel('Grupo', { exact: true }).selectOption('E');
  await j.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  ok(await j.getByText(/O grupo E é de registros sem punição/).first().waitFor({ timeout: 3000 }).then(() => true, () => false) && cat.pedidos.length === antes, 'grupo E com suspensão é recusado na tela, sem pedido ao servidor');
  ok(await j.getByLabel('Nível', { exact: true }).evaluate((n) => [...n.options].map((o) => o.text).join('|')) === 'Não definido|Registro|Positiva', 'no grupo E, o nível é Registro ou Positiva');
  // 2b. Bloco 08d: os seis tipos novos do grupo E aparecem e passam o grupo para E
  const tiposNaTela = await j.getByLabel('Tipo de ocorrência', { exact: true }).evaluate((n) => [...n.options].map((o) => o.value));
  ok(['FÉRIAS', 'AFASTAMENTO', 'RETORNO DE AFASTAMENTO', 'LICENÇA', 'FALTA LEGAL', 'RECONHECIMENTO'].every((t) => tiposNaTela.includes(t)), 'os seis tipos novos do grupo E estão na lista de tipos');
  await j.getByLabel('Grupo', { exact: true }).selectOption('A');
  await j.getByLabel('Tipo de ocorrência', { exact: true }).selectOption('FÉRIAS');
  ok(await j.getByLabel('Grupo', { exact: true }).inputValue() === 'E', 'férias passa o grupo para E (só existe nele)');
  await j.getByLabel('Tipo de ocorrência', { exact: true }).selectOption('SUSPENSÃO');
  ok(await j.getByLabel('Grupo', { exact: true }).inputValue() !== 'E', 'voltando para suspensão, o grupo sai do E');
  await j.getByLabel('Grupo', { exact: true }).selectOption('A');
  await j.getByLabel('Nível', { exact: true }).selectOption('grave');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await j.evaluate((d) => d.scrollWidth - d.clientWidth);
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0 && pagina <= 0, `${largura}px: a janela do cadastro sem rolagem para o lado (${sobra}/${pagina})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });
  await j.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  await tela.getByText(/Cadastro salvo: SUSPENSÃO/).waitFor({ timeout: 5000 }).catch(async () => {
    throw new Error('não salvou: ' + (await j.locator('.profiles-error').allInnerTexts()).join(' | '));
  });
  const post = cat.ultimo('/api/dp/ocorrencias-catalogo')?.corpo;
  ok(post?.tipo === 'suspensao' && post.grupo === 'A' && post.nivel === 'grave' && post.documentoId === null && post.versao === null && post.ativo === true, 'o cadastro novo vai ao servidor com tipo, grupo e nível ' + JSON.stringify(post && { tipo: post.tipo, grupo: post.grupo, nivel: post.nivel }));
  ok(await s.evaluate(() => localStorage.getItem('cicluz-ocorrencias-catalogo-v1')) === null, 'nada é gravado no navegador');

  // 3. Desativar vai ao servidor com a versão
  const linha = linhaCom(tela, 'Atraso');
  await linha.locator('.account-action-toggle').click();
  await linha.getByRole('button', { name: /^Desativar / }).click();
  await janela(s).getByRole('button', { name: 'Desativar', exact: true }).click();
  await tela.getByText(/Desativado: Cumprimento de Horários e Disciplina · Atraso/).waitFor({ timeout: 5000 });
  const put = cat.ultimo('/api/dp/ocorrencias-catalogo/l1')?.corpo;
  ok(put?.ativo === false && put.versao === 1 && put.grupo === 'A' && put.nivel === 'medio', 'desativar vai ao servidor com a versão e mantém grupo e nível');

  // 4. Escada por reincidência: período dos Parâmetros do DP; editar vai ao servidor
  await tela.getByRole('button', { name: 'Escada por reincidência' }).click();
  const painel = tela.locator('.rules-panel');
  const leve = await painel.locator('tr', { hasText: 'Leve' }).first().innerText();
  ok(/6 meses/.test(leve) && /Comunicado formal/.test(leve) && /Suspensão de 2 a 3 dias/.test(leve), 'a escada Leve mostra o período (6 meses) e os passos da especificação');
  await painel.getByRole('button', { name: 'Editar escada Leve' }).click();
  j = janela(s);
  await j.getByRole('button', { name: 'Remover o último passo' }).click();
  ok(/Comunicado formal → Advertência escrita → Suspensão de 1 a 2 dias → Suspensão de 2 a 3 dias$/.test(await j.locator('.transferencia-aceite-resumo').innerText()), 'o resumo acompanha a edição');
  await j.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  const esc = cat.ultimo('/escala/leve')?.corpo;
  ok(esc?.versao === 0 && esc.passos.length === 4 && esc.passos[3].medida === 'suspensao' && esc.passos[3].diasMin === 2, 'a escada editada vai ao servidor (versão 0 = ainda era a padrão)');
  ok(/Leve/.test(await painel.locator('tr', { hasText: 'Leve' }).first().innerText()) && !/\(padrão\)/.test(await painel.locator('tr', { hasText: 'Leve' }).first().innerText()), 'depois de gravada, a escada Leve deixa de ser a padrão');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(pagina <= 0, `${largura}px: a tela sem rolagem da página para o lado (${pagina})`);
  }
  await ctx.close();

  // 5. Quem não edita: vê a lista e a escada, sem os botões de cadastrar e de editar a escada
  const cat2 = catalogoFingido({ hoje: HOJE, podeEditar: false, podeEditarEscala: false });
  cat2.linhas.push({ id: 'x1', tipo: 'advertencia', grupo: 'B', nivel: 'leve', categoriaId: 'mc3', categoriaNome: 'Cumprimento de Atividades e Rotinas', subcategoriaId: 'ms3', subcategoriaNome: 'Falta de limpeza', documentoId: null, exigeDp: false, exigeJuridico: false, orientacao: null, ativo: true, versao: 1, atualizadoEm: HOJE });
  const b = await abrir(cat2, null);
  await linhaCom(b.tela, 'Falta de limpeza').waitFor({ timeout: 5000 });
  ok(await b.tela.getByRole('button', { name: /Novo cadastro de tipo de ocorrência/ }).count() === 0, 'quem não edita pessoas não vê "Novo Cadastro"');
  await b.tela.getByRole('button', { name: 'Escada por reincidência' }).click();
  await b.tela.locator('.rules-panel').getByText(/Editar a escada/).waitFor({ timeout: 3000 }).catch(() => {});
  ok(await b.tela.getByRole('button', { name: /^Editar escada/ }).count() === 0 && /Editar a escada é de quem edita os Parâmetros do DP/.test(await b.tela.locator('.rules-panel').innerText()), 'quem não edita os Parâmetros do DP não edita a escada, e a tela diz por quê');
  ok(cat2.pedidos.length === 0, 'sem catálogo no aparelho e com catálogo no servidor, nada é enviado');
  await b.ctx.close();

  // 6. Catálogo vazio no servidor: nada é criado sozinho; o administrador cria a carga inicial por clique
  const cat3 = catalogoFingido({ hoje: HOJE });
  const c = await abrir(cat3, null);
  const botao = c.tela.getByRole('button', { name: 'Criar a carga inicial' });
  await botao.waitFor({ timeout: 5000 });
  ok(cat3.pedidos.length === 0, 'catálogo vazio: nada vai ao servidor sem o clique');
  await botao.click();
  await janela(c.s).getByRole('button', { name: 'Criar', exact: true }).click();
  await c.tela.getByText(/Carga inicial criada: \d+ cadastros/).waitFor({ timeout: 5000 });
  const carga = cat3.ultimo('/importacao')?.corpo.linhas || [];
  ok(carga.length > 0 && carga.every((l) => /^[A-E]$/.test(l.grupo) && l.nivel === null), 'a carga inicial vai ao servidor com o grupo de cada linha, sem nível (' + carga.length + ')');
  await c.ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
