import { ordenarProgresso, type ProgressoDaPessoa, type RotinaNoSetor } from "@cicluz/shared/dp/rotina-setor-regras.ts";

// Progresso de hoje na rotina do setor (pedido do Marco, 11/12/2026: "progresso de cada pessoa na rotina do dia"): quem já fez, quem
// está fazendo, quem não começou e quem ficou para trás, com o que a API devolve em cada rotina (GET /api/dp/rotina-setor/:cargoId e
// /api/dp/rotina-vaga/:postoId, campo `progresso`). Uma pessoa que recebe a rotina de dois setores aparece uma vez em cada um.

export type PessoaDoDia = ProgressoDaPessoa & { setor: string };

/** Todas as pessoas das rotinas, com o setor, do que pede atenção para o que já foi feito. */
export function pessoasDoDia(rotinas: readonly Pick<RotinaNoSetor, "setor" | "progresso">[]): PessoaDoDia[] {
  return ordenarProgresso(
    rotinas.flatMap((r) => (r.progresso ?? []).map((p) => ({ ...p, setor: r.setor }))),
  ) as PessoaDoDia[];
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? "1 " + um : n + " " + varios);
/** "2026-12-11" → "11/12". */
export const diaCurto = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : iso;

/** "Hoje, 11/12: 3 de 5 pessoas concluíram · 1 atrasada · 1 não começou". */
export function resumoDoDia(pessoas: readonly PessoaDoDia[], hoje: string): string {
  // Uma pessoa só (a rotina da vaga, quase sempre): o nome e como ela está, sem "1 de 1".
  if (pessoas.length === 1)
    return "Hoje, " + diaCurto(hoje) + ": " + pessoas[0]!.nome + " · " + seloDoDia(pessoas[0]!).texto;
  const conta = (s: ProgressoDaPessoa["situacao"]) => pessoas.filter((p) => p.situacao === s).length;
  const partes = ["Hoje, " + diaCurto(hoje) + ": " + conta("feita") + " de " + pessoas.length + " pessoas concluíram"];
  const atrasadas = conta("atrasada");
  const andamento = conta("andamento");
  const naoComecou = conta("nao-comecou");
  if (atrasadas) partes.push(plural(atrasadas, "atrasada", "atrasadas"));
  if (andamento) partes.push(andamento + " em andamento");
  if (naoComecou) partes.push(naoComecou === 1 ? "1 não começou" : naoComecou + " não começaram");
  return partes.join(" · ");
}

/** O selo da pessoa (classes .pill do site): feita verde, em andamento amarelo, não começou neutro, atrasada vermelho. */
export function seloDoDia(p: ProgressoDaPessoa): { estado: "feito" | "andamento" | "na" | "atencao"; texto: string } {
  if (p.situacao === "feita") return { estado: "feito", texto: "Feita" };
  if (p.situacao === "andamento") return { estado: "andamento", texto: "Em andamento" };
  if (p.situacao === "atrasada") return { estado: "atencao", texto: "Atrasada desde " + diaCurto(p.dia) };
  return { estado: "na", texto: "Não começou" };
}

/** Hora de um instante ISO no fuso do aparelho ("09:42"), ou "" se não houver. */
const hora = (iso: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
};

/** "Padaria · 2 de 5 atividades" (ou "· concluiu às 09:42"). */
export function textoDoDia(p: PessoaDoDia): string {
  const quando = p.situacao === "feita" && hora(p.concluidaEm) ? "concluiu às " + hora(p.concluidaEm) : "";
  const atividades = p.total ? p.feitas + " de " + plural(p.total, "atividade", "atividades") : "sem atividades";
  return [p.setor, quando || atividades].join(" · ");
}
