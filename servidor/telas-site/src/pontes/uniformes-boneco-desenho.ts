/*
 * Boneco do uniforme (DP bloco 07b, 07/12/2026): mulher e homem com o uniforme da Pralis — camisa creme com gola e barra da manga
 * marrom, logo "pralis" no peito, calça preta e tênis branco. Boné, avental e crachá só aparecem quando o cargo usa essas peças.
 * A mulher é a Lis, a personagem da Pralis (arte do Marco em assets/lis-uniforme.webp). O homem é desenhado aqui, no mesmo espaço
 * (430×900) e no estilo dela (pintado com degradê e sombra suave, olhos grandes), com a cabeça no mesmo lugar: o boné, o avental e o
 * crachá servem para os dois. As cores estão todas em CORES, num lugar só (o uniforme oficial pode mudar).
 * Cada parte do corpo com peça do cargo vira área de toque (data-zona: cabeca, tronco, avental, pernas, pes, outros).
 * Arquivo do site: dist/dp/uniformes-boneco-desenho.js (window.CicluzUniformBonecoDesenho), gerado daqui por
 * servidor/scripts/gerar-pecas-dp.mjs.
 */
const CORES = {
  pele: ["#f6c9a4", "#dc9c74", "#c98460"],
  cabelo: ["#5a2a1a", "#2e130b"],
  camisa: ["#f7ebcd", "#e3cfa2"],
  gola: "#5a3a24",
  calca: ["#2e2e30", "#141415"],
  tenis: ["#fbfbf4", "#dcdccf"],
  sola: "#c9c4b6",
  marrom: "#5b3327",
  laranja: "#ee8a1d",
  avental: ["#7a4430", "#55301f"],
  olho: ["#8a4a22", "#4a1f0c"],
  boca: "#8c3a24",
};
const ZONAS: Zona[] = ["cabeca", "tronco", "avental", "pernas", "pes", "outros"];
type Zona = "cabeca" | "tronco" | "avental" | "pernas" | "pes" | "outros";
/** O que a tela diz de cada parte do corpo: estado do toque, rótulo, número ("1/3") e os grupos do cargo naquela parte. */
type DadosDaZona = { estado: string; rotulo?: unknown; marcador?: string; pecas?: string[] };
type Zonas = Partial<Record<Zona, DadosDaZona>>;
/** O que o boneco veste (vestir). */
type Veste = { cabeca: "bone" | "touca"; camisa: string | null; doDia: boolean; calca: "xadrez" | "social" | null };

/*
 * Uma peça para cada grupo do catálogo (servidor/shared/src/dp/uniformes-cargo.ts): o boneco veste o que o cargo usa. A Loja é a do
 * exemplo do Rodrigo (camisa creme, calça preta, boné). As outras têm cores de EXEMPLO (Marco, 08/12/2026: "desenha provisório") até
 * chegar a foto de cada uniforme — trocar só aqui. Produção tem 3 camisas (uma por par de dias): o boneco veste a do dia de hoje.
 */
const VARIANTES: {
  camisa: Record<string, string[] | undefined>;
  calca: { social: [string, string]; xadrez: [string, string] };
  touca: [string, string];
} = {
  camisa: {
    gerencia: ["#4a2c20", "#2e170f"],
    supervisao: ["#e9943a", "#c26f1a"],
    producao1: ["#fbfaf6", "#d8d8cf"],
    producao2: ["#d3e3f1", "#a3bdd4"],
    producao3: ["#d8eacf", "#a9c79c"],
  },
  calca: { social: ["#3b3e46", "#202227"], xadrez: ["#3a3a3c", "#f4f2ea"] },
  touca: ["#fbfbf8", "#d6d6ce"],
};
const DIA_PRODUCAO: (string | null)[] = [
  null,
  "producao1",
  "producao2",
  "producao3",
  "producao1",
  "producao2",
  "producao3",
]; // domingo = 0
const limpo = (t: unknown) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
const CAMISA_DO_GRUPO: [string, string][] = [
  ["MISTA/GERENCIA", "gerencia"],
  ["MISTA/SUPERVISAO", "supervisao"],
  ["PRODUCAO/SEG + QUI", "producao1"],
  ["PRODUCAO/TER + SEX", "producao2"],
  ["PRODUCAO/QUA + SAB", "producao3"],
];
// zonas[z].pecas = grupos do cargo naquela parte do corpo ("PRODUÇÃO - CALÇA XADREZ") → o que desenhar.
function vestir(zonas: Zonas, hoje?: Date | null): Veste {
  const grupos = (z: Zona) => ((zonas[z] && zonas[z].pecas) || []).map(limpo);
  const cab = grupos("cabeca"),
    cam = grupos("tronco"),
    cal = grupos("pernas");
  const camisas = cam.map((g) => (CAMISA_DO_GRUPO.find(([pre]) => g.startsWith(pre)) || [])[1] || null);
  const doDia = DIA_PRODUCAO[(hoje || new Date()).getDay()] as string | null;
  return {
    cabeca: cab.some((g) => g.includes("BONE")) ? "bone" : cab.some((g) => g.includes("TOUCA")) ? "touca" : "bone",
    camisa: camisas.includes(doDia) ? doDia : camisas.includes(null) ? null : camisas[0] || null,
    doDia: camisas.filter((c) => c && c.startsWith("producao")).length > 1 && camisas.includes(doDia),
    calca: cal.some((g) => g.includes("XADREZ")) ? "xadrez" : cal.some((g) => g.includes("SOCIAL")) ? "social" : null,
  };
}
// true quando o boneco veste alguma peça com cor de exemplo (o painel avisa embaixo da figura).
const deExemplo = (v: Veste) => !!(v.camisa || v.calca || v.cabeca === "touca");
const DIAS_DA_CAMISA: Record<string, string> = {
  producao1: "SEG + QUI",
  producao2: "TER + SEX",
  producao3: "QUA + SÁB",
};
// Texto embaixo da figura: por que esta camisa (a do dia) e que as cores são de exemplo. '' = nada a dizer.
const aviso = (v: Veste) =>
  (v.doDia ? "Camisa de hoje (" + DIAS_DA_CAMISA[v.camisa as string] + "). " : "") +
  (deExemplo(v) ? "Cores de exemplo até chegar a foto deste uniforme." : "");
// Xadrez da calça de produção: quadradinhos preto e branco.
const xadrez = (id: string) =>
  '<pattern id="' +
  id +
  'xadrez" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="' +
  VARIANTES.calca.xadrez[1] +
  '"/>' +
  '<rect width="6" height="6" fill="' +
  VARIANTES.calca.xadrez[0] +
  '"/><rect x="6" y="6" width="6" height="6" fill="' +
  VARIANTES.calca.xadrez[0] +
  '"/></pattern>';

// Logo provisória: "pralis" com a folhinha no lugar do pingo do i (até chegar o arquivo da marca).
const logo = (x: number, y: number, tam: number, cor: string, folha?: string | null) =>
  '<g class="boneco-logo" transform="translate(' +
  x +
  " " +
  y +
  ") scale(" +
  tam +
  ')" aria-hidden="true">' +
  '<text x="0" y="0" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="12" letter-spacing="-.3" fill="' +
  cor +
  '">pralıs</text>' +
  '<path d="M24.6 -10.6c1.6-2.6 4.2-3.4 5.6-3.2-.4 1.8-2.4 3.8-5.6 3.2z" fill="' +
  (folha || cor) +
  '"/></g>';

/*
 * Homem, medido para casar com a Lis: topo do cabelo em y≈18, sobrancelhas em y≈100, olhos em y≈124, queixo em y≈184, ombros em
 * y≈212, barra da camisa em y≈410, tênis em y≈826-860. Acena com a mão direita (a Lis apresenta com a dela).
 */
function homem(id: string, v: Veste) {
  const u = (n: string) => "url(#" + id + n + ")";
  const camisa = VARIANTES.camisa[v.camisa as string] || CORES.camisa,
    escura = v.camisa === "gerencia";
  const calca = v.calca === "social" ? VARIANTES.calca.social : CORES.calca;
  const pernaFill = v.calca === "xadrez" ? u("xadrez") : u("calca");
  const g = (nome: string, cores: string[], x2: number, y2: number) =>
    '<linearGradient id="' +
    id +
    nome +
    '" x1="0" y1="0" x2="' +
    x2 +
    '" y2="' +
    y2 +
    '">' +
    cores.map((c, i) => '<stop offset="' + i / (cores.length - 1) + '" stop-color="' + c + '"/>').join("") +
    "</linearGradient>";
  const olho = (x: number) =>
    '<ellipse cx="' +
    x +
    '" cy="124" rx="14" ry="16" fill="#fff"/>' +
    '<circle cx="' +
    (x + 1) +
    '" cy="126" r="10.5" fill="' +
    u("iris") +
    '"/><circle cx="' +
    (x + 1) +
    '" cy="127" r="5" fill="#1c0a04"/>' +
    '<circle cx="' +
    (x + 5) +
    '" cy="121" r="3.4" fill="#fff"/><circle cx="' +
    (x - 3) +
    '" cy="131" r="1.5" fill="#fff" opacity=".8"/>' +
    '<path d="M' +
    (x - 15) +
    " 121Q" +
    x +
    " 104 " +
    (x + 15) +
    ' 120" stroke="#2a1208" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
  const rosto =
    "M92 96C92 52 120 34 150 34C180 34 208 52 208 96C208 132 200 158 182 172C170 181 160 185 150 185C140 185 130 181 118 172C100 158 92 132 92 96Z";
  return (
    "<defs>" +
    g("pele", CORES.pele.slice(0, 2), 1, 1) +
    g("camisa", camisa, 1, 1) +
    g("calca", calca, 1, 0) +
    xadrez(id) +
    g("tenis", CORES.tenis, 0, 1) +
    g("cabelo", CORES.cabelo, 0, 1) +
    '<radialGradient id="' +
    id +
    'iris" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="' +
    CORES.olho[0] +
    '"/><stop offset="1" stop-color="' +
    CORES.olho[1] +
    '"/></radialGradient>' +
    '<radialGradient id="' +
    id +
    'luz" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<filter id="' +
    id +
    'suave" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>' +
    '<g class="homem-arte" aria-hidden="true">' +
    // cabelo de trás (aparece dos lados e na nuca) e orelhas
    '<path d="M90 100C82 44 116 16 152 16C190 16 220 42 212 100C212 108 210 114 206 118L94 118C91 112 90 106 90 100Z" fill="' +
    u("cabelo") +
    '"/>' +
    '<ellipse cx="91" cy="124" rx="10" ry="15" fill="' +
    CORES.pele[1] +
    '"/><ellipse cx="209" cy="124" rx="10" ry="15" fill="' +
    CORES.pele[1] +
    '"/>' +
    '<path d="M89 118Q93 124 90 132M211 118Q207 124 210 132" stroke="' +
    CORES.pele[2] +
    '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    // pescoço com a sombra do queixo
    '<path d="M130 166V204Q150 216 170 204V166Z" fill="' +
    CORES.pele[1] +
    '"/><path d="M130 176Q150 196 170 176V190Q150 204 130 190Z" fill="' +
    CORES.pele[2] +
    '" opacity=".55"/>' +
    // braço esquerdo solto e mão
    '<path d="M62 298Q52 346 55 380Q52 410 60 440L80 440Q79 410 83 384Q90 350 94 304Z" fill="' +
    u("pele") +
    '"/>' +
    '<path d="M58 434Q49 450 53 466Q59 481 72 479Q85 475 84 458L82 434Z" fill="' +
    CORES.pele[0] +
    '"/>' +
    '<path d="M80 446Q87 453 82 462" stroke="' +
    CORES.pele[2] +
    '" stroke-width="4" stroke-opacity=".3" fill="none" stroke-linecap="round"/>' +
    // braço direito acenando: braço, antebraço e a mão aberta
    '<path d="M212 292L258 352Q270 364 282 354L250 288Z" fill="' +
    u("pele") +
    '"/>' +
    '<path d="M262 362L296 266Q300 254 312 258Q320 262 316 274L284 360Q276 372 262 362Z" fill="' +
    u("pele") +
    '"/>' +
    '<path d="M296 262Q290 238 302 226L306 214Q309 206 314 212L316 224L320 206Q323 198 328 204L328 222L334 210Q338 204 342 210L336 232L344 226Q350 224 348 232Q338 256 318 270Z" fill="' +
    CORES.pele[0] +
    '"/>' +
    // calça e tênis
    '<path d="M94 404H153L149 520L140 828H102L97 600Q89 520 94 404Z" fill="' +
    pernaFill +
    '"/><path d="M147 404H208Q213 520 204 600L198 826H166L156 520Z" fill="' +
    pernaFill +
    '"/>' +
    (v.calca === "xadrez"
      ? '<path d="M120 404L116 828M178 404L184 826" stroke="#000" stroke-opacity=".18" stroke-width="16" fill="none"/>'
      : "") +
    '<path d="M112 460Q108 620 116 810M186 460Q192 620 184 808" stroke="#fff" stroke-opacity=".05" stroke-width="9" fill="none" stroke-linecap="round"/>' +
    '<path d="M100 420Q112 436 124 428M200 420Q188 436 176 428" stroke="#000" stroke-opacity=".45" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M104 640Q120 648 140 640M162 640Q180 648 198 638" stroke="#fff" stroke-opacity=".06" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<path d="M98 826H138Q144 846 138 860H86Q74 854 80 842Q86 830 98 826Z" fill="' +
    u("tenis") +
    '"/>' +
    '<g transform="rotate(-9 196 846)"><path d="M168 824H206Q224 834 228 848Q228 860 214 860H166Q160 840 168 824Z" fill="' +
    u("tenis") +
    '"/>' +
    '<path d="M166 856H226M176 832Q192 830 206 838M206 840Q216 840 222 848" stroke="' +
    CORES.sola +
    '" stroke-width="3" fill="none" stroke-linecap="round"/></g>' +
    '<path d="M80 856H138" stroke="' +
    CORES.sola +
    '" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M104 834Q118 830 130 836M86 846Q96 840 108 844" stroke="' +
    CORES.sola +
    '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    // camisa: mangas com a barra marrom, corpo, sombra lateral, gola marrom, botões e a logo no peito
    '<path d="M100 214Q74 220 64 248L54 300Q74 312 94 306L102 262Z" fill="' +
    u("camisa") +
    '"/>' +
    '<path d="M200 214Q226 220 238 246L254 294Q234 306 214 300L204 262Z" fill="' +
    u("camisa") +
    '"/>' +
    '<path d="M54 300Q74 312 94 306M254 294Q234 306 214 300" stroke="' +
    CORES.gola +
    '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<path d="M100 236Q86 260 80 300M200 236Q216 258 226 296" stroke="' +
    camisa[1] +
    '" stroke-width="3" opacity=".7" fill="none" stroke-linecap="round"/>' +
    '<path d="M100 216Q104 206 128 198L150 216L172 198Q196 206 200 216L206 300Q203 360 210 410Q150 422 90 410Q97 360 94 300Z" fill="' +
    u("camisa") +
    '"/>' +
    '<path d="M108 306Q118 334 110 364M192 306Q184 334 190 364M118 396Q134 402 146 398" stroke="' +
    camisa[1] +
    '" stroke-width="2" opacity=".75" fill="none" stroke-linecap="round"/>' +
    '<path d="M92 404Q150 418 208 404" stroke="' +
    camisa[1] +
    '" stroke-width="3" opacity=".6" fill="none"/>' +
    '<path d="M190 230Q206 300 204 408Q196 412 186 413Q192 320 176 236Z" fill="' +
    camisa[1] +
    '" opacity=".55" filter="' +
    u("suave") +
    '"/>' +
    '<path d="M128 198L150 216L172 198L166 194L150 206L134 194Z" fill="' +
    CORES.gola +
    '"/>' +
    '<path d="M128 198L150 232L140 196ZM172 198L150 232L160 196Z" fill="' +
    camisa[0] +
    '" stroke="' +
    camisa[1] +
    '" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M150 232V410" stroke="' +
    camisa[1] +
    '" stroke-width="2"/>' +
    [256, 292, 328, 364]
      .map(
        (y) => '<circle cx="150" cy="' + y + '" r="3.2" fill="#fffaf0" stroke="' + camisa[1] + '" stroke-width="1.2"/>',
      )
      .join("") +
    logo(164, 268, 1.05, escura ? "#fbefd8" : CORES.marrom, escura ? CORES.laranja : null) +
    // rosto: pele com luz, bochechas, olhos, sobrancelhas grossas, nariz e sorriso com dentes
    '<path d="' +
    rosto +
    '" fill="' +
    u("pele") +
    '"/><path d="' +
    rosto +
    '" fill="' +
    u("luz") +
    '"/>' +
    '<ellipse cx="110" cy="150" rx="11" ry="7" fill="#e9786a" opacity=".22"/><ellipse cx="190" cy="150" rx="11" ry="7" fill="#e9786a" opacity=".22"/>' +
    olho(121) +
    olho(179) +
    '<path d="M104 104Q120 94 138 101M162 101Q180 94 196 104" stroke="' +
    CORES.cabelo[1] +
    '" stroke-width="6" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="153" cy="151" rx="6" ry="3.5" fill="' +
    CORES.pele[2] +
    '" opacity=".45"/><ellipse cx="151" cy="146" rx="2.5" ry="5" fill="#fff" opacity=".25"/>' +
    '<path d="M128 162Q150 184 172 162Q150 170 128 162Z" fill="#fff" stroke="' +
    CORES.boca +
    '" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M138 175Q150 180 162 175" stroke="' +
    CORES.boca +
    '" stroke-width="1.6" stroke-opacity=".5" fill="none"/>' +
    // cabelo da frente: topete curto para o lado e costeletas
    '<path d="M92 104C84 50 118 22 156 22C192 24 220 50 210 104C206 86 198 72 186 64C176 76 154 82 130 76C114 74 102 84 96 106Z" fill="' +
    u("cabelo") +
    '"/>' +
    '<path d="M124 40Q150 28 182 44" stroke="#fff" stroke-opacity=".14" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<path d="M93 104L95 120L98 120L97 108ZM207 104L205 120L202 120L203 108Z" fill="' +
    u("cabelo") +
    '"/>' +
    "</g>"
  );
}

// As duas figuras: a arte (ou o desenho), as áreas de toque e onde fica o número de cada zona ("1/3"), fora do corpo.
const CABECA = '<path d="M70 80C66 26 108 0 150 0C192 0 234 26 230 80Q238 86 230 90Q150 120 70 90Q62 86 70 80Z"/>';
type Figura = {
  nome: string;
  arte?: string;
  desenho?: (id: string, v: Veste) => string;
  area: Record<Zona, string>;
  ponto: Record<Zona, [number, number]>;
  chao: [number, number];
};
const FIGURAS: Record<"mulher" | "homem", Figura> = {
  mulher: {
    nome: "Lis",
    arte: "assets/lis-uniforme.webp",
    area: {
      cabeca: CABECA,
      tronco: '<path d="M95 212L149 222L200 211L268 283L241 320L213 292L207 412L92 412L90 300L69 328L35 294Z"/>',
      avental: '<path d="M104 236H196L204 300L214 560Q150 578 86 560L96 300Z"/>',
      pernas: '<path d="M86 410L211 408L262 836L224 838L152 494L146 840L110 840Z"/>',
      pes: '<ellipse cx="116" cy="868" rx="44" ry="24"/><ellipse cx="262" cy="856" rx="44" ry="24"/>',
      outros: '<rect x="88" y="240" width="56" height="64" rx="10"/>',
    },
    ponto: {
      cabeca: [292, 44],
      tronco: [330, 352],
      avental: [300, 470],
      pernas: [318, 620],
      pes: [350, 782],
      outros: [50, 214],
    },
    chao: [190, 880],
  },
  homem: {
    nome: "homem",
    desenho: homem,
    area: {
      cabeca: CABECA,
      tronco:
        '<path d="M100 212L128 198L150 214L172 198L200 212Q228 220 240 246L256 296L214 304L208 300L208 412L92 412L92 304L54 302L64 246Q74 220 100 212Z"/>',
      avental: '<path d="M104 236H196L204 300L214 560Q150 578 86 560L96 300Z"/>',
      pernas: '<path d="M90 404H212L214 520L206 830H166L156 512L146 512L136 830H96L88 520Z"/>',
      pes: '<ellipse cx="110" cy="846" rx="38" ry="22"/><ellipse cx="198" cy="846" rx="38" ry="22"/>',
      outros: '<rect x="88" y="240" width="56" height="64" rx="10"/>',
    },
    ponto: {
      cabeca: [292, 44],
      tronco: [352, 384],
      avental: [300, 480],
      pernas: [300, 640],
      pes: [300, 800],
      outros: [50, 176],
    },
    chao: [154, 866],
  },
};

/*
 * Boné, medido na cabeça (a mesma nas duas figuras): topo do cabelo em y≈17, franja até y≈90, sobrancelhas em y≈93-100. A copa
 * cobre o crânio e a aba assenta na testa, logo acima das sobrancelhas. Boné LISO, como o modelo da Pralis (sem gomos nem costuras
 * à mostra): copa em degradê com brilho, botão no topo, logo na frente, aba curva e a sombra da aba na testa.
 */
const bone = (id: string) => {
  const u = (n: string) => "url(#" + id + n + ")";
  const copa = "M78 80C70 26 110 3 150 3C190 3 230 26 222 80Q150 90 78 80Z";
  return (
    '<g class="lis-bone">' +
    '<defs><linearGradient id="' +
    id +
    'copa" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#7a4632"/><stop offset=".55" stop-color="' +
    CORES.marrom +
    '"/><stop offset="1" stop-color="#3f2116"/></linearGradient>' +
    '<linearGradient id="' +
    id +
    'aba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8ab48"/><stop offset=".55" stop-color="' +
    CORES.laranja +
    '"/><stop offset="1" stop-color="#cf6f10"/></linearGradient>' +
    '<radialGradient id="' +
    id +
    'brilho" cx=".34" cy=".28" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<filter id="' +
    id +
    'sombra" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>' +
    '<ellipse cx="150" cy="97" rx="64" ry="6" fill="#2a120a" opacity=".34" filter="' +
    u("sombra") +
    '"/>' +
    '<path d="M82 80Q78 92 84 102M218 80Q222 92 216 102" stroke="#1e0c06" stroke-width="7" opacity=".22" fill="none" filter="' +
    u("sombra") +
    '"/>' +
    '<path d="' +
    copa +
    '" fill="' +
    u("copa") +
    '"/><path d="' +
    copa +
    '" fill="' +
    u("brilho") +
    '"/>' +
    '<ellipse cx="150" cy="5" rx="8" ry="4" fill="' +
    CORES.laranja +
    '"/><ellipse cx="148" cy="4" rx="4" ry="1.5" fill="#fff" opacity=".35"/>' +
    logo(118, 60, 2.05, "#fbefd8", CORES.laranja) +
    '<path d="M72 81Q150 90 228 81Q236 84 229 89Q150 117 71 89Q64 84 72 81Z" fill="' +
    u("aba") +
    '"/>' +
    '<path d="M73 89Q150 115 227 89" stroke="#9a4e0a" stroke-width="2.6" stroke-opacity=".85" fill="none" stroke-linecap="round"/>' +
    '<path d="M74 82.2Q150 91 226 82.2" stroke="#fff" stroke-width="1.4" stroke-opacity=".45" fill="none" stroke-linecap="round"/>' +
    "</g>"
  );
};
/*
 * Touca de produção (exemplo): cobre o cabelo de cima, franzida, com o elástico na testa logo acima das sobrancelhas e uma trama
 * leve de rede. Usa a classe lis-bone para cair na cabeça como o boné.
 */
const touca = (id: string) => {
  const [cor, sombra] = VARIANTES.touca,
    copa = "M64 120C48 36 100 -2 150 -2C200 -2 252 36 236 120Q228 102 210 97Q150 86 90 97Q72 102 64 120Z";
  return (
    '<g class="lis-bone lis-touca"><defs><linearGradient id="' +
    id +
    'touca" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="' +
    cor +
    '"/><stop offset="1" stop-color="' +
    sombra +
    '"/></linearGradient>' +
    '<pattern id="' +
    id +
    'rede" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r=".9" fill="' +
    sombra +
    '"/></pattern></defs>' +
    '<path d="' +
    copa +
    '" fill="' +
    u2(id, "touca") +
    '"/><path d="' +
    copa +
    '" fill="' +
    u2(id, "rede") +
    '" opacity=".55"/>' +
    '<path d="M96 40Q112 62 104 90M128 18Q136 50 128 86M172 18Q164 50 172 86M204 40Q188 62 196 90" stroke="' +
    sombra +
    '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M64 120Q72 102 90 97Q150 86 210 97Q228 102 236 120L233 128Q224 110 208 105Q150 95 92 105Q76 110 67 128Z" fill="' +
    sombra +
    '"/>' +
    '<path d="M68 122Q76 104 91 100Q150 89 209 100Q224 104 232 122" stroke="#fff" stroke-width="1.5" stroke-opacity=".7" fill="none"/></g>'
  );
};
const u2 = (id: string, n: string) => "url(#" + id + n + ")";
const avental =
  '<g class="lis-avental"><path d="M118 236L134 214M182 236L166 214" stroke="' +
  CORES.avental[1] +
  '" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M104 236H196L204 300L214 560Q150 578 86 560L96 300Z" fill="' +
  CORES.avental[0] +
  '"/>' +
  '<path d="M116 420H184V470Q150 480 116 470Z" fill="' +
  CORES.avental[1] +
  '" opacity=".6"/>' +
  logo(104, 350, 2.6, "#fbefd8", CORES.laranja) +
  "</g>";
const cracha =
  '<g class="lis-cracha"><rect x="100" y="250" width="32" height="44" rx="5" fill="#fff" stroke="' +
  CORES.marrom +
  '" stroke-width="2.5"/>' +
  '<rect x="106" y="258" width="20" height="15" rx="2" fill="' +
  CORES.laranja +
  '" opacity=".8"/><path d="M106 282H126" stroke="' +
  CORES.marrom +
  '" stroke-width="2.5"/></g>';

/*
 * Na arte da Lis a camisa (creme) e a calça (preta) vêm pintadas: para vestir outra peça, a área da roupa é separada pela cor
 * (máscara: creme na camisa, escuro na calça, dentro do contorno da peça) e recebe a cor nova multiplicada pelo sombreado da arte.
 */
const AREA_CAMISA = "M84 204L150 214L216 204L284 284L246 332L216 302L218 428L82 428L86 306L64 338L26 296Z";
const AREA_CALCA = "M74 404L220 402L274 842L216 848L152 502L148 850L94 850L72 600Z";
function tingir(id: string, nome: string, area: string, chave: string, sombra: string, tinta: string) {
  const img = (filtro: string, extra?: string) =>
    '<image href="' +
    FIGURAS.mulher.arte +
    '" width="430" height="900" filter="url(#' +
    id +
    filtro +
    ')" aria-hidden="true"' +
    (extra || "") +
    "/>";
  return (
    '<defs><clipPath id="' +
    id +
    nome +
    'c"><path d="' +
    area +
    '"/></clipPath>' +
    '<filter id="' +
    id +
    nome +
    'k" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' +
    chave +
    '"/></filter>' +
    '<filter id="' +
    id +
    nome +
    's" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' +
    sombra +
    '"/></filter>' +
    '<mask id="' +
    id +
    nome +
    'm" maskUnits="userSpaceOnUse" x="0" y="0" width="430" height="900"><g clip-path="url(#' +
    id +
    nome +
    'c)">' +
    img(nome + "k") +
    "</g></mask></defs>" +
    '<g class="lis-tinta" mask="url(#' +
    id +
    nome +
    'm)"><path d="' +
    area +
    '" fill="' +
    tinta +
    '"/>' +
    img(nome + "s", ' style="mix-blend-mode:multiply"') +
    "</g>"
  );
}
// creme: 2·(10B + 5G − 10R − 0,8) (a pele e o cabelo dão negativo); escuro: 6·(0,32 − luminância).
const CHAVE_CREME = "-20 10 20 0 -1.6 -20 10 20 0 -1.6 -20 10 20 0 -1.6 0 0 0 1 0";
const CHAVE_ESCURO = "-1.8 -3.54 -.66 0 1.92 -1.8 -3.54 -.66 0 1.92 -1.8 -3.54 -.66 0 1.92 0 0 0 1 0";
const SOMBRA_CREME = ".333 .655 .122 0 0 .333 .655 .122 0 0 .333 .655 .122 0 0 0 0 0 1 0";
const SOMBRA_ESCURO = ".9 1.77 .33 0 .55 .9 1.77 .33 0 .55 .9 1.77 .33 0 .55 0 0 0 1 0";
const roupaDaLis = (id: string, v: Veste) =>
  (v.camisa
    ? tingir(id, "cam", AREA_CAMISA, CHAVE_CREME, SOMBRA_CREME, (VARIANTES.camisa[v.camisa] as string[])[0] as string)
    : "") +
  (v.camisa === "gerencia" ? logo(169, 267, 0.9, "#fbefd8", CORES.laranja) : "") +
  (v.calca
    ? tingir(
        id,
        "cal",
        AREA_CALCA,
        CHAVE_ESCURO,
        SOMBRA_ESCURO,
        v.calca === "xadrez" ? "url(#" + id + "xadrez)" : VARIANTES.calca.social[0],
      )
    : "");

/*
 * svg({ modelo: 'mulher'|'homem', zonas, titulo, hoje }) → texto do <svg>. zonas[nome] = { estado: 'completo'|'pendente'|'excedido'|'fora',
 * rotulo, marcador } ou ausente (parte do corpo sem peça do cargo: sem toque). Boné, avental e crachá só aparecem com zona.
 * As classes lis-* e boneco-lis valem para as duas figuras (respirar, boné que cai, festa).
 */
let seq = 0;
function svg(op: { modelo?: string; zonas?: Zonas; titulo?: string; hoje?: Date | null }) {
  const f = FIGURAS[op.modelo as "mulher" | "homem"] || FIGURAS.mulher,
    zonas: Zonas = op.zonas || {},
    id = "bnc" + ++seq + "-";
  const marca = (z: Zona, texto: string) => {
    const [x, y] = f.ponto[z];
    return (
      '<g class="boneco-marcador is-' +
      (zonas[z] as DadosDaZona).estado +
      '" data-zona="' +
      z +
      '" aria-hidden="true"><g class="boneco-marcador-miolo"><rect x="' +
      (x - 46) +
      '" y="' +
      (y - 25) +
      '" width="92" height="50" rx="25"/>' +
      '<text x="' +
      x +
      '" y="' +
      (y + 10) +
      '" text-anchor="middle">' +
      texto +
      "</text></g>" +
      // o crachá fica longe do número: um fio liga os dois
      (z === "outros"
        ? '<path class="boneco-fio" d="M' +
          x +
          " " +
          (y + 25) +
          'L104 258" stroke-width="2.5" stroke-dasharray="5 4" fill="none"/>'
        : "") +
      "</g>"
    );
  };
  const toque = (nome: Zona) => {
    const z = zonas[nome];
    if (!z) return "";
    return (
      '<g class="boneco-zona lis-area is-' +
      z.estado +
      '" data-zona="' +
      nome +
      '" role="button" tabindex="0" aria-label="' +
      String(z.rotulo).replace(/"/g, "&quot;") +
      '">' +
      f.area[nome] +
      "</g>"
    );
  };
  const v = vestir(zonas, op.hoje);
  const base = f.arte
    ? '<image href="' + f.arte + '" x="0" y="0" width="430" height="900" aria-hidden="true"/>' + roupaDaLis(id, v)
    : (f.desenho as NonNullable<Figura["desenho"]>)(id, v);
  return (
    '<svg class="boneco-svg boneco-lis boneco-' +
    (op.modelo === "homem" ? "homem" : "mulher") +
    '" viewBox="0 0 430 900" role="group" aria-label="' +
    String(op.titulo || "Uniforme do cargo").replace(/"/g, "&quot;") +
    '">' +
    '<defs><radialGradient id="' +
    id +
    'chao" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
    (f.arte ? xadrez(id) : "") +
    "</defs>" +
    '<ellipse class="lis-chao" cx="' +
    f.chao[0] +
    '" cy="' +
    f.chao[1] +
    '" rx="150" ry="16" fill="url(#' +
    id +
    'chao)"/>' +
    '<g class="lis-corpo">' +
    base +
    '<g aria-hidden="true">' +
    (zonas.avental ? avental : "") +
    (zonas.outros ? cracha : "") +
    (zonas.cabeca ? (v.cabeca === "touca" ? touca(id) : bone(id)) : "") +
    "</g>" +
    (["pernas", "pes", "tronco", "avental", "outros", "cabeca"] as Zona[]).map(toque).join("") +
    ZONAS.filter((n) => zonas[n] && zonas[n].marcador)
      .map((n) => marca(n, (zonas[n] as DadosDaZona).marcador as string))
      .join("") +
    "</g></svg>"
  );
}

// Categoria do cadastro de tipos (DES - Tipos de Uniforme) → parte do corpo.
const ZONA_DA_CATEGORIA: Record<string, Zona> = {
  "Boné ou Touca": "cabeca",
  Camisa: "tronco",
  Avental: "avental",
  Calça: "pernas",
  Calçado: "pes",
};
const zonaDaCategoria = (categoria: string) => ZONA_DA_CATEGORIA[categoria] || "outros";

const desenho = { svg, zonaDaCategoria, ZONAS, CORES, VARIANTES, vestir, deExemplo, aviso };
(window as Window & { CicluzUniformBonecoDesenho?: typeof desenho }).CicluzUniformBonecoDesenho = desenho;
