import type {
  AlertaCartao,
  ContestacaoCartao,
  DadosCartoes,
  FormaCartao,
  SituacaoCartao,
  VendaCartao,
} from "@cicluz/shared";

// Lista branca da resposta do painel Stone (GET /api/v1/dados): cada campo que vai para a tela é escolhido aqui, com
// o tipo certo. O que o painel mandar a mais é ignorado. Dinheiro em CENTAVOS inteiros.

// Os campos do contrato do painel (o resto do que vier é ignorado).
type Campo =
  | "alertas" | "ate" | "atualizado_em" | "bandeira" | "charge_id" | "codigo_autorizacao" | "codigo_motivo"
  | "contestacao_id" | "contestacoes" | "criado_em" | "data_pagamento" | "desde" | "estornado_em" | "financeiro"
  | "loja" | "maquininhas" | "mensagem" | "modalidade" | "modo_leitura" | "motivo" | "motivo_recusa" | "nsu"
  | "numero_serie" | "pago_em" | "parcelas" | "prazo" | "recebiveis" | "situacao" | "status" | "taxa_antecipacao_centavos"
  | "taxa_centavos" | "taxa_fraude_centavos" | "tipo" | "tipo_cartao" | "valor_cancelado_centavos" | "valor_centavos" | "vendas";
export type CorpoPainel = Partial<Record<Campo, unknown>>;
type Bruto = CorpoPainel;
const objeto = (v: unknown): Bruto => (v && typeof v === "object" && !Array.isArray(v) ? (v as Bruto) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 20_000) : []);
const inteiro = (v: unknown): number => (Number.isSafeInteger(v) ? (v as number) : 0);
const inteiroOuNulo = (v: unknown): number | null => (Number.isSafeInteger(v) ? (v as number) : null);
// Texto curto, sem marcação nem caractere de controle (vai para a tela).
function texto(v: unknown, maximo = 120): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t || t.length > maximo || /[<>]/u.test(t)) return null;
  return [...t].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) ? null : t;
}
const dataIso = (v: unknown): string | null => {
  const t = texto(v, 40);
  return t && !Number.isNaN(Date.parse(t)) ? new Date(t).toISOString() : null;
};
const FORMAS = new Set<FormaCartao>(["credito", "debito", "pix", "voucher", "outro"]);
const forma = (v: unknown): FormaCartao => (FORMAS.has(v as FormaCartao) ? (v as FormaCartao) : "outro");

function situacao(status: unknown, estornadoEm: unknown): SituacaoCartao {
  if (status === "failed") return "recusada";
  if (status === "chargedback") return "contestada";
  if (status === "paid" && !estornadoEm) return "aprovada";
  return "cancelada";
}

/** Taxa, líquido e datas de pagamento por venda, a partir dos recebíveis "credit" (a entrada da venda). */
function financeiroPorVenda(recebiveis: unknown[]) {
  const porVenda = new Map<string, { taxa: number; liquido: number; datas: Set<string> }>();
  for (const bruto of recebiveis) {
    const r = objeto(bruto);
    const id = texto(r.charge_id, 60);
    if (!id || r.tipo !== "credit") continue;
    const atual = porVenda.get(id) ?? { taxa: 0, liquido: 0, datas: new Set<string>() };
    const taxa = inteiro(r.taxa_centavos) + inteiro(r.taxa_antecipacao_centavos) + inteiro(r.taxa_fraude_centavos);
    atual.taxa += taxa;
    atual.liquido += inteiro(r.valor_centavos) - taxa;
    const data = texto(r.data_pagamento, 40);
    if (data) atual.datas.add(data.slice(0, 10));
    porVenda.set(id, atual);
  }
  return porVenda;
}

export function dadosDoPainel(corpo: Bruto): DadosCartoes {
  const nomes = new Map<string, string>();
  for (const [serie, nome] of Object.entries(corpo.maquininhas && typeof corpo.maquininhas === "object" ? corpo.maquininhas : {})) {
    const s = texto(serie, 40);
    const n = texto(nome, 40);
    if (s && n) nomes.set(s.toUpperCase(), n);
  }
  const financeiro = financeiroPorVenda(lista(corpo.recebiveis));
  const vendas: VendaCartao[] = [];
  for (const bruto of lista(corpo.vendas)) {
    const v = objeto(bruto);
    const id = texto(v.charge_id, 60);
    const pagoEm = dataIso(v.pago_em);
    if (!id || !pagoEm) continue;
    const serie = (texto(v.numero_serie, 40) ?? "").toUpperCase();
    const dinheiro = financeiro.get(id);
    vendas.push({
      id,
      serie,
      maquininha: nomes.get(serie) ?? (serie || "Sem maquininha"),
      situacao: situacao(v.status, v.estornado_em),
      valor: inteiro(v.valor_centavos),
      valorCancelado: inteiro(v.valor_cancelado_centavos),
      forma: forma(v.modalidade),
      bandeira: texto(v.bandeira, 30),
      parcelas: inteiroOuNulo(v.parcelas),
      nsu: texto(v.nsu, 40),
      autorizacao: texto(v.codigo_autorizacao, 20),
      leitura: texto(v.modo_leitura, 40),
      tipoCartao: texto(v.tipo_cartao, 30),
      motivoRecusa: texto(v.motivo_recusa, 160),
      pagoEm,
      estornadoEm: dataIso(v.estornado_em),
      taxa: dinheiro ? dinheiro.taxa : null,
      liquido: dinheiro ? dinheiro.liquido : null,
      caiEm: dinheiro ? [...dinheiro.datas].sort() : [],
    });
  }
  const contestacoes: ContestacaoCartao[] = [];
  for (const bruto of lista(corpo.contestacoes)) {
    const c = objeto(bruto);
    const id = texto(c.contestacao_id, 60);
    const vendaId = texto(c.charge_id, 60);
    if (!id || !vendaId) continue;
    contestacoes.push({
      id,
      vendaId,
      valor: inteiro(c.valor_centavos),
      motivo: texto(c.motivo, 160),
      codigoMotivo: texto(c.codigo_motivo, 20),
      situacao: texto(c.situacao, 40),
      prazo: texto(c.prazo, 40),
      atualizadaEm: dataIso(c.atualizado_em) ?? new Date(0).toISOString(),
    });
  }
  const alertas: AlertaCartao[] = [];
  for (const bruto of lista(corpo.alertas)) {
    const a = objeto(bruto);
    const mensagem = texto(a.mensagem, 200);
    const criadoEm = dataIso(a.criado_em);
    if (!mensagem || !criadoEm) continue;
    alertas.push({ tipo: texto(a.tipo, 40) ?? "alerta", mensagem, criadoEm, vendaId: texto(a.charge_id, 60) });
  }
  return {
    loja: texto(corpo.loja, 40) ?? "",
    desde: dataIso(corpo.desde) ?? "",
    ate: dataIso(corpo.ate) ?? "",
    financeiro: texto(corpo.financeiro, 30) ?? "desconhecida",
    maquininhas: [...nomes].map(([serie, nome]) => ({ serie, nome })),
    vendas,
    contestacoes,
    alertas,
  };
}
