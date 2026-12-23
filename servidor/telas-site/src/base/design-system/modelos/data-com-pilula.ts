// Bloco Data do Modelo de lançamento (Rodrigo, 18/12/2026): a data com uma pílula de atalhos embaixo.
import type { BarraDeEscolha, PadraoDoFormulario } from "../site.ts";
import { diasAtras } from "./pecas.ts";

// A pílula sai de dentro da barra para a linha da data: leva junto o desmarcar (tocar de novo na marcada deixa sem escolha).
const levarPilula = (barra: BarraDeEscolha, linha: HTMLElement) => {
  const pilula = barra.no.querySelector(".compras-barra-escolha")!;
  pilula.classList.add("data-pilula");
  pilula.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>(".compras-barra-opcao");
      if (!b || b.disabled || b.getAttribute("aria-checked") !== "true") return;
      e.stopPropagation();
      barra.value = "";
    },
    true,
  );
  linha.append(pilula);
  linha.classList.add("compras-campo-barra", "barra-com-valor", "data-com-pilula");
};

const ATRAS: Record<string, number> = { hoje: 0, ontem: 1, anteontem: 2 };
export const dataComPilula = (P: PadraoDoFormulario, rotulo: string, opcoes: [string, string][]) => {
  const data = P.data(rotulo);
  const abrirCalendario = data.caixa.querySelector("button")!;
  const barra = P.barra(
    rotulo,
    opcoes,
    "",
    (v) => {
      if (v === "outros") {
        abrirCalendario.click();
        return;
      }
      data.definir(v ? diasAtras(ATRAS[v]!) : "");
    },
    undefined,
    true,
  );
  levarPilula(barra, data.no);
  // Com "Lançar" (Rodrigo, 18/12/2026) o calendário só abre pela pílula: o botão redondo sai da linha.
  if (opcoes.some(([id]) => id === "outros")) abrirCalendario.hidden = true;
  data.input.addEventListener("change", () => {
    const v =
      Object.keys(ATRAS).find((k) => opcoes.some(([id]) => id === k) && diasAtras(ATRAS[k]!) === data.valor()) ||
      (data.valor() && opcoes.some(([id]) => id === "outros") ? "outros" : "");
    if (barra.value !== v) barra.value = v;
  });
  return data.no;
};
// 2) Só hoje (Rodrigo, 18/12/2026): sem calendário; a data aparece quando toca na pílula Hoje (tocar de novo tira).
export const soHoje = (P: PadraoDoFormulario) => {
  const linha = P.leitura("Data", "DD/MM/AA");
  const vazio = "DD/MM/AA";
  const barra = P.barra(
    "Data",
    [["hoje", "Hoje"]],
    "",
    (v) => {
      linha.valor.textContent = v
        ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date())
        : vazio;
    },
    undefined,
    true,
  );
  levarPilula(barra, linha);
  return linha;
};
