/*
 * Boneco do uniforme (DP bloco 07b, 07/12/2026). Ilustração com volume (SVG com sombreado), versão mulher e homem, recriada a partir
 * do exemplo que o Rodrigo mandou: camisa creme com gola e barra da manga marrom, logo "pralis" no peito, calça preta e tênis branco.
 * Boné e avental só aparecem quando o cargo usa essas peças. É um EXEMPLO: cores, peças e a logo oficial (o arquivo da marca) entram
 * depois, quando o Rodrigo mandar o uniforme certo — por isso as cores estão todas em CORES, num lugar só.
 * Cada parte do corpo é uma zona clicável (data-zona: cabeca, tronco, avental, pernas, pes, outros); quem desenha a tela marca o estado.
 * Desde 07/12/2026 (pedido do Marco), a versão mulher é a Lis, a personagem da Pralis (função lis, mais abaixo); o desenho vetorial
 * abaixo segue para o homem até chegar a referência dele.
 */
(function () {
  'use strict';
  const CORES = {
    pele: ['#f2c29d', '#dc9f78'], cabelo: ['#5a2117', '#3a130c'], camisa: ['#f8edd2', '#e6d3a8'], gola: '#4a2c20',
    calca: ['#2c2c2e', '#141415'], tenis: ['#fbfbf6', '#d9dccf'], sola: '#b9b4a8', marrom: '#5b3327', laranja: '#ee8a1d',
    avental: ['#7a4430', '#55301f'], olho: '#6b3418', boca: '#8c3a24',
  };
  const ZONAS = ['cabeca', 'tronco', 'avental', 'pernas', 'pes', 'outros'];

  // Logo provisória: "pralis" com a folhinha no lugar do pingo do i (até chegar o arquivo da marca).
  const logo = (x, y, tam, cor, folha) =>
    '<g class="boneco-logo" transform="translate(' + x + ' ' + y + ') scale(' + tam + ')" aria-hidden="true">' +
    '<text x="0" y="0" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="12" letter-spacing="-.3" fill="' + cor + '">pralıs</text>' +
    '<path d="M24.6 -10.6c1.6-2.6 4.2-3.4 5.6-3.2-.4 1.8-2.4 3.8-5.6 3.2z" fill="' + (folha || cor) + '"/></g>';

  function defs(id) {
    const g = (nome, [a, b], x2, y2) => '<linearGradient id="' + id + nome + '" x1="0" y1="0" x2="' + x2 + '" y2="' + y2 + '"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';
    return '<defs>' + g('pele', CORES.pele, 1, 1) + g('cabelo', CORES.cabelo, 0, 1) + g('camisa', CORES.camisa, 1, 1) + g('calca', CORES.calca, 1, 0) +
      g('tenis', CORES.tenis, 0, 1) + g('avental', CORES.avental, 1, 1) +
      '<radialGradient id="' + id + 'chao" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id + 'brilho" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
  }

  // Medidas que mudam entre mulher e homem (ombro, cintura e cabelo); o resto é o mesmo desenho.
  const MODELOS = {
    mulher: { ombro: 34, cintura: 26, quadril: 30, cabeloTras: 'M86 96C78 40 182 40 174 96C180 128 182 152 174 170C166 182 150 180 148 168L112 168C110 180 94 182 86 170C78 152 80 128 86 96Z',
      cabeloFrente: 'M91 92C90 52 140 38 170 74C172 84 170 94 168 100C160 76 140 66 124 70C112 74 100 82 91 92Z', cilios: true },
    homem: { ombro: 40, cintura: 33, quadril: 32, cabeloTras: '',
      cabeloFrente: 'M89 90C86 48 170 40 172 88C166 72 154 64 132 64C112 64 98 72 89 90Z', cilios: false },
  };

  function corpo(m, id) {
    const c = 130, o = m.ombro, w = m.cintura, q = m.quadril, u = (n) => 'url(#' + id + n + ')';
    const camisa = 'M' + (c - o) + ' 158Q' + c + ' 146 ' + (c + o) + ' 158L' + (c + o + 6) + ' 190L' + (c + w + 2) + ' 280Q' + c + ' 290 ' + (c - w - 2) + ' 280L' + (c - o - 6) + ' 190Z';
    const mangaE = 'M' + (c - o) + ' 158L' + (c - o - 26) + ' 218Q' + (c - o - 14) + ' 228 ' + (c - o - 2) + ' 224L' + (c - o + 6) + ' 192Z';
    const mangaD = 'M' + (c + o) + ' 158L' + (c + o + 26) + ' 218Q' + (c + o + 14) + ' 228 ' + (c + o + 2) + ' 224L' + (c + o - 6) + ' 192Z';
    const bracoE = 'M' + (c - o - 22) + ' 218L' + (c - o - 30) + ' 300Q' + (c - o - 26) + ' 312 ' + (c - o - 16) + ' 306L' + (c - o - 6) + ' 224Z';
    const bracoD = 'M' + (c + o + 22) + ' 218L' + (c + o + 30) + ' 300Q' + (c + o + 26) + ' 312 ' + (c + o + 16) + ' 306L' + (c + o + 6) + ' 224Z';
    const calca = 'M' + (c - q) + ' 276L' + (c + q) + ' 276L' + (c + q + 4) + ' 312L' + (c + 26) + ' 500L' + (c + 6) + ' 500L' + (c + 1) + ' 322L' + (c - 1) + ' 322L' + (c - 6) + ' 500L' + (c - 26) + ' 500L' + (c - q - 4) + ' 312Z';
    return {
      bracos: '<path d="' + bracoE + '" fill="' + u('pele') + '"/><path d="' + bracoD + '" fill="' + u('pele') + '"/>' +
        '<ellipse cx="' + (c - o - 22) + '" cy="312" rx="9" ry="11" fill="' + u('pele') + '"/><ellipse cx="' + (c + o + 22) + '" cy="312" rx="9" ry="11" fill="' + u('pele') + '"/>',
      calca: '<path d="' + calca + '" fill="' + u('calca') + '"/><path d="M' + (c - 18) + ' 330L' + (c - 16) + ' 490" stroke="#fff" stroke-opacity=".08" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M' + (c + 18) + ' 330L' + (c + 16) + ' 490" stroke="#fff" stroke-opacity=".06" stroke-width="5" stroke-linecap="round"/>',
      tenis: '<path d="M' + (c - 30) + ' 498L' + (c - 4) + ' 498Q' + c + ' 516 ' + (c - 10) + ' 524L' + (c - 40) + ' 524Q' + (c - 46) + ' 512 ' + (c - 30) + ' 498Z" fill="' + u('tenis') + '"/>' +
        '<path d="M' + (c + 4) + ' 498L' + (c + 30) + ' 498Q' + (c + 46) + ' 512 ' + (c + 40) + ' 524L' + (c + 10) + ' 524Q' + c + ' 516 ' + (c + 4) + ' 498Z" fill="' + u('tenis') + '"/>' +
        '<path d="M' + (c - 42) + ' 521H' + (c - 8) + 'M' + (c + 8) + ' 521H' + (c + 42) + '" stroke="' + CORES.sola + '" stroke-width="3" stroke-linecap="round"/>',
      camisa: '<path d="' + mangaE + '" fill="' + u('camisa') + '"/><path d="' + mangaD + '" fill="' + u('camisa') + '"/>' +
        '<path d="M' + (c - o - 26) + ' 218Q' + (c - o - 14) + ' 228 ' + (c - o - 2) + ' 224M' + (c + o + 26) + ' 218Q' + (c + o + 14) + ' 228 ' + (c + o + 2) + ' 224" stroke="' + CORES.gola + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<path d="' + camisa + '" fill="' + u('camisa') + '"/><path d="' + camisa + '" fill="' + u('brilho') + '"/>' +
        '<path d="M' + (c - 14) + ' 152L' + c + ' 176L' + (c + 14) + ' 152L' + (c + 8) + ' 150L' + c + ' 164L' + (c - 8) + ' 150Z" fill="' + CORES.gola + '"/>' +
        '<path d="M' + (c - 18) + ' 152L' + (c - 2) + ' 178L' + (c - 9) + ' 152ZM' + (c + 18) + ' 152L' + (c + 2) + ' 178L' + (c + 9) + ' 152Z" fill="' + CORES.camisa[0] + '" stroke="' + CORES.camisa[1] + '"/>' +
        '<path d="M' + c + ' 178V278" stroke="' + CORES.camisa[1] + '" stroke-width="1.4"/>' +
        [194, 214, 234, 254].map((y) => '<circle cx="' + c + '" cy="' + y + '" r="2.2" fill="#fff" stroke="' + CORES.camisa[1] + '"/>').join('') +
        logo(c + 10, 200, 1, CORES.marrom),
    };
  }

  function cabeca(m, id) {
    const u = (n) => 'url(#' + id + n + ')';
    const olho = (x) => '<ellipse cx="' + x + '" cy="98" rx="8.5" ry="9.5" fill="#fff"/><circle cx="' + (x + 1) + '" cy="99" r="5.8" fill="' + CORES.olho + '"/>' +
      '<circle cx="' + (x + 1) + '" cy="99" r="2.6" fill="#1d0b05"/><circle cx="' + (x + 3) + '" cy="96" r="1.6" fill="#fff"/>' +
      (m.cilios ? '<path d="M' + (x - 9) + ' 92Q' + x + ' 84 ' + (x + 9) + ' 92" stroke="#1d0b05" stroke-width="2.2" fill="none" stroke-linecap="round"/>' : '');
    return '<rect x="119" y="128" width="22" height="30" rx="9" fill="' + CORES.pele[1] + '"/>' +
      '<ellipse cx="91" cy="102" rx="6" ry="9" fill="' + u('pele') + '"/><ellipse cx="169" cy="102" rx="6" ry="9" fill="' + u('pele') + '"/>' +
      '<ellipse cx="130" cy="96" rx="39" ry="43" fill="' + u('pele') + '"/>' +
      '<circle cx="106" cy="116" r="6" fill="#e9786a" opacity=".22"/><circle cx="154" cy="116" r="6" fill="#e9786a" opacity=".22"/>' +
      olho(116) + olho(144) +
      '<path d="M108 84Q116 79 124 83M136 83Q144 79 152 84" stroke="' + CORES.cabelo[1] + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M128 106Q130 111 132 106" stroke="' + CORES.pele[1] + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path d="M117 118Q130 134 143 118Q130 124 117 118Z" fill="#fff" stroke="' + CORES.boca + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="' + m.cabeloFrente + '" fill="' + u('cabelo') + '"/>';
  }

  const bone = (id) => '<path d="M92 80C92 42 168 42 168 80Z" fill="' + CORES.marrom + '"/><path d="M92 80C92 42 168 42 168 80Z" fill="url(#' + id + 'brilho)"/>' +
    '<path d="M90 78Q130 70 182 84Q180 94 162 91Q130 86 92 88Z" fill="' + CORES.laranja + '"/>' + logo(113, 70, 1.05, '#fbefd8', CORES.laranja);
  const avental = (id) => '<path d="M112 186L118 152M148 186L142 152" stroke="' + CORES.avental[1] + '" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M108 186H152L156 216L166 384Q130 396 94 384L104 216Z" fill="url(#' + id + 'avental)"/>' +
    '<path d="M110 300H150V332Q130 338 110 332Z" fill="' + CORES.avental[1] + '" opacity=".55"/>' + logo(111, 238, 1.55, '#fbefd8', CORES.laranja);
  const cracha = '<rect x="140" y="226" width="20" height="26" rx="3" fill="#fff" stroke="' + CORES.marrom + '" stroke-width="1.5"/>' +
    '<rect x="144" y="231" width="12" height="9" rx="1.5" fill="' + CORES.laranja + '" opacity=".75"/><path d="M144 245H156" stroke="' + CORES.marrom + '" stroke-width="1.5"/>';

  // Marcador de quantidade preso à zona ("1/3"); a cor vem do estado (CSS).
  const PONTO = { cabeca: [194, 64], tronco: [206, 196], avental: [200, 330], pernas: [196, 420], pes: [196, 512], outros: [58, 240] };
  const marcador = (z, texto, estado) => texto ? '<g class="boneco-marcador is-' + (estado || 'pendente') + '" data-zona="' + z + '" aria-hidden="true"><g class="boneco-marcador-miolo"><rect x="' + (PONTO[z][0] - 20) + '" y="' + (PONTO[z][1] - 11) + '" width="40" height="22" rx="11"/>' +
    '<text x="' + PONTO[z][0] + '" y="' + (PONTO[z][1] + 4) + '" text-anchor="middle">' + texto + '</text></g></g>' : '';

  /*
   * svg({ modelo, zonas, titulo }) → texto do <svg>. zonas[nome] = { estado: 'completo'|'pendente'|'excedido'|'fora', rotulo, marcador }
   * ou ausente (parte do corpo sem peça do cargo: desenhada apagada e sem clique). Boné, avental e crachá só aparecem com zona.
   */
  let seq = 0;
  function svg(op) {
    const id = 'bnc' + (++seq) + '-', m = MODELOS[op.modelo] || MODELOS.mulher, zonas = op.zonas || {}, b = corpo(m, id);
    const zona = (nome, desenho) => {
      const z = zonas[nome];
      if (!z) return '<g class="boneco-parte is-sem-peca" aria-hidden="true">' + desenho + '</g>';
      return '<g class="boneco-parte boneco-zona is-' + z.estado + '" data-zona="' + nome + '" role="button" tabindex="0" aria-label="' + String(z.rotulo).replace(/"/g, '&quot;') + '">' +
        desenho + '</g>';
    };
    const marcadores = ZONAS.filter((n) => zonas[n] && zonas[n].marcador).map((n) => marcador(n, zonas[n].marcador, zonas[n].estado)).join('');
    return '<svg class="boneco-svg" viewBox="0 0 260 540" role="group" aria-label="' + String(op.titulo || 'Uniforme do cargo').replace(/"/g, '&quot;') + '">' + defs(id) +
      '<ellipse cx="130" cy="524" rx="78" ry="12" fill="url(#' + id + 'chao)"/>' +
      '<g aria-hidden="true">' + (m.cabeloTras ? '<path d="' + m.cabeloTras + '" fill="url(#' + id + 'cabelo)"/>' : '') + b.bracos + '</g>' +
      zona('pernas', b.calca) + zona('pes', b.tenis) + zona('tronco', b.camisa) +
      '<g aria-hidden="true">' + cabeca(m, id) + '</g>' +
      (zonas.cabeca ? zona('cabeca', bone(id)) : '') + (zonas.avental ? zona('avental', avental(id)) : '') + (zonas.outros ? zona('outros', cracha) : '') +
      marcadores + '</svg>';
  }

  /*
   * Versão mulher = a Lis (personagem da Pralis; arte do Marco, 07/12/2026, em assets/lis-uniforme.webp, 430×900). A arte é a base e,
   * por cima, cada parte do corpo com peça do cargo vira área de toque (mesmas zonas e data-zona do desenho acima). Boné/touca,
   * avental e crachá não existem na arte: são desenhados por cima quando o cargo usa essas peças. Coordenadas no espaço da arte.
   */
  const LIS = {
    arte: 'assets/lis-uniforme.webp', largura: 430, altura: 900,
    area: {
      cabeca: '<path d="M70 80C66 26 108 0 150 0C192 0 234 26 230 80Q238 86 230 90Q150 120 70 90Q62 86 70 80Z"/>',
      tronco: '<path d="M95 212L149 222L200 211L268 283L241 320L213 292L207 412L92 412L90 300L69 328L35 294Z"/>',
      avental: '<path d="M104 236H196L204 300L214 560Q150 578 86 560L96 300Z"/>',
      pernas: '<path d="M86 410L211 408L262 836L224 838L152 494L146 840L110 840Z"/>',
      pes: '<ellipse cx="116" cy="868" rx="44" ry="24"/><ellipse cx="262" cy="856" rx="44" ry="24"/>',
      outros: '<rect x="88" y="240" width="56" height="64" rx="10"/>',
    },
    // Onde fica o número de cada zona ("1/3"): do lado direito da figura, fora do corpo; o "outros" à esquerda.
    ponto: { cabeca: [292, 44], tronco: [330, 352], avental: [300, 470], pernas: [318, 620], pes: [350, 782], outros: [44, 214] },
  };
  /*
   * Boné na cabeça da Lis, medido na arte (07/12/2026): topo do cabelo em y≈17, topete até x≈84, franja até y≈90, sobrancelhas em
   * y≈93-100. A copa cobre o crânio inteiro (topete incluído) e a aba assenta na testa, logo acima das sobrancelhas; o cabelo continua
   * por baixo dos lados. Boné LISO, como o modelo da Pralis (sem gomos nem costuras à mostra): copa em degradê com brilho, botão no
   * topo, logo na frente, aba curva e a sombra da aba na testa. Cores: marrom e laranja da Pralis (CORES).
   */
  const boneLis = (id) => {
    const u = (n) => 'url(#' + id + n + ')';
    const copa = 'M78 80C70 26 110 3 150 3C190 3 230 26 222 80Q150 90 78 80Z';
    return '<g class="lis-bone">' +
      '<defs><linearGradient id="' + id + 'copa" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#7a4632"/><stop offset=".55" stop-color="' + CORES.marrom + '"/><stop offset="1" stop-color="#3f2116"/></linearGradient>' +
      '<linearGradient id="' + id + 'aba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8ab48"/><stop offset=".55" stop-color="' + CORES.laranja + '"/><stop offset="1" stop-color="#cf6f10"/></linearGradient>' +
      '<radialGradient id="' + id + 'brilho" cx=".34" cy=".28" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<filter id="' + id + 'sombra" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>' +
      // sombra da aba na testa e da copa no cabelo dos lados
      '<ellipse cx="150" cy="97" rx="64" ry="6" fill="#2a120a" opacity=".34" filter="' + u('sombra') + '"/>' +
      '<path d="M82 80Q78 92 84 102M218 80Q222 92 216 102" stroke="#1e0c06" stroke-width="7" opacity=".22" fill="none" filter="' + u('sombra') + '"/>' +
      // copa lisa: degradê, brilho, botão no topo e a logo bordada na frente
      '<path d="' + copa + '" fill="' + u('copa') + '"/><path d="' + copa + '" fill="' + u('brilho') + '"/>' +
      '<ellipse cx="150" cy="5" rx="8" ry="4" fill="' + CORES.laranja + '"/><ellipse cx="148" cy="4" rx="4" ry="1.5" fill="#fff" opacity=".35"/>' +
      logo(118, 60, 2.05, '#fbefd8', CORES.laranja) +
      // aba lisa: curva para a frente (mais funda no meio), borda de baixo escura e brilho na borda de cima
      '<path d="M72 81Q150 90 228 81Q236 84 229 89Q150 117 71 89Q64 84 72 81Z" fill="' + u('aba') + '"/>' +
      '<path d="M73 89Q150 115 227 89" stroke="#9a4e0a" stroke-width="2.6" stroke-opacity=".85" fill="none" stroke-linecap="round"/>' +
      '<path d="M74 82.2Q150 91 226 82.2" stroke="#fff" stroke-width="1.4" stroke-opacity=".45" fill="none" stroke-linecap="round"/>' +
      '</g>';
  };
  const aventalLis = '<g class="lis-avental"><path d="M118 236L134 214M182 236L166 214" stroke="' + CORES.avental[1] + '" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M104 236H196L204 300L214 560Q150 578 86 560L96 300Z" fill="' + CORES.avental[0] + '"/>' +
    '<path d="M116 420H184V470Q150 480 116 470Z" fill="' + CORES.avental[1] + '" opacity=".6"/>' + logo(104, 350, 2.6, '#fbefd8', CORES.laranja) + '</g>';
  const crachaLis = '<g class="lis-cracha"><rect x="100" y="250" width="32" height="44" rx="5" fill="#fff" stroke="' + CORES.marrom + '" stroke-width="2.5"/>' +
    '<rect x="106" y="258" width="20" height="15" rx="2" fill="' + CORES.laranja + '" opacity=".8"/><path d="M106 282H126" stroke="' + CORES.marrom + '" stroke-width="2.5"/></g>';

  function lis(op) {
    const zonas = op.zonas || {}, id = 'lis' + (++seq) + '-';
    const marca = (z, texto) => {
      const [x, y] = LIS.ponto[z];
      return '<g class="boneco-marcador is-' + zonas[z].estado + '" data-zona="' + z + '" aria-hidden="true"><g class="boneco-marcador-miolo"><rect x="' + (x - 46) + '" y="' + (y - 25) + '" width="92" height="50" rx="25"/>' +
        '<text x="' + x + '" y="' + (y + 10) + '" text-anchor="middle">' + texto + '</text></g></g>';
    };
    const toque = (nome) => {
      const z = zonas[nome];
      if (!z) return '';
      return '<g class="boneco-zona lis-area is-' + z.estado + '" data-zona="' + nome + '" role="button" tabindex="0" aria-label="' + String(z.rotulo).replace(/"/g, '&quot;') + '">' + LIS.area[nome] + '</g>';
    };
    return '<svg class="boneco-svg boneco-lis" viewBox="0 0 ' + LIS.largura + ' ' + LIS.altura + '" role="group" aria-label="' + String(op.titulo || 'Uniforme do cargo').replace(/"/g, '&quot;') + '">' +
      '<defs><radialGradient id="' + id + 'chao" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse class="lis-chao" cx="190" cy="880" rx="150" ry="16" fill="url(#' + id + 'chao)"/>' +
      '<g class="lis-corpo"><image href="' + LIS.arte + '" x="0" y="0" width="' + LIS.largura + '" height="' + LIS.altura + '" aria-hidden="true"/>' +
      '<g aria-hidden="true">' + (zonas.avental ? aventalLis : '') + (zonas.outros ? crachaLis : '') + (zonas.cabeca ? boneLis(id) : '') + '</g>' +
      ['pernas', 'pes', 'tronco', 'avental', 'outros', 'cabeca'].map(toque).join('') +
      ZONAS.filter((n) => zonas[n] && zonas[n].marcador).map((n) => marca(n, zonas[n].marcador)).join('') + '</g></svg>';
  }

  // Categoria do cadastro de tipos (DES - Tipos de Uniforme) → parte do corpo.
  const ZONA_DA_CATEGORIA = { 'Boné ou Touca': 'cabeca', Camisa: 'tronco', Avental: 'avental', 'Calça': 'pernas', 'Calçado': 'pes' };
  const zonaDaCategoria = (categoria) => ZONA_DA_CATEGORIA[categoria] || 'outros';

  // A mulher é a Lis; o homem segue no desenho vetorial até chegar a referência dele.
  const desenhar = (op) => (op.modelo === 'homem' ? svg(op) : lis(op));
  window.CicluzUniformBonecoDesenho = { svg: desenhar, zonaDaCategoria, ZONAS, CORES };
})();
