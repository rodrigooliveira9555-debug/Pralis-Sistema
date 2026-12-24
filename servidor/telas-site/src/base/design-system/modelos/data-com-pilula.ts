// Bloco Data do Modelo de lançamento (Rodrigo, 18/12/2026): a data com uma pílula de atalhos embaixo.
import type { BarraDeEscolha, OpcaoDaBarra, PadraoDoFormulario } from "../site.ts";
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

// Amanhã e Depois de amanhã: dias para a frente (Agendar)
const ATRAS: Record<string, number> = { hoje: 0, ontem: 1, anteontem: 2, amanha: -1, depois: -2 };
/** pontas: as duas pontas da pílula maiores (Agendar, Rodrigo, 20/12/2026). */
export const dataComPilula = (P: PadraoDoFormulario, rotulo: string, opcoes: OpcaoDaBarra[], pontas = false) => {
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
  if (pontas) data.no.querySelector(".data-pilula")!.classList.add("pilula-pontas");
  // O botão redondo do calendário fica na linha também com "Lançar" (Rodrigo, 19/12/2026; supera o de 18/12/2026, que o tirava).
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
// 2b) Data - Hora (Rodrigo, 22/12/2026), logo abaixo do "só hoje": a pílula Hoje - Agora põe a data e a hora do momento (DD/MM/AA - HH:MM);
// tocar de novo tira. Sem calendário nem roleta, como o "só hoje".
export const hojeAgora = (P: PadraoDoFormulario) => {
  const vazio = "DD/MM/AA - HH:MM";
  const linha = P.leitura("Data - Hora", vazio);
  const agora = () => {
    const d = new Date();
    return (
      new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(d) +
      " - " +
      new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(d)
    );
  };
  const barra = P.barra(
    "Data - Hora",
    [["agora", "Hoje - Agora"]],
    "",
    (v) => {
      linha.valor.textContent = v ? agora() : vazio;
    },
    undefined,
    true,
  );
  levarPilula(barra, linha);
  return linha;
};
