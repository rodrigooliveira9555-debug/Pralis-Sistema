import { ui } from "./site.ts";

// Pedaços das janelas do cargo e do horário / escala, feitos com as peças do site (base/ui).

export function quadro(legenda: string, classe = "") {
  const q = ui().el("fieldset", "compras-fieldset" + (classe ? " " + classe : ""));
  q.append(ui().el("legend", null, legenda));
  return q;
}
export function linha(rotulo: string, ...nos: HTMLElement[]) {
  const l = ui().el("div", "compras-campo");
  l.append(ui().el("span", "compras-rotulo", rotulo), ...nos);
  return l;
}
/** Linha de botões de escolha: na tela estreita eles descem para baixo do nome do campo (não empilham um por linha). */
export function linhaChips(rotulo: string, ...nos: HTMLElement[]) {
  const l = linha(rotulo, ...nos);
  l.classList.add("org-linha-horarios");
  return l;
}
export const mudarRotulo = (l: HTMLElement, texto: string) => {
  const r = l.querySelector(".compras-rotulo");
  if (r) r.textContent = texto;
};
export const ver = (no: HTMLElement, sim: boolean) => {
  no.style.display = sim ? "" : "none";
};
export function grupoDeChips(rotulo = "", classe = "") {
  const g = ui().el("div", "compras-chips" + classe);
  g.setAttribute("role", "group");
  if (rotulo) g.setAttribute("aria-label", rotulo);
  return g;
}
/** Botão de escolha; nome: como o leitor de tela lê (o texto é curto). */
export function chip(
  texto: string,
  ativo: boolean,
  acao: () => void,
  { travado = false, dica = "", nome = "" }: { travado?: boolean; dica?: string; nome?: string } = {},
) {
  const b = ui().botao(texto, acao, "compras-chip" + (ativo ? " ativo" : ""));
  b.setAttribute("aria-pressed", String(ativo));
  b.disabled = travado;
  if (dica) b.title = dica;
  if (nome) b.setAttribute("aria-label", nome);
  return b;
}
/** Nota pequena dentro da linha, escondida enquanto não tem texto. */
export function notaViva(classe = "") {
  const no = ui().el("small", "profiles-note org-carga-calculada" + classe);
  const escrever = (texto: string) => {
    no.textContent = texto;
    ver(no, Boolean(texto));
  };
  return { no, escrever };
}
/** Preenche um campo de hora por código, avisando quem escuta. */
export function definirHora(c: { input: HTMLInputElement }, hora: string) {
  c.input.value = hora.replace(":", "");
  c.input.dispatchEvent(new Event("input", { bubbles: true }));
}
