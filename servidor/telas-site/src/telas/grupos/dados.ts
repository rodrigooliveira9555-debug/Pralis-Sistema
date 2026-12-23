import semente from "./semente.json";
import { carregarHierarquia, KEY, type Hierarquia, type No } from "./regras.ts";

// A hierarquia financeira deste aparelho (cicluz-financial-hierarchy-v1), lida e completada UMA vez ao carregar o bundle (antes em
// dist/groups.js, ao carregar o script), com as mesmas importações de uma vez só (regras.ts). O documento em memória é publicado como
// window.financialGroups (lido por typeof em caixa, compras, produção, folha-custos e nas telas React; a tela dos grupos o troca inteiro
// quando uma gravação falha), e toda gravação é localStorage.setItem com o JSON do objeto inteiro, como antes (o base/sessao/sincronizacao.ts percebe).

// Os grupos da tela plana antiga ("let" do script do dist/index.html, fora do window): a importação de uma vez só os traz para cá.
declare const tiGroups: Record<string, unknown> | undefined;

let doc: Hierarquia | null = null;

/** O id sorteado de grupo/subgrupo novo (o mesmo da antiga). */
export const novoId = () =>
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");

/** Lê e completa o documento. Se a leitura der erro (nome que não é texto…), nada é publicado, como quando o groups.js parava. */
export function carregar() {
  doc = carregarHierarquia(localStorage, {
    semente: semente as unknown as Record<string, No[]>,
    tiGroups: (typeof tiGroups !== "undefined" && tiGroups) || {},
    novoId,
  });
  Object.defineProperty(window, "financialGroups", {
    configurable: true,
    get: () => doc,
    set: (v: Hierarquia) => {
      doc = v;
    },
  });
}

export const documento = () => doc!;

/** Grava o documento inteiro; se o navegador recusar, avisa (como o persistGroups da antiga) e devolve false. */
export function persistir() {
  try {
    localStorage.setItem(KEY, JSON.stringify(doc));
    return true;
  } catch {
    alert("Não foi possível salvar neste navegador.");
    return false;
  }
}
/** Grava sem avisar (o limparHorarioAntigo da antiga). */
export function gravarCalado() {
  try {
    localStorage.setItem(KEY, JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}
