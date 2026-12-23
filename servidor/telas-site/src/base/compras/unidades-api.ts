// Unidades de Medida: a única porta entre o Compras do site e /api/compras/unidades (tabela compras_unidades_medida, 0094). Era
// dist/compras/unidades-api.js; migração para TypeScript, 23/12/2026. A tela é a nova (/novo/unidades-medida); aqui é só leitura.
// Cópia no aparelho em cicluz-unidades-medida-v1 (localStorage, NÃO sincronizado): { em, empresaId, unidades }. Sem internet vale a última
// cópia; sem cópia nenhuma, valem as do documento antigo (cicluz-compras-v1 › unidades, as mesmas que o servidor copiou).
import { api, avisarCompras, conectado, perfil, site } from "./site.ts";

type Unidade = { id: string; sigla: string; nome: string; ativa: boolean };
const CHAVE = "cicluz-unidades-medida-v1";
const empresaAtual = () => perfil()?.empresa?.id || null;

/** As unidades desta empresa, ou null se o aparelho ainda não tem cópia. */
function guardadas(): Unidade[] | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || "null");
    const empresa = empresaAtual();
    if (!salvo || !Array.isArray(salvo.unidades) || (salvo.empresaId && empresa && salvo.empresaId !== empresa))
      return null;
    return salvo.unidades;
  } catch {
    return null;
  }
}
/** As siglas ativas (a ordem da lista: pela sigla), ou null sem cópia. */
export function siglas() {
  const u = guardadas();
  return u
    ? u
        .filter((x) => x.ativa !== false)
        .map((x) => x.sigla)
        .sort((a, b) => a.localeCompare(b, "pt-BR"))
    : null;
}

let ultimaBusca = 0;
async function atualizar() {
  if (!conectado()) return guardadas();
  ultimaBusca = Date.now();
  try {
    const r = (await api("/compras/unidades")) as { unidades?: Unidade[] };
    const unidades = (r.unidades || []).map((u) => ({
      id: u.id,
      sigla: u.sigla,
      nome: u.nome,
      ativa: u.ativa !== false,
    }));
    const mudou = JSON.stringify(unidades) !== JSON.stringify(guardadas());
    try {
      localStorage.setItem(
        CHAVE,
        JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), unidades }),
      );
    } catch {
      /* sem espaço: segue com a anterior */
    }
    if (mudou) avisarCompras(true);
  } catch (e) {
    console.warn("Unidades de medida: servidor indisponível; segue com a cópia do aparelho", e);
  }
  return guardadas();
}

export function ligarUnidades() {
  window.addEventListener("storage", (e) => {
    if (e.key === CHAVE) avisarCompras(true);
  });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => {
    if (document.visibilityState === "visible" && Date.now() - ultimaBusca > 30000) void atualizar();
  };
  document.addEventListener("visibilitychange", seVelho);
  window.addEventListener("focus", seVelho);
  site()["CicluzUnidadesApi"] = { guardadas, atualizar };
}
