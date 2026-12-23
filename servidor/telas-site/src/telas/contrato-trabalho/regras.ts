import {
  errosDaExperiencia,
  LIMITE_EXPERIENCIA_DIAS,
  prazosDaExperiencia,
  situacaoDaExperiencia,
} from "@cicluz/shared/dp/experiencia-regras.ts";
import { dataBR } from "../../site/formato.ts";
import type { ExperienciaSite } from "../../site/globais.ts";

// Contrato de Trabalho: o que o contrato precisa, o que falta e o plano da experiência. Nenhuma cláusula é escrita aqui; a versão só é
// registrada com o modelo oficial aprovado pela empresa, e gerado não significa assinado.

/** Informação reunida: nome, valor ("" = não há), cadastro de origem e se é obrigatória para gerar. */
export type Linha = [nome: string, valor: string, origem: string, obrigatoria: boolean];
export const faltando = (linhas: Linha[]) => linhas.filter((l) => l[3] && !l[1]).map((l) => l[0]);

export const cnpjComPontos = (cnpj: string | undefined) => {
  const d = String(cnpj || "").replace(/\D/g, "");
  return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : "";
};
export const horasEMinutos = (min: number | null | undefined) =>
  min == null ? "" : Math.floor(min / 60) + "h" + String(min % 60).padStart(2, "0");

export type Situacao = { texto: string; cor: string };
export function situacaoDoContrato(linhas: Linha[] | null, temModelo: boolean): Situacao {
  if (!linhas) return { texto: "Selecione o colaborador", cor: "" };
  if (faltando(linhas).length) return { texto: "Pendente de dados", cor: "p-red" };
  return temModelo ? { texto: "Pronto para gerar", cor: "p-green" } : { texto: "Pendente de modelo", cor: "p-yellow" };
}
/** A versão gerada, pela situação do registro dela em Documentos Colaboradores. */
export function situacaoDaVersao(estado: string | undefined, impressa: boolean): Situacao {
  if (estado === "done") return { texto: "Assinado e conferido", cor: "p-green" };
  if (estado === "review") return { texto: "Anexado, aguardando conferência", cor: "p-yellow" };
  return { texto: (impressa ? "Impresso" : "Gerado") + " · aguardando assinatura", cor: "p-yellow" };
}

/** A experiência da pessoa com as datas calculadas (também em window.CicluzContracts.experienceOf). */
export function resumoDaExperiencia(e: ExperienciaSite | undefined, hoje: string, aviso: number) {
  if (!e) return { status: "Lançar experiência" };
  const s = situacaoDaExperiencia(
    { inicio: e.start, primeiraEtapaDias: e.stage1Days, prorrogacaoDias: e.stage2Days },
    hoje,
    aviso,
  );
  return {
    d1: e.stage1Days,
    d2: e.stage2Days,
    adm: e.start,
    end1: s.fimPrimeira,
    end2: s.fimProrrogacao,
    last: s.fim,
    left: s.faltam,
    total: s.totalDias,
    prorStart: s.inicioProrrogacao,
    stage: s.etapa === "primeira" ? 1 : s.etapa === "prorrogacao" ? 2 : null,
    etapa: s.etapa,
    aviso: s.aviso,
    status: s.texto,
  };
}

/** Duração de referência: "60" e "90" conferem a soma das etapas; "custom" deixa livre; "" ainda não escolheu. */
export type Duracao = "" | "60" | "90" | "custom";
export const duracaoDe = (e: ExperienciaSite | undefined): Duracao => {
  if (!e?.stage1Days) return "";
  const soma = String(e.stage1Days + (e.stage2Days || 0));
  return soma === "60" || soma === "90" ? soma : "custom";
};
/** Com a duração escolhida, a prorrogação é o que falta para chegar nela; null: não mexe. */
export function prorrogacaoPara(duracao: Duracao, primeira: string): string | null {
  if (!duracao || duracao === "custom") return null;
  const a = Number(primeira);
  return a >= 1 && a <= Number(duracao) ? String(Number(duracao) - a) : null;
}
export type Plano = { inicio: string; primeira: number; prorrogacao: number };
/** Confere os dias digitados: o que impede gravar, ou o plano. */
export function planejar(c: {
  pessoa: boolean;
  inicio: string;
  duracao: Duracao;
  primeira: string;
  prorrogacao: string;
}): { erro: string } | { plano: Plano } {
  if (!c.pessoa) return { erro: "Selecione o colaborador." };
  if (!c.inicio) return { erro: "Informe a Data de início do contrato (a admissão): a experiência começa nela." };
  const primeira = c.primeira === "" ? NaN : Number(c.primeira);
  const prorrogacao = c.prorrogacao === "" ? 0 : Number(c.prorrogacao);
  const erros = errosDaExperiencia({ primeiraEtapaDias: primeira, prorrogacaoDias: prorrogacao });
  if (erros.length) return { erro: erros.join(" ") };
  if (c.duracao && c.duracao !== "custom" && primeira + prorrogacao !== Number(c.duracao))
    return {
      erro: `A soma das etapas (${primeira + prorrogacao} dias) é diferente da duração escolhida (${c.duracao} dias). Ajuste as etapas ou escolha "Outra duração".`,
    };
  return { plano: { inicio: c.inicio, primeira, prorrogacao } };
}
export function textoDoPlano(p: Plano) {
  const z = prazosDaExperiencia({ inicio: p.inicio, primeiraEtapaDias: p.primeira, prorrogacaoDias: p.prorrogacao });
  const prorrogacao = z.fimProrrogacao
    ? ` Prorrogação: ${p.prorrogacao} dia(s), de ${dataBR(z.inicioProrrogacao)} a ${dataBR(z.fimProrrogacao)}.`
    : " Sem prorrogação.";
  return (
    `Início (admissão): ${dataBR(p.inicio)}. 1ª etapa: ${p.primeira} dia(s), de ${dataBR(p.inicio)} a ${dataBR(z.fimPrimeira)}.` +
    prorrogacao +
    ` Total: ${z.totalDias} dia(s) de ${LIMITE_EXPERIENCIA_DIAS}.`
  );
}

/** A ficha que sai na impressora (três colunas: informação, valor e origem). */
export function paginaDeImpressao(titulo: string, linhas: (string | undefined)[][], rodape: string) {
  const esc = (x: string | undefined) =>
    String(x || "—").replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m]!);
  const celula = (x: string | undefined, estilo = "") =>
    `<td style="border:1px solid #ccc;padding:4px${estilo}">${esc(x)}</td>`;
  const corpo = linhas
    .map(
      ([nome, valor, origem]) =>
        `<tr><th style="text-align:left;border:1px solid #ccc;padding:4px;width:30%">${esc(nome)}</th>` +
        `${celula(valor)}${celula(origem, ";color:#666")}</tr>`,
    )
    .join("");
  return (
    `<!doctype html><meta charset="utf-8"><title>${esc(titulo)}</title><body style="font:13px Arial;margin:28px">` +
    `<h2>${esc(titulo)}</h2><table style="border-collapse:collapse;width:100%">${corpo}</table>` +
    `<p style="margin-top:16px">${esc(rodape)}</p></body>`
  );
}
