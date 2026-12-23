// Países e nacionalidades (29/11/2026, Rodrigo): a Nacionalidade de quem assina (e do representante) é escolhida pelo PAÍS, com a bandeira, e
// o cadastro grava a nacionalidade no gênero da pessoa ("brasileira" / "brasileiro"), que é como vai para o contrato. Bandeiras: flag-icons
// 7.2.3 (MIT, dist/vendor/flag-icons), sem chamada externa. Nome do país em português: Intl.DisplayNames.
// Fonte única (migração para React, 22/12/2026): a tela nova lê daqui e o site antigo usa a cópia gerada dist/compras/paises.js
// (node servidor/scripts/gerar-regras-paises.mjs); era o próprio dist/compras/paises.js, com os mesmos gentílicos.
// GENTILICOS: código ISO → forma masculina; "masc|fem" quando o feminino não sai pela regra (o→a, ês→esa, ão→ã, l/r→+a, eu→eia; e/a ficam iguais).
const GENTILICOS: Readonly<Record<string, string>> = {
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
  gl: "groenlandês",
};
const tirarAcento = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
/** O feminino pela regra do português (o→a, ês→esa, ão→ã, l/r/z→+a, eu→eia); e, a e i finais ficam iguais. */
function feminino(m: string): string {
  if (/ão$/.test(m)) return m.replace(/ão$/, "ã");
  if (/ês$/.test(m)) return m.replace(/ês$/, "esa");
  if (/eu$/.test(m)) return m.replace(/eu$/, "eia");
  if (/o$/.test(m)) return m.replace(/o$/, "a");
  if (/[lrz]$/.test(m) && !/(bengali|quirguiz)$/.test(m)) return m + "a";
  return m;
}
export const formas = (
  codigo: string,
): { masculino: string; feminino: string } | null => {
  const g = GENTILICOS[codigo];
  if (!g) return null;
  const [m, f] = g.split("|") as [string, string | undefined];
  return { masculino: m, feminino: f || feminino(m) };
};
let nomes: Intl.DisplayNames | null = null;
try {
  nomes = new Intl.DisplayNames(["pt-BR"], { type: "region" });
} catch {
  nomes = null;
}
export const nomeDoPais = (codigo: string): string => {
  try {
    return (nomes && nomes.of(codigo.toUpperCase())) || codigo.toUpperCase();
  } catch {
    return codigo.toUpperCase();
  }
};
/** Os países com nacionalidade conhecida, em ordem alfabética, com o Brasil primeiro. */
export const paises = (): { codigo: string; nome: string }[] =>
  Object.keys(GENTILICOS)
    .map((c) => ({ codigo: c, nome: nomeDoPais(c) }))
    .sort((a, b) =>
      a.codigo === "br"
        ? -1
        : b.codigo === "br"
          ? 1
          : a.nome.localeCompare(b.nome, "pt-BR"),
    );
/** A nacionalidade gravada para o país e o gênero: 'feminino' / 'masculino' na forma da pessoa; 'outros' como "de nacionalidade brasileira"
 *  (concorda com a palavra nacionalidade); sem gênero, vazio (o contrato não sai com o gênero errado). */
export const nacionalidade = (codigo: string, genero: string): string => {
  const f = formas(codigo);
  if (!f || !genero) return "";
  return genero === "feminino"
    ? f.feminino
    : genero === "masculino"
      ? f.masculino
      : "de nacionalidade " + f.feminino;
};
/** O país de uma nacionalidade digitada antes ("Brasileira", "brasileiro"), para abrir o cadastro antigo com o país marcado; null se não achar. */
export function paisDoTexto(texto: unknown): string | null {
  const t = tirarAcento(texto);
  if (!t) return null;
  for (const c of Object.keys(GENTILICOS)) {
    const f = formas(c)!;
    if (tirarAcento(f.masculino) === t || tirarAcento(f.feminino) === t)
      return c;
  }
  return null;
}
/** O endereço da bandeira (base: "" no site antigo, que fica na raiz; "/" nas telas novas). */
export const enderecoDaBandeira = (codigo: string, base = "") =>
  base + "vendor/flag-icons/4x3/" + codigo + ".svg";
export const bandeira = (codigo: string) =>
  '<img class="pais-bandeira" src="' +
  enderecoDaBandeira(codigo) +
  '" alt="" loading="lazy">';
