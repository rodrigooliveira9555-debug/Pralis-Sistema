import {
  situacao,
  type Atividade,
  type RotinaDoCargoResposta,
  type Situacao,
} from "@cicluz/shared/dp/rotina-setor-regras.ts";

// Bloco "Rotina do setor na Agenda" da ficha do cargo (DP 14.5): a situação de cada setor da ficha comparada com o que está na
// Agenda, e o setor que saiu da ficha mas ainda tem rotina (sai ao atualizar).

export type LinhaSetor = {
  localId: string;
  nome: string;
  situacao: Situacao | "saiu";
  pessoas: number;
  atividades: number;
};

export function linhasDaRotina(
  unidades: readonly string[],
  nomeDoLugar: (id: string) => string,
  rotinas: RotinaDoCargoResposta["rotinas"],
  atuais: readonly Atividade[],
): LinhaSetor[] {
  const daFicha = unidades.map((id) => {
    const r = rotinas.find((x) => x.localId === id);
    return {
      localId: id,
      nome: nomeDoLugar(id) || r?.setor || "Setor fora da Estrutura",
      situacao: situacao(r, atuais),
      pessoas: r?.pessoas ?? 0,
      atividades: r?.atividades.length ?? 0,
    };
  });
  const sairam = rotinas
    .filter((r) => !unidades.includes(r.localId))
    .map((r) => ({
      localId: r.localId,
      nome: r.setor,
      situacao: "saiu" as const,
      pessoas: r.pessoas,
      atividades: r.atividades.length,
    }));
  return [...daFicha, ...sairam];
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? "1 " + um : n + " " + varios);
const quemRecebe = (n: number) =>
  n === 0 ? "ninguém com este cargo no setor ainda" : plural(n, "pessoa recebe", "pessoas recebem");

export function textoDaLinha(l: LinhaSetor): string {
  if (l.situacao === "fora") return "Ainda não está na Agenda";
  if (l.situacao === "saiu") return "Saiu da ficha: a rotina sai da Agenda ao atualizar";
  if (l.situacao === "desatualizada") return "Na Agenda, mas a ficha mudou depois: atualize";
  return "Na Agenda · " + plural(l.atividades, "atividade", "atividades") + " · " + quemRecebe(l.pessoas);
}

/** O aviso depois de gravar. */
export function resumoDepois(r: RotinaDoCargoResposta): string {
  if (!r.rotinas.length) return "Rotina tirada da Agenda. As pessoas deixam de receber.";
  const pessoas = r.rotinas.reduce((n, x) => n + x.pessoas, 0);
  return (
    "Rotina na Agenda em " +
    plural(r.rotinas.length, "setor", "setores") +
    ": " +
    (pessoas
      ? plural(pessoas, "pessoa recebe", "pessoas recebem") + " todo dia."
      : "ninguém com este cargo nos setores ainda.")
  );
}

/** O selo de cada setor (classes .pill do site): em dia verde, desatualizada e fora em âmbar/neutro, saiu da ficha em vermelho. */
export function seloDaLinha(l: LinhaSetor): { estado: "feito" | "pendente" | "na" | "atencao"; texto: string } {
  if (l.situacao === "em-dia") return { estado: "feito", texto: "Em dia" };
  if (l.situacao === "desatualizada") return { estado: "pendente", texto: "Desatualizada" };
  if (l.situacao === "saiu") return { estado: "atencao", texto: "Saiu da ficha" };
  return { estado: "na", texto: "Fora da Agenda" };
}

/** A linha de números do bloco: "Na Agenda em 2 de 3 setores · 5 pessoas recebem todo dia · 8 atividades na ficha". */
export function resumoDoBloco(linhas: readonly LinhaSetor[], atividades: number): string {
  const daFicha = linhas.filter((l) => l.situacao !== "saiu");
  const naAgenda = daFicha.filter((l) => l.situacao === "em-dia" || l.situacao === "desatualizada").length;
  const pessoas = linhas.filter((l) => l.situacao !== "fora").reduce((n, l) => n + l.pessoas, 0);
  return [
    "Na Agenda em " + naAgenda + " de " + plural(daFicha.length, "setor", "setores"),
    pessoas ? plural(pessoas, "pessoa recebe", "pessoas recebem") + " todo dia" : "ninguém recebe ainda",
    plural(atividades, "atividade", "atividades") + " na ficha",
  ].join(" · ");
}
