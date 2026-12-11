import {
  aplicarPercentual,
  formatarCentavos,
  lerReais,
  reaisDe,
  salarioVigente,
  type AtualizacaoSalarial,
} from "@cicluz/shared/dp/reajuste.ts";

// DES - Atualização Salários Dissídio Coletivo, o que a tela mostra em volta dos campos (10/12/2026, pedido do Marco: telas do DP
// mais ricas). Só leitura e prévia: quem grava continua sendo o "Salvar atualização" do site, com validarReajuste. O percentual é o
// aplicarPercentual já decidido (Marco, 03/12/2026: arredondamento em centavos, meio para cima); aqui ele só PREENCHE os campos.

export type CargoDaTela = { chave: string; nome: string; valorTexto: string };

/** O salário de hoje do cargo na data: o vigente pela Atualização Salários; sem nenhum, o valor de referência do cadastro. */
export function salarioBase(historico: AtualizacaoSalarial[], c: CargoDaTela, data: string): number | null {
  return salarioVigente(historico, c.chave, c.nome, data)?.centavos ?? lerReais(c.valorTexto);
}

export function resumoDoReajuste(historico: AtualizacaoSalarial[], cargos: CargoDaTela[], hoje: string) {
  const ordenado = [...historico].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const passadas = ordenado.filter((h) => h.start <= hoje);
  const futuras = ordenado.filter((h) => h.start > hoje);
  const semSalario = cargos.filter((c) => salarioBase(historico, c, hoje) === null).map((c) => c.nome);
  const comAtualizacao = new Set(historico.flatMap((h) => h.values.map((v) => v.key + "\u0000" + v.nome)));
  const nuncaAtualizados = cargos.filter((c) => !comAtualizacao.has(c.chave + "\u0000" + c.nome)).map((c) => c.nome);
  return {
    total: historico.length,
    ultima: passadas.at(-1) ?? null,
    proxima: futuras[0] ?? null,
    semSalario,
    nuncaAtualizados,
  };
}

export type LinhaDaPrevia = {
  chave: string;
  nome: string;
  de: number | null;
  /** O "de" é o valor de referência do cadastro (o cargo ainda não tem atualização vigente na data). */
  doCadastro: boolean;
  para: number;
  diferenca: number | null;
  percentual: string;
  /** Menor que o vigente da Atualização Salários: o Salvar recusa (a mesma conta de validarReajuste). */
  reducao: boolean;
  /** Menor só que o valor do cadastro: o Salvar NÃO bloqueia (ele compara só com o histórico); a prévia só avisa. */
  abaixoDoCadastro: boolean;
};

/** "+5,5%" com uma casa (só para mostrar; o que vale é o valor em reais digitado). */
export function percentualTexto(de: number, para: number) {
  const p = ((para - de) / de) * 100;
  const t = Math.abs(p).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (p > 0 ? "+" : p < 0 ? "−" : "") + t + "%";
}

/** A prévia do que está digitado: de quanto para quanto e a diferença. Redução é só contra o vigente do histórico, como no Salvar;
 * abaixo do valor do cadastro é aviso à parte, porque o Salvar não recusa. Valor ilegível fica fora. */
export function previa(
  historico: AtualizacaoSalarial[],
  cargos: CargoDaTela[],
  digitados: Record<string, string>,
  data: string,
): LinhaDaPrevia[] {
  return cargos.flatMap((c) => {
    const texto = (digitados[c.chave] || "").trim();
    if (!texto) return [];
    const para = lerReais(texto);
    if (para === null) return [];
    const vigente = salarioVigente(historico, c.chave, c.nome, data)?.centavos ?? null;
    const de = vigente ?? lerReais(c.valorTexto);
    return [
      {
        chave: c.chave,
        nome: c.nome,
        de,
        doCadastro: vigente === null && de !== null,
        para,
        diferenca: de === null ? null : para - de,
        percentual: de ? percentualTexto(de, para) : "",
        reducao: vigente !== null && para < vigente,
        abaixoDoCadastro: vigente === null && de !== null && para < de,
      },
    ];
  });
}

/** O texto de cada campo com o percentual sobre o salário base (aplicarPercentual, arredondado em centavos). Sem base, fica vazio. */
export function preencherComPercentual(
  historico: AtualizacaoSalarial[],
  cargos: CargoDaTela[],
  centesimosDePonto: number,
  data: string,
): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const c of cargos) {
    const base = salarioBase(historico, c, data);
    if (base !== null) saida[c.chave] = formatarCentavos(aplicarPercentual(base, centesimosDePonto));
  }
  return saida;
}

export const reais = reaisDe;

export function algunsNomes(nomes: string[], quantos = 4) {
  return nomes.length <= quantos
    ? nomes.join(", ")
    : nomes.slice(0, quantos).join(", ") + " e mais " + (nomes.length - quantos);
}
