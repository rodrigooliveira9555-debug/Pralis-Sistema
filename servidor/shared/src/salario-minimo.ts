// Configurações › Diversos › Salário Mínimo Vigente (18/11/2026, pedido e aprovação do Rodrigo; migração para React, 22/12/2026).
// O valor é digitado na tela, com a data de início de cada valor: o sistema não busca o número em lugar nenhum. Vigente = o de início mais
// recente que não seja depois de hoje. Serve ao contrato com "Referência do salário mínimo" (percentual ↔ valor). Contrato já gravado não é
// recalculado sozinho. Ano de referência e fim previsto (19/11/2026): passado o fim sem um valor mais novo, o sistema avisa, e o valor
// anterior continua valendo até lá.
//
// Fonte única das regras: a tela nova, o servidor e o site antigo (cópia gerada em dist/acessos/salario-minimo-dominio.js, que o contrato
// do site antigo usa) leem daqui. Eram as funções de dist/compras/dominio.js, com as mesmas mensagens. Sem zod aqui: a cópia gerada não
// leva o zod junto (o que a tela manda fica em salario-minimo-envio.ts).

/** Um valor cadastrado, no formato de sempre do documento do Compras (cicluz-compras-v1 › salariosMinimos). */
export type SalarioMinimo = {
  id: string;
  valorCentavos: number;
  inicio: string;
  fim?: string;
  ano?: number | null;
  criadoEm?: string;
  atualizadoEm?: string;
};

export type SituacaoSalario = "Vigente" | "Futuro" | "Anterior";

/** O que a API devolve para a tela. */
export type SalarioMinimoResposta = {
  hoje: string;
  itens: (SalarioMinimo & { situacao: SituacaoSalario })[];
  vigente: SalarioMinimo | null;
  alerta: string;
  podeEditar: boolean;
};

export const dataIsoValida = (v: unknown): v is string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof v === "string" ? v : "");
  if (!m) return false;
  const d = new Date(+m[1]!, +m[2]! - 1, +m[3]!);
  return d.getFullYear() === +m[1]! && d.getMonth() === +m[2]! - 1 && d.getDate() === +m[3]!;
};

/** O dia de hoje no fuso do negócio (America/Sao_Paulo), em AAAA-MM-DD: o servidor pode estar noutro fuso. */
export function hojeNoNegocio(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** O que impede salvar um valor do salário mínimo, ou ''. */
export function validar(item: Partial<SalarioMinimo> | null | undefined, lista: readonly SalarioMinimo[] | null | undefined): string {
  if (!item || !(Number.isInteger(item.valorCentavos) && (item.valorCentavos as number) > 0)) return "Informe o valor do salário mínimo.";
  if (!dataIsoValida(item.inicio)) return "Informe a data de início da vigência: use DD/MM/AA.";
  const outros = (lista || []).filter((x) => x.id !== item.id);
  if (outros.some((x) => x.inicio === item.inicio)) return "Já existe um valor com esta data de início.";
  // O ano é obrigatório no cadastro (a tela exige); aqui só é conferido quando vem preenchido, para o cadastro antigo (sem ano) continuar
  // abrindo e salvando.
  if (item.ano != null) {
    if (!(Number.isInteger(item.ano) && item.ano >= 2000 && item.ano <= 2100)) return "Informe o ano de referência com quatro números.";
    if (outros.some((x) => x.ano === item.ano)) return "Já existe um valor para o ano de " + item.ano + ".";
  }
  if (item.fim) {
    if (!dataIsoValida(item.fim)) return "Confira a data de fim da vigência: use DD/MM/AA.";
    if (item.fim < item.inicio) return "O fim da vigência não pode ser antes do início.";
  }
  return "";
}

/** O valor em vigor na data hojeIso ('AAAA-MM-DD'), ou null quando nenhum começou ainda. */
export function vigente<T extends SalarioMinimo>(lista: readonly T[] | null | undefined, hojeIso: string): T | null {
  const validos = (lista || []).filter(
    (x) => x && Number.isInteger(x.valorCentavos) && x.valorCentavos > 0 && dataIsoValida(x.inicio) && x.inicio <= hojeIso
  );
  return [...validos].sort((a, b) => (a.inicio < b.inicio ? 1 : -1))[0] || null;
}

/**
 * O fim da vigência é uma data prevista: quando ela passa e ainda não há um valor mais novo cadastrado, o sistema avisa que falta incluir
 * o novo. O valor antigo CONTINUA sendo o vigente até o novo ser cadastrado: o alerta não muda nenhum cálculo. '' quando está em dia.
 */
export function alerta(lista: readonly SalarioMinimo[] | null | undefined, hojeIso: string): string {
  const v = vigente(lista, hojeIso);
  if (!v || !dataIsoValida(v.fim) || v.fim >= hojeIso) return "";
  return (
    "A vigência do salário mínimo" +
    (v.ano ? " de " + v.ano : "") +
    " terminou em " +
    v.fim.slice(8, 10) +
    "/" +
    v.fim.slice(5, 7) +
    "/" +
    v.fim.slice(0, 4) +
    ". Cadastre o novo valor: até lá, o sistema continua usando o anterior."
  );
}

/** Vigente, Futuro (começa depois de hoje) ou Anterior. */
export function situacao(item: SalarioMinimo, vig: SalarioMinimo | null, hojeIso: string): SituacaoSalario {
  return vig && vig.id === item.id ? "Vigente" : item.inicio > hojeIso ? "Futuro" : "Anterior";
}

/** Do mais novo para o mais antigo (pelo início). */
export const ordenados = <T extends SalarioMinimo>(lista: readonly T[]): T[] => [...lista].sort((a, b) => (a.inicio < b.inicio ? 1 : -1));

/** Percentual do salário mínimo → valor em centavos (arredondado ao centavo), ou null quando não dá para calcular. */
export function valorDoPercentual(salarioCentavos: unknown, percentual: unknown): number | null {
  if (!(Number.isInteger(salarioCentavos) && (salarioCentavos as number) > 0) || !(typeof percentual === "number" && percentual > 0))
    return null;
  return Math.round(((salarioCentavos as number) * percentual) / 100);
}

/** Valor em centavos → percentual do salário mínimo (duas casas), ou null quando não dá para calcular. */
export function percentualDoValor(valorCentavos: unknown, salarioCentavos: unknown): number | null {
  if (!(Number.isInteger(salarioCentavos) && (salarioCentavos as number) > 0) || !(Number.isInteger(valorCentavos) && (valorCentavos as number) > 0))
    return null;
  return Math.round(((valorCentavos as number) / (salarioCentavos as number)) * 10000) / 100;
}

/** "1 valor cadastrado" / "3 valores cadastrados". */
export const contador = (n: number) => n + (n === 1 ? " valor cadastrado" : " valores cadastrados");

/** Os itens do documento, só os que têm forma de valor (o resto do documento não entra). */
export function daLista(bruto: unknown): SalarioMinimo[] {
  if (!Array.isArray(bruto)) return [];
  return bruto.filter(
    (x): x is SalarioMinimo => !!x && typeof x === "object" && typeof (x as SalarioMinimo).id === "string" && typeof (x as SalarioMinimo).inicio === "string"
  );
}

/** A resposta da API a partir da lista do documento. */
export function resposta(bruto: unknown, hojeIso: string, podeEditar: boolean): SalarioMinimoResposta {
  const lista = daLista(bruto);
  const vig = vigente(lista, hojeIso);
  return {
    hoje: hojeIso,
    itens: ordenados(lista).map((x) => ({ ...x, situacao: situacao(x, vig, hojeIso) })),
    vigente: vig,
    alerta: alerta(lista, hojeIso),
    podeEditar
  };
}
