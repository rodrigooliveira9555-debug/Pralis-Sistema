// Devolução de uniforme (DP bloco 07c, migration 0047; Marco aprovou em 07/12/2026). Fonte única: o servidor confere com estas regras
// e o site usa a cópia gerada dist/dp/uniformes-devolucao-regras.js (window.CicluzUniformDevolucao).
// Pedido: conversa de 03/12 §37–§39 (os 5 estados; motivo e evidência em danificado e não devolvido; destino da peça; desconto de 50% e
// 100% do valor de venda é INTENÇÃO, nunca aplicado sozinho) e o plano GP-5 (desconto só sugerido e bloqueado sem termo assinado).
// Decisões do Marco (07/12/2026): só a peça com destino "estoque" volta ao saldo; danificado e não devolvido exigem motivo (a foto
// entra quando houver o armazenamento R2); o valor sugerido é % do parâmetro do DP × valor de venda × quantidade, arredondado ao centavo,
// e fica só como referência para a conferência humana (o desconto em folha é do bloco 12, com o contador).

export const ESTADOS = ["novo", "seminovo", "usado", "danificado", "nao_devolvido"] as const;
export type EstadoPeca = (typeof ESTADOS)[number];
export const DESTINOS = ["estoque", "conserto", "descarte", "apuracao"] as const;
export type Destino = (typeof DESTINOS)[number];

export const ROTULO_ESTADO: Record<EstadoPeca, string> = {
  novo: "Novo",
  seminovo: "Seminovo",
  usado: "Usado",
  danificado: "Danificado",
  nao_devolvido: "Não devolvido"
};
// Critério de cada estado, como ficou na reunião (conversa §37).
export const AJUDA_ESTADO: Record<EstadoPeca, string> = {
  novo: "Nunca usado, com etiqueta ou embalagem",
  seminovo: "Pouco usado, sem desgaste aparente",
  usado: "Desgaste de uso, ainda utilizável",
  danificado: "Rasgado, manchado, sem botão, zíper quebrado",
  nao_devolvido: "A peça não voltou para a empresa"
};
export const ROTULO_DESTINO: Record<Destino, string> = {
  estoque: "Volta ao estoque",
  conserto: "Conserto",
  descarte: "Descarte",
  apuracao: "Em apuração"
};

export const MOTIVO_MIN = 10;
export const MOTIVO_MAX = 500;
export const CONTESTACAO_MAX = 500;
const PEDE_MOTIVO = new Set<string>(["danificado", "nao_devolvido"]);
export const pedeMotivo = (estado: string | null | undefined) => PEDE_MOTIVO.has(estado ?? "");

export type ItemDevolucao = {
  estado?: string | null;
  destino?: string | null;
  motivo?: string | null;
  contestacao?: string | null;
};

// Devolução antiga (sem estado, do 07a ou do aparelho) volta ao estoque como sempre voltou; a nova, só com destino "estoque".
export const voltaAoEstoque = (item: ItemDevolucao) => !item.estado || item.destino === "estoque";

// Conta caracteres como o char_length do banco (CHECK da 0047), não unidades UTF-16: um emoji conta 1.
export const letras = (texto: string) => [...texto].length;

// Erros de uma peça da devolução (mensagens da tela e do servidor). nome = nome da peça para a mensagem.
export function errosDoItem(item: ItemDevolucao, nome: string): string[] {
  const erros: string[] = [];
  const estado = item.estado ?? "";
  if (!(ESTADOS as readonly string[]).includes(estado)) {
    erros.push("Informe o estado de " + nome + ".");
    return erros;
  }
  if (estado === "nao_devolvido") {
    if (item.destino) erros.push(nome + " não devolvido não tem destino.");
  } else if (!(DESTINOS as readonly string[]).includes(item.destino ?? "")) erros.push("Informe o destino de " + nome + ".");
  const motivo = (item.motivo ?? "").trim();
  if (pedeMotivo(estado)) {
    if (letras(motivo) < MOTIVO_MIN) erros.push("Motivo de " + nome + " com pelo menos " + MOTIVO_MIN + " letras.");
    else if (letras(motivo) > MOTIVO_MAX) erros.push("Motivo de " + nome + " com até " + MOTIVO_MAX + " letras.");
  } else if (motivo) erros.push("Só danificado e não devolvido têm motivo.");
  const contestacao = (item.contestacao ?? "").trim();
  if (contestacao) {
    if (!pedeMotivo(estado)) erros.push("Só danificado e não devolvido têm contestação.");
    else if (letras(contestacao) > CONTESTACAO_MAX) erros.push("Contestação de " + nome + " com até " + CONTESTACAO_MAX + " letras.");
  }
  return erros;
}

// Qual parâmetro do DP dá o percentual sugerido do estado (só danificado e não devolvido têm).
export function chaveDoPercentual(estado: string | null | undefined) {
  if (estado === "danificado") return "desconto_uniforme_danificado_pct" as const;
  if (estado === "nao_devolvido") return "desconto_uniforme_nao_devolvido_pct" as const;
  return null;
}

const VALOR_MAXIMO = 2_147_483_647; // integer do Postgres (valor_sugerido_centavos)
// Valor sugerido em centavos: valor de venda × quantidade × % ÷ 100, arredondado ao centavo. Sem valor de venda cadastrado, null.
export function valorSugerido(vendaCentavos: number | null | undefined, quantidade: number, percentual: number): number | null {
  if (!Number.isInteger(vendaCentavos) || (vendaCentavos as number) <= 0) return null;
  const valor = Math.round(((vendaCentavos as number) * quantidade * percentual) / 100);
  // Acima do inteiro do banco só por erro de digitação: fica sem valor sugerido em vez de derrubar a gravação.
  return valor > VALOR_MAXIMO ? null : valor;
}

// Por que o desconto sugerido está bloqueado (null = liberado para a conferência). A peça precisa ter vindo de uma ENTREGA com o termo
// de responsabilidade assinado (CLT art. 462 §1º); venda é da pessoa e devolução sem origem não tem termo.
export type Origem = { type: string; status: string; termoAssinadoEm?: string | null };
export function bloqueio(origem: Origem | null | undefined): string | null {
  if (!origem) return "sem entrega de origem";
  if (origem.status === "CANCELADO") return "a entrega de origem foi cancelada";
  if (origem.type !== "ENTREGUE") return "a origem não é uma entrega";
  if (!origem.termoAssinadoEm) return "termo da entrega não assinado";
  return null;
}

// Texto do sugerido para a tela e o comprovante. item com percentualSugerido/valorSugerido como o servidor gravou.
export function textoDoSugerido(
  item: ItemDevolucao & { percentualSugerido?: number | null; valorSugerido?: number | null },
  origem: Origem | null | undefined,
  dinheiro: (centavos: number) => string
) {
  if (!pedeMotivo(item.estado)) return null;
  const pct = item.percentualSugerido;
  const contestado = (item.contestacao ?? "").trim() ? "Em contestação pelo colaborador. " : "";
  const motivo = bloqueio(origem);
  if (motivo) return contestado + "Desconto bloqueado: " + motivo + ".";
  if (item.valorSugerido === null || item.valorSugerido === undefined) return contestado + "Sem valor de venda cadastrado para sugerir (" + (pct ?? 0) + "%).";
  return contestado + "Valor sugerido para apuração: " + dinheiro(item.valorSugerido) + " (" + (pct ?? 0) + "% do valor de venda). Não é desconto automático.";
}
