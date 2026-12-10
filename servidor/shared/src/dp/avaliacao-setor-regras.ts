// Avaliação do setor (DP bloco 14c, itens 14.6 e 14.7; 0064). Regras puras e tipos, sem zod: a tela importa daqui.
// Fontes: conversa de 03/12, §22 (L420–433: os 4 estados, detalhe e sugestão, solicitação com data/hora e prazo), §23 (L435–441:
// insumo faltando vira solicitação) e Fase 9 (L1127–1129); motivos do bloco 14 (espec. 4.6). Decisões do Marco (10/12/2026):
// o prazo é escolhido por quem confirma (D1); o insumo vira pedido urgente de Compras, que o gerente envia (D2).

export const ESTADOS = [
  ["funciona", "Funciona totalmente"],
  ["parcial", "Funciona parcialmente"],
  ["nao_funciona", "Não funciona"],
  ["faltando", "Está faltando"]
] as const;
export type Estado = (typeof ESTADOS)[number][0];

export const MOTIVOS = [
  ["falta_peca", "Falta peça"],
  ["defeito_desgaste", "Defeito ou desgaste"],
  ["limpeza_manutencao", "Precisa de limpeza ou manutenção"],
  ["uso_inadequado", "Uso inadequado"]
] as const;
export type Motivo = (typeof MOTIVOS)[number][0];

export type Situacao = "ok" | "pendente" | "confirmada" | "descartada";

export const NOME_MAX = 200;
export const TEXTO_MAX = 500;
export const ITENS_MAX = 300;
export const QUANTIDADE_MAX = 999999;
export const REF_MAX = 120;

const ESTADO_VALIDO = new Set<string>(ESTADOS.map((e) => e[0]));
const MOTIVO_VALIDO = new Set<string>(MOTIVOS.map((m) => m[0]));
export const nomeDoEstado = (e: string | null) => ESTADOS.find((x) => x[0] === e)?.[1] ?? "";
export const nomeDoMotivo = (m: string | null) => MOTIVOS.find((x) => x[0] === m)?.[1] ?? "";

/** Parcial ou parado pede o motivo (é defeito); "funciona" e "faltando" não têm motivo. */
export const pedeMotivo = (e: Estado) => e === "parcial" || e === "nao_funciona";
/** O que abre manutenção no bem ao ser confirmado. */
export const abreManutencao = (e: string | null) => e === "parcial" || e === "nao_funciona";

export type ItemBemEnvio = {
  tipo: "bem";
  bemId: string | null;
  nome: string;
  estado: Estado;
  motivo: Motivo | null;
  detalhe: string;
  sugestao: string;
};
export type ItemInsumoEnvio = { tipo: "insumo"; produtoId: string; quantidade: number; detalhe: string };
export type ItemEnvio = ItemBemEnvio | ItemInsumoEnvio;
export type AvaliacaoEnvio = { localId: string; observacao: string; itens: ItemEnvio[] };

/** Situação com que o item nasce: só o bem que funciona fica "ok"; o resto espera o DP ou o gerente. */
export const situacaoInicial = (i: ItemEnvio): Situacao => (i.tipo === "bem" && i.estado === "funciona" ? "ok" : "pendente");

/** Erros do envio (o servidor confere de novo os bens e produtos que existem). Lista vazia = pode gravar. */
export function errosDaAvaliacao(a: AvaliacaoEnvio): string[] {
  const erros: string[] = [];
  if (!a.localId.trim()) erros.push("Escolha o setor.");
  if (!a.itens.length) erros.push("Avalie ao menos um bem ou aponte um insumo faltando.");
  if (a.itens.length > ITENS_MAX) erros.push(`No máximo ${ITENS_MAX} itens por avaliação.`);
  if (a.observacao.length > TEXTO_MAX) erros.push(`A observação passa de ${TEXTO_MAX} letras.`);
  const bens = new Set<string>();
  const produtos = new Set<string>();
  for (const i of a.itens) {
    if (i.detalhe.length > TEXTO_MAX) erros.push(`O detalhe passa de ${TEXTO_MAX} letras.`);
    if (i.tipo === "bem") {
      const nome = i.nome.trim() || "o bem";
      if (!ESTADO_VALIDO.has(i.estado)) erros.push(`Escolha o estado de ${nome}.`);
      if (!i.bemId && i.estado !== "faltando") erros.push("Item sem cadastro só pode ser marcado como faltando.");
      if (!i.bemId && !i.nome.trim()) erros.push("Diga o nome do item que está faltando.");
      if (i.nome.trim().length > NOME_MAX) erros.push(`O nome passa de ${NOME_MAX} letras.`);
      if (pedeMotivo(i.estado) && !(i.motivo && MOTIVO_VALIDO.has(i.motivo))) erros.push(`Escolha o motivo de ${nome}.`);
      if (!pedeMotivo(i.estado) && i.motivo) erros.push(`${nome}: motivo só vale para parcial ou não funciona.`);
      if (i.sugestao.length > TEXTO_MAX) erros.push(`A sugestão passa de ${TEXTO_MAX} letras.`);
      if (i.bemId) {
        if (bens.has(i.bemId)) erros.push(`${nome} aparece duas vezes.`);
        bens.add(i.bemId);
      }
    } else {
      if (!i.produtoId) erros.push("Escolha o insumo que está faltando.");
      if (!(Number.isFinite(i.quantidade) && i.quantidade > 0 && i.quantidade <= QUANTIDADE_MAX))
        erros.push("Informe a quantidade que falta (maior que zero).");
      if (produtos.has(i.produtoId)) erros.push("O mesmo insumo aparece duas vezes.");
      produtos.add(i.produtoId);
    }
  }
  return [...new Set(erros)];
}

/** Dia que existe no calendário ("2026-02-30" não vale). */
export function diaValido(dia: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const d = new Date(dia + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}

/** O que a confirmação precisa: bem pede o prazo (hoje ou depois); insumo pede a referência do pedido urgente enviado. */
export function erroDaConfirmacao(
  item: { tipo: string; estado: string | null },
  envio: { prazo: string | null; solicitacaoRef: string | null },
  hoje: string
): string | null {
  if (item.tipo === "bem") {
    if (!envio.prazo || !diaValido(envio.prazo)) return "Escolha o prazo.";
    if (envio.prazo < hoje) return "O prazo não pode ser antes de hoje.";
    return null;
  }
  if (!envio.solicitacaoRef?.trim()) return "Envie o pedido urgente em Compras antes de confirmar.";
  return null;
}

/** "vencida" (prazo passou e segue aberta), "aberta" ou "" (sem prazo ou já resolvida). */
export function situacaoDoPrazo(prazo: string | null, resolvida: boolean, hoje: string): "" | "aberta" | "vencida" {
  if (!prazo || resolvida) return "";
  return prazo < hoje ? "vencida" : "aberta";
}

/** Texto da manutenção aberta no bem (vai no histórico do Patrimônio). */
export function descricaoDaManutencao(i: { estado: string | null; motivo: string | null; detalhe: string; sugestao: string }): string {
  return [
    "Avaliação do setor: " + nomeDoEstado(i.estado).toLowerCase(),
    nomeDoMotivo(i.motivo),
    i.detalhe.trim(),
    i.sugestao.trim() ? "Sugestão: " + i.sugestao.trim() : ""
  ]
    .filter(Boolean)
    .join(" · ");
}

// ---------- Respostas da API ----------
export type Lugar = { id: string; nome: string; paiId: string | null; nivel: number };
export type ProdutoInsumo = { id: string; nome: string };
export type BemDoSetor = { id: string; nome: string; numero: string | null; situacao: string; lugar: string };

export type PendenciaLinha = {
  id: string;
  avaliacaoId: string;
  localId: string;
  setor: string;
  avaliadoEm: string;
  avaliadoPor: string;
  tipo: "bem" | "insumo";
  bemId: string | null;
  produtoId: string | null;
  nome: string;
  estado: Estado | null;
  motivo: Motivo | null;
  detalhe: string;
  sugestao: string;
  quantidade: number | null;
  situacao: Situacao;
  prazo: string | null;
  manutencaoId: string | null;
  // Situação da manutenção aberta no bem (agendada, realizada, cancelada), lida do Patrimônio; '' sem manutenção ou bem que sumiu.
  manutencaoSituacao: string;
  solicitacaoRef: string | null;
  decididoPor: string | null;
  decididoEm: string | null;
  motivoDescarte: string;
};

export type AvaliacaoSetorResposta = {
  podeEditar: boolean;
  hoje: string;
  lugares: Lugar[];
  insumos: ProdutoInsumo[];
  // Para quem confirma (DP/gerente): pendentes e as já confirmadas mais recentes. Quem só avalia recebe vazio.
  pendencias: PendenciaLinha[];
};
export type SetorParaAvaliar = { localId: string; nome: string; bens: BemDoSetor[] };
export type ConfirmacaoEnvio = { prazo: string | null; solicitacaoRef: string | null };
export type DescarteEnvio = { motivo: string };
