import {
  CATEGORIAS_TODAS,
  CONSERVACAO,
  METODOS_DEPRECIACAO,
  MOTIVOS_BAIXA,
  NATUREZAS,
  RESULTADOS_INSPECAO,
  SITUACOES,
  SITUACOES_MANUTENCAO,
  SITUACOES_PECA,
  TECNICAS,
  TIPOS_AQUISICAO,
  TIPOS_BEM,
  TIPOS_DOCUMENTO,
  TIPOS_MANUTENCAO,
  TIPOS_MOVIMENTACAO,
  TIPOS_RESPONSABILIDADE,
  ciclosDoBem,
  normalizar,
  prazoRestante,
  textoCiclo,
  totalPeca,
  type Bem,
  type Opcao,
} from "./patrimonio-dominio.ts";

// Ficha do bem em texto (RET - Patrimônios): as mesmas seções e linhas da ficha antiga (dist/producao/telas-patrimonio.js › secoesTexto e
// listasTexto), escritas uma vez para a tela React e a impressão (migração para React, entrega 4, parte 2, 09/12/2026).
// Pura: os nomes que moram em outros cadastros (local, fornecedor, outro bem) chegam por `nomes`.

/** Tipos de energia (os mesmos de dist/producao/dominio.js › ENERGIAS). */
export const ENERGIAS: Opcao[] = [["nenhuma", "Não consome"], ["eletrica", "Energia elétrica"], ["gas", "Gás"], ["solar", "Energia solar"]];

export interface NomesDaFicha {
  hoje: string;
  local: (id: string) => string;
  fornecedor: (id: string) => string;
  bem: (id: string) => string;
}
export type LinhaFicha = [rotulo: string, valor: string];
export type SecaoFicha = [titulo: string, linhas: LinhaFicha[]];

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const txt = (v: unknown): string => (v == null ? "" : String(v));
const nomeDe = (lista: readonly Opcao[], id: unknown): string => lista.find(([x]) => x === id)?.[1] ?? "";
/** Data como o site mostra (DD/MM/AA; campos-de-data.ts › display). */
export const dataBR = (iso: unknown): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof iso === "string" ? iso : "");
  return m ? `${m[3]}/${m[2]}/${(m[1] ?? "").slice(-2)}` : "";
};
/** Dinheiro como o site mostra (compras/dominio.js › moeda); vazio quando não há valor. */
export const dinheiro = (v: unknown): string =>
  v == null || v === "" || Number.isNaN(Number(v)) ? "" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Número como o site mostra (compras/dominio.js › numero). */
export const numeroBR = (v: unknown): string => (v == null || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 3 }));
const sim = (x: unknown): string => (x ? "Sim" : "");
export const situacaoDoBem = (b: Bem): string => txt(b.situacaoPatrimonial) || (b.ativo === false ? "inativo" : "ativo");

/** As seções da ficha, só com as linhas preenchidas (seção vazia não aparece). */
export function secoesDaFicha(b: Bem, nomes: NomesDaFicha): SecaoFicha[] {
  const n = normalizar(b);
  const f = obj(n.financeiro), c = obj(n.contabil), g = obj(n.garantia), s = obj(n.seguro), l = obj(n.localizacao), r = obj(n.responsavel);
  const t = obj(n.tecnicas), m = obj(n.manutencao), i = obj(n.inspecao), dm = n.dimensoesFisicas ? obj(n.dimensoesFisicas) : null;
  const rv = obj(n.revisao), cg = obj(n.consumoGas), md = n.medidas ? obj(n.medidas) : null, bx = n.baixa ? obj(n.baixa) : null;
  const doc = (id: unknown) => n.documentos.find((x) => x.id === id)?.name ?? "";
  const prazo = (a: unknown, z: unknown) => prazoRestante(txt(a), txt(z), nomes.hoje)?.texto ?? "";
  const tec: LinhaFicha[] = TECNICAS.filter(([k]) => t[k]).map(([k, rot]) => [rot, txt(t[k])]);
  const temDim = dm && (dm["altura"] != null || dm["largura"] != null || dm["profundidade"] != null);
  const secoes: [string, [string, unknown][]][] = [
    ["Identificação", [["Número de patrimônio", n.numeroPatrimonio], ["Nome simplificado", n.nome], ["Nome técnico", n.nomeTecnico], ["Categoria", nomeDe(CATEGORIAS_TODAS, n.categoria)], ["Marca", n["marca"]], ["Modelo", n["modelo"]], ["Número de série", n["numeroSerie"]],
      ["Valor do patrimônio", dinheiro(n.valor)], ["Descrição", n.descricao], ["Tipo de bem", nomeDe(TIPOS_BEM, n.tipoBem)], ["Natureza", nomeDe(NATUREZAS, n.natureza)], ["Situação patrimonial", nomeDe(SITUACOES, situacaoDoBem(n))],
      ["Estado de conservação", nomeDe(CONSERVACAO, n.conservacao)], ["Data de cadastro", dataBR(n.dataCadastro)], ["Código interno", n.codigoInterno], ["Quantidade", n.quantidade != null ? n.quantidade + (n.unidade ? " " + n.unidade : "") : ""],
      ["Individual ou conjunto", n.conjunto ? "Conjunto" : ""], ["Observações", n.observacoes]]],
    ["Especificação técnica", [...tec,
      ["Dimensões", temDim && dm ? [dm["altura"] != null ? "altura " + numeroBR(dm["altura"]) : "", dm["largura"] != null ? "largura " + numeroBR(dm["largura"]) : "", dm["profundidade"] != null ? "profundidade " + numeroBR(dm["profundidade"]) : ""].filter(Boolean).join(" · ") + " " + (txt(dm["unidade"]) || "m") : ""],
      ["Peso", dm && dm["peso"] != null ? numeroBR(dm["peso"]) + " " + (txt(dm["pesoUnidade"]) || "kg") : ""],
      ["Materiais", n.materiais.join(", ")],
      ["Tipo de energia", n.energia && n.energia !== "nenhuma" ? nomeDe(ENERGIAS, n.energia) : ""],
      ["Consumo de gás por hora", cg["valor"] != null ? numeroBR(cg["valor"]) + " " + (cg["unidade"] === "m3/h" ? "m³/h" : txt(cg["unidade"])) : n.energia === "gas" && n.consumoHora ? numeroBR(n.consumoHora) + " kg/h" : ""],
      ["Potência elétrica", n.potenciaW != null ? numeroBR(n.potenciaW) + " W" : n.energia === "eletrica" && n.consumoHora ? numeroBR(n.consumoHora) + " kWh por hora (cadastro anterior)" : ""],
      ["Ficha técnica do equipamento", n["fichaTecnica"] ? txt(obj(n["fichaTecnica"])["name"]) : ""]]],
    ["Produção", [["Utilizado na produção", n.usadoNaProducao ? "Sim" : ""], ["Ciclos de produção", ciclosDoBem(n).map((ci) => textoCiclo(ci, nomes.bem)).join(" · ")],
      ["Equivalência", n.equivalencias.map((e) => "1 = " + numeroBR(e.quantidade) + " × " + nomes.bem(e.utensilioId)).join(" · ")],
      ["Utensílios utilizados", n.utensiliosIds.map((id) => nomes.bem(txt(id))).join(", ")],
      ["Medidas (utensílio)", md ? numeroBR(md["largura"]) + " × " + numeroBR(md["comprimento"]) + " cm" : ""]]],
    ["Localização", [["Empresa proprietária", l["empresa"]], ["CNPJ", l["cnpj"]], ["Unidade ou filial", l["unidade"]], ["Estabelecimento", l["estabelecimento"]], ["Setor / local", n["localId"] ? nomes.local(txt(n["localId"])) : ""], ["Departamento", l["departamento"]],
      ["Ambiente", l["ambiente"]], ["Sala", l["sala"]], ["Andar", l["andar"]], ["Localização detalhada", l["detalhe"]]]],
    ["Responsável", [["Responsáveis", n.responsaveis.map((x) => x.nome).join(", ")], ["Responsável atual", r["nome"]], ["Cargo ou função", r["cargo"]], ["Departamento", r["departamento"]], ["Data de atribuição", dataBR(r["dataAtribuicao"])], ["Tipo de responsabilidade", nomeDe(TIPOS_RESPONSABILIDADE, r["tipo"])]]],
    ["Composição", [["Patrimônios vinculados", n.vinculados.map((id) => nomes.bem(txt(id))).join(", ")]]],
    ["Financeiro", [["Tipo de aquisição", nomeDe(TIPOS_AQUISICAO, f["tipoAquisicao"])], ["Data de aquisição", dataBR(f["dataAquisicao"])], ["Data de recebimento", dataBR(f["dataRecebimento"])], ["Entrada em operação", dataBR(f["dataOperacao"])],
      ["Fornecedor", f["fornecedorId"] ? nomes.fornecedor(txt(f["fornecedorId"])) : ""], ["Nota fiscal", [txt(f["nf"]), f["serieNf"] ? "série " + txt(f["serieNf"]) : ""].filter(Boolean).join(" · ")], ["Valor de aquisição", dinheiro(f["valorAquisicao"])], ["Frete", dinheiro(f["frete"])], ["Instalação", dinheiro(f["instalacao"])],
      ["Custos adicionais", dinheiro(f["custosAdicionais"])], ["Descontos", dinheiro(f["descontos"])], ["Valor total de aquisição", f["valorTotal"] ? dinheiro(f["valorTotal"]) : ""],
      ["Grupo patrimonial", c["grupo"]], ["Conta contábil", c["conta"]], ["Centro de custo", c["centroCusto"]], ["Valor residual estimado", dinheiro(c["valorResidual"])], ["Vida útil estimada", c["vidaUtilMeses"] ? txt(c["vidaUtilMeses"]) + " meses" : ""],
      ["Início de depreciação", dataBR(c["inicioDepreciacao"])], ["Método de depreciação", nomeDe(METODOS_DEPRECIACAO, c["metodo"])], ["Valor contábil informado", dinheiro(c["valorContabil"])], ["Observações contábeis", c["obs"]]]],
    ["Garantia", g["possui"] ? [["Possui garantia", "Sim"], ["Início", dataBR(g["inicio"])], ["Término", dataBR(g["fim"])], ["Prazo", prazo(g["inicio"], g["fim"])], ["Empresa responsável", g["empresa"]], ["Contato da assistência", g["contato"]], ["Certificado", g["certificado"]], ["Condições", g["condicoes"]], ["Documento", doc(g["documentoId"])]] : []],
    ["Seguro", s["possui"] ? [["Possui seguro", "Sim"], ["Seguradora", s["seguradora"]], ["Apólice", s["apolice"]], ["Valor segurado", dinheiro(s["valorSegurado"])], ["Início da cobertura", dataBR(s["inicio"])], ["Término da cobertura", dataBR(s["fim"])], ["Prazo", prazo(s["inicio"], s["fim"])], ["Observações", s["obs"]]] : []],
    ["Manutenção e controle", [["Manutenção periódica", sim(m["exige"] || n.revisao)], ["Tipo de manutenção", nomeDe(TIPOS_MANUTENCAO, m["tipo"])], ["Periodicidade", rv["intervaloMeses"] ? "a cada " + txt(rv["intervaloMeses"]) + " mês(es)" : ""],
      ["Última manutenção", dataBR(rv["ultima"])], ["Próxima manutenção", dataBR(rv["proxima"])], ["Responsável pela manutenção", m["responsavel"]], ["Fornecedor ou prestador", m["fornecedorId"] ? nomes.fornecedor(txt(m["fornecedorId"])) : ""], ["Custo estimado", dinheiro(m["custoEstimado"])],
      ["Observações da manutenção", m["obs"]], ["Inspeção periódica", sim(i["necessita"])], ["Tipo de inspeção", i["tipo"]], ["Última inspeção", dataBR(i["ultima"])], ["Próxima inspeção", dataBR(i["proxima"])], ["Resultado da inspeção", nomeDe(RESULTADOS_INSPECAO, i["resultado"])],
      ["Responsável pela inspeção", i["responsavel"]], ["Documento da inspeção", doc(i["documentoId"])], ["Observações da inspeção", i["obs"]]]],
    ["Baixa patrimonial", bx ? [["Motivo", nomeDe(MOTIVOS_BAIXA, bx["motivo"])], ["Data", dataBR(bx["data"])], ["Observação", bx["observacao"]]] : []],
  ];
  return secoes
    .map(([t0, linhas]): SecaoFicha => [t0, linhas.filter(([, x]) => x !== "" && x != null).map(([k, x]): LinhaFicha => [k, txt(x)])])
    .filter(([, linhas]) => linhas.length > 0);
}

/** As listas da ficha (componentes, manutenções, movimentações, documentos, alterações) como linhas de texto. */
export function listasDaFicha(b: Bem): SecaoFicha[] {
  const n = normalizar(b);
  const out: SecaoFicha[] = [];
  if (n.pecas.length)
    out.push(["Peças e componentes", n.pecas.map((p): LinhaFicha => [txt(p.nome) + (p.codigo ? " (" + p.codigo + ")" : ""), [p.quantidade + (p.unidade ? " " + p.unidade : ""), p.valor != null ? dinheiro(p.valor) + " cada = " + dinheiro(totalPeca(p)) : "", nomeDe(SITUACOES_PECA, p.situacao)].filter(Boolean).join(" · ")])]);
  if (n.manutencoes.length)
    out.push(["Histórico de manutenção", n.manutencoes.map((m): LinhaFicha => [dataBR(m.data) + " — " + nomeDe(TIPOS_MANUTENCAO, m.tipo), [m.descricao, m.responsavel, m.custo != null ? dinheiro(m.custo) : "", nomeDe(SITUACOES_MANUTENCAO, m.situacao)].filter(Boolean).join(" · ")])]);
  if (n.movimentacoes.length)
    out.push(["Movimentações", n.movimentacoes.map((m): LinhaFicha => [dataBR(m.data) + " — " + nomeDe(TIPOS_MOVIMENTACAO, m.tipo), [m.origem && "de " + m.origem, m.destino && "para " + m.destino, m.responsavel, m.motivo].filter(Boolean).join(" · ")])]);
  if (n.documentos.length)
    out.push(["Documentos", n.documentos.map((d): LinhaFicha => [d.name, [nomeDe(TIPOS_DOCUMENTO, d.tipo), dataBR(d.data), d.descricao].filter(Boolean).join(" · ")])]);
  const historico = Array.isArray(b["historico"]) ? (b["historico"] as { em?: unknown; campos?: unknown }[]) : [];
  if (historico.length)
    out.push(["Histórico de alterações", historico.slice().reverse().slice(0, 30).map((h): LinhaFicha => [new Date(txt(h.em)).toLocaleString("pt-BR"), (Array.isArray(h.campos) ? h.campos.map(txt) : []).join(", ")])]);
  return out;
}
