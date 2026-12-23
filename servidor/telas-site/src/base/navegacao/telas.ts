// Abrir uma tela fixa do dist/index.html pelo nome e a janela simples de aviso (#modal) dos botões data-open.
import { mostrarTela, porId, site } from "./site.ts";

const ROXO = "#7c3aed";
const NOMES: Record<string, string> = {
  team: "Colaboradores",
  process: "Processos",
  records: "Lançamentos e Registros",
  rh: "RH",
  dp: "DP",
  pre: "Pré-Fechamento DES",
  reports: "Relatórios",
  overview: "Visão Geral",
};

export function route(tela: string) {
  if (tela === "launch") {
    location.href = "/app/lancamentos/despesas";
    return;
  }
  const aberta = document.querySelector<HTMLElement>(".view.show");
  const cor =
    tela === "overview"
      ? ROXO
      : aberta?.dataset["originColor"] ||
        getComputedStyle(aberta || document.body)
          .getPropertyValue("--menu-accent")
          .trim() ||
        ROXO;
  site().setViewOriginColor(mostrarTela(tela), cor);
  porId("title").textContent = NOMES[tela] ?? null;
  porId("crumb").textContent = site().rotuloMenu(
    ["groups", "launch", "overview"].includes(tela) ? "Despesas" : "Despesas / Gestão de Pessoas",
  );
}

export function abrirJanela(titulo: string) {
  porId("modalTitle").textContent = titulo;
  porId("modalText").textContent = titulo.includes("Hora extra")
    ? "O sistema conferirá falta ou atestado na mesma data e, se houver conflito, pedirá justificativa e aprovação da liderança."
    : "Registre o evento. Só um impacto financeiro aprovado seguirá para o pré-fechamento DES.";
  porId("modal").classList.add("show");
}

export function ligarJanela() {
  const fechar = () => porId("modal").classList.remove("show");
  for (const b of document.querySelectorAll<HTMLElement>("[data-open]"))
    b.onclick = () => window.open(b.dataset["open"]);
  porId("close").onclick = fechar;
  porId("save").onclick = () => {
    fechar();
    alert("Rascunho salvo nesta maquete. Na versão conectada ele entra na fila de aprovação.");
  };
}
