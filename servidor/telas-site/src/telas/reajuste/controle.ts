import { flushSync } from "react-dom";
import {
  CHAVE_SALARIOS,
  dataBr,
  lerHistorico,
  validarReajuste,
  type AtualizacaoSalarial,
} from "@cicluz/shared/dp/reajuste.ts";
import { moneyMask } from "../../base/pecas/regras-de-campo.ts";
import { hoje } from "../../site/formato.ts";
import { criarLoja } from "../../site/loja.ts";
import type { CargoDaLista, EstadoReajuste } from "./Painel.tsx";

// O andamento da tela: os cargos e o histórico de quando ela abre, o que está digitado e a gravação. As regras são as decididas (DP bloco
// 03c, Marco, 03/12/2026) e estão em shared/src/dp/reajuste.ts: o que já foi gravado não muda, data repetida é recusada, retroativa
// pede confirmação e salário menor que o vigente na data é bloqueado (CF art. 7º, VI). Os campos não são controlados pelo React, porque
// a máscara de reais do site escreve neles.

type Cargo = {
  nome: string;
  nomeReduzido?: string;
  categoria?: string;
  cbo?: string;
  valor?: string;
  ano?: string;
  icon?: string;
  identityMode?: string;
  sigla?: string;
};
declare const jobsCurrent: () => { j: Cargo; key: string }[];
declare const jobIcons: Record<string, string>;
declare const formatSystemName: (texto: string) => string;
// O salário vigente dos cargos (salaryAsOf, no script do site) é lido daqui: muda junto com o que se grava.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
declare let salaryHistory: AtualizacaoSalarial[];

export const temCargos = () => typeof jobsCurrent === "function";
const compactar = (sigla: string | undefined) =>
  (window as unknown as { CicluzIdentity: { compact(t: string | undefined): string } }).CicluzIdentity.compact(sigla);

function lerDoAparelho() {
  try {
    return lerHistorico(localStorage.getItem(CHAVE_SALARIOS));
  } catch {
    return [];
  }
}
const cargosDaTela = (): CargoDaLista[] =>
  jobsCurrent().map(({ j, key }) => ({
    chave: key,
    nome: j.nome,
    valorTexto: j.valor || "",
    titulo: formatSystemName(j.nomeReduzido || j.nome),
    detalhe: [
      j.categoria,
      j.cbo ? "CBO " + j.cbo : "CBO a conferir",
      j.valor ? "R$ " + j.valor + " (" + (j.ano || "ano não informado") + ")" : "",
    ]
      .filter(Boolean)
      .join(" · "),
    sigla: j.identityMode === "text" ? compactar(j.sigla) : null,
    icone: jobIcons[j.icon ?? ""] || jobIcons["inherit"] || "",
  }));

export function criarControle() {
  const loja = criarLoja<EstadoReajuste>({
    geracao: 0,
    cargos: [],
    historico: [],
    hoje: hoje(),
    inicio: "",
    digitados: {},
  });
  const daView = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const inicio = () => daView<HTMLInputElement>("salary-start");
  const campos = () => [...daView("salary-list").querySelectorAll<HTMLInputElement>("input[data-key]")];
  const chaveDe = (c: HTMLInputElement) => c.dataset["key"]!;
  // O valor com a máscara de reais: o site a põe no campo só depois deste aviso de digitação.
  const digitado = () => ({
    digitados: Object.fromEntries(campos().map((c) => [chaveDe(c), c.value.trim() ? moneyMask(c.value) : ""])),
    inicio: /^\d{4}-\d{2}-\d{2}$/.test(inicio().value) ? inicio().value : "",
  });
  const reler = () => loja.mudar(digitado());
  const marcar = (c: HTMLInputElement, erro: string | undefined) => {
    if (erro) c.setAttribute("aria-invalid", "true");
    else c.removeAttribute("aria-invalid");
    c.title = erro ?? "";
  };

  /** Relê os cargos e o histórico; os campos nascem de novo, vazios. */
  function desenhar() {
    const historico = lerDoAparelho();
    salaryHistory = historico;
    flushSync(() =>
      loja.mudar({ geracao: loja.ler().geracao + 1, hoje: hoje(), historico, cargos: cargosDaTela(), digitados: {} }),
    );
    reler();
  }

  function salvar() {
    const historico = lerDoAparelho();
    const lista = campos();
    for (const c of lista) marcar(c, undefined);
    const r = validarReajuste({
      inicio: inicio().value,
      hoje: hoje(),
      observacao: "",
      historico,
      linhas: lista.map((c) => ({ chave: chaveDe(c), nome: c.dataset["name"]!, texto: c.value })),
    });
    if (!r.ok) {
      const comErro = lista.filter((c) => r.errosPorCargo[chaveDe(c)]);
      for (const c of comErro) marcar(c, r.errosPorCargo[chaveDe(c)]);
      const porCargo = comErro.map((c) => c.dataset["name"] + ": " + r.errosPorCargo[chaveDe(c)]);
      alert([r.erro, ...porCargo].filter(Boolean).join("\n"));
      (comErro[0] ?? (r.erro && /vigência|data/i.test(r.erro) ? inicio() : null))?.focus();
      return;
    }
    if (r.avisos.length && !confirm(r.avisos.join("\n") + "\n\nGravar a atualização assim mesmo?")) return;
    try {
      localStorage.setItem(CHAVE_SALARIOS, JSON.stringify([...historico, r.atualizacao]));
    } catch {
      return alert("Não foi possível salvar neste navegador.");
    }
    inicio().value = "";
    desenhar();
    alert(
      `Atualização registrada: ${r.atualizacao.values.length} cargo(s) a partir de ${dataBr(r.atualizacao.start)}.`,
    );
  }

  return {
    loja,
    reler,
    desenhar,
    salvar,
    /** Digitar num cargo tira a marca de erro dele. */
    digitou(c: HTMLInputElement) {
      marcar(c, undefined);
      reler();
    },
    /** Enter vai para o próximo cargo da tela (a ordem A-Z do cabeçalho muda as linhas de lugar); no último, para o Salvar. */
    proximo(c: HTMLInputElement) {
      const lista = campos();
      (lista[lista.indexOf(c) + 1] ?? daView("salary-save")).focus();
    },
    /** O percentual preenche os campos como quem digita. */
    preencher(valores: Record<string, string>) {
      for (const c of campos()) {
        const v = valores[chaveDe(c)];
        if (v === undefined) continue;
        c.value = v;
        c.dispatchEvent(new Event("input", { bubbles: true }));
      }
      reler();
    },
  };
}
export type Controle = ReturnType<typeof criarControle>;
