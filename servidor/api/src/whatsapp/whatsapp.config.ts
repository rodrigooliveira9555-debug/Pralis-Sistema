import { Whatsapp as W } from "@cicluz/shared";
import { env } from "../env.ts";

// WhatsApp pela Evolution, só TESTE (decisão do Marco, 10/12/2026). Lido na hora (os testes trocam o env). O canal só fica ativo com
// EVOLUTION_LIGADO=1, URL, apikey, instância, empresa, segredo do webhook e a lista de números de teste preenchidos. Faltou algo =
// desligado (as telas abrem o wa.me de sempre) e um aviso no log, sem derrubar a API.

export type ConfigEvolution = {
  url: string;
  apiKey: string;
  instancia: string;
  empresaId: string;
  segredo: string;
  numerosTeste: Set<string>;
};

export function configEvolution(): ConfigEvolution | null {
  if (env.EVOLUTION_LIGADO !== "1") return null;
  const numerosTeste = W.listaDeTeste(env.EVOLUTION_NUMEROS_TESTE);
  const c = {
    url: env.EVOLUTION_URL,
    apiKey: env.EVOLUTION_API_KEY,
    instancia: env.EVOLUTION_INSTANCIA.trim(),
    empresaId: env.EVOLUTION_EMPRESA_ID,
    segredo: env.EVOLUTION_WEBHOOK_SEGREDO,
    numerosTeste
  };
  if (!c.url || !c.apiKey || !c.instancia || !c.empresaId || !c.segredo || !numerosTeste.size) return null;
  return c;
}

/** O que falta para ligar (para o log do boot); vazio = pronto ou desligado de propósito. */
export function faltaParaLigar(): string[] {
  if (env.EVOLUTION_LIGADO !== "1") return [];
  const falta: string[] = [];
  if (!env.EVOLUTION_URL) falta.push("EVOLUTION_URL");
  if (!env.EVOLUTION_API_KEY) falta.push("EVOLUTION_API_KEY");
  if (!env.EVOLUTION_INSTANCIA.trim()) falta.push("EVOLUTION_INSTANCIA");
  if (!env.EVOLUTION_EMPRESA_ID) falta.push("EVOLUTION_EMPRESA_ID");
  if (!env.EVOLUTION_WEBHOOK_SEGREDO) falta.push("EVOLUTION_WEBHOOK_SEGREDO");
  if (!W.listaDeTeste(env.EVOLUTION_NUMEROS_TESTE).size) falta.push("EVOLUTION_NUMEROS_TESTE");
  return falta;
}

/** O canal vale só para a empresa do chip; as outras continuam no wa.me. */
export function canalDaEmpresa(empresaId: string): ConfigEvolution | null {
  const c = configEvolution();
  return c && c.empresaId === empresaId ? c : null;
}
