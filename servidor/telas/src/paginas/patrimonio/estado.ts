import { CHAVE_DA_FICHA, GRUPO_INVESTIMENTO, PatrimonioDominio as PD, ehEquipamentoChave } from "@cicluz/shared";
import { escreverNumero, lerNumero } from "../../componentes/Campos";

// Formulário do bem (RET - Patrimônios) em React (migração entrega 4, partes 3 e 4, 09/12/2026): o rascunho que a tela edita e a volta
// dele para o bem. É o mesmo que o formulário do site lê e grava (dist/producao/telas-patrimonio-form.js › ler): a tela parte do bem
// inteiro e só troca o que mostra, então o que ela não mostra (histórico, campos antigos) continua como estava. Fotos, documentos, ficha
// técnica e áudio (parte 5) ficam neste aparelho (IndexedDB, componentes/arquivosDoAparelho.ts); o bem guarda só a referência de cada um.

type Bem = PD.Bem;
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const txt = (v: unknown) => (v == null ? "" : String(v));
const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown) => (v == null || v === "" ? "" : escreverNumero(Number(v)));
const inteiro = (t: string): number | null => {
  const n = lerNumero(t);
  return n == null ? null : Math.trunc(n);
};

export type CicloForm = {
  id: string;
  tipo: string;
  unidade: string;
  utensilioId: string;
  minimo: string;
  maximo: string;
  tempoMin: string;
  tempoPor: string;
  pesoPecaMinG: string;
  pesoPecaMaxG: string;
};
export type EquivForm = { utensilioId: string; quantidade: string };
export type Movimentacao = PD.Movimentacao & { nova?: boolean };
export type Manutencao = {
  id: string;
  data: string;
  tipo: string;
  descricao: string;
  responsavel: string;
  pecas: string;
  custo: number | null;
  documentoId: string;
  proxima: string;
  situacao: string;
};
export type Peca = Obj & { id: string; nome?: unknown };
export type Audio = { id: string; type: string; size: number; seconds: number };

export type Rascunho = {
  // Bloco 1
  nome: string;
  grupo: string; // subgrupo de RET › Investimento
  tipoId: string;
  numero: string;
  descricao: string;
  marca: string;
  modelo: string;
  serie: string;
  nomeMaquina: string;
  conservacao: string;
  situacao: string;
  categoria: string;
  nomeTecnico: string;
  valor: string;
  tipoBem: string;
  tipoBemTocado: boolean;
  natureza: string;
  dataCadastro: string;
  unidade: string;
  quantidade: string;
  conjunto: boolean;
  imagens: PD.Imagem[];
  audio: Audio | null;
  gravandoAudio: boolean; // só da tela: não salva com a gravação aberta
  // Produção
  usoProd: boolean;
  processos: string[];
  ciclos: CicloForm[];
  usaUt: boolean;
  utensilios: string[];
  /** P-92: entra na matriz de seleção da ficha técnica (Como se pede)? Sem resposta (bem de antes) = Sim. */
  chave: boolean;
  // Bloco 2
  espec: boolean;
  tecnicas: Record<string, string>;
  energia: string;
  gasValor: string;
  gasUn: string;
  potW: string;
  kwh: string;
  larg: string;
  comp: string;
  equivs: EquivForm[];
  equipamentos: string[] | null; // em quais equipamentos o utensílio entra (null: ainda não carregado)
  fichaTecnica: PD.Arquivo | null;
  // Bloco 3
  chCaract: boolean;
  dimAlt: string;
  dimLarg: string;
  dimProf: string;
  dimUn: string;
  peso: string;
  pesoUn: string;
  materiais: string[];
  // Bloco 4
  chAquis: boolean;
  documentos: PD.Documento[];
  fin: Record<string, string>;
  garantia: Record<string, string> & { possui?: string };
  garPossui: boolean;
  seguro: Record<string, string>;
  segPossui: boolean;
  // Bloco 5
  chDeprec: boolean;
  contabil: Record<string, string>;
  // Bloco 6
  chLocal: boolean;
  loc: Record<string, string>;
  localId: string;
  responsaveis: PD.ResponsavelBem[];
  respTocado: boolean;
  resp: Record<string, string>;
  movs: Movimentacao[];
  // Bloco 7
  chManut: boolean;
  exige: boolean;
  man: Record<string, string>;
  revisao: { ultima: string; intervaloMeses: string; proxima: string };
  manutencoes: Manutencao[];
  inspPossui: boolean;
  insp: Record<string, string>;
  pecas: Peca[];
  composto: boolean;
  vinculados: string[];
};

/** Valores que o cadastro põe sozinho não contam como "o bloco tem dados" (a chave do bloco nasce ligada quando tem). */
const tem = (o: Obj, ignorar: string[] = []) =>
  Object.entries(o).some(
    ([k, x]) =>
      !ignorar.includes(k) && x !== "" && x != null && x !== false && x !== 0 && !(Array.isArray(x) && !x.length),
  );
const textos = (o: Obj, chaves: string[]) => Object.fromEntries(chaves.map((k) => [k, txt(o[k])]));
const comoValor = (o: Obj, chaves: string[]) => Object.fromEntries(chaves.map((k) => [k, num(o[k])]));

export const CHAVES_FIN = [
  "tipoAquisicao",
  "dataAquisicao",
  "dataRecebimento",
  "dataOperacao",
  "fornecedorId",
  "nf",
  "serieNf",
];
export const VALORES_FIN = ["valorAquisicao", "frete", "instalacao", "custosAdicionais", "descontos"];
export const CHAVES_GAR = ["inicio", "fim", "empresa", "contato", "certificado", "condicoes", "documentoId"];
export const CHAVES_SEG = ["seguradora", "apolice", "inicio", "fim", "obs"];
export const CHAVES_CONT = ["grupo", "conta", "centroCusto", "vidaUtilMeses", "inicioDepreciacao", "metodo", "obs"];
export const VALORES_CONT = ["valorResidual", "valorContabil"];
export const CHAVES_LOC = [
  "empresa",
  "cnpj",
  "unidade",
  "estabelecimento",
  "departamento",
  "ambiente",
  "sala",
  "andar",
  "detalhe",
];
export const CHAVES_RESP = ["nome", "cargo", "departamento", "dataAtribuicao", "tipo"];
export const CHAVES_MAN = ["tipo", "responsavel", "fornecedorId", "obs"];
export const CHAVES_INSP = ["tipo", "ultima", "proxima", "resultado", "responsavel", "documentoId", "obs"];

/** O rascunho de um bem (novo: `v` vazio). `ctx` traz o que o cadastro preenche sozinho num bem novo. */
export function rascunhoDe(
  v: Bem,
  ctx: { hoje: string; empresa: string; categoria?: string; novo: boolean; grupoDoTipo: (tipoId: string) => string },
): Rascunho {
  const tec = obj(v.tecnicas);
  const fin = obj(v.financeiro),
    cont = obj(v.contabil),
    gar = obj(v.garantia),
    seg = obj(v.seguro),
    loc = obj(v.localizacao),
    resp = obj(v.responsavel);
  const man = obj(v.manutencao),
    insp = obj(v.inspecao),
    rv = obj(v.revisao),
    dm = obj(v.dimensoesFisicas),
    md = obj(v.medidas);
  const g0 = v.consumoGas
    ? obj(v.consumoGas)
    : v.energia === "gas" && v.consumoHora
      ? { valor: v.consumoHora, unidade: "kg/h" }
      : null;
  const ciclos = PD.ciclosDoBem(v).map((c): CicloForm => ({
    id: c.id && c.id !== "capacidade" ? c.id : "",
    tipo: c.tipo || "discreto",
    unidade: c.unidade,
    utensilioId: c.utensilioId,
    minimo: num(c.minimo),
    maximo: num(c.maximo),
    tempoMin: num(c.tempoMin),
    tempoPor: c.tempoPor || "ciclo",
    pesoPecaMinG: num(c.pesoPecaMinG),
    pesoPecaMaxG: num(c.pesoPecaMaxG),
  }));
  const temDadosEspec = Boolean(
    ["fabricante", "frequencia", "especificacoes", "observacoes", "voltagem"].some((k) => tec[k]) ||
    (v.energia && v.energia !== "nenhuma") ||
    v["fichaTecnica"] ||
    v.medidas,
  );
  const sel0 = lista<PD.ResponsavelBem>(v.responsaveis).length
    ? lista<PD.ResponsavelBem>(v.responsaveis)
    : resp["colaboradorId"]
      ? [{ colaboradorId: txt(resp["colaboradorId"]), nome: txt(resp["nome"]), cargo: txt(resp["cargo"]) }]
      : [];
  const n = PD.normalizar(v);
  const ficha = obj(v["fichaTecnica"]);
  const som = obj(v.audio);
  const grupo = txt(v.subgrupoRetId) || (v.grupoRetId ? "" : ctx.grupoDoTipo(txt(v.tipoId)));
  return {
    nome: txt(v.nome),
    grupo,
    tipoId: txt(v.tipoId),
    numero: txt(v.numeroPatrimonio),
    descricao: txt(v.descricao),
    marca: txt(v["marca"]),
    modelo: txt(v["modelo"]),
    serie: txt(v["numeroSerie"]),
    nomeMaquina: txt(v.nomeMaquina),
    conservacao: txt(v.conservacao),
    situacao: txt(v.situacaoPatrimonial) || (v.ativo === false ? "inativo" : "ativo"),
    categoria: txt(v.categoria) || ctx.categoria || "",
    nomeTecnico: txt(v["nomeTecnico"]),
    valor: num(v.valor),
    tipoBem: txt(v.tipoBem),
    tipoBemTocado: Boolean(v.tipoBem),
    natureza: txt(v.natureza) || "tangivel",
    dataCadastro: txt(v.dataCadastro) || (ctx.novo ? ctx.hoje : ""),
    unidade: txt(v.unidade),
    quantidade: v.quantidade != null ? txt(v.quantidade) : "",
    conjunto: Boolean(v["conjunto"]),
    imagens: n.imagens.map((x) => ({ ...x })),
    audio: som["id"]
      ? {
          id: txt(som["id"]),
          type: txt(som["type"]),
          size: Number(som["size"]) || 0,
          seconds: Number(som["seconds"]) || 0,
        }
      : null,
    gravandoAudio: false,
    usoProd:
      v["usadoNaProducao"] != null ? Boolean(v["usadoNaProducao"]) : Boolean(v.capacidade || lista(v.ciclos).length),
    processos: lista<string>(v["processoIds"]),
    ciclos,
    usaUt: Boolean(lista(v.utensiliosIds).length),
    utensilios: lista<string>(v.utensiliosIds),
    chave: ehEquipamentoChave(v as Record<string, unknown>),
    espec: v["informarEspecificacao"] != null ? Boolean(v["informarEspecificacao"]) : temDadosEspec,
    tecnicas: Object.fromEntries(PD.TECNICAS.map(([k]) => [k, txt(tec[k])])),
    energia: txt(v.energia) || "nenhuma",
    gasValor: g0 ? num(g0["valor"]) : "",
    gasUn: g0 ? txt(g0["unidade"]) : "",
    potW: num(v.potenciaW),
    kwh: v.energia === "eletrica" ? num(v.consumoHora) : "",
    larg: v.medidas ? num(md["largura"]) : "",
    comp: v.medidas ? num(md["comprimento"]) : "",
    equivs: lista<Obj>(v.equivalencias).map((e) => ({
      utensilioId: txt(e["utensilioId"]),
      quantidade: num(e["quantidade"]),
    })),
    equipamentos: null,
    fichaTecnica: ficha["id"]
      ? { id: txt(ficha["id"]), name: txt(ficha["name"]), type: txt(ficha["type"]), size: Number(ficha["size"]) || 0 }
      : null,
    chCaract: Boolean(v.dimensoesFisicas || lista(v.materiais).length || tec["cor"]),
    dimAlt: num(dm["altura"]),
    dimLarg: num(dm["largura"]),
    dimProf: num(dm["profundidade"]),
    dimUn: txt(dm["unidade"]) || "m",
    peso: num(dm["peso"]),
    pesoUn: txt(dm["pesoUnidade"]) || "kg",
    materiais: lista<string>(v.materiais),
    chAquis: Boolean(tem(fin, ["moeda", "valorTotal"]) || lista(v.documentos).length || gar["possui"] || seg["possui"]),
    documentos: n.documentos.map((x) => ({ ...x })),
    fin: { ...textos(fin, CHAVES_FIN), ...comoValor(fin, VALORES_FIN) },
    garantia: textos(gar, CHAVES_GAR),
    garPossui: Boolean(gar["possui"]),
    seguro: { ...textos(seg, CHAVES_SEG), valorSegurado: num(seg["valorSegurado"]) },
    segPossui: Boolean(seg["possui"]),
    chDeprec: tem(cont),
    contabil: { ...textos(cont, CHAVES_CONT), ...comoValor(cont, VALORES_CONT) },
    chLocal: Boolean(
      v["localId"] ||
      tem(loc, ["empresa", "cnpj"]) ||
      tem(resp) ||
      lista(v.movimentacoes).length ||
      lista(v.responsaveis).length,
    ),
    loc: { ...textos(loc, CHAVES_LOC), empresa: txt(loc["empresa"]) || ctx.empresa },
    localId: txt(v["localId"]),
    responsaveis: sel0.map((r) => ({ ...r })),
    respTocado: sel0.length > 0,
    resp: textos(resp, CHAVES_RESP),
    movs: lista<PD.Movimentacao>(v.movimentacoes).map((m) => ({ ...m })),
    chManut: Boolean(
      man["exige"] ||
      v.revisao ||
      lista(v.manutencoes).length ||
      obj(v.inspecao)["necessita"] ||
      lista(v.pecas).length ||
      v["composto"],
    ),
    exige: Boolean(man["exige"] || v.revisao),
    man: { ...textos(man, CHAVES_MAN), custoEstimado: num(man["custoEstimado"]) },
    revisao: {
      ultima: txt(rv["ultima"]),
      intervaloMeses: rv["intervaloMeses"] != null ? txt(rv["intervaloMeses"]) : "",
      proxima: txt(rv["proxima"]),
    },
    manutencoes: lista<Obj>(v.manutencoes).map((m) => ({
      id: txt(m["id"]),
      data: txt(m["data"]),
      tipo: txt(m["tipo"]),
      descricao: txt(m["descricao"]),
      responsavel: txt(m["responsavel"]),
      pecas: txt(m["pecas"]),
      custo: m["custo"] == null || m["custo"] === "" ? null : Number(m["custo"]),
      documentoId: txt(m["documentoId"] ?? obj(m["documento"])["id"]),
      proxima: txt(m["proxima"]),
      situacao: txt(m["situacao"]) || "realizada",
    })),
    inspPossui: Boolean(insp["necessita"]),
    insp: textos(insp, CHAVES_INSP),
    pecas: lista<Obj>(v.pecas).map((p, i) => ({ ...p, id: txt(p["id"]) || `peca-tmp-${i}` })),
    composto: Boolean(v["composto"]),
    vinculados: lista<string>(v.vinculados),
  };
}

const valor = (t: string | undefined) => lerNumero(t ?? "");

/**
 * O bem para salvar (o que `ler()` do site monta), sobre o bem de antes: o que a tela não mostra continua. `novoId` cria ids de ciclo
 * e movimentação. A preparação final (maiúsculas, peças, próxima data) é a regra única PD.prepararBem, chamada por quem salva.
 */
export function bemDoRascunho(r: Rascunho, v: Bem, novoId: (prefixo: string) => string): Bem {
  const prodCat = PD.CATEGORIAS_PRODUCAO.includes(r.categoria);
  const utCat = PD.CATEGORIAS_UTENSILIO.includes(r.categoria);
  const en = r.energia;
  const gv = valor(r.gasValor);
  const al = valor(r.dimAlt),
    la = valor(r.dimLarg),
    pr = valor(r.dimProf),
    pe = valor(r.peso);
  const l = valor(r.larg),
    co = valor(r.comp);
  const tecnicas: Record<string, string> = {};
  for (const [k] of PD.TECNICAS) {
    const x = (r.tecnicas[k] ?? "").trim();
    if (x) tecnicas[k] = x;
  }
  const fin = {
    valorAquisicao: valor(r.fin["valorAquisicao"]),
    frete: valor(r.fin["frete"]),
    instalacao: valor(r.fin["instalacao"]),
    custosAdicionais: valor(r.fin["custosAdicionais"]),
    descontos: valor(r.fin["descontos"]),
  };
  const baixa = obj(v.baixa);
  // Documento escolhido (garantia, inspeção) que saiu da lista deixa de valer, como o site faz ao salvar.
  const docOk = (id: string | undefined) => (id && r.documentos.some((x) => x.id === id) ? id : "");
  const bem: Bem = {
    ...v,
    nome: r.nome,
    categoria: r.categoria,
    tipoId: r.tipoId,
    nomeMaquina: r.nomeMaquina.trim(),
    grupoRetId: r.grupo ? GRUPO_INVESTIMENTO : "",
    subgrupoRetId: r.grupo,
    marca: r.marca.trim(),
    modelo: r.modelo.trim(),
    numeroSerie: r.serie.trim(),
    numeroPatrimonio: r.numero.trim(),
    valor: valor(r.valor),
    localId: r.localId,
    nomeTecnico: r.nomeTecnico,
    descricao: r.descricao,
    tipoBem: r.tipoBem,
    natureza: r.natureza,
    situacaoPatrimonial: r.situacao,
    conservacao: r.conservacao,
    dataCadastro: r.dataCadastro,
    codigoInterno: txt(v["codigoInterno"]),
    unidade: r.unidade,
    quantidade: inteiro(r.quantidade),
    conjunto: r.conjunto,
    imagens: r.imagens,
    documentos: r.documentos,
    fichaTecnica: r.fichaTecnica,
    audio: r.audio,
    observacoes: txt(v["observacoes"]),
    usadoNaProducao: prodCat ? r.usoProd : Boolean(v["usadoNaProducao"]),
    utensiliosIds: prodCat ? (r.usoProd && r.usaUt ? r.utensilios : []) : lista(v.utensiliosIds),
    processoIds: prodCat && r.usoProd ? r.processos : lista(v["processoIds"]),
    [CHAVE_DA_FICHA]: prodCat && r.usoProd ? r.chave : v[CHAVE_DA_FICHA],
    informarEspecificacao: r.espec,
    materiais: r.materiais
      .filter((m, i, a) => m.trim() && a.findIndex((x) => x.toLowerCase() === m.toLowerCase()) === i)
      .map((m) => m.trim()),
    dimensoesFisicas:
      al != null || la != null || pr != null || pe != null
        ? { altura: al, largura: la, profundidade: pr, unidade: r.dimUn, peso: pe, pesoUnidade: r.pesoUn }
        : null,
    localizacao: Object.fromEntries(CHAVES_LOC.map((k) => [k, (r.loc[k] ?? "").trim()])),
    responsavel: {
      colaboradorId: r.responsaveis[0]?.colaboradorId ?? "",
      ...Object.fromEntries(CHAVES_RESP.map((k) => [k, (r.resp[k] ?? "").trim()])),
    },
    // A marca "nova" (movimentação ainda não salva) é só da tela: não vai para o bem.
    movimentacoes: r.movs.map((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== "nova"))),
    responsaveis: r.responsaveis,
    tecnicas,
    ciclos: prodCat
      ? r.usoProd
        ? r.ciclos.map((c) => ({
            id: c.id || novoId("ciclo"),
            tipo: c.tipo,
            unidade: c.unidade,
            utensilioId: c.unidade === "UTS" ? c.utensilioId : "",
            minimo: valor(c.minimo),
            maximo: valor(c.maximo),
            tempoMin: valor(c.tempoMin),
            tempoPor: c.tipo === "continuo" ? "ciclo" : c.tempoPor,
            pesoPecaMinG: c.unidade === "UN" ? valor(c.pesoPecaMinG) : null,
            pesoPecaMaxG: c.unidade === "UN" ? valor(c.pesoPecaMaxG) : null,
          }))
        : []
      : lista(v.ciclos),
    capacidade: prodCat ? null : v.capacidade || null,
    equivalencias: utCat
      ? r.equivs
          .map((e) => ({ utensilioId: e.utensilioId, quantidade: valor(e.quantidade) }))
          .filter((e) => e.utensilioId || e.quantidade != null)
      : lista(v.equivalencias),
    medidas: l != null || co != null ? { largura: l, comprimento: co } : null,
    energia: en,
    consumoGas: en === "gas" && gv != null ? { valor: gv, unidade: r.gasUn } : null,
    potenciaW: en === "eletrica" ? valor(r.potW) : null,
    consumoHora:
      en === "gas" ? (gv != null && r.gasUn === "kg/h" ? gv : null) : en === "eletrica" ? valor(r.kwh) : null,
    pecas: r.pecas.map((p) => (String(p.id).startsWith("peca-tmp-") ? { ...p, id: novoId("peca") } : p)),
    composto: r.composto,
    vinculados: r.composto ? r.vinculados : [],
    financeiro: {
      ...Object.fromEntries(CHAVES_FIN.map((k) => [k, (r.fin[k] ?? "").trim()])),
      ...fin,
      valorTotal: PD.valorTotalAquisicao(fin),
      moeda: "BRL",
    },
    contabil: {
      ...Object.fromEntries(CHAVES_CONT.map((k) => [k, (r.contabil[k] ?? "").trim()])),
      vidaUtilMeses: inteiro(r.contabil["vidaUtilMeses"] ?? ""),
      valorResidual: valor(r.contabil["valorResidual"]),
      valorContabil: valor(r.contabil["valorContabil"]),
    },
    garantia: {
      possui: r.garPossui,
      ...Object.fromEntries(CHAVES_GAR.map((k) => [k, (r.garantia[k] ?? "").trim()])),
      documentoId: docOk(r.garantia["documentoId"]),
    },
    seguro: {
      possui: r.segPossui,
      ...Object.fromEntries(CHAVES_SEG.map((k) => [k, (r.seguro[k] ?? "").trim()])),
      valorSegurado: valor(r.seguro["valorSegurado"]),
    },
    manutencao: {
      exige: r.exige,
      ...Object.fromEntries(CHAVES_MAN.map((k) => [k, (r.man[k] ?? "").trim()])),
      custoEstimado: valor(r.man["custoEstimado"]),
    },
    revisao: r.exige
      ? { ultima: r.revisao.ultima, intervaloMeses: r.revisao.intervaloMeses, proxima: r.revisao.proxima }
      : null,
    manutencoes: r.manutencoes,
    inspecao: {
      necessita: r.inspPossui,
      ...Object.fromEntries(CHAVES_INSP.map((k) => [k, (r.insp[k] ?? "").trim()])),
      documentoId: docOk(r.insp["documentoId"]),
    },
    baixa: r.situacao === "baixado" ? (v.baixa ?? null) : null,
  };
  if (v.baixa && r.situacao !== "baixado") bem["baixasAnteriores"] = [...lista(v["baixasAnteriores"]), baixa];
  return bem;
}
