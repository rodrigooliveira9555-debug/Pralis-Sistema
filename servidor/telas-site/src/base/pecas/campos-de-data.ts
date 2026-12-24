// Campo de data do site: mostra DD/MM/AA e o campo original, escondido, guarda a data ISO (AAAA-MM-DD). Era dist/date-fields.js (23/12/2026).
// Data de nascimento (29/11/2026, Rodrigo): o campo cujo nome tem "nascimento" mostra o ano com 4 dígitos (DD/MM/AAAA); o dado continua ISO.
// Publica window.CicluzDateFields.
import * as datas from "./regras-de-data.ts";

const { isoPattern, valid, display, mask, fullYear, parse, monthValid, monthDisplay, monthMask, monthParse } = datas;
type Entrada = {
  original: HTMLInputElement;
  input: HTMLInputElement;
  defaultValue: string;
  /** A última data válida: decide o século do ano com 2 dígitos. */
  reference: string;
  last: string;
  /** Erro posto pela tela no campo original (setCustomValidity). */
  external: string;
  editing: boolean;
  full: boolean;
};

export function ligarCamposDeData() {
  const api = { valid, display, mask, fullYear, parse, monthValid, monthDisplay, monthMask, monthParse };
  (window as unknown as { CicluzDateFields: typeof api }).CicluzDateFields = api;
  const entries = new Set<Entrada>(),
    mounted = new WeakSet<HTMLInputElement>(),
    value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
  let serial = 0;
  function validate(entry: Entrada) {
    const { original, input } = entry,
      raw = input.value,
      iso = parse(raw, entry.reference, entry.full);
    let error = entry.external || "";
    if (!error && raw && !iso)
      error = "Informe uma data válida no formato " + (entry.full ? "DD/MM/AAAA" : "DD/MM/AA") + ".";
    if (!error && iso && original.min && iso < original.min) error = "A data está antes do limite permitido.";
    if (!error && iso && original.max && iso > original.max) error = "A data está depois do limite permitido.";
    input.setCustomValidity(error);
    if (error) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    return iso;
  }
  function paint(entry: Entrada) {
    const iso: string = value.get!.call(entry.original);
    entry.last = iso;
    if (valid(iso)) entry.reference = iso;
    else if (!iso) entry.reference = "";
    entry.input.value = display(iso, entry.full);
    validate(entry);
  }
  function syncAttributes(entry: Entrada) {
    const { original, input } = entry;
    for (const key of ["required", "disabled", "readOnly", "hidden"] as const)
      if (input[key] !== original[key]) input[key] = original[key];
  }
  function mount(original: HTMLInputElement) {
    if (mounted.has(original) || original.dataset["datePicker"]) return;
    mounted.add(original);
    const initial = original.value,
      defaultValue = original.defaultValue,
      originalId = original.id || (original.id = "date-value-" + ++serial);
    const wrapper = document.createElement("span");
    wrapper.className = "date-field-control";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "date-mask-input";
    input.dataset["dateDisplay"] = "true";
    input.id = originalId + "-display";
    input.inputMode = "numeric";
    const rotuloDoCampo =
      (original.closest<HTMLElement>(".compras-campo, label, .field")?.textContent || "") +
      " " +
      (original.getAttribute("aria-label") || "");
    const full = /nascimento/i.test(rotuloDoCampo);
    input.maxLength = 10;
    input.pattern = full ? "[0-9]{2}/[0-9]{2}/[0-9]{4}" : "[0-9]{2}/[0-9]{2}/[0-9]{2}";
    input.placeholder = full ? "DD/MM/AAAA" : "DD/MM/AA";
    input.autocomplete = "off";
    for (const attr of ["aria-label", "aria-describedby", "aria-labelledby"])
      if (original.hasAttribute(attr)) input.setAttribute(attr, original.getAttribute(attr)!);
    original.before(wrapper);
    original.dataset["dateNative"] = "true";
    original.classList.add("date-native-value");
    original.type = "hidden";
    wrapper.append(input, original);
    for (const label of document.querySelectorAll<HTMLLabelElement>("label[for]"))
      if (label.htmlFor === originalId) label.htmlFor = input.id;
    const entry: Entrada = {
      original,
      input,
      defaultValue,
      reference: initial,
      last: initial,
      external: "",
      editing: false,
      full,
    };
    entries.add(entry);
    Object.defineProperty(original, "value", {
      configurable: true,
      get(this: HTMLInputElement) {
        return value.get!.call(this);
      },
      set(this: HTMLInputElement, next: string) {
        value.set!.call(this, next);
        if (!entry.editing) paint(entry);
      },
    });
    original.setCustomValidity = (message) => {
      entry.external = String(message);
      validate(entry);
    };
    original.checkValidity = () => input.checkValidity();
    original.reportValidity = () => input.reportValidity();
    original.focus = (options) => input.focus(options);
    input.addEventListener("input", () => {
      const cursor = input.selectionStart || 0,
        digits = input.value.slice(0, cursor).replace(/\D/g, "").length;
      if (!entry.full) {
        const f = fullYear(input.value);
        if (f) entry.reference = f;
      }
      input.value = mask(input.value, entry.full);
      let at = 0,
        count = 0;
      while (at < input.value.length && count < digits) {
        if (/\d/.test(input.value[at]!)) count++;
        at++;
      }
      input.setSelectionRange(at, at);
      entry.external = "";
      const iso = validate(entry);
      entry.editing = true;
      original.value = iso;
      entry.last = iso;
      entry.editing = false;
      if (iso) entry.reference = iso;
      else if (!input.value) entry.reference = "";
      original.dispatchEvent(new Event("input", { bubbles: true }));
    });
    input.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text").trim() || "",
        full = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text),
        iso = isoPattern.test(text) ? text : full ? full[3] + "-" + full[2] + "-" + full[1] : "";
      if (iso) {
        event.preventDefault();
        entry.reference = iso;
        input.value = display(iso, entry.full);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    input.addEventListener("change", () => {
      validate(entry);
      original.dispatchEvent(new Event("change", { bubbles: true }));
    });
    input.addEventListener("blur", () => validate(entry));
    value.set!.call(original, initial);
    syncAttributes(entry);
    paint(entry);
  }
  function scan() {
    document.querySelectorAll<HTMLInputElement>("input[type=date]:not([data-date-picker])").forEach(mount);
    for (const entry of entries) {
      if (!entry.original.isConnected) {
        entries.delete(entry);
        continue;
      }
      syncAttributes(entry);
      if (value.get!.call(entry.original) !== entry.last) paint(entry);
      else validate(entry);
    }
  }
  document.addEventListener("reset", (event) =>
    requestAnimationFrame(() => {
      for (const entry of entries)
        if (entry.original.form === event.target) {
          entry.external = "";
          entry.reference = entry.defaultValue;
          value.set!.call(entry.original, entry.defaultValue);
          paint(entry);
        }
    }),
  );
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      scan();
    });
  };
  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["value", "required", "disabled", "readonly", "min", "max", "hidden"],
  });
  scan();
}
