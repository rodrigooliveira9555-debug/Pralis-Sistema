import { flushSync } from "react-dom";
import type { Componente, PgrResposta, Risco } from "@cicluz/shared/dp/pgr.ts";
import type { ComponenteEntrada, RiscoEnvio } from "@cicluz/shared/dp/pgr-esquemas.ts";
import { criarLoja } from "../../site/loja.ts";
import * as api from "./api.ts";
import type { FiltroComponentes } from "./regras.ts";

// Estado do DES - PGR / Riscos: o PGR inteiro da empresa (o servidor devolve tudo a cada gravação), o filtro de cargo e a janela aberta.

export type JanelaAberta =
  | { tipo: "risco"; risco: Risco | null; cargo: string }
  | { tipo: "componente"; componente: Componente | null }
  | { tipo: "excluir"; risco: Risco; descricao: string }
  | null;

export type EstadoPgr = {
  carga: "lendo" | "pronto" | "falha";
  dados: PgrResposta | null;
  semAcesso: boolean;
  erro: string;
  status: string;
  /** Filtros dos riscos: cargo (chave), tipo e a busca; dos componentes: qual situação mostrar. */
  filtro: string;
  tipo: string;
  busca: string;
  mostrar: FiltroComponentes;
  /** "Como funciona" aberto ou fechado pela pessoa; null = automático (aberto enquanto não há risco cadastrado). */
  comoFunciona: boolean | null;
  janela: JanelaAberta;
};

export type ControlePgr = ReturnType<typeof criarControle>;

export function criarControle() {
  const loja = criarLoja<EstadoPgr>({
    carga: "lendo",
    dados: null,
    semAcesso: false,
    erro: "",
    status: "",
    filtro: "",
    tipo: "",
    busca: "",
    mostrar: "",
    comoFunciona: null,
    janela: null,
  });
  const mudar = (parcial: Partial<EstadoPgr>) => flushSync(() => loja.mudar(parcial));

  async function carregar() {
    mudar({ carga: "lendo", erro: "", status: "" });
    const r = await api.lerPgr();
    if (r.erro !== undefined) return mudar({ carga: "falha", erro: r.erro, semAcesso: !!r.semAcesso });
    mudar({ carga: "pronto", dados: r.dados, semAcesso: false });
  }

  /** Grava e põe o PGR devolvido na tela; devolve a mensagem de erro (a janela continua aberta) ou null. */
  const aplicar = (aviso: string) => (r: Awaited<ReturnType<typeof api.lerPgr>>) => {
    if (r.erro !== undefined) return r.erro;
    mudar({ dados: r.dados, status: aviso, erro: "" });
    return null;
  };

  return {
    loja,
    mudar,
    carregar,
    gravarRisco: (id: string | null, corpo: RiscoEnvio) => api.gravarRisco(id, corpo).then(aplicar("Risco salvo.")),
    gravarComponente: (id: string | null, corpo: ComponenteEntrada) =>
      api.gravarComponente(id, corpo).then(aplicar("Componente " + corpo.nome.trim() + " salvo.")),
    excluirRisco: (r: Risco) => api.excluirRisco(r.id, r.versao).then(aplicar("Risco tirado do cargo.")),
  };
}
