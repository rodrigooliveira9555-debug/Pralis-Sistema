// Desenha o ícone de uma conta e fecha o menu de ações das linhas quando a pessoa toca fora.
import { accountBankIcons, accountFinanceIcons } from "./icones.ts";
import { site } from "./site.ts";

export function paintAccountIcon(el: HTMLElement, id?: string) {
  el.replaceChildren();
  el.classList.toggle("bank-mark", Boolean(id?.startsWith("bank-")));
  el.classList.add("account-symbol");
  if (id?.startsWith("text:")) {
    el.textContent = site().CicluzIdentity.compact(id.slice(5));
    el.style.color = "#fff";
    el.classList.add("financial-text-badge");
    return;
  }
  if (!id || id === "transfer") {
    el.innerHTML = '<span class="sigla-text">CNT</span>';
    el.style.color = "#fff";
    return;
  }
  const banco = accountBankIcons.find((x) => x.id === id);
  if (banco) {
    const img = document.createElement("img");
    img.src = banco.src;
    img.alt = banco.label;
    img.style.cssText = "width:28px;height:28px;object-fit:contain";
    el.append(img);
    return;
  }
  const item = accountFinanceIcons.find((x) => x.id === id) || accountFinanceIcons.find((x) => x.id === "transfer")!;
  el.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    item.path +
    "</svg>";
  el.style.color = "#f97316";
}

export function ligarFechamentoDasAcoes() {
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest(".account-list-row")) return;
    document.querySelectorAll<HTMLElement>(".account-row-actions").forEach((x) => {
      x.hidden = true;
    });
    document.querySelectorAll(".account-action-toggle").forEach((x) => x.setAttribute("aria-expanded", "false"));
  });
}
