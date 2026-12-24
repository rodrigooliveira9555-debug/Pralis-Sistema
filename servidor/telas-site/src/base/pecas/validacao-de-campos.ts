// Regras dos campos em todas as telas do site, inclusive nos formulários montados depois (dependentes, financeiro): máscara de CPF,
// dinheiro e ano, conferência de data e CPF e a trava do Salvar com campo inválido. Era dist/field-validation.js (23/12/2026).
// Publica window.CicluzFieldRules.
import * as regras from "./regras-de-campo.ts";

const { cpfMask, cpfValid, cnpjMask, cnpjValid, dateValid, moneyMask, moneyNumber, digits } = regras;
type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function ligarValidacaoDeCampos() {
  const api = { cpfMask, cpfValid, cnpjMask, cnpjValid, dateValid, moneyMask, moneyNumber };
  (window as unknown as { CicluzFieldRules: typeof api }).CicluzFieldRules = api;
  const marked = new WeakSet<HTMLInputElement>();
  function kind(el: HTMLInputElement): "" | "date" | "year" | "cpf" | "money" {
    if (el.dataset["dateDisplay"] || el.dataset["datePicker"] || el.dataset["dateNative"]) return "";
    if (el.type === "search") return "";
    if (el.type === "date") return "date";
    if (/year|(^|-)ano($|-)/i.test(el.id) || /^\s*Ano de referência/i.test(el.closest("label")?.textContent || ""))
      return "year";
    if (["checkbox", "radio", "file", "color", "range", "hidden"].includes(el.type)) return "";
    const text = [
      el.name,
      el.id,
      el.getAttribute("aria-label"),
      el.closest("label")?.textContent,
      el.labels?.[0]?.textContent,
    ].join(" ");
    if (/\bcpf\b/i.test(text)) return "cpf";
    if (
      el.dataset["money"] === "true" ||
      el.placeholder?.includes("R$") ||
      /R\$|salário|salario/i.test(el.getAttribute("aria-label") || "") ||
      /^\s*Valor(?:\s|$)/i.test(el.closest("label")?.textContent || "")
    )
      return "money";
    return "";
  }
  function validate(el: HTMLInputElement) {
    const k = kind(el);
    if (!k || k === "money" || el.disabled || el.readOnly) return true;
    let msg = "";
    if (el.value) {
      if (k === "year" && !/^[0-9]{4}$/.test(el.value)) msg = "Informe um ano com quatro dígitos.";
      if (k === "cpf" && !cpfValid(el.value)) msg = "Informe um CPF válido com 11 dígitos.";
      if (k === "date" && !dateValid(el.value)) msg = "Informe uma data válida, com ano de quatro dígitos.";
    } else if (k === "date" && el.validity.badInput) msg = "Informe dia, mês e ano de quatro dígitos.";
    el.setCustomValidity(msg);
    if (msg) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
    return !msg;
  }
  function prepare(el: HTMLInputElement) {
    if (marked.has(el) || el.readOnly) return;
    const k = kind(el);
    if (!k) return;
    marked.add(el);
    if (k === "money") {
      el.dataset["money"] = "true";
      el.type = "text";
      el.inputMode = "numeric";
      if (el.value && !el.value.includes("R$"))
        el.value = moneyMask(String(Math.round(Number(el.value.replace(",", ".")) * 100)));
      el.maxLength = 24;
      return;
    }
    if (k === "year") {
      el.min = "1";
      el.max = "9999";
      el.step = "1";
      el.inputMode = "numeric";
      return;
    }
    if (k === "date") {
      if (!el.min) el.min = "0001-01-01";
      if (!el.max || el.max > "9999-12-31") el.max = "9999-12-31";
    } else {
      el.inputMode = "numeric";
      el.maxLength = 14;
      el.pattern = "[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}-[0-9]{2}";
      if (!el.placeholder) el.placeholder = "000.000.000-00";
    }
    validate(el);
  }
  function selectArrow(el: HTMLSelectElement) {
    const color = getComputedStyle(el).getPropertyValue("--navigation-ink").trim() || getComputedStyle(el).color;
    if (el.dataset["arrowColor"] === color) return;
    el.dataset["arrowColor"] = color;
    for (const [key, path] of [
      ["down", "m6 9 6 6 6-6"],
      ["up", "m6 15 6-6 6 6"],
    ] as const) {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' +
        color +
        '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        path +
        '"/></svg>';
      el.style.setProperty("--ui-select-" + key, 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    }
  }
  function scan() {
    document.querySelectorAll("input").forEach(prepare);
    document.querySelectorAll("select").forEach(selectArrow);
  }
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement)) return;
    prepare(el);
    const k = kind(el);
    if (k === "year") el.value = digits(el.value).slice(0, 4);
    if (k === "money") {
      el.value = moneyMask(el.value);
      el.setSelectionRange(el.value.length, el.value.length);
      return;
    }
    if (k === "cpf") {
      const cursor = el.selectionStart,
        n = digits(el.value.slice(0, cursor!)).length;
      el.value = cpfMask(el.value);
      let p = 0,
        count = 0;
      while (p < el.value.length && count < n) {
        if (/\d/.test(el.value[p]!)) count++;
        p++;
      }
      el.setSelectionRange(p, p);
    }
    if (k === "date" && /^\d{5,}-/.test(el.value)) el.value = el.value.replace(/^(\d{4})\d+(-)/, "$1$2");
    validate(el);
  });
  document.addEventListener("change", (e) => {
    if (e.target instanceof HTMLInputElement) validate(e.target);
  });
  document.addEventListener("focusout", (e) => {
    if (e.target instanceof HTMLInputElement) validate(e.target);
  });
  function invalidIn(scope: Element) {
    const fields = [...scope.querySelectorAll<Campo>("input,select,textarea")].filter(
      (el) => !el.disabled && !(el as HTMLInputElement).readOnly && el.getClientRects().length,
    );
    for (const el of fields) {
      if (el instanceof HTMLInputElement) validate(el);
      if (!el.checkValidity()) {
        el.reportValidity();
        return true;
      }
    }
    return false;
  }
  document.addEventListener(
    "submit",
    (e) => {
      if (invalidIn(e.target as Element)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest("button");
      if (!b || !/^salvar\b|^concluir\b/i.test(b.textContent.trim())) return;
      const scope = b.closest<HTMLElement>("form,dialog,.view,.modal");
      if (scope && invalidIn(scope)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  // Uma varredura por rodada: o observador dispara a cada script e a cada tela montada, e varrer a página
  // inteira em cada disparo travava a abertura do site por vários segundos (o F5 caía fora da tela).
  let scanAgendado = false;
  function agendarScan() {
    if (scanAgendado) return;
    scanAgendado = true;
    const rodar = () => {
      scanAgendado = false;
      scan();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", rodar, { once: true });
    // Uma rodada por quadro, antes do desenho (Rodrigo, 21/12/2026): depois do desenho ela forçava outro
    // recálculo no meio das animações.
    else requestAnimationFrame(rodar);
  }
  new MutationObserver((records) => {
    if (records.some((r) => r.type === "childList" || (r.target as Element).tagName !== "SELECT")) agendarScan();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
  scan();
}
