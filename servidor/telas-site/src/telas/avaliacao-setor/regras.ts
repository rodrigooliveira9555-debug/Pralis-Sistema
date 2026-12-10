import {
  abreManutencao,
  nomeDoEstado,
  nomeDoMotivo,
  situacaoDoPrazo,
  type AvaliacaoEnvio,
  type Estado,
  type Lugar,
  type Motivo,
  type PendenciaLinha,
} from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import type { Estado as EstadoSelo } from "../checklist/regras.ts";
import { dataBR } from "../../site/formato.ts";

// Regras da tela Avaliação do setor (DP bloco 14c) que não dependem do React: o caminho do lugar, o rascunho que vira envio e o
// selo de cada pendência.

/** "Loja › Copa › Bancada". */
export function caminhoDoLugar(lugares: readonly Lugar[], id: string): string {
  const porId = new Map(lugares.map((l) => [l.id, l]));
  const nomes: string[] = [];
  for (let l = porId.get(id), n = 0; l && n < 10; l = l.paiId ? porId.get(l.paiId) : undefined, n++)
    nomes.unshift(l.nome);
  return nomes.join(" › ");
}

/** Os setores e lugares abaixo da área (nível 2 em diante), pelo caminho. A área inteira (nível 1) não se avalia de uma vez. */
export const setoresParaEscolher = (lugares: readonly Lugar[]) =>
  lugares
    .filter((l) => l.nivel >= 2)
    .map((l) => ({ id: l.id, caminho: caminhoDoLugar(lugares, l.id) }))
    .sort((a, b) => a.caminho.localeCompare(b.caminho, "pt-BR"));

export type LinhaBem = {
  bemId: string;
  nome: string;
  estado: Estado | "";
  motivo: Motivo | "";
  detalhe: string;
  sugestao: string;
};
export type LinhaFaltando = { chave: string; nome: string; detalhe: string; sugestao: string };
export type LinhaInsumo = { chave: string; produtoId: string; quantidade: string; detalhe: string };
export type Rascunho = {
  localId: string;
  observacao: string;
  bens: LinhaBem[];
  faltando: LinhaFaltando[];
  insumos: LinhaInsumo[];
};

/** "2,5" ou "2.5" → 2.5; vazio ou inválido → NaN (a regra do shared recusa). */
export const lerQuantidade = (v: string) => (v.trim() ? Number(v.trim().replace(/\./g, "").replace(",", ".")) : NaN);

/** Só os bens com estado escolhido vão; linhas de faltando e de insumo totalmente vazias são ignoradas. */
export function envioDe(r: Rascunho): AvaliacaoEnvio {
  return {
    localId: r.localId,
    observacao: r.observacao.trim(),
    itens: [
      ...r.bens
        .filter((b) => b.estado)
        .map((b) => ({
          tipo: "bem" as const,
          bemId: b.bemId,
          nome: b.nome,
          estado: b.estado as Estado,
          motivo: abreManutencao(b.estado) && b.motivo ? (b.motivo as Motivo) : null,
          detalhe: b.detalhe.trim(),
          sugestao: b.sugestao.trim(),
        })),
      ...r.faltando
        .filter((f) => f.nome.trim() || f.detalhe.trim() || f.sugestao.trim())
        .map((f) => ({
          tipo: "bem" as const,
          bemId: null,
          nome: f.nome.trim(),
          estado: "faltando" as const,
          motivo: null,
          detalhe: f.detalhe.trim(),
          sugestao: f.sugestao.trim(),
        })),
      ...r.insumos
        .filter((i) => i.produtoId || i.quantidade.trim())
        .map((i) => ({
          tipo: "insumo" as const,
          produtoId: i.produtoId,
          quantidade: lerQuantidade(i.quantidade),
          detalhe: i.detalhe.trim(),
        })),
    ],
  };
}

/** O que foi apontado, numa linha: "Funciona parcialmente · Falta peça · Sem o bico" ou "Faltam 3 · Acabou o de 1 kg". */
export function textoDoApontamento(
  p: Pick<PendenciaLinha, "tipo" | "estado" | "motivo" | "detalhe" | "sugestao" | "quantidade">,
): string {
  const partes =
    p.tipo === "insumo"
      ? ["Faltam " + String(p.quantidade ?? "").replace(".", ","), p.detalhe]
      : [nomeDoEstado(p.estado), nomeDoMotivo(p.motivo), p.detalhe, p.sugestao ? "Sugestão: " + p.sugestao : ""];
  return partes.filter(Boolean).join(" · ");
}

/** O selo da pendência: pendente, manutenção agendada/vencida/feita, aquisição com prazo, pedido urgente enviado. */
export function seloDaPendencia(p: PendenciaLinha, hoje: string): { estado: EstadoSelo; texto: string } {
  if (p.situacao === "pendente") return { estado: "pendente", texto: "Esperando o DP ou o gerente" };
  if (p.tipo === "insumo") return { estado: "feito", texto: "Pedido urgente enviado" };
  if (p.manutencaoId) {
    if (p.manutencaoSituacao === "realizada") return { estado: "feito", texto: "Manutenção feita" };
    if (p.manutencaoSituacao === "cancelada") return { estado: "na", texto: "Manutenção cancelada" };
    if (!p.manutencaoSituacao) return { estado: "na", texto: "Manutenção fora do Patrimônio" };
  }
  const o_que = p.manutencaoId ? "Manutenção" : "Aquisição";
  return situacaoDoPrazo(p.prazo, false, hoje) === "vencida"
    ? { estado: "atencao", texto: o_que + " vencida em " + dataBR(p.prazo) }
    : { estado: "andamento", texto: o_que + " até " + dataBR(p.prazo) };
}
