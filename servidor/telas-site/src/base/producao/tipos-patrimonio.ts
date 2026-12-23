// RET - Tipos de Patrimônio, só leitura (/api/patrimonio/tipos). Era dist/producao/patrimonio-tipos-api.js; migração para TypeScript,
// 23/12/2026. A cópia fica em cicluz-patrimonio-tipos-v1 (NÃO sincronizado): sem internet vale a última cópia desta empresa.
import { api, conectado, lerGuardado, perfil } from "./site.ts";

type Tipo = { id: string; nome: string; grupoId: string; ativo: boolean };
const CHAVE = "cicluz-patrimonio-tipos-v1";
const empresaAtual = () => perfil()?.empresa?.id || null;

/** Os tipos desta empresa, ou null se o aparelho ainda não tem cópia. */
export function tiposGuardados(): Tipo[] | null {
  const salvo = lerGuardado(CHAVE) as { empresaId?: string | null; tipos?: unknown } | null;
  const empresa = empresaAtual();
  if (!salvo || !Array.isArray(salvo.tipos) || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
  return salvo.tipos as Tipo[];
}

export function ligarTiposDePatrimonio() {
  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return;
    ultimaBusca = Date.now();
    try {
      const r = await api<{ tipos?: { id: string; nome: string; grupoId?: string | null; ativo?: boolean }[] }>(
        "/patrimonio/tipos",
      );
      const tipos = (r.tipos || []).map((t) => ({
        id: t.id,
        nome: t.nome,
        grupoId: t.grupoId || "",
        ativo: t.ativo !== false,
      }));
      try {
        localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), tipos }));
      } catch {
        /* sem espaço: segue com a anterior */
      }
    } catch (e) {
      console.warn("Tipos de patrimônio: servidor indisponível; segue com a cópia do aparelho", e);
    }
  }
  setTimeout(() => void atualizar(), 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => {
    if (document.visibilityState === "visible" && Date.now() - ultimaBusca > 30000) void atualizar();
  };
  document.addEventListener("visibilitychange", seVelho);
  window.addEventListener("focus", seVelho);
}
