import { A } from "./dados.ts";
import { publicar, site } from "./site.ts";

// A porta do site para a Agenda em React (/novo/agenda, 22/12/2026). As telas do site chamam CicluzAgenda.abrir / novo; aqui só se monta
// o endereço. O que ficou no site: alertas.ts (avisos com o site aberto), rotina.ts (ícone de agendar, "Hoje nesta tela", ações contadas,
// escalas, sair por tempo parado) e dados.ts.

/** Sem conexão, a página da Agenda não abre: mostra a última cópia deste aparelho, só para consulta (src/telas/agenda-copia). */
async function ir(caminho: string, consulta: Record<string, string | undefined> = {}) {
  const copia = site().CicluzAgendaCopia;
  if (copia && (!navigator.onLine || A.situacao === "sem-internet")) {
    // Pergunta de novo: a conexão pode ter voltado agora. Rede presa não segura a tela mais de 3 s.
    await Promise.race([A.atualizar(), new Promise((r) => setTimeout(r, 3000))]);
    if (A.situacao !== "servidor") return copia.abrir(consulta["lista"] || "");
  }
  const q = new URLSearchParams();
  Object.entries(consulta).forEach(([k, v]) => {
    if (v) q.set(k, v);
  });
  // O item do menu "Agenda" grava #/agenda/…: a volta não pode repetir esse clique (abriria a Agenda de novo).
  if (location.hash.startsWith("#/agenda"))
    history.replaceState(history.state, "", location.pathname + location.search);
  site().CicluzComprasUI.abrirTelaNova("/novo/" + caminho + (q.size ? "?" + q : ""));
}

export const editar = (id: string) => ir("agenda", { item: id });
/** Compromisso novo ligado a uma tela (o ícone roxo). */
export const novoDaTela = (endereco: string, titulo: string) => ir("agenda", { novo: "1", tela: endereco, titulo });

export function ligarPorta() {
  publicar("CicluzAgenda", {
    /** A Agenda inteira, ou direto numa lista. */
    abrir: (listaId?: string) => ir("agenda", { lista: listaId }),
    conversas: () => ir("agenda", { aba: "mensagens" }),
    configuracoes: () => ir("agenda-configuracoes"),
  });
}
