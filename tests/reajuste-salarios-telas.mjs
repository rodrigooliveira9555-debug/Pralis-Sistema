// DES - Atualização Salários Dissídio Coletivo no site (a tela de sempre, #salary-view) com as regras do reajuste do DP bloco 03c
// (servidor/shared/src/dp/reajuste.ts, testadas em servidor/tests/unidade/dp-reajuste.test.ts). Dados fictícios.
// Uso: node tests/reajuste-salarios-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const CHAVE = 'cicluz-salarios-vigencias-v1';
const d = new Date();
const HOJE = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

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
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  const dialogos = [];
  let aceitar = true;
  s.on('dialog', async (dl) => {
    dialogos.push({ tipo: dl.type(), texto: dl.message() });
    if (aceitar) await dl.accept();
    else await dl.dismiss();
  });
  // Toca em Salvar atualização e espera a mensagem (alerta ou confirmação) da tela.
  const salvar = async () => {
    const antes = dialogos.length;
    await s.locator('#salary-save').click();
    for (let i = 0; i < 50 && dialogos.length === antes; i++) await s.waitForTimeout(100);
  };
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && typeof showSalaryUpdate === 'function');

  // Abre pelo cartão de sempre e lê os cargos da tela.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Atualização Salários Dissídio Coletivo' });
  ok((await cartao.count()) === 1, 'um cartão só de DES - Atualização Salários');
  await cartao.click();
  const tela = s.locator('#salary-view');
  await tela.waitFor({ state: 'visible' });
  ok(!s.url().includes('/novo/'), 'continua no site');
  const campos = tela.locator('#salary-list input');
  ok((await campos.count()) >= 2, 'um campo por cargo: ' + (await campos.count()));
  const [a, b] = [campos.nth(0), campos.nth(1)];
  const cargoA = { key: await a.getAttribute('data-key'), nome: await a.getAttribute('data-name') };
  const cargoB = { key: await b.getAttribute('data-key'), nome: await b.getAttribute('data-name') };

  // Histórico: o cargo A recebe 3.000,00 desde 01/01/2026 (gravado antes).
  await s.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [CHAVE, [{ start: '2026-01-01', note: '', values: [{ key: cargoA.key, nome: cargoA.nome, valor: 3000 }] }]]);

  // Enter confirma e pula para o próximo cargo.
  await a.focus();
  await s.keyboard.press('Enter');
  ok(await b.evaluate((x) => x === document.activeElement), 'Enter pula para o próximo cargo');

  // Sem data: não grava (o site avisa o campo obrigatório).
  await a.fill('3.100,00');
  await s.locator('#salary-save').click();
  await s.waitForTimeout(300);
  ok(await s.evaluate((k) => JSON.parse(localStorage.getItem(k)).length === 1, CHAVE), 'sem data: nada gravado');

  // Redução: bloqueada, com o cargo marcado.
  await s.evaluate((v) => { const x = document.getElementById('salary-start'); x.value = v; x.dispatchEvent(new Event('change', { bubbles: true })); }, '2026-02-01');
  await a.fill('2.999,99');
  await salvar();
  ok(/Redução de salário não é permitida/.test(dialogos.at(-1)?.texto ?? ''), 'redução bloqueada: ' + dialogos.at(-1)?.texto);
  ok((await a.getAttribute('aria-invalid')) === 'true', 'o cargo com redução fica marcado');
  ok(await s.evaluate((k) => JSON.parse(localStorage.getItem(k)).length === 1, CHAVE), 'nada gravado');

  // Data repetida: recusada.
  await s.evaluate((v) => { const x = document.getElementById('salary-start'); x.value = v; x.dispatchEvent(new Event('change', { bubbles: true })); }, '2026-01-01');
  await a.fill('3.100,00');
  await salvar();
  ok(/Já existe uma atualização com início em 01\/01\/2026/.test(dialogos.at(-1)?.texto ?? ''), 'data repetida recusada');

  // Retroativa: pergunta antes; "Cancelar" não grava.
  await s.evaluate((v) => { const x = document.getElementById('salary-start'); x.value = v; x.dispatchEvent(new Event('change', { bubbles: true })); }, '2026-02-01');
  await b.fill('1.759,74');
  aceitar = false;
  await salvar();
  ok(dialogos.at(-1)?.tipo === 'confirm' && /Retroativa/.test(dialogos.at(-1).texto), 'retroativa pede confirmação');
  ok(await s.evaluate((k) => JSON.parse(localStorage.getItem(k)).length === 1, CHAVE), 'cancelar a confirmação não grava');

  // Confirmando: grava em centavos certos e a gravada não muda.
  aceitar = true;
  await salvar();
  ok(/Atualização registrada: 2 cargo\(s\) a partir de 01\/02\/2026/.test(dialogos.at(-1)?.texto ?? ''), 'gravou: ' + dialogos.at(-1)?.texto);
  const hist = await s.evaluate((k) => JSON.parse(localStorage.getItem(k)), CHAVE);
  ok(hist.length === 2 && hist[0].values[0].valor === 3000, 'a atualização antiga não mudou');
  const nova = hist[1];
  ok(nova.start === '2026-02-01' && nova.values.length === 2 && nova.values[0].key === cargoA.key && nova.values[0].valor === 3100 && nova.values[1].key === cargoB.key && nova.values[1].nome === cargoB.nome && nova.values[1].valor === 1759.74, 'valores gravados: ' + JSON.stringify(nova.values));
  ok(HOJE > '2026-02-01', 'data do teste no passado');

  // O que se gravou vale na hora: o histórico da tela, o salário vigente dos cargos (jobsCurrent) e o cadastro do cargo.
  const registradas = tela.locator('#salary-history');
  ok((await registradas.locator('p').count()) === 2 && /^01\/02\/2026 · Atualização salarial · 2 cargo\(s\)$/.test((await registradas.locator('p').first().innerText()).trim()), 'histórico: a mais nova em cima');
  ok((await registradas.locator('li').first().innerText()).replace(/\s/g, ' ') === cargoA.nome + ' — R$ 3.100,00', 'histórico com o valor por cargo');
  ok((await a.inputValue()) === '' && (await s.locator('#salary-start').inputValue()) === '', 'depois de gravar, os campos ficam vazios');
  ok(await s.evaluate((k) => { const x = jobsCurrent().find((c) => c.key === k); return x.j.valor === '3.100,00' && x.j.vigencia === '2026-02-01'; }, cargoA.key), 'salário vigente dos cargos já é o novo');
  await s.evaluate(() => showJobs());
  await s.locator('#jobs-list .job-item[data-menu-item-key="' + cargoA.key + '"]').focus();
  await s.keyboard.press('Enter');
  await s.locator('#job-edit').waitFor({ state: 'visible' });
  ok((await s.locator('#job-value').inputValue()) === '3.100,00' && /vigente desde 01\/02\/2026/.test(await s.locator('#job-salary-hint').innerText()), 'cadastro do cargo mostra o salário e desde quando');
  await s.evaluate(() => showSalaryUpdate());
  await tela.waitFor({ state: 'visible' });

  // Resumo, percentual e prévia (10/12/2026). O percentual só preenche os campos (regra aprovada: arredonda em centavos, meio para
  // cima, sobre o salário vigente na data de início); nada grava sem o Salvar.
  ok(await tela.locator('.compras-lista[aria-label="Resumo"]').getByText('Última atualização').isVisible(), 'resumo com a última atualização');
  ok((await tela.getByText(/Como funciona|passo a passo/i).count()) === 0, 'sem passo a passo na página');
  await s.evaluate((v) => { const x = document.getElementById('salary-start'); x.value = v; x.dispatchEvent(new Event('change', { bubbles: true })); }, '2026-03-01');
  const antesPct = await s.evaluate((k) => localStorage.getItem(k), CHAVE);
  await tela.getByRole('textbox', { name: 'Aplicar um percentual a todos (%)' }).fill('10');
  await tela.getByRole('button', { name: 'Preencher os campos' }).click();
  const semMascara = (v) => v.replace(/^R\$\s?/, '');
  ok(semMascara(await a.inputValue()) === '3.410,00' && semMascara(await b.inputValue()) === '1.935,71', '10% sobre o vigente em 01/03: ' + (await a.inputValue()) + ' e ' + (await b.inputValue()));
  ok((await s.evaluate((k) => localStorage.getItem(k), CHAVE)) === antesPct, 'preencher não grava nada');
  const previa = tela.locator('.compras-lista[aria-label="Prévia da atualização"]');
  ok(/De R\$\s?3\.100,00 para R\$\s?3\.410,00/.test(await previa.innerText()), 'prévia: de 3.100,00 para 3.410,00');
  await a.fill('3.000,00');
  ok(await tela.getByText('1 cargo com redução: o Salvar recusa.').isVisible(), 'prévia avisa a redução antes de salvar');
  // Tecla por tecla, a prévia acompanha; e o Atualizar do cabeçalho devolve o digitado sem o percentual o trocar.
  await a.fill('');
  await a.pressSequentially('300000');
  ok(semMascara(await a.inputValue()) === '3.000,00' && (await tela.getByText('1 cargo com redução: o Salvar recusa.').isVisible()), 'digitando tecla por tecla, a prévia avisa a redução');
  await tela.locator('.salary-refresh').evaluate((x) => x.click());
  ok(semMascara(await a.inputValue()) === '3.000,00' && (await tela.getByText('1 cargo com redução: o Salvar recusa.').isVisible()), 'Atualizar mantém o digitado e a prévia');
  await tela.getByRole('button', { name: 'Preencher os campos' }).click();
  ok(semMascara(await a.inputValue()) === '3.000,00' && /já digitados? (ficou|ficaram) como estava/.test(await tela.locator('#salario-percentual-nota').innerText()), 'preencher de novo não troca o que foi digitado à mão');

  // Responsivo: sem rolagem para o lado.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 900 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px sem rolagem para o lado (${sobra})`);
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
