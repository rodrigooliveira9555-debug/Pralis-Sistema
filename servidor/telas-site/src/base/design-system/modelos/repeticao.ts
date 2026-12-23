import { U, botao, el, type PadraoDoFormulario } from "../site.ts";

/* Repetição no desenho da Agenda (Repetir · A cada · Unidade · Nos dias · Fim da repetição), com as peças do padrão. */
export function repeticao(P: PadraoDoFormulario, repintar: () => void) {
  const quadro = P.quadro("Repetição");
  const tipo = P.barra(
    "Repetir",
    [
      ["nunca", "Nunca"],
      ["mes", "Todo mês"],
      ["personalizada", "Personalizada"],
    ],
    "nunca",
    () => pintar(),
  );
  const roleta = U.roletaNumero({ rotulo: "A cada", titulo: "A cada", min: 1, max: 99, valor: "1" });
  const linhaCada = P.linha("A cada", roleta.input, roleta.painel);
  linhaCada.classList.add("compras-aniv");
  const unidade = P.barra(
    "Unidade",
    [
      ["dia", "Dia"],
      ["semana", "Semana"],
      ["mes", "Mês"],
      ["ano", "Ano"],
    ],
    "semana",
    () => pintar(),
  );
  const dias = new Set([1, 3]);
  const caixaDias = el("div", "compras-chips");
  caixaDias.setAttribute("role", "group");
  caixaDias.setAttribute("aria-label", "Dias da semana");
  const NOMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const desenharDias = () =>
    caixaDias.replaceChildren(
      ...NOMES.map((n, i) => {
        const b = botao(
          n.slice(0, 1),
          () => {
            if (dias.has(i)) dias.delete(i);
            else dias.add(i);
            desenharDias();
          },
          "compras-chip" + (dias.has(i) ? " ativo" : ""),
        );
        b.setAttribute("aria-pressed", String(dias.has(i)));
        b.setAttribute("aria-label", n);
        b.title = n;
        return b;
      }),
    );
  desenharDias();
  const linhaDias = P.linha("Nos dias", caixaDias);
  linhaDias.classList.add("compras-campo-barra");
  const fim = P.barra(
    "Fim da repetição",
    [
      ["nunca", "Nunca"],
      ["data", "Em uma data"],
      ["vezes", "Vezes"],
    ],
    "nunca",
    () => pintar(),
  );
  const fimData = P.data("Termina em");
  const vezes = U.roletaNumero({ rotulo: "Quantas vezes", titulo: "Quantas vezes", min: 1, max: 365, valor: "12" });
  const linhaVezes = P.linha("Quantas vezes", vezes.input, vezes.painel);
  linhaVezes.classList.add("compras-aniv");
  function pintar() {
    const t = tipo.value;
    const linhas = [tipo.no];
    if (t === "personalizada") linhas.push(linhaCada, unidade.no, ...(unidade.value === "semana" ? [linhaDias] : []));
    if (t !== "nunca")
      linhas.push(
        fim.no,
        ...(fim.value === "data" ? [fimData.no] : []),
        ...(fim.value === "vezes" ? [linhaVezes] : []),
      );
    P.repor(quadro, ...linhas);
    repintar();
  }
  pintar();
  return quadro;
}
