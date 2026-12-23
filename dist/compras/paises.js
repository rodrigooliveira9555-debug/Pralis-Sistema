/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/paises.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-paises.mjs
 * Países e nacionalidades: a lista com o Brasil primeiro, o gentílico no gênero da pessoa e a bandeira; usados pelos cadastros do site antigo e pelas telas novas.
 */
(function (root) {
  'use strict';
"use strict";
var regras = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // servidor/shared/src/paises.ts
  var paises_exports = {};
  __export(paises_exports, {
    bandeira: () => bandeira,
    enderecoDaBandeira: () => enderecoDaBandeira,
    formas: () => formas,
    nacionalidade: () => nacionalidade,
    nomeDoPais: () => nomeDoPais,
    paisDoTexto: () => paisDoTexto,
    paises: () => paises
  });
  var GENTILICOS = {
    af: "afegão",
    za: "sul-africano",
    al: "albanês",
    de: "alemão",
    ad: "andorrano",
    ao: "angolano",
    ag: "antiguano",
    sa: "saudita",
    dz: "argelino",
    ar: "argentino",
    am: "armênio",
    au: "australiano",
    at: "austríaco",
    az: "azerbaijano",
    bs: "bahamense",
    bd: "bengali",
    bb: "barbadiano",
    bh: "bareinita",
    by: "bielorrusso",
    be: "belga",
    bz: "belizenho",
    bj: "beninense",
    bo: "boliviano",
    ba: "bósnio",
    bw: "botsuano",
    br: "brasileiro",
    bn: "bruneano",
    bg: "búlgaro",
    bf: "burquinense",
    bi: "burundiano",
    bt: "butanês",
    cv: "cabo-verdiano",
    cm: "camaronês",
    kh: "cambojano",
    ca: "canadense",
    qa: "catariano",
    kz: "cazaque",
    td: "chadiano",
    cl: "chileno",
    cn: "chinês",
    cy: "cipriota",
    co: "colombiano",
    km: "comorense",
    cg: "congolês",
    cd: "congolês",
    kp: "norte-coreano",
    kr: "sul-coreano",
    ci: "marfinense",
    cr: "costarriquenho",
    hr: "croata",
    cu: "cubano",
    dk: "dinamarquês",
    dj: "djibutiano",
    dm: "dominiquense",
    eg: "egípcio",
    sv: "salvadorenho",
    ae: "emiradense",
    ec: "equatoriano",
    er: "eritreu",
    sk: "eslovaco",
    si: "esloveno",
    es: "espanhol",
    us: "estadunidense",
    ee: "estoniano",
    sz: "suazi",
    et: "etíope",
    fj: "fijiano",
    ph: "filipino",
    fi: "finlandês",
    fr: "francês",
    ga: "gabonês",
    gm: "gambiano",
    gh: "ganês",
    ge: "georgiano",
    gd: "granadino",
    gr: "grego",
    gt: "guatemalteco",
    gy: "guianense",
    gn: "guineense",
    gw: "guineense",
    gq: "equato-guineense",
    ht: "haitiano",
    nl: "neerlandês",
    hn: "hondurenho",
    hu: "húngaro",
    ye: "iemenita",
    in: "indiano",
    id: "indonésio",
    ir: "iraniano",
    iq: "iraquiano",
    ie: "irlandês",
    is: "islandês",
    il: "israelense",
    it: "italiano",
    jm: "jamaicano",
    jp: "japonês",
    jo: "jordaniano",
    kw: "kuwaitiano",
    la: "laosiano",
    ls: "lesotiano",
    lv: "letão",
    lb: "libanês",
    lr: "liberiano",
    ly: "líbio",
    li: "liechtensteinense",
    lt: "lituano",
    lu: "luxemburguês",
    mk: "macedônio",
    mg: "malgaxe",
    my: "malaio",
    mw: "malawiano",
    mv: "maldívio",
    ml: "malinês",
    mt: "maltês",
    ma: "marroquino",
    mh: "marshallino",
    mu: "mauriciano",
    mr: "mauritano",
    mx: "mexicano",
    mm: "birmanês",
    fm: "micronésio",
    mz: "moçambicano",
    md: "moldavo",
    mc: "monegasco",
    mn: "mongol",
    me: "montenegrino",
    na: "namibiano",
    nr: "nauruano",
    np: "nepalês",
    ni: "nicaraguense",
    ne: "nigerino",
    ng: "nigeriano",
    no: "norueguês",
    nz: "neozelandês",
    om: "omanense",
    pw: "palauense",
    ps: "palestino",
    pa: "panamenho",
    pg: "papua",
    pk: "paquistanês",
    py: "paraguaio",
    pe: "peruano",
    pl: "polonês",
    pt: "português",
    ke: "queniano",
    kg: "quirguiz",
    gb: "britânico",
    cf: "centro-africano",
    cz: "tcheco",
    do: "dominicano",
    ro: "romeno",
    rw: "ruandês",
    ru: "russo",
    sb: "salomônico",
    ws: "samoano",
    lc: "santa-lucense",
    kn: "são-cristovense",
    sm: "são-marinense",
    st: "são-tomense",
    vc: "são-vicentino",
    sc: "seichelense",
    sn: "senegalês",
    sl: "serra-leonês",
    rs: "sérvio",
    sg: "singapurense",
    sy: "sírio",
    so: "somali",
    lk: "cingalês",
    sd: "sudanês",
    ss: "sul-sudanês",
    se: "sueco",
    ch: "suíço",
    sr: "surinamês",
    th: "tailandês",
    tw: "taiwanês",
    tj: "tadjique",
    tz: "tanzaniano",
    tl: "timorense",
    tg: "togolês",
    to: "tonganês",
    tt: "trinitário",
    tn: "tunisiano",
    tm: "turcomeno",
    tr: "turco",
    tv: "tuvaluano",
    ua: "ucraniano",
    ug: "ugandense",
    uy: "uruguaio",
    uz: "uzbeque",
    vu: "vanuatuense",
    va: "vaticano",
    ve: "venezuelano",
    vn: "vietnamita",
    zm: "zambiano",
    zw: "zimbabuano",
    xk: "kosovar",
    hk: "honconguês",
    mo: "macaense",
    pr: "porto-riquenho",
    gl: "groenlandês"
  };
  var tirarAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  function feminino(m) {
    if (/ão$/.test(m)) return m.replace(/ão$/, "ã");
    if (/ês$/.test(m)) return m.replace(/ês$/, "esa");
    if (/eu$/.test(m)) return m.replace(/eu$/, "eia");
    if (/o$/.test(m)) return m.replace(/o$/, "a");
    if (/[lrz]$/.test(m) && !/(bengali|quirguiz)$/.test(m)) return m + "a";
    return m;
  }
  var formas = (codigo) => {
    const g = GENTILICOS[codigo];
    if (!g) return null;
    const [m, f] = g.split("|");
    return { masculino: m, feminino: f || feminino(m) };
  };
  var nomes = null;
  try {
    nomes = new Intl.DisplayNames(["pt-BR"], { type: "region" });
  } catch {
    nomes = null;
  }
  var nomeDoPais = (codigo) => {
    try {
      return nomes && nomes.of(codigo.toUpperCase()) || codigo.toUpperCase();
    } catch {
      return codigo.toUpperCase();
    }
  };
  var paises = () => Object.keys(GENTILICOS).map((c) => ({ codigo: c, nome: nomeDoPais(c) })).sort(
    (a, b) => a.codigo === "br" ? -1 : b.codigo === "br" ? 1 : a.nome.localeCompare(b.nome, "pt-BR")
  );
  var nacionalidade = (codigo, genero) => {
    const f = formas(codigo);
    if (!f || !genero) return "";
    return genero === "feminino" ? f.feminino : genero === "masculino" ? f.masculino : "de nacionalidade " + f.feminino;
  };
  function paisDoTexto(texto) {
    const t = tirarAcento(texto);
    if (!t) return null;
    for (const c of Object.keys(GENTILICOS)) {
      const f = formas(c);
      if (tirarAcento(f.masculino) === t || tirarAcento(f.feminino) === t)
        return c;
    }
    return null;
  }
  var enderecoDaBandeira = (codigo, base = "") => base + "vendor/flag-icons/4x3/" + codigo + ".svg";
  var bandeira = (codigo) => '<img class="pais-bandeira" src="' + enderecoDaBandeira(codigo) + '" alt="" loading="lazy">';
  return __toCommonJS(paises_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzPaises = regras;
})(typeof window !== 'undefined' ? window : globalThis);
