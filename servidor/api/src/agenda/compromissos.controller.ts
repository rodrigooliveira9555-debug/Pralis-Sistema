import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  VINCULO_TELA,
  compromissoCriacaoSchema,
  compromissoEdicaoSchema,
  compromissoIdSchema,
  compromissoMudancaSchema,
  conclusaoSchema,
  exclusaoCompromissoSchema,
  limparConcluidosSchema,
  ok,
  subtarefaEstadoSchema
} from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./compromissos.service.ts";
import { agendaDaTela } from "./tela.service.ts";
import { sincronizarAreas } from "./grupos.service.ts";
import { sincronizarRotinas } from "./rotina-area.service.ts";

// Rotas dos compromissos da Agenda (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seção 3). Todas exigem sessão
// (guard global) e valem só para a empresa da sessão.

const idParams = z.object({ id: compromissoIdSchema });
const subParams = z.object({ id: compromissoIdSchema, subId: compromissoIdSchema });
// A tela pergunta "mudou algo?" a cada 30 s em cada aparelho: o teto fica bem acima disso.
const limiteLeitura = { rateLimit: { max: 240, timeWindow: "1 minute" } };

/** Formato da resposta do GET /api/agenda: subir quando a forma muda (14 = migration 0014, ações nas atividades). */
const FORMATO_AGENDA = "f21"; // 18 = rotina por área (0016), nota do supervisor (0017), hora fora (0018), fornecedor/prestador e subatividades na resposta; 19 = perfil da atividade (0019); 20 = regra de interação (0020); 21 = cargos da rotina e nota do fornecedor/prestador (0021)

/**
 * Rotina por área (0016): sincroniza as cópias sem nunca derrubar o pedido (um erro aqui fica no registro e a Agenda
 * responde do mesmo jeito). Depois de mudar um compromisso e no começo da leitura (rede de segurança: quem entrou ou saiu
 * da área pelo Acesso por Tela).
 */
async function sincronizarSemQuebrar(request: FastifyRequest, empresaId: string) {
  try { await sincronizarRotinas(empresaId); } catch (e) { request.log.error({ err: e }, "agenda: rotina por área não sincronizou"); }
}

export async function registrarRotasCompromissos(app: FastifyInstance) {
  // Tudo o que a tela precisa, já filtrado. ETag: contador da empresa + pessoa (aparelho compartilhado não
  // recebe 304 com a agenda de outra conta).
  app.get("/api/agenda", { config: limiteLeitura }, async (request, reply) => {
    const perfil = perfilDaRequisicao(request);
    // Listas ligadas a uma área: membros acompanham as permissões (P-46 item 3) antes de montar a resposta.
    await sincronizarAreas(perfil.empresa.id);
    await sincronizarSemQuebrar(request, perfil.empresa.id);
    const dados = await servico.agenda(perfil);
    const marca = createHash("sha256").update(perfil.usuarioId).digest("hex").slice(0, 16);
    // FORMATO: muda quando a resposta muda de forma (0014: ações nas atividades), para o navegador não reaproveitar a antiga.
    const etag = `"agenda-${FORMATO_AGENDA}-${dados.estado.versao}-${marca}"`;
    reply.header("ETag", etag).header("Cache-Control", "private, no-cache");
    if (dados.estado.noServidor && request.headers["if-none-match"] === etag) return reply.status(304).send();
    return ok(dados);
  });

  // P-97, entrega 8.3: o aviso "Hoje nesta tela" e o ícone de agendar das telas novas (React): só as tarefas ligadas à tela.
  app.get("/api/agenda/tela", async (request) => {
    const { endereco } = z.object({ endereco: z.string().regex(VINCULO_TELA, "Endereço de tela inválido") }).parse(request.query);
    const perfil = perfilDaRequisicao(request);
    await sincronizarAreas(perfil.empresa.id);
    await sincronizarSemQuebrar(request, perfil.empresa.id);
    return ok(await agendaDaTela(perfil, endereco));
  });
  app.get("/api/agenda/compromissos/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.obter(perfilDaRequisicao(request), id));
  });

  app.post("/api/agenda/compromissos", async (request, reply) => {
    const perfil = perfilDaRequisicao(request);
    const r = await servico.criar(perfil, compromissoCriacaoSchema.parse(request.body));
    if (r.compromisso.rotinaArea) await sincronizarSemQuebrar(request, perfil.empresa.id);
    return reply.status(r.criado ? 201 : 200).send(ok(r.compromisso));
  });

  app.put("/api/agenda/compromissos/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const perfil = perfilDaRequisicao(request);
    const r = await servico.editar(perfil, id, compromissoEdicaoSchema.parse(request.body));
    await sincronizarSemQuebrar(request, perfil.empresa.id);
    return ok(r);
  });

  app.patch("/api/agenda/compromissos/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const perfil = perfilDaRequisicao(request);
    const r = await servico.mudar(perfil, id, compromissoMudancaSchema.parse(request.body));
    if (r.rotinaArea) await sincronizarSemQuebrar(request, perfil.empresa.id);
    return ok(r);
  });

  app.post("/api/agenda/compromissos/:id/conclusao", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.concluir(perfilDaRequisicao(request), id, conclusaoSchema.parse(request.body)));
  });

  app.put("/api/agenda/compromissos/:id/subtarefas/:subId/subatividades/:saId", async (request) => {
    const { id, subId, saId } = z.object({ id: compromissoIdSchema, subId: compromissoIdSchema, saId: compromissoIdSchema }).parse(request.params);
    const { concluida, provaArquivoId } = subtarefaEstadoSchema.parse(request.body);
    return ok(await servico.marcarSubatividade(perfilDaRequisicao(request), id, subId, saId, concluida, provaArquivoId));
  });

  app.put("/api/agenda/compromissos/:id/subtarefas/:subId", async (request) => {
    const { id, subId } = subParams.parse(request.params);
    const { concluida, provaArquivoId } = subtarefaEstadoSchema.parse(request.body);
    return ok(await servico.marcarSubtarefa(perfilDaRequisicao(request), id, subId, concluida, provaArquivoId));
  });

  app.delete("/api/agenda/compromissos/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const { versao } = exclusaoCompromissoSchema.parse(request.query);
    const perfil = perfilDaRequisicao(request);
    await servico.excluir(perfil, id, versao);
    await sincronizarSemQuebrar(request, perfil.empresa.id);
    return ok({});
  });

  app.post("/api/agenda/limpar-concluidos", async (request) => {
    const { grupoId } = limparConcluidosSchema.parse(request.body ?? {});
    return ok(await servico.limparConcluidos(perfilDaRequisicao(request), grupoId));
  });
}
