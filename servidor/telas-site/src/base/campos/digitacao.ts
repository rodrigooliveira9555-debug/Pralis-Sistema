// O que vale para os campos de todas as telas: o formato ao digitar, o nome arrumado ao sair do campo e o Enter que passa para o próximo.
import { formatarCep } from "./formatos.ts";

type DosCampos = {
  formatCPF(texto: string): string;
  formatPhone(texto: string): string;
  /** dist/financial-components.js */
  formatSystemName(texto: string): string;
};
const site = () => window as unknown as DosCampos;

const rotuloDe = (el: Element) => el.closest("label")?.textContent?.toLocaleLowerCase("pt-BR") || "";
function trocar(el: HTMLInputElement | HTMLTextAreaElement, valor: string) {
  if (valor === el.value) return;
  el.value = valor;
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

function formatarAoDigitar(e: Event) {
  const el = e.target;
  if (!(el instanceof HTMLInputElement)) return;
  const rotulo = rotuloDe(el);
  if (rotulo.includes("cpf")) el.value = site().formatCPF(el.value);
  else if (rotulo.includes("telefone")) el.value = site().formatPhone(el.value);
  else if (rotulo.includes("cep")) el.value = formatarCep(el.value);
}

/** Campos que não são nome: ficam como a pessoa escreveu. */
const TIPOS_SEM_NOME = ["date", "number", "email", "tel", "search", "file"];
const ROTULOS_SEM_NOME = /3 caracteres|cpf|cbo|rg|cep|número|número de|série|patrimônio|valor|salário|código/;

function arrumarAoSair(e: FocusEvent) {
  const el = e.target;
  const linha = el instanceof HTMLInputElement;
  if (!linha && !(el instanceof HTMLTextAreaElement)) return;
  if (!linha && el.closest(".icon-manager")) return;
  const rotuloDoEmail = () => el.closest("label")?.textContent || el.getAttribute("aria-label") || "";
  if (linha && !el.readOnly && (el.type === "email" || /e-?mail/i.test(rotuloDoEmail())))
    return trocar(el, el.value.trim().toLocaleLowerCase("pt-BR"));
  if (el.closest("[data-texto-livre]") || el.readOnly || TIPOS_SEM_NOME.includes(el.type)) return;
  if (ROTULOS_SEM_NOME.test(rotuloDe(el))) return;
  trocar(el, site().formatSystemName(el.value.trim()));
}

export function ligarArrumacao() {
  document.addEventListener("input", formatarAoDigitar);
  document.addEventListener("focusout", arrumarAoSair);
}

const SEM_ENTER = ["search", "button", "submit", "reset", "checkbox", "radio", "file", "hidden"];
const PREENCHIVEIS =
  'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]),select,textarea';
type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Enter avança entre campos preenchíveis sem enviar o formulário acidentalmente. */
export function ligarEnter() {
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    const campo = e.target;
    if (!(campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement)) return;
    if (SEM_ENTER.includes(campo.type)) return;
    const campos = [...(campo.closest("form,dialog,.modal,.view")?.querySelectorAll<Campo>(PREENCHIVEIS) ?? [])].filter(
      (el) => !el.disabled && !("readOnly" in el && el.readOnly) && el.getClientRects().length,
    );
    const posicao = campos.indexOf(campo);
    if (posicao < 0) return;
    e.preventDefault();
    campos[posicao + 1]?.focus();
  });
}
