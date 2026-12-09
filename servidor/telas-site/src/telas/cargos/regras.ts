import type { CargoDaLista } from "./site.ts";

// Regras puras da lista DES - Cargos C/Salários (as mesmas do antigo renderJobs do dist/index.html).

/** Busca (nome, nome reduzido, CBO e categoria, sem diferença de maiúscula) e filtro de categoria exato. */
export const passa = (busca: string, categoria: string) => {
  const q = busca.toLocaleLowerCase("pt-BR");
  return ({ j }: CargoDaLista) =>
    (j.nome + " " + (j.nomeReduzido || "") + " " + j.cbo + " " + j.categoria).toLocaleLowerCase("pt-BR").includes(q) &&
    (!categoria || j.categoria === categoria);
};

/** As categorias dos cargos ativos, sem repetir, em ordem alfabética. */
export const categorias = (ativos: CargoDaLista[]) =>
  [...new Set(ativos.map((x) => x.j.categoria).filter((c): c is string => !!c))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );

export const descricaoDaContagem = (n: number) => n + (n === 1 ? " cargo" : " cargos");

/** Linha de informação do Ano: "Inativo" para o desativado; senão o ano de referência. */
export const estadoDaLinha = (c: CargoDaLista) => (c.inativo ? "Inativo" : c.j.ano || "");

/** Textos da confirmação (desativar em dois passos; reativar em um). */
export function textosDaConfirmacao(nome: string, inativo: boolean, fase: 1 | 2) {
  if (inativo)
    return {
      titulo: "Reativar cargo?",
      mensagem: "Deseja reativar " + nome + "? Ele volta para as listas de cargos.",
      botao: "Sim, reativar",
    };
  if (fase === 1)
    return {
      titulo: "Desativar cargo?",
      mensagem:
        "Deseja desativar " + nome + "? Ele sai das listas de cargos; o histórico e os salários ficam guardados.",
      botao: "Continuar",
    };
  return { titulo: "Confirme", mensagem: "Tem certeza de que deseja desativar " + nome + "?", botao: "Sim, desativar" };
}
