/*
 * Caixa — Gerente responsável pelo fechamento: regras puras (30/11/2026, Washington, P-66; fecha o item 7 do P-61). Sem DOM e sem
 * armazenamento. Portadas IGUAIS de dist/caixa/gerente-regras.js (migração para TypeScript, 22/12/2026); teste em
 * servidor/tests/unidade/caixa-regras.test.ts (os mesmos casos do antigo tests/caixa-gerente-regras.cjs).
 * O gerente responsável NÃO se digita: vem do organograma, por id, como o caixa responsável vem de quem abriu. O caminho é:
 *   conta de quem abriu o caixa → colaborador (colaboradorId) → cargo (jobKey) → Líder direto da ficha do cargo (id de outro cargo) →
 *   pessoas ativas que ocupam esse cargo.
 * Se mais de uma pessoa ocupa o cargo líder, valem as que dividem uma área com o operador (quando houver) e o operador escolhe numa lista;
 * nunca texto livre. Cada elo que falta devolve o motivo em texto, para a tela dizer o que cadastrar. Ids comparam como texto.
 */

export type PessoaDoOrganograma = {
  id: unknown;
  name: string;
  jobName?: string;
  jobKey?: unknown;
  areaIds?: unknown[];
  active?: boolean;
};
export type SituacaoDoGerente =
  | "ok"
  | "varios"
  | "sem-colaborador"
  | "colaborador-nao-encontrado"
  | "sem-cargo"
  | "sem-lider"
  | "sem-pessoa";
export type Gerentes = {
  situacao: SituacaoDoGerente;
  candidatos: { id: string; name: string }[];
  motivo: string;
};

const sao = (a: unknown, b: unknown) => String(a) === String(b);

/**
 * pessoas: [{ id, name, jobName, jobKey, areaIds, active }]; liderDoCargo(idDoCargo) → id do cargo líder ou ''; nomeDoCargo(idDoCargo) →
 * nome para a mensagem. Devolve { situacao, candidatos: [{ id, name }], motivo }. situacao: 'ok' (um só), 'varios' (escolher), ou o elo que
 * falta ('sem-colaborador', 'colaborador-nao-encontrado', 'sem-cargo', 'sem-lider', 'sem-pessoa').
 */
export function gerentesDoOperador({
  colaboradorId,
  pessoas,
  liderDoCargo,
  nomeDoCargo,
}: {
  colaboradorId: unknown;
  pessoas: PessoaDoOrganograma[] | null | undefined;
  liderDoCargo?: ((idDoCargo: unknown) => unknown) | null;
  nomeDoCargo?: ((idDoCargo: unknown) => unknown) | null;
}): Gerentes {
  const falta = (situacao: SituacaoDoGerente, motivo: string): Gerentes => ({
    situacao,
    candidatos: [],
    motivo,
  });
  const nome = (id: unknown) =>
    String((nomeDoCargo ? nomeDoCargo(id) : "") || "");
  const lista = Array.isArray(pessoas) ? pessoas : [];
  const id =
    colaboradorId === null || colaboradorId === undefined
      ? ""
      : String(colaboradorId);
  if (!id)
    return falta(
      "sem-colaborador",
      "A conta de quem abriu o caixa não está ligada a um colaborador. Ligue em Configurações › Usuários › Pessoas com Acesso.",
    );
  const operador = lista.find((p) => sao(p.id, id));
  if (!operador)
    return falta(
      "colaborador-nao-encontrado",
      "O colaborador ligado à conta de quem abriu o caixa não foi encontrado no cadastro de pessoas.",
    );
  if (!operador.jobKey)
    return falta(
      "sem-cargo",
      operador.name +
        " não tem cargo. Defina o cargo no cadastro do colaborador.",
    );
  const lider = liderDoCargo ? liderDoCargo(operador.jobKey) : "";
  if (!lider)
    return falta(
      "sem-lider",
      "O cargo " +
        (nome(operador.jobKey) || operador.jobName || "de " + operador.name) +
        " não tem Líder direto. Escolha em Cargos › ficha do cargo.",
    );
  let candidatos = lista.filter(
    (p) =>
      p.jobKey && sao(p.jobKey, lider) && p.active !== false && !sao(p.id, id),
  );
  if (!candidatos.length)
    return falta(
      "sem-pessoa",
      "Ninguém ativo ocupa o cargo líder" +
        (nome(lider) ? " (" + nome(lider) + ")" : "") +
        ". Ligue uma pessoa a esse cargo.",
    );
  const daMesmaArea = candidatos.filter((p) =>
    (p.areaIds || []).some((a) =>
      (operador.areaIds || []).some((b) => sao(a, b)),
    ),
  );
  if (daMesmaArea.length) candidatos = daMesmaArea;
  return {
    situacao: candidatos.length === 1 ? "ok" : "varios",
    candidatos: candidatos.map((p) => ({ id: String(p.id), name: p.name })),
    motivo: "",
  };
}
