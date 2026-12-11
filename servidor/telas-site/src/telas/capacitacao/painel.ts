import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import type { RegistroLinha, TreinamentoLinha } from "@cicluz/shared/dp/treinamentos-regras.ts";

// Painel da Capacitação (pedido do Marco, 10/12/2026: "mais rica, profissional e fácil de usar"): quem deve fazer cada treinamento,
// quem já fez, quem falta e as notas, tudo calculado na tela com o que a API já devolve (GET /api/dp/treinamentos e
// GET /api/dp/colaboradores). Nada aqui aprova ou reprova: a regra de aprovação não existe (PROJECT_BRAIN 11).
// Quem deve fazer = colaborador ATIVO cujo posto é de um cargo do treinamento (sem cargo marcado = todos os ativos). O treinamento
// guarda a chave do cargo da tela (c.key: "ref:N" ou "local:N") e o posto guarda o id (c.id: "ref:N" ou o id próprio); a ponte é a
// lista de cargos vigentes. Treinamento inativo não entra em quem falta.

export type CargoDaTela = { key: string; id: string; nome: string };
export type Pessoa = Pick<ColaboradorResumo, "id" | "nome" | "situacao" | "posto">;

export type LinhaTreinamento = {
  t: TreinamentoLinha;
  /** Ativos com o cargo; null = não deu para ler os colaboradores. */
  esperados: number | null;
  /** Dos esperados, quantos já fizeram. */
  fizeram: number;
  /** Média da última nota de cada pessoa (0 a 100), ou null sem registro. */
  media: number | null;
  /** Tem cargo marcado, mas nenhum deles está mais no cadastro: ninguém é cobrado, e a tela avisa. */
  cargoFora: boolean;
};

export type Falta = { pessoa: Pessoa; cargo: string; treinamentos: TreinamentoLinha[] };

export type Painel = {
  linhas: LinhaTreinamento[];
  faltas: Falta[];
  /** Pares pessoa × treinamento ainda por fazer. */
  pendentes: number;
  ativos: number;
  /** Pessoas diferentes com ao menos um registro. */
  pessoasQueFizeram: number;
  media: number | null;
  /** A API devolve no máximo LIMITE_REGISTROS registros: passou disso, quem fez há mais tempo pode aparecer como faltando. */
  limitado: boolean;
};

/** O mesmo limite de GET /api/dp/treinamentos (treinamentos.repository.ts, registros()). */
export const LIMITE_REGISTROS = 1000;

const cargoDoPosto = (p: Pessoa) => p.posto?.posto?.cargoId ?? "";

/** Os cargos (ids de posto) de um treinamento; vazio = todos. Chave que saiu do cadastro não acha ninguém. */
function idsDoTreinamento(t: TreinamentoLinha, porChave: ReadonlyMap<string, string>): Set<string> | null {
  if (!t.cargos.length) return null;
  return new Set(t.cargos.map((k) => porChave.get(k)).filter((x): x is string => !!x));
}

/** A última nota de cada pessoa em cada treinamento (os registros chegam do mais recente para o mais antigo). */
export function ultimasNotas(registros: readonly RegistroLinha[]): Map<string, RegistroLinha> {
  const ultima = new Map<string, RegistroLinha>();
  for (const r of registros) {
    const k = r.treinamentoId + "|" + r.colaboradorId;
    if (!ultima.has(k)) ultima.set(k, r);
  }
  return ultima;
}

const media = (notas: number[]) => (notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length) : null);

export function montarPainel(
  treinamentos: readonly TreinamentoLinha[],
  registros: readonly RegistroLinha[],
  pessoas: readonly Pessoa[] | null,
  cargos: readonly CargoDaTela[],
): Painel {
  const porChave = new Map(cargos.map((c) => [c.key, c.id]));
  const nomeDoId = new Map(cargos.map((c) => [c.id, c.nome]));
  const ultima = ultimasNotas(registros);
  const fez = (tId: string, pId: string) => ultima.has(tId + "|" + pId);
  const ativas = (pessoas ?? []).filter((p) => p.situacao === "ativo");
  const faltas = new Map<string, Falta>();

  const linhas = treinamentos.map((t) => {
    const notas = [...ultima.values()].filter((r) => r.treinamentoId === t.id).map((r) => r.nota);
    const ids = idsDoTreinamento(t, porChave);
    const cargoFora = !!ids && ids.size === 0;
    if (!pessoas) return { t, esperados: null, fizeram: 0, media: media(notas), cargoFora };
    const esperados = ativas.filter((p) => !ids || ids.has(cargoDoPosto(p)));
    const fizeram = esperados.filter((p) => fez(t.id, p.id)).length;
    if (t.ativo)
      for (const p of esperados) {
        if (fez(t.id, p.id)) continue;
        const f = faltas.get(p.id) ?? {
          pessoa: p,
          cargo: nomeDoId.get(cargoDoPosto(p)) ?? p.posto?.posto?.cargoNome ?? "Sem cargo",
          treinamentos: [],
        };
        f.treinamentos.push(t);
        faltas.set(p.id, f);
      }
    return { t, esperados: esperados.length, fizeram, media: media(notas), cargoFora };
  });

  return {
    linhas,
    faltas: [...faltas.values()].sort((a, b) => a.pessoa.nome.localeCompare(b.pessoa.nome, "pt-BR")),
    pendentes: [...faltas.values()].reduce((n, f) => n + f.treinamentos.length, 0),
    ativos: treinamentos.filter((t) => t.ativo).length,
    pessoasQueFizeram: new Set(registros.map((r) => r.colaboradorId)).size,
    media: media([...ultima.values()].map((r) => r.nota)),
    limitado: registros.length >= LIMITE_REGISTROS,
  };
}

/** O treinamento vale para o cargo escolhido no filtro (chave da tela)? Sem cargo marcado, vale para todos. */
export const valeParaCargo = (t: TreinamentoLinha, chave: string) =>
  !chave || !t.cargos.length || t.cargos.includes(chave);

/** A pessoa é do cargo escolhido no filtro? */
export const pessoaDoCargo = (p: Pessoa, chave: string, cargos: readonly CargoDaTela[]) =>
  !chave || cargoDoPosto(p) === cargos.find((c) => c.key === chave)?.id;

/** "3 de 5", "Todos (4)", "Ninguém com o cargo" — e o selo. Treinamento inativo não cobra ninguém: selo neutro. */
export function seloDeQuemFez(l: LinhaTreinamento): {
  estado: "feito" | "andamento" | "pendente" | "atencao" | "na";
  texto: string;
} {
  if (l.cargoFora) return { estado: "atencao", texto: "Cargo fora do cadastro" };
  if (l.esperados === null) return { estado: "na", texto: l.t.pessoas ? l.t.pessoas + " fizeram" : "Ninguém ainda" };
  if (!l.esperados) return { estado: "na", texto: "Ninguém com o cargo" };
  if (!l.t.ativo) return { estado: "na", texto: l.fizeram + " de " + l.esperados };
  if (l.fizeram === l.esperados) return { estado: "feito", texto: "Todos (" + l.esperados + ")" };
  return { estado: l.fizeram ? "andamento" : "pendente", texto: l.fizeram + " de " + l.esperados };
}
