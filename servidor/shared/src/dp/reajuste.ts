// DES - Atualização Salários Dissídio Coletivo (DP bloco 03c): regras puras do reajuste coletivo.
// Fonte única dos salários: o documento "cicluz-salarios-vigencias-v1" (lista de atualizações, cada uma com início e os
// valores por cargo), o mesmo que o site lê para o salário vigente e que a projeção "salarios" leva às tabelas.
// Decisões do Marco (03/12/2026): uma atualização gravada nunca muda; data repetida é recusada; data no passado é aceita
// com aviso (dissídio retroativo); percentual opcional com arredondamento em centavos, meio para cima; salário menor que
// o vigente na data é bloqueado (CF art. 7º, VI).

export const CHAVE_SALARIOS = "cicluz-salarios-vigencias-v1";

export type ValorSalarial = { key: string; nome: string; valor: number };
export type AtualizacaoSalarial = { start: string; note?: string; values: ValorSalarial[] };
export type SalarioVigente = { inicio: string; centavos: number };

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export const dataBr = (iso: string) => iso.split("-").reverse().join("/");

export function reaisDe(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// O documento como está no servidor (texto JSON). Item fora do formato fica de fora da conta, como no site.
export function lerHistorico(valor: string | null | undefined): AtualizacaoSalarial[] {
  if (!valor) return [];
  let dados: unknown;
  try {
    dados = JSON.parse(valor);
  } catch {
    return [];
  }
  if (!Array.isArray(dados)) return [];
  return dados.flatMap((bruto) => {
    const item = bruto as Partial<AtualizacaoSalarial>;
    if (!item || typeof item.start !== "string" || !Array.isArray(item.values)) return [];
    return [item as AtualizacaoSalarial];
  });
}

// Mesma regra de salaryAsOf() do site: a atualização mais recente com início ≤ data em que a chave E o nome do cargo
// batem; empate de data, vale a última lançada.
export function salarioVigente(
  historico: AtualizacaoSalarial[],
  chave: string,
  nome: string,
  data: string
): SalarioVigente | null {
  let escolhido: SalarioVigente | null = null;
  for (const item of historico) {
    if (!item.start || item.start > data) continue;
    const achado = item.values.find((v) => v.key === chave && v.nome === nome);
    if (achado && Number.isFinite(achado.valor) && (!escolhido || item.start >= escolhido.inicio))
      escolhido = { inicio: item.start, centavos: Math.round(achado.valor * 100) };
  }
  return escolhido;
}

// "1.759,74", "1759,74", "1759.74" ou "R$ 1.759,74" → 175974 centavos. Até 2 casas; zero ou negativo não vale.
export function lerReais(texto: string): number | null {
  const bruto = texto.trim().replace(/\s|R\$/g, "");
  if (!bruto) return null;
  const normal = bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  const centavos = Math.round(Number(normal) * 100);
  return centavos > 0 ? centavos : null;
}

// "5,5" → 550 centésimos de ponto percentual. De 0,01% a 100%.
export function lerPercentual(texto: string): number | null {
  const bruto = texto.trim().replace("%", "").trim();
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(bruto);
  if (!m) return null;
  const centesimos = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return centesimos > 0 && centesimos <= 10000 ? centesimos : null;
}

// Salário × (1 + percentual), em centavos, arredondado meio para cima. Conta só com inteiros (sem erro de vírgula
// flutuante): 166800 × 10550 / 10000 = 175974.
export function aplicarPercentual(centavos: number, centesimosDePonto: number): number {
  return Math.floor((centavos * (10000 + centesimosDePonto) + 5000) / 10000);
}

export function formatarCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Avisos da data de início (não impedem gravar): retroativa e atualização posterior que continua valendo.
export function avisosDaData(inicio: string, hoje: string, historico: AtualizacaoSalarial[]): string[] {
  if (!DATA.test(inicio)) return [];
  const avisos: string[] = [];
  if (inicio < hoje) avisos.push(`Retroativa: começa em ${dataBr(inicio)}, antes de hoje. Confira a folha dos meses desde essa data.`);
  const depois = historico
    .filter((h) => h.start > inicio)
    .map((h) => h.start)
    .sort();
  if (depois.length)
    avisos.push(`Já existe atualização a partir de ${dataBr(depois[0]!)}: ela continua valendo da data dela em diante.`);
  return avisos;
}

export type LinhaReajuste ={ chave: string; nome: string; texto: string };

export type ResultadoReajuste =
  | { ok: true; atualizacao: AtualizacaoSalarial; avisos: string[] }
  | { ok: false; erro: string | null; errosPorCargo: Record<string, string>; avisos: string[] };

export function validarReajuste(entrada: {
  inicio: string;
  hoje: string;
  observacao: string;
  historico: AtualizacaoSalarial[];
  linhas: LinhaReajuste[];
}): ResultadoReajuste {
  const { inicio, hoje, historico } = entrada;
  const avisos: string[] = [];
  const falha = (erro: string | null, errosPorCargo: Record<string, string> = {}): ResultadoReajuste => ({
    ok: false,
    erro,
    errosPorCargo,
    avisos
  });

  if (!DATA.test(inicio)) return falha("Informe o início da vigência.");
  if (historico.some((h) => h.start === inicio))
    return falha(`Já existe uma atualização com início em ${dataBr(inicio)}. O que já foi gravado não muda: escolha outra data.`);
  avisos.push(...avisosDaData(inicio, hoje, historico));

  const preenchidas = entrada.linhas.filter((l) => l.texto.trim());
  if (!preenchidas.length) return falha("Preencha o novo salário de pelo menos um cargo.");

  const errosPorCargo: Record<string, string> = {};
  const values: ValorSalarial[] = [];
  for (const linha of preenchidas) {
    const centavos = lerReais(linha.texto);
    if (centavos === null) {
      errosPorCargo[linha.chave] = "Valor inválido: use reais e centavos (ex.: 1.759,74).";
      continue;
    }
    const vigente = salarioVigente(historico, linha.chave, linha.nome, inicio);
    if (vigente && centavos < vigente.centavos) {
      errosPorCargo[linha.chave] =
        `Menor que o salário de ${dataBr(vigente.inicio)} (${reaisDe(vigente.centavos)}). ` +
        "Redução de salário não é permitida (CF art. 7º, VI).";
      continue;
    }
    values.push({ key: linha.chave, nome: linha.nome, valor: centavos / 100 });
  }
  if (Object.keys(errosPorCargo).length) {
    const n = Object.keys(errosPorCargo).length;
    return falha(n === 1 ? "Confira o cargo marcado." : `Confira os ${n} cargos marcados.`, errosPorCargo);
  }
  return { ok: true, atualizacao: { start: inicio, note: entrada.observacao.trim(), values }, avisos };
}
