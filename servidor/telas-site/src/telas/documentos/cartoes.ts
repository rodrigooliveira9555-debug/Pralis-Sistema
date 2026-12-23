// Os cartões de Pastas Documentos: os de colaboradores abrem estes mesmos registros (não há segunda cópia); os de fornecedores e clientes
// abrem a tela nova de contratos (/novo/contratos-…, desde 22/12/2026).

const CONTRATOS: Record<string, string> = {
  "des-contratos-fornecedores": "contratos-fornecedores-des",
  "mer-contratos-fornecedores": "contratos-fornecedores-mer",
  "vnd-contratos-clientes": "contratos-clientes",
};
type DoSite = {
  applyOriginIcon?(cartao: Element, icone: string): void;
  CicluzComprasUI: { abrirTelaNova(endereco: string): void };
};

export function ligarCartoes(mostrar: (o?: { cat?: string }) => void) {
  // Em captura: antes do clique comum do cartão, que abriria a tela vazia.
  document.addEventListener(
    "click",
    (e) => {
      const alvo = e.target as Element;
      const cartao = alvo.closest?.<HTMLElement>("#sector-content .section-card[data-target^=vz-doc-]");
      if (!cartao || alvo.closest(".menu-item-move")) return;
      const qual = cartao.dataset["target"]!.slice("vz-doc-".length);
      const contratos = CONTRATOS[qual];
      const daqui = qual === "des-documentos-colaboradores" || qual === "des-contratos-colaboradores";
      if (!contratos && !daqui) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const doSite = window as unknown as DoSite;
      if (contratos) return doSite.CicluzComprasUI.abrirTelaNova("/novo/" + contratos);
      const icone =
        cartao.querySelector(".card-inherited-icon")?.innerHTML.trim() ||
        document.querySelector(".view.show>.panel>.head :is(.sector-icon,.origin-icon,.config-inherit-icon)")
          ?.innerHTML;
      mostrar(qual === "des-contratos-colaboradores" ? { cat: "contrato" } : {});
      if (icone) doSite.applyOriginIcon?.(cartao, icone);
    },
    true,
  );
}
