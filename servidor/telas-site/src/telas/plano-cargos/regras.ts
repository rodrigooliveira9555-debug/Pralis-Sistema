import {
  lerCentavos,
  type CarreiraEnvio,
  type CarreiraLinha,
  type DegrauEnvio,
  type Progressao,
} from "@cicluz/shared/dp/plano-cargos-regras.ts";

// Regras só da tela do Plano de Cargos: o rascunho da janela da carreira (os valores ficam como texto até salvar) e a conversão
// para o que o servidor recebe. Dinheiro vira centavos inteiros (lerCentavos do shared); a validação de regra é a do servidor.

export type DegrauRascunho = {
  id: string;
  cargoId: string;
  faixaMinima: string;
  faixaMaxima: string;
  meses: string;
  treinamentos: string[];
  nota: string;
};
export type Rascunho = { nome: string; observacao: string; ativo: boolean; degraus: DegrauRascunho[] };

let seq = 0;
const novoId = () => "dg-" + (++seq).toString(36);
const reaisDe = (centavos: number | null) =>
  centavos === null
    ? ""
    : (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const textoDe = (n: number | null) => (n === null ? "" : String(n));

export const degrauVazio = (): DegrauRascunho => ({
  id: novoId(),
  cargoId: "",
  faixaMinima: "",
  faixaMaxima: "",
  meses: "",
  treinamentos: [],
  nota: "",
});

export function rascunhoDe(c: CarreiraLinha | null): Rascunho {
  if (!c) return { nome: "", observacao: "", ativo: true, degraus: [degrauVazio()] };
  return {
    nome: c.nome,
    observacao: c.observacao ?? "",
    ativo: c.ativo,
    degraus: c.degraus.map((d) => ({
      id: novoId(),
      cargoId: d.cargoId,
      faixaMinima: reaisDe(d.faixaMinimaCentavos),
      faixaMaxima: reaisDe(d.faixaMaximaCentavos),
      meses: textoDe(d.mesesMinimos),
      treinamentos: [...d.treinamentosExigidos],
      nota: textoDe(d.notaMinima),
    })),
  };
}

/** "12" → 12; vazio → null; outra coisa → undefined (erro). */
function inteiro(texto: string): number | null | undefined {
  const t = texto.trim();
  if (!t) return null;
  return /^\d{1,4}$/.test(t) ? Number(t) : undefined;
}

/** O corpo para o servidor, ou os erros de digitação (valor, meses, nota). A regra de negócio quem confere é o servidor. */
export function envioDe(r: Rascunho, versao: number | null): { corpo: CarreiraEnvio } | { erros: string[] } {
  const erros: string[] = [];
  const degraus: DegrauEnvio[] = r.degraus.map((d, i) => {
    const n = `${i + 1}º degrau`;
    const min = lerCentavos(d.faixaMinima);
    const max = lerCentavos(d.faixaMaxima);
    if (min === undefined) erros.push(`${n}: faixa mínima inválida (ex.: 2.000,00).`);
    if (max === undefined) erros.push(`${n}: faixa máxima inválida (ex.: 2.300,00).`);
    // A entrada não tem regra: o que estiver nos campos escondidos não vai.
    const entrada = i === 0;
    const meses = entrada ? null : inteiro(d.meses);
    const nota = entrada ? null : inteiro(d.nota);
    if (meses === undefined) erros.push(`${n}: meses no degrau anterior em número inteiro.`);
    if (nota === undefined) erros.push(`${n}: nota mínima em número inteiro de 0 a 100.`);
    return {
      cargoId: d.cargoId,
      faixaMinimaCentavos: min ?? null,
      faixaMaximaCentavos: max ?? null,
      mesesMinimos: meses ?? null,
      treinamentosExigidos: entrada ? [] : d.treinamentos,
      notaMinima: nota ?? null,
    };
  });
  if (erros.length) return { erros };
  return {
    corpo: { nome: r.nome.trim(), observacao: r.observacao.trim() || null, ativo: r.ativo, degraus, versao },
  };
}

/** Aptos primeiro (o servidor já manda nessa ordem); a busca casa nome, carreira e cargos. */
export function casaBusca(p: Progressao, busca: string): boolean {
  const alvo = busca.trim().toLocaleLowerCase("pt-BR");
  if (!alvo) return true;
  return [p.nome, p.carreiraNome, p.deCargoNome, p.paraCargoNome].some((t) =>
    t.toLocaleLowerCase("pt-BR").includes(alvo),
  );
}

export const textoDaFaixaFora = (f: "abaixo" | "acima" | null) =>
  f === "abaixo" ? "Salário abaixo da faixa" : f === "acima" ? "Salário acima da faixa" : "";
