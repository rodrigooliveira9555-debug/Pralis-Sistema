import type { FastifyInstance } from "fastify";
import { ok, type Whatsapp as W } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { recebidas } from "../dp/ocorrencias-whatsapp.service.ts";
import { canalDaEmpresa } from "./whatsapp.config.ts";
import { receber } from "./whatsapp.webhook.ts";

// WhatsApp pela Evolution (TESTE, 10/12/2026). O webhook não tem sessão nem Origin: a autorização é o segredo (whatsapp.webhook.ts).
export const ROTA_WEBHOOK_WHATSAPP = "/api/whatsapp/evolution/webhook";

export async function registrarRotasWhatsapp(app: FastifyInstance) {
  // As telas perguntam uma vez se o envio sai pelo servidor (Evolution ligada para a empresa) ou pelo link wa.me.
  app.get("/api/whatsapp/situacao", async (request) => {
    const situacao: W.SituacaoCanal = { ativo: !!canalDaEmpresa(perfilDaRequisicao(request).empresa.id) };
    return ok(situacao);
  });
  app.get("/api/whatsapp/recebidas", async (request) => ok(await recebidas(perfilDaRequisicao(request), request.query)));
  // Limite próprio por IP (P-88, 11/12/2026): o chip de teste manda poucas mensagens; a rota não divide o teto geral das telas.
  app.post(ROTA_WEBHOOK_WHATSAPP, { bodyLimit: 256 * 1024, config: { rateLimit: { max: 120, timeWindow: "1 minute" } } }, async (request) =>
    ok(await receber(request.headers.authorization, request.body))
  );
}
