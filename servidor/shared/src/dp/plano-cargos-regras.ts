// Plano de cargos com faixas e progressão (DP item 3.8; conversa de 03/12, L275; opção A aprovada pelo Marco em 10/12/2026).
// Cada degrau é um cargo do cadastro de sempre; o salário de cada um vem da Atualização Salários (cicluz-salarios-vigencias-v1).
// Aqui só regras puras: conferir o que a tela manda, dizer se o salário do cargo está fora da faixa de referência e se uma pessoa
// cumpre a regra para subir. NADA aqui grava ou calcula salário: a faixa só avisa e a progressão só sugere. Dinheiro em centavos
// inteiros. Sem zod: a tela importa daqui (o esquema do servidor fica em plano-cargos.ts).

export const NOME_MIN = 2;
export const NOME_MAX = 80;
export const OBSERVACAO_MAX = 500;
export const DEGRAUS_MAX = 10;
export const MESES_MAX = 600;
export const TREINAMENTOS_MAX = 30;
/** R$ 1.000.000,00: teto só para recusar valor digitado errado (o banco guarda inteiro de 32 bits). */
export const CENTAVOS_MAX = 100_000_000;

export type DegrauEnvio = {
  /** Id fixo do cargo (UUID do cadastrado ou "ref:N"), o mesmo do posto. */
  cargoId: string;
  faixaMinimaCentavos: number | null;
  faixaMaximaCentavos: number | null;
  /** Regra para CHEGAR a este degrau (do 2º em diante). */
  mesesMinimos: number | null;
  treinamentosExigidos: string[];
  notaMinima: number | null;
};
export type CarreiraEnvio = {
  nome: string;
  observacao: string | null;
  ativo: boolean;
  degraus: DegrauEnvio[];
  /** null ao criar; ao alterar, a versão que a tela leu (outro aparelho mudou antes: 409). */
  versao: number | null;
};

/** Cargo ativo do cadastro, com o salário vigente hoje (só leitura; null = sem salário na Atualização Salários). */
export type CargoDoPlano = { id: string; nome: string; salarioCentavos: number | null; salarioDesde: string | null };
export type Faixa = "abaixo" | "acima" | null;
export type DegrauLinha = DegrauEnvio & {
  ordem: number;
  cargoNome: string;
  salarioCentavos: number | null;
  salarioDesde: string | null;
  foraDaFaixa: Faixa;
  /** Quantas pessoas ativas estão hoje num posto deste cargo. */
  pessoas: number;
};
export type CarreiraLinha = {
  id: string;
  nome: string;
  observacao: string | null;
  ativo: boolean;
  versao: number;
  atualizadoEm: string;
  degraus: DegrauLinha[];
};
/** Uma pessoa que está num degrau que não é o último: o que falta para o próximo (vazio = apta). Só sugestão. */
export type Progressao = {
  colaboradorId: string;
  nome: string;
  carreiraId: string;
  carreiraNome: string;
  deCargoNome: string;
  paraOrdem: number;
  paraCargoNome: string;
  desde: string;
  meses: number;
  faltam: string[];
  /** Aviso de vaga (pergunta 10: só avisa, não bloqueia). */
  avisoVaga: string | null;
};
export type PlanoResposta = {
  carreiras: CarreiraLinha[];
  cargos: CargoDoPlano[];
  treinamentos: { id: string; titulo: string }[];
  progressao: Progressao[];
  hoje: string;
  /** Quem vê o plano também o edita (cargos e salários do DP); trocar o posto é do cadastro de pessoas. */
  podeTrocarPosto: boolean;
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const inteiroEntre = (n: number | null, min: number, max: number) => n === null || (Number.isInteger(n) && n >= min && n <= max);
const ordinal = (i: number) => `${i + 1}º degrau`;
const comparavel = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const dataBr = (iso: string) => iso.split("-").reverse().join("/");
export const regraVazia = (d: Pick<DegrauEnvio, "mesesMinimos" | "treinamentosExigidos" | "notaMinima">) =>
  d.mesesMinimos === null && !d.treinamentosExigidos.length && d.notaMinima === null;

export type ContextoCarreira = {
  /** Cargos ativos do cadastro (id → nome). */
  cargos: ReadonlyMap<string, string>;
  /** Treinamentos ativos (id). */
  treinamentos: ReadonlySet<string>;
  /** Cargo → nome da OUTRA carreira ativa em que ele já está. */
  emOutraCarreira: ReadonlyMap<string, string>;
  /** Nomes das outras carreiras ativas (para recusar nome repetido com mensagem clara). */
  outrosNomes: readonly string[];
};

/** O que o servidor recusa, na ordem em que a tela mostra. Carreira desativada só confere o formato (o histórico fica como está). */
export function errosDaCarreira(c: CarreiraEnvio, ctx: ContextoCarreira): string[] {
  const erros: string[] = [];
  const nome = c.nome.trim();
  if (nome.length < NOME_MIN || nome.length > NOME_MAX) erros.push(`Informe o nome da carreira (${NOME_MIN} a ${NOME_MAX} caracteres).`);
  else if (c.ativo && ctx.outrosNomes.some((n) => comparavel(n) === comparavel(nome))) erros.push("Já existe uma carreira ativa com este nome.");
  if ((c.observacao ?? "").length > OBSERVACAO_MAX) erros.push(`Observação com no máximo ${OBSERVACAO_MAX} caracteres.`);
  if (!c.degraus.length) erros.push("Inclua ao menos um degrau.");
  if (c.degraus.length > DEGRAUS_MAX) erros.push(`No máximo ${DEGRAUS_MAX} degraus.`);
  const vistos = new Set<string>();
  c.degraus.forEach((d, i) => {
    const n = ordinal(i);
    if (!d.cargoId) erros.push(`${n}: escolha o cargo.`);
    else if (vistos.has(d.cargoId)) erros.push(`${n}: o cargo já está em outro degrau desta carreira.`);
    else if (c.ativo && !ctx.cargos.has(d.cargoId)) erros.push(`${n}: o cargo não está ativo no cadastro de cargos.`);
    else if (c.ativo && ctx.emOutraCarreira.has(d.cargoId))
      erros.push(`${n}: ${ctx.cargos.get(d.cargoId)} já está na carreira ${ctx.emOutraCarreira.get(d.cargoId)}.`);
    vistos.add(d.cargoId);
    const min = d.faixaMinimaCentavos;
    const max = d.faixaMaximaCentavos;
    if (!inteiroEntre(min, 1, CENTAVOS_MAX) || !inteiroEntre(max, 1, CENTAVOS_MAX)) erros.push(`${n}: valor da faixa inválido.`);
    else if (min !== null && max !== null && max < min) erros.push(`${n}: o máximo da faixa é menor que o mínimo.`);
    if (i === 0) {
      if (!regraVazia(d)) erros.push("O 1º degrau é a entrada da carreira: não tem regra para subir.");
      return;
    }
    if (!inteiroEntre(d.mesesMinimos, 0, MESES_MAX)) erros.push(`${n}: meses no degrau de 0 a ${MESES_MAX}.`);
    if (!inteiroEntre(d.notaMinima, 0, 100)) erros.push(`${n}: nota mínima de 0 a 100.`);
    if (d.notaMinima !== null && !d.treinamentosExigidos.length) erros.push(`${n}: a nota mínima só vale com treinamento exigido.`);
    if (d.treinamentosExigidos.length > TREINAMENTOS_MAX) erros.push(`${n}: no máximo ${TREINAMENTOS_MAX} treinamentos.`);
    if (new Set(d.treinamentosExigidos).size !== d.treinamentosExigidos.length) erros.push(`${n}: treinamento repetido.`);
    else if (c.ativo && d.treinamentosExigidos.some((t) => !ctx.treinamentos.has(t)))
      erros.push(`${n}: um dos treinamentos exigidos não está ativo na Capacitação.`);
  });
  return erros;
}

/** Salário do cargo fora da faixa de referência do degrau (só aviso). Sem salário ou sem faixa: nada a dizer. */
export function foraDaFaixa(salario: number | null, min: number | null, max: number | null): Faixa {
  if (salario === null) return null;
  if (min !== null && salario < min) return "abaixo";
  if (max !== null && salario > max) return "acima";
  return null;
}

const partes = (iso: string) => iso.split("-").map(Number) as [number, number, number];
const ultimoDia = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/** Meses completos de `desde` até `hoje`. O mês vence no mesmo dia do mês seguinte, ou no último dia quando ele não existe
 *  (31/01 → 28/02; 29/02/2024 → 28/02/2025 faz 12). Data inválida ou hoje antes de desde: 0. */
export function mesesCompletos(desde: string, hoje: string): number {
  if (!DATA.test(desde) || !DATA.test(hoje) || hoje < desde) return 0;
  const [a1, m1, d1] = partes(desde);
  const [a2, m2, d2] = partes(hoje);
  const meses = (a2 - a1) * 12 + (m2 - m1);
  // No mês de hoje, o "aniversário" é o dia de desde, ou o último dia do mês se ele for menor.
  const aniversario = Math.min(d1, ultimoDia(a2, m2));
  return d2 >= aniversario ? meses : meses - 1;
}

const diaAnterior = (iso: string) => {
  const [a, m, d] = partes(iso);
  return new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);
};

export type PostoDaPessoa = { cargoId: string | null; inicio: string; fim: string | null };

/** Desde quando a pessoa está no cargo do posto aberto, somando os postos seguidos do mesmo cargo (troca de loja no mesmo
 *  cargo não zera; pergunta 7). Sem posto aberto: null. A troca de posto encerra o anterior no dia antes do novo. */
export function desdeNoCargo(historico: readonly PostoDaPessoa[]): { cargoId: string; desde: string } | null {
  const ordem = [...historico].sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0));
  const aberto = ordem.at(-1);
  if (!aberto || aberto.fim !== null || !aberto.cargoId) return null;
  let desde = aberto.inicio;
  for (let i = ordem.length - 2; i >= 0; i--) {
    const p = ordem[i]!;
    if (p.cargoId !== aberto.cargoId || p.fim === null || p.fim < diaAnterior(desde)) break;
    desde = p.inicio < desde ? p.inicio : desde;
  }
  return { cargoId: aberto.cargoId, desde };
}

/** O que falta para chegar ao degrau (vazio = apta). Regra vazia não sugere ninguém: nada é inventado. */
export function faltamParaSubir(o: {
  regra: Pick<DegrauEnvio, "mesesMinimos" | "treinamentosExigidos" | "notaMinima">;
  desde: string;
  hoje: string;
  /** Treinamento → a maior nota da pessoa nele. */
  notas: ReadonlyMap<string, number>;
  titulos: ReadonlyMap<string, string>;
}): string[] {
  const { regra } = o;
  if (regraVazia(regra)) return ["O próximo degrau ainda não tem regra para subir."];
  const faltam: string[] = [];
  const meses = mesesCompletos(o.desde, o.hoje);
  if (regra.mesesMinimos !== null && meses < regra.mesesMinimos) {
    const resta = regra.mesesMinimos - meses;
    faltam.push(`Falta${resta === 1 ? "" : "m"} ${resta} ${resta === 1 ? "mês" : "meses"} no degrau (desde ${dataBr(o.desde)}).`);
  }
  for (const id of regra.treinamentosExigidos) {
    const titulo = o.titulos.get(id) ?? "treinamento desativado";
    const nota = o.notas.get(id);
    if (nota === undefined) faltam.push(`Falta o treinamento “${titulo}”.`);
    else if (regra.notaMinima !== null && nota < regra.notaMinima)
      faltam.push(`“${titulo}”: nota ${nota}, precisa de ${regra.notaMinima}.`);
  }
  return faltam;
}

/** "1.759,74" → 175974. Vazio → null (campo opcional). Até 2 casas; zero ou negativo é inválido (undefined). */
export function lerCentavos(texto: string): number | null | undefined {
  const bruto = texto.trim().replace(/\s|R\$/g, "");
  if (!bruto) return null;
  const normal = bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return undefined;
  const [inteiro, fracao = ""] = normal.split(".");
  // Só inteiros: "2300,1" vira 230010 sem passar por número com vírgula.
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  return centavos > 0 && centavos <= CENTAVOS_MAX ? centavos : undefined;
}

/** O salário como o banco devolve a coluna numeric(14,4) ("1759.7400") → 175974 centavos, só com inteiros (meio para cima na 3ª
 *  casa, como o Math.round(valor * 100) de salarioVigente). Formato estranho: null (a tela mostra "sem salário"). */
export function centavosDoBanco(texto: string): number | null {
  const m = /^(\d+)(?:\.(\d{1,4}))?$/.exec(texto.trim());
  if (!m) return null;
  const fracao = (m[2] ?? "").padEnd(4, "0");
  const centavos = Number(m[1]) * 100 + Number(fracao.slice(0, 2)) + (Number(fracao.slice(2)) >= 50 ? 1 : 0);
  return Number.isSafeInteger(centavos) && centavos > 0 ? centavos : null;
}

export const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function textoDaFaixa(min: number | null, max: number | null): string {
  if (min === null && max === null) return "Sem faixa";
  if (min !== null && max !== null) return `${reais(min)} a ${reais(max)}`;
  return min !== null ? `A partir de ${reais(min)}` : `Até ${reais(max!)}`;
}

export function textoDaRegra(d: Pick<DegrauEnvio, "mesesMinimos" | "treinamentosExigidos" | "notaMinima">, ordem: number): string {
  if (ordem === 1) return "Entrada";
  if (regraVazia(d)) return "Sem regra";
  const partesRegra: string[] = [];
  if (d.mesesMinimos !== null) partesRegra.push(`${d.mesesMinimos} ${d.mesesMinimos === 1 ? "mês" : "meses"} no degrau anterior`);
  const n = d.treinamentosExigidos.length;
  if (n) partesRegra.push(`${n} treinamento${n === 1 ? "" : "s"}` + (d.notaMinima !== null ? ` (nota ${d.notaMinima}+)` : ""));
  return partesRegra.join(" · ");
}
