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

// ---------- Resumo e faixas (10/12/2026, pedido do Marco: "mais rica, profissional") ----------
// Só leitura: o salário de referência é o que a lista já mostra (vem da Atualização Salários); aqui ele só é comparado para dizer o
// menor e o maior. Nenhum valor é calculado nem gravado.

/** "1.668,00" (como o cargo guarda) → centavos; vazio ou estranho → null. */
export function centavosDoCargo(valor: string | undefined): number | null {
  const t = String(valor || "")
    .trim()
    .replace(/\s|R\$/g, "");
  if (!t) return null;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  const [inteiro, fracao = ""] = normal.split(".");
  const c = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  return c > 0 ? c : null;
}

export type Faixa = { menor: number; maior: number } | null;
export type FaixaDaCategoria = { categoria: string; cargos: string[]; faixa: Faixa; semSalario: number };
export type ResumoDosCargos = {
  ativos: number;
  inativos: number;
  faixa: Faixa;
  semCbo: string[];
  semSalario: string[];
  categorias: FaixaDaCategoria[];
};

const juntarFaixa = (f: Faixa, c: number): Faixa =>
  f ? { menor: Math.min(f.menor, c), maior: Math.max(f.maior, c) } : { menor: c, maior: c };

/** O CBO que veio errado do arquivo (ex.: "CBO - Busca por Código - 6.0.4") conta como sem CBO: só vale o código 0000-00. */
export const temCbo = (cbo: string | undefined) => /^\d{4}-?\d{2}$/.test(String(cbo || "").trim());

export function resumoDosCargos(ativos: CargoDaLista[], inativos: number): ResumoDosCargos {
  let faixa: Faixa = null;
  const semCbo: string[] = [];
  const semSalario: string[] = [];
  const porCategoria = new Map<string, FaixaDaCategoria>();
  for (const { j } of ativos) {
    const c = centavosDoCargo(j.valor);
    if (c === null) semSalario.push(j.nome);
    else faixa = juntarFaixa(faixa, c);
    if (!temCbo(j.cbo)) semCbo.push(j.nome);
    const nome = j.categoria?.trim() || "Sem categoria";
    let cat = porCategoria.get(nome);
    if (!cat) porCategoria.set(nome, (cat = { categoria: nome, cargos: [], faixa: null, semSalario: 0 }));
    cat.cargos.push(j.nomeReduzido || j.nome);
    if (c === null) cat.semSalario += 1;
    else cat.faixa = juntarFaixa(cat.faixa, c);
  }
  const categorias = [...porCategoria.values()].sort(
    (a, b) =>
      Number(a.categoria === "Sem categoria") - Number(b.categoria === "Sem categoria") ||
      a.categoria.localeCompare(b.categoria, "pt-BR", { numeric: true }),
  );
  return { ativos: ativos.length, inativos, faixa, semCbo, semSalario, categorias };
}

export const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "R$ 1.700,00" (um valor só) ou "R$ 1.700,00 a R$ 1.978,00"; sem salário: "Sem salário". */
export const textoDaFaixa = (f: Faixa) =>
  !f ? "Sem salário" : f.menor === f.maior ? reais(f.menor) : reais(f.menor) + " a " + reais(f.maior);

/** Os primeiros nomes e "e mais N" (as linhas do resumo não crescem sem fim). */
export function algunsNomes(nomes: string[], quantos = 4) {
  if (nomes.length <= quantos) return nomes.join(", ");
  return nomes.slice(0, quantos).join(", ") + " e mais " + (nomes.length - quantos);
}

/** A coluna Vagas: "2 de 3" (ocupadas de previstas); sem posto, "—". Em âmbar quando falta gente ou passa do previsto. */
/** O id com que o posto do organograma guarda o cargo (o mesmo de jobsCurrent): "ref:N" no de referência, o id próprio no local. */
export const idDoCargo = (c: CargoDaLista) => (c.key.startsWith("ref:") ? c.key : c.j.id || c.key);

export function textoDasVagas(v: { previstas: number; ocupadas: number; faltam: number; acima: number } | undefined) {
  if (!v) return { texto: "—", alerta: false, dica: "Sem vaga em nenhum setor (DES - Organograma Multifuncional)" };
  // Falta e sobra contadas posto a posto (um posto com gente a mais não cobre a falta de outro).
  const dica =
    v.ocupadas +
    " de " +
    v.previstas +
    (v.previstas === 1 ? " vaga ocupada" : " vagas ocupadas") +
    (v.faltam ? " · falta " + v.faltam : "") +
    (v.acima ? " · " + v.acima + " acima" : "");
  return { texto: v.ocupadas + " de " + v.previstas, alerta: v.faltam > 0 || v.acima > 0, dica };
}
