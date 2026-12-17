// Monta docs/ficha-produto/demanda-20261215/apresentacao-ficha-producao.{html,pdf} a partir do roteiro.json do teste no navegador.
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const raiz = path.resolve(process.argv[2] || ".");
const pasta = path.join(raiz, "docs", "ficha-produto", "demanda-20261215");
const { roteiro, falhas, data } = JSON.parse(fs.readFileSync(path.join(pasta, "apresentacao", "roteiro.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const total = roteiro.reduce((s, r) => s + r.conferidos.length, 0);
const fotos = roteiro.reduce((s, r) => s + r.fotos.length, 0);
const dataBr = data.slice(8, 10) + "/" + data.slice(5, 7) + "/" + data.slice(0, 4);

// O que ficou, em palavras simples, para cada parte do roteiro (pelo título).
const COMO = {
  "Nome comum e a marca pela compra mais barata recente": [
    "O <b>nome comum</b> é o alimento da TACO: ao ligar, o nome vira o dele e não se digita.",
    "Várias <b>marcas</b> (produtos do estoque) ficam no mesmo nome comum.",
    "Na ficha vale a <b>compra recebida mais barata dos últimos 90 dias</b>. No teste: a marca A custou R$ 3,90 há 120 dias (fora da janela) e R$ 5,40 há 20 dias; a B custou R$ 4,60 há 6 dias. Vale a B.",
    "Os 90 dias ficam em Parâmetros de Custo (vazio = 90).",
  ],
  "TACO ou TBCA": [
    "A TBCA entra por <b>arquivo</b>, na aba própria, quando a USP autorizar. Hoje não há nenhum dado dela no sistema.",
    "Com a TBCA ligada, o nome comum e a nutrição vêm dela; sem ela, da TACO.",
    "No teste usei um arquivo <b>fictício</b> de 1 alimento, só para mostrar o caminho.",
  ],
  "A ficha técnica montada na tela: 5S em cada etapa (UOHPD)": [
    "A ficha foi montada clicando, como uma pessoa faria: estrutura, etapas, 5S, equipamentos e rendimento.",
    "A ficha nova <b>já vem</b> com a pré-pesagem (automática) e a etapa do processo do Como se pede (Assar). O resto se adiciona.",
    "Cada etapa começa pelo <b>5S (x.1)</b>: o senso (U, O, H, P, D), onde (ambiente, equipamentos, utensílios, ingredientes) e o tempo, fixo ou por ciclo.",
    "O botão <b>5S final</b> põe na última etapa a higiene dos utensílios usados.",
  ],
  "Tempo e acompanhamento por equipamento": [
    "Cada equipamento e utensílio é um <b>bloco próprio</b>: o tempo (por ciclo ou independente) e o acompanhamento.",
    "O tempo já vem do ciclo cadastrado no Patrimônio (masseira 12 min, forno 18 min).",
    "No <b>parcial</b>, a barra em % e os minutos andam juntos: 4 de 12 minutos = 33%.",
  ],
  "O layout da ficha": [
    "As etapas são <b>blocos numerados que abrem e fecham</b>, com resumos (ingredientes, equipamentos, tempo, 5S).",
    "Dentro de cada etapa: <b>x.1</b> 5S, <b>x.2</b> ingredientes, <b>x.3</b> equipamentos e utensílios.",
    "No alto, o <b>resumo</b>: etapas, custo de ingredientes, mão de obra, energia, tempo com/sem/parcial, nutrição e o custo do produto. Abre o <b>custo de cada etapa</b>.",
    "A ficha discriminada mostra nome comum + marca, quantidade, % do custo, valor e a ligação à TACO.",
    "A mão de obra usa <b>salários fictícios</b> (Padeiro R$ 2.640, Ajudante R$ 1.980), só para o teste.",
  ],
  "Pedidos da produção": [
    "A <b>Agenda de Produção</b> marca o pedido que se repete (todo dia às 18:00, 60 pães). \"Gerar agora\" cria o pedido.",
    "Em <b>Pedidos de Produção</b>, \"Fazer o pedido\" confere a quantidade pela regra da ficha (de 30 em 30) e mostra o motor de ciclo (3 kg em 1 batida).",
    "Ao enviar, nasce a <b>ordem de produção</b> com as 3 etapas da ficha.",
  ],
  "Mapa de Produção: quem faz cada etapa": [
    "O Mapa mostra as etapas do dia. Quem toca <b>Iniciar</b> e <b>Concluir</b> fica como responsável (vem a conta logada; dá para trocar).",
    "Na última etapa, a ordem fica pronta e o <b>servidor baixa os ingredientes no Compras</b>: a farinha da marca B foi de 100 para 97 kg (60 pães = 3 kg).",
    "Com \"Mostrar concluídas\", cada cartão diz quem fez.",
  ],
  Abastecimento: [
    "O pedido pronto aparece para abastecer. Registra-se quanto foi de verdade para a loja (58 de 60).",
    "No fim, fecha-se com a sobra (4) e o descarte (1).",
  ],
  "Relatórios: por produto, por dia, por profissional e estimativas": [
    "<b>Por produto</b>: pedido, produzido, abastecido, sobra, descarte e desperdício (conta pelo dia de entrega do pedido).",
    "<b>Por dia</b>: o que ficou pronto, o tempo gasto e o custo, na mesma tabela do resumo da ficha.",
    "<b>Por profissional</b>: as etapas que cada pessoa fez no Mapa.",
    "<b>Estimativas</b>: o que os pedidos abertos vão pedir: tempo, equipe por tipo de profissional, ingredientes e custo.",
  ],
  "Refino: a Agenda nas telas novas": [
    "As telas novas mostram a Agenda como as antigas: o aviso <b>\"Hoje nesta tela\"</b> com o botão \"Feito\", e o <b>ícone roxo</b> que agenda uma tarefa já ligada à tela.",
  ],
  "Refino: um caminho só": [
    "Toda a Produção está em telas novas. As telas antigas saíram, e os cartões do site antigo abrem as novas.",
  ],
};

const partes = roteiro.map((r, i) => {
  const lista = r.conferidos.map((c) => `<li class="${c.ok ? "ok" : "falha"}">${c.ok ? "✔" : "✘"} ${esc(c.msg.split(": ")[0].length > 20 ? c.msg.split(": ")[0] : c.msg)}</li>`).join("");
  const figs = r.fotos.map((f) => { const b = fs.readFileSync(path.join(pasta, "apresentacao", f.arquivo)); const larg = b.readUInt32BE(16) / b.readUInt32BE(20) >= 1.3; return `<figure class="${larg ? "larga" : ""}"><img src="apresentacao/${f.arquivo}" alt=""><figcaption>${esc(f.legenda)}</figcaption></figure>`; }).join("");
  return `<section class="slide">
  <div class="topo"><span class="selo">Entrega ${r.entrega}</span><h2>${esc(r.titulo)}</h2></div>
  <div class="colunas">
    <div class="texto">
      <p class="pedido"><b>O que o Rodrigo pediu:</b> ${esc(r.pedido)}</p>
      <h3>Como ficou</h3><ul>${(COMO[r.titulo] || []).map((x) => `<li>${x}</li>`).join("")}</ul>
      <h3>Conferido no teste (${r.conferidos.filter((c) => c.ok).length}/${r.conferidos.length})</h3><ul class="conf">${lista}</ul>
    </div>
  </div>
  <div class="fotos">${figs}</div>
</section>`;
});

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha de Produção: o teste completo</title>
<style>
  @page { size: A4 landscape; margin: 10mm 12mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1d1d1f; font-size: 10.5pt; line-height: 1.4; margin: 0; }
  .slide { page-break-before: always; }
  .capa { display: flex; flex-direction: column; justify-content: center; min-height: 180mm; }
  .capa h1 { font-size: 30pt; color: #166534; margin: 0 0 6px; }
  .capa .sub { font-size: 14pt; color: #4b4b52; margin: 0 0 22px; }
  .numeros { display: flex; gap: 14px; margin: 10px 0 18px; }
  .numero { border: 2px solid #166534; border-radius: 14px; padding: 10px 18px; min-width: 120px; }
  .numero b { display: block; font-size: 26pt; color: #166534; }
  h2 { font-size: 17pt; color: #166534; margin: 0; }
  h3 { font-size: 11pt; margin: 8px 0 3px; color: #14532d; }
  .topo { display: flex; align-items: center; gap: 10px; border-bottom: 3px solid #166534; padding-bottom: 5px; margin-bottom: 8px; }
  .selo { background: #dcfce7; color: #166534; font-weight: 700; border-radius: 999px; padding: 2px 10px; font-size: 9.5pt; white-space: nowrap; }
  .pedido { background: #f5f3ff; border-left: 4px solid #7c3aed; padding: 6px 10px; margin: 0 0 4px; }
  ul { margin: 2px 0 6px 18px; padding: 0; } li { margin: 1px 0; }
  ul.conf { list-style: none; margin-left: 0; columns: 2; column-gap: 18px; font-size: 9.5pt; }
  ul.conf li.ok { color: #166534; } ul.conf li.falha { color: #b91c1c; font-weight: 700; }
  .fotos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; margin-top: 8px; }
  figure { margin: 0; break-inside: avoid; page-break-inside: avoid; border: 1px solid #e4e4e7; border-radius: 8px; padding: 5px; }
  figure img { display: block; max-width: 100%; max-height: 118mm; margin: 0 auto; object-fit: contain; }
  figure.larga { grid-column: 1 / -1; } figure.larga img { max-height: 150mm; }
  figcaption { font-size: 9pt; color: #3f3f46; margin-top: 3px; }
  table { border-collapse: collapse; width: 100%; font-size: 10pt; margin: 6px 0; }
  th, td { border: 1px solid #d4d4d8; padding: 5px 7px; text-align: left; vertical-align: top; } th { background: #f0fdf4; }
  .fluxo { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 10px 0; }
  .fluxo span { background: #f0fdf4; border: 1px solid #86efac; border-radius: 10px; padding: 6px 10px; font-weight: 600; }
  .fluxo i { color: #166534; font-style: normal; font-weight: 700; }
  .nota { color: #6e6e73; font-size: 9.5pt; }
</style></head><body>
<section class="capa">
  <h1>Ficha de Produção: o teste completo</h1>
  <p class="sub">O que o Rodrigo pediu em 14/12/2026, as 8 entregas no ar e o teste clicando em cada tela · ${dataBr}</p>
  <div class="numeros">
    <div class="numero"><b>8</b>entregas no ar</div>
    <div class="numero"><b>${total}</b>conferências</div>
    <div class="numero"><b>${falhas.length}</b>falhas</div>
    <div class="numero"><b>${fotos}</b>prints</div>
  </div>
  <p>O teste foi feito por um robô (Playwright) que abre o sistema num banco limpo, com dados <b>fictícios</b>, e usa as telas como uma pessoa: clica, digita, salva e confere o resultado. Nada foi feito no sistema de verdade.</p>
</section>

<section class="slide">
  <div class="topo"><h2>Como foi o teste</h2></div>
  <p>O robô seguiu o caminho de um pão de sal, do ingrediente ao relatório, passando por todas as telas que as 8 entregas mudaram:</p>
  <div class="fluxo"><span>Compras recebidas</span><i>→</i><span>Ingredientes (nome comum)</span><i>→</i><span>Ficha técnica</span><i>→</i><span>Agenda de Produção</span><i>→</i><span>Pedido</span><i>→</i><span>Mapa (quem fez)</span><i>→</i><span>Baixa no Compras</span><i>→</i><span>Abastecimento</span><i>→</i><span>Relatórios</span></div>
  <h3>Os dados fictícios</h3>
  <table>
    <tr><th>O quê</th><th>Como ficou no teste</th></tr>
    <tr><td>Produto</td><td>PÃO DE SAL TESTE, de 30 em 30 (uma assadeira), feito no FORNO TURBO</td></tr>
    <tr><td>Ingredientes</td><td>Farinha de trigo (TACO 35) com duas marcas (A e B), água, sal e fermento</td></tr>
    <tr><td>Compras recebidas</td><td>Marca A: R$ 3,90/kg há 120 dias e R$ 5,40/kg há 20 dias · Marca B: R$ 4,60/kg há 6 dias</td></tr>
    <tr><td>Equipamentos</td><td>MASSEIRA 25 KG (12 min por batida) e FORNO TURBO a gás (18 min por fornada)</td></tr>
    <tr><td>Pessoas e salários</td><td>Padeiro (intermediário) R$ 2.640 e Ajudante R$ 1.980: <b>valores inventados</b>, só para a mão de obra aparecer</td></tr>
  </table>
  <p class="nota">Refazer: <code>node tests/apresentacao-ficha-producao.mjs</code> (precisa do Docker; grava os prints e as conferências em docs/ficha-produto/demanda-20261215/apresentacao/) e depois <code>node docs/ficha-produto/demanda-20261215/apresentacao/montar-apresentacao.cjs .</code> (monta este PDF).</p>
</section>

${partes.join("\n")}

<section class="slide">
  <div class="topo"><h2>O que o teste achou</h2></div>
  <h3>Corrigido nesta entrega</h3>
  <table>
    <tr><th>Onde</th><th>O que estava</th><th>Como ficou</th></tr>
    <tr><td>MER - Parâmetros de Custo</td><td>O rótulo aparecia "Compras recentes (dias) (dias)"</td><td>"Compras recentes (dias)"</td></tr>
    <tr><td>MER - Mapa de Produção e MER - Produção (relatório)</td><td>Os campos do alto ficavam colados (o rótulo encostava no campo de cima)</td><td>Mesmo espaço das outras telas</td></tr>
  </table>
  <h3>Vale saber (não mudei; é regra ou decisão)</h3>
  <ul>
    <li><b>Litro × quilo na baixa do estoque:</b> se a ficha usa litro e o produto está em quilo, a baixa fica pendente ("sem conversão de LT para KG"). A nutrição já pesa o litro pela densidade, a baixa ainda não. Hoje a água da padaria é lançada em quilo, como o Rodrigo pediu. Se quiserem a baixa pela densidade, é uma entrega pequena.</li>
    <li><b>O aviso "Hoje nesta tela"</b> fica por cima do canto de baixo da tela e pode cobrir um botão; o × fecha.</li>
    <li><b>Tirar a TBCA de um ingrediente sem TACO:</b> o nome continua o da TBCA até alguém digitar outro (o nome antigo não fica guardado).</li>
    <li><b>Relatório "Por produto"</b> conta pelo dia de entrega do pedido (como o relatório antigo); "Por dia" conta pelo dia em que a ordem ficou pronta.</li>
  </ul>
  <h3>O que este teste não cobre</h3>
  <ul>
    <li>O sistema de verdade: nada foi feito em produção (concluir etapa ou abastecer lá mexe no estoque real).</li>
    <li>Safari e iPad: o robô usou o Chrome (Chromium).</li>
    <li>A TBCA real (falta a autorização da USP) e os salários reais (falta lançar no DP).</li>
    <li>A conferência em 2 etapas no Abastecimento e a reposição de estoque: estão nos testes automáticos de cada tela, não neste roteiro.</li>
  </ul>
</section>
</body></html>`;
fs.writeFileSync(path.join(pasta, "apresentacao-ficha-producao.html"), html);
const { chromium } = createRequire(path.join(raiz, "package.json"))("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto("file:///" + path.join(pasta, "apresentacao-ficha-producao.html").replace(/\\/g, "/"), { waitUntil: "load" });
  await p.pdf({ path: path.join(pasta, "apresentacao-ficha-producao.pdf"), preferCSSPageSize: true, printBackground: true });
  await b.close();
  console.log("pdf ok");
})();
