import type { ComponentType, ReactNode } from "react";
import type { ItemChecklist, Processo } from "@cicluz/shared/dp/checklist.ts";
import type { CicluzPeople, Pessoa } from "../../site/globais.ts";
import type { ItemTela, Resumo, Situacao } from "./regras.ts";

/** O que cada tela de checklist (Admissão, Desligamento) diz; a tabela, a lista e a janela do item são as mesmas. */
export type ConfigChecklist = {
  viewId: string;
  titulo: string;
  tituloCurto: string;
  processo: Processo;
  nota: string;
  itens: ItemTela[];
  situacao(P: CicluzPeople, p: Pessoa, def: ItemTela, m: ItemChecklist | null): Situacao;
  pessoas(P: CicluzPeople): Pessoa[];
  rotulo(P: CicluzPeople, p: Pessoa): string;
  podeEditar(p: Pessoa): boolean;
  emAberto(p: Pessoa, r: Resumo): boolean;
  tituloLista: string;
  vazio: string;
  textoCompleto: string;
  rotuloCompleto: string;
  /** Acima da ficha (o Desligamento põe a situação e os atos; a Admissão, a etapa e o prazo do período de teste). */
  Topo?: ComponentType<{ pessoa: Pessoa; ctl: Controle }>;
  /** Resumo em números no alto da tela (10/12/2026), com as pessoas da tela e as que estão em aberto. */
  Resumo?: ComponentType<{ pessoas: Pessoa[]; abertas: { p: Pessoa; r: Resumo }[]; ctl: Controle }>;
  /** Nome do progresso da pessoa (barra acima da ficha): "Progresso da admissão". */
  rotuloProgresso: string;
};

/** O que a tela entrega às partes de fora da tabela (o topo do Desligamento e as janelas dele). */
export type Controle = {
  P: CicluzPeople;
  /** Relê as pessoas do site e repinta; com mensagem, mostra na linha de situação. */
  repintar(mensagem?: string): void;
  resumo(p: Pessoa): Resumo;
  abrirJanela(janela: ReactNode): void;
  fecharJanela(): void;
};

export type Abertura = { personId?: string };
