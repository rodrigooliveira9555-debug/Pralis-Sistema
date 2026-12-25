import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { ZodError } from "zod";
import { problema } from "@cicluz/shared";
import { exigirAutenticacao } from "./auth/guards.ts";
import { registrarRotasAcessos } from "./acessos/acessos.controller.ts";
import { registrarRotasAcessosPorTela } from "./acessos-por-tela/acessos-por-tela.controller.ts";
import { registrarRotasAgenda } from "./agenda/agenda.controller.ts";
import { registrarRotasAuth } from "./auth/auth.controller.ts";
import { registrarRotasConplus } from "./conplus/conplus.controller.ts";
import { registrarRotasConsultas } from "./consultas/consultas.controller.ts";
import { registrarRotasConvites, ROTAS_PUBLICAS_CONVITES } from "./convites/convites.controller.ts";
import { registrarRotasDocumentos } from "./documentos/documentos.controller.ts";
import { registrarRotasDpHorarios } from "./dp/horarios.controller.ts";
import { registrarRotasDpParametros } from "./dp/parametros.controller.ts";
import { registrarRotasDpPostos } from "./dp/postos.controller.ts";
import { registrarRotasDpMapaLoja } from "./dp/mapa-loja.controller.ts";
import { registrarRotasDpAdmissao } from "./dp/admissao.controller.ts";
import { registrarRotasDpColaboradores } from "./dp/colaboradores.controller.ts";
import { registrarRotasDpOcorrencias } from "./dp/ocorrencias.controller.ts";
import { registrarRotasDpPgr } from "./dp/pgr.controller.ts";
import { registrarRotasTiposExame } from "./dp/tipos-exame.controller.ts";
import { registrarRotasDpPonto } from "./dp/ponto.controller.ts";
import { registrarRotasDpRotinaSetor } from "./dp/rotina-setor.controller.ts";
import { registrarRotasDpSetorEtapas } from "./dp/setor-etapas.controller.ts";
import { registrarRotasDpTreinamentos } from "./dp/treinamentos.controller.ts";
import { registrarRotasDpAvaliacaoSetor } from "./dp/avaliacao-setor.controller.ts";
import { registrarRotasDpPlanoCargos } from "./dp/plano-cargos.controller.ts";
import { registrarRotasDpUniformes } from "./dp/uniformes.controller.ts";
import { registrarRotasLancamentos } from "./lancamentos/lancamentos.controller.ts";
import { registrarRotasTransferencias } from "./transferencias/transferencias.controller.ts";
import { registrarRotasCamposObrigatorios } from "./campos-obrigatorios/campos-obrigatorios.controller.ts";
import { registrarRotasContas } from "./contas/contas.controller.ts";
import { registrarRotasPerfis } from "./perfis/perfis.controller.ts";
import { registrarRotasFichas } from "./fichas/fichas.controller.ts";
import { registrarRotasEstoqueCascata } from "./estoque-cascata/estoque-cascata.controller.ts";
import { registrarRotasParametrosCusto } from "./producao/parametros-custo.controller.ts";
import { registrarRotasLocaisProducao } from "./producao/locais.controller.ts";
import { registrarRotasPedidosProducao } from "./producao/pedidos.controller.ts";
import { registrarRotasAgendasProducao } from "./producao/agendas.controller.ts";
import { registrarRotasIngredientes } from "./producao/ingredientes.controller.ts";
import { registrarRotasFichasTecnicas } from "./producao/fichas-tecnicas.controller.ts";
import { registrarRotasPatrimonio } from "./patrimonio/patrimonio.controller.ts";
import { registrarRotasTiposPatrimonio } from "./patrimonio/tipos.controller.ts";
import { registrarRotasUnidadesMedida } from "./compras/unidades.controller.ts";
import { registrarRotasCatalogoCompras } from "./compras/catalogo.controller.ts";
import { registrarRotasEstoqueCompras } from "./compras/estoque.controller.ts";
import { registrarRotasAgendaPedidos } from "./compras/agenda-pedidos.controller.ts";
import { registrarRotasPedidoCompra } from "./compras/pedido-compra.controller.ts";
import { registrarRotasPedidosReceber } from "./compras/pedidos-receber.controller.ts";
import { registrarRotasHorariosEmpresa } from "./horarios-empresa/horarios-empresa.controller.ts";
import { registrarRotasFeriados } from "./feriados/feriados.controller.ts";
// Compras/Empresa (migração para React, 22/12/2026)
import { registrarRotasSalarioMinimo } from "./salario-minimo/salario-minimo.controller.ts";
import { registrarRotasEmpresa } from "./empresa/empresa.controller.ts";
import { registrarRotasFornecedores } from "./fornecedores/fornecedores.controller.ts";
import { registrarRotasContratos } from "./contratos/contratos.controller.ts";
import { registrarRotasCotacao, registrarRotasPublicasCotacao, ROTAS_PUBLICAS_COTACAO } from "./compras/cotacao.controller.ts";
// fim Compras/Empresa
import { registrarRotasProdutos } from "./produtos/produtos.controller.ts";
import { registrarRotasClientes } from "./clientes/clientes.controller.ts";
import { registrarRotasProdutoSaneante } from "./produtos/saneante.controller.ts";
import { cotacaoLinkExternoLigado, env, origensWebPermitidas } from "./env.ts";
import { ErroDominio, proibido } from "./erros.ts";
import { CHAVE_ERRADA } from "./cripto/conferencia.ts";
import { ErroCifra } from "./cripto/dados-pessoais.ts";
import { paraLog } from "./log-erro.ts";
import { registrarRotasSaude } from "./saude/saude.controller.ts";
import { registrarRotasUsuarios } from "./usuarios/usuarios.controller.ts";
import { registrarRotasVendasPdv } from "./vendas-pdv/vendas-pdv.controller.ts";
import { registrarRotasComandasCreare } from "./comandas-creare/comandas-creare.controller.ts";
import { registrarRotasExtratoTnp } from "./extrato-tnp/extrato-tnp.controller.ts";
import { registrarRotasCartoes } from "./cartoes/cartoes.controller.ts";
import { registrarRotasWhatsapp, ROTA_WEBHOOK_WHATSAPP } from "./whatsapp/whatsapp.controller.ts";
import { faltaParaLigar } from "./whatsapp/whatsapp.config.ts";
import { esquecerPermissoes } from "./agenda/contas-por-permissao.ts";

// Rotas que cuidam da própria autenticação. Todo o resto de /api exige sessão ANTES do handler
// (default-deny, como no Sistema Pralis): rota nova sem cuidado nasce protegida, nunca pública.
// /api/publico/*: a página do link de cadastro do fornecedor (P-29), sem login; o token do link é a autorização.
// /api/publico/cotacao: a página do fornecedor na cotação (P-104), sem login; idem, o token do link. Só entra na lista (em buildApp), e só
// existe, com COTACAO_LINK_EXTERNO=ligado.
// O webhook da Evolution (WhatsApp, TESTE) é servidor falando com servidor: sem sessão e sem Origin; a autorização é o segredo do
// cabeçalho Authorization (whatsapp.webhook.ts). É a única rota de escrita fora da checagem de Origin.
const ROTAS_COM_AUTENTICACAO_PROPRIA = ["/health", "/api/auth/*", ...ROTAS_PUBLICAS_CONVITES, ROTA_WEBHOOK_WHATSAPP];
const rotasSemOrigem = new Set<string>([ROTA_WEBHOOK_WHATSAPP]);

const pastaSite = fileURLToPath(new URL("../../../dist", import.meta.url));
const pastaTelas = fileURLToPath(new URL("../../telas/dist", import.meta.url));

export async function buildApp(): Promise<FastifyInstance> {
  const opcoes: FastifyServerOptions = {
    logger:
      env.NODE_ENV === "test"
        ? false
        : {
            // Credenciais nunca vão para o log.
            redact: {
              paths: ["req.headers.cookie", "req.headers.authorization", 'req.headers["x-convite-token"]', 'req.headers["x-cotacao-token"]', 'res.headers["set-cookie"]'],
              censor: "[redigido]"
            }
          },
    // IP real do cliente para o limite de tentativas: confia só no número de proxies declarado (0 =
    // nenhum, o IP é o da conexão).
    trustProxy: (_endereco: string, salto: number) => salto < env.PROXIES_CONFIAVEIS
  };
  const app = Fastify(opcoes);
  const cotacaoExterna = cotacaoLinkExternoLigado();
  const rotasComAutenticacaoPropria = new Set<string>([...ROTAS_COM_AUTENTICACAO_PROPRIA, ...(cotacaoExterna ? ROTAS_PUBLICAS_COTACAO : [])]);
  const faltaWhatsapp = faltaParaLigar();
  if (faltaWhatsapp.length) app.log.warn(`EVOLUTION_LIGADO=1, mas falta ${faltaWhatsapp.join(", ")}: o WhatsApp fica no link wa.me.`);

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send(
        problema(
          400,
          "Requisição inválida",
          "VALIDATION_ERROR",
          error.issues.map((issue) => ({ caminho: issue.path.join("."), mensagem: issue.message }))
        )
      );
    }
    // Dado cifrado que não abre: a chave do servidor não é a que gravou. Aviso claro, sem dizer qual dado nem mandar "Erro interno".
    if (error instanceof ErroCifra) {
      request.log.error({ erro: error.message }, "dado cifrado que não abre");
      return reply.status(503).send(problema(503, CHAVE_ERRADA, "DADOS_PESSOAIS_CHAVE_ERRADA"));
    }
    if (error instanceof ErroDominio) {
      return reply.status(error.status).send(problema(error.status, error.message, error.code, error.details));
    }
    const statusFastify = (error as { statusCode?: number }).statusCode;
    if (statusFastify === 429) {
      return reply.status(429).send(problema(429, "Muitas tentativas; aguarde um minuto", "RATE_LIMITED"));
    }
    if (statusFastify === 413) {
      return reply.status(413).send(problema(413, "Dado grande demais para salvar", "PAYLOAD_TOO_LARGE"));
    }
    if (statusFastify && statusFastify >= 400 && statusFastify < 500) {
      return reply.status(statusFastify).send(problema(statusFastify, "Requisição inválida", "BAD_REQUEST"));
    }
    const codigoBanco = ((error as { cause?: { code?: string } }).cause ?? (error as { code?: string })).code;
    if (codigoBanco === "40P01" || codigoBanco === "40001") {
      return reply.status(503).send(problema(503, "Servidor ocupado; tente de novo", "TRY_AGAIN"));
    }
    request.log.error(paraLog(error));
    return reply.status(500).send(problema(500, "Erro interno", "INTERNAL_ERROR"));
  });

  await app.register(cors, {
    origin: (origin, callback) => callback(null, !origin || origensWebPermitidas.includes(origin)),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  });
  // O site do Rodrigo usa <style> e <script> embutidos, Google Fonts e a busca de ícones do
  // Iconify: a CSP padrão do helmet quebraria a tela. Quando a API entrega o site, a CSP fica
  // desligada; nas respostas JSON ela não tem efeito.
  await app.register(helmet, { contentSecurityPolicy: false });
  // O teto vale para a API. Os arquivos do site (só quando SERVIR_SITE=1, no servidor único local) não contam:
  // cada abertura do site são ~100 arquivos e algumas recargas bastariam para travar a própria pessoa.
  await app.register(rateLimit, { global: true, max: 300, timeWindow: "1 minute", allowList: (request) => !request.url.startsWith("/api/") });

  // Só JSON: um formulário de outro site não consegue mandar corpo que a API aceite.
  app.removeContentTypeParser("text/plain");

  app.addHook("onRequest", async (request) => {
    if (request.method === "OPTIONS") return;
    // Escrita só a partir do próprio site. O navegador sempre manda Origin em POST/PUT/DELETE; sem
    // ele, só passa se o próprio navegador disser que é a mesma origem (Sec-Fetch-Site).
    if (!["GET", "HEAD"].includes(request.method) && request.url.startsWith("/api/") && !rotasSemOrigem.has(request.routeOptions.url ?? "")) {
      const origem = request.headers.origin;
      const mesmaOrigem = request.headers["sec-fetch-site"] === "same-origin";
      if (origem ? !origensWebPermitidas.includes(origem) : !mesmaOrigem) {
        throw proibido("Origem não permitida", "ORIGIN_NOT_ALLOWED");
      }
    }
    const rota = request.routeOptions.url;
    if (!rota || !rota.startsWith("/api/") || rotasComAutenticacaoPropria.has(rota)) return;
    await exigirAutenticacao(request);
  });

  // Mudou conta, cargo de acesso ou exceção: a Agenda esquece as permissões guardadas (lista por área, tarefas
  // por permissão) e recalcula no próximo pedido.
  app.addHook("onSend", async (request, reply) => {
    if (request.method === "GET" || reply.statusCode >= 400 || !request.perfilUsuario) return;
    if (request.url.startsWith("/api/usuarios") || request.url.startsWith("/api/cargos-acesso")) esquecerPermissoes(request.perfilUsuario.empresa.id);
  });

  await registrarRotasSaude(app);
  await registrarRotasAuth(app);
  await registrarRotasDocumentos(app);
  await registrarRotasUsuarios(app);
  await registrarRotasAcessos(app);
  await registrarRotasAcessosPorTela(app);
  await registrarRotasConsultas(app);
  await registrarRotasLancamentos(app);
  // Transferências/Lançamentos: CNT - Transferências (0110).
  await registrarRotasTransferencias(app);
  // Campo obrigatório configurável em cada cadastro (P-108, 0111).
  await registrarRotasCamposObrigatorios(app);
  await registrarRotasContas(app);
  await registrarRotasProdutos(app);
  await registrarRotasClientes(app);
  await registrarRotasProdutoSaneante(app);
  await registrarRotasPatrimonio(app);
  await registrarRotasTiposPatrimonio(app);
  await registrarRotasUnidadesMedida(app);
  await registrarRotasCatalogoCompras(app);
  await registrarRotasEstoqueCompras(app);
  await registrarRotasAgendaPedidos(app);
  await registrarRotasPedidoCompra(app);
  await registrarRotasPedidosReceber(app);
  await registrarRotasHorariosEmpresa(app);
  await registrarRotasFeriados(app);
  // Compras/Empresa (migração para React, 22/12/2026)
  await registrarRotasSalarioMinimo(app);
  await registrarRotasEmpresa(app);
  await registrarRotasFornecedores(app);
  await registrarRotasContratos(app);
  await registrarRotasCotacao(app);
  if (cotacaoExterna) await registrarRotasPublicasCotacao(app);
  // fim Compras/Empresa
  await registrarRotasFichas(app);
  await registrarRotasEstoqueCascata(app);
  await registrarRotasParametrosCusto(app);
  await registrarRotasLocaisProducao(app);
  await registrarRotasPedidosProducao(app);
  await registrarRotasAgendasProducao(app);
  await registrarRotasIngredientes(app);
  await registrarRotasFichasTecnicas(app);
  await registrarRotasAgenda(app);
  await registrarRotasPerfis(app);
  await registrarRotasDpParametros(app);
  await registrarRotasDpHorarios(app);
  await registrarRotasConplus(app);
  await registrarRotasDpPostos(app);
  await registrarRotasDpMapaLoja(app);
  await registrarRotasDpColaboradores(app);
  await registrarRotasDpAdmissao(app);
  await registrarRotasDpUniformes(app);
  await registrarRotasDpOcorrencias(app);
  await registrarRotasDpSetorEtapas(app);
  await registrarRotasDpRotinaSetor(app);
  await registrarRotasDpPgr(app);
  await registrarRotasTiposExame(app);
  await registrarRotasDpTreinamentos(app);
  await registrarRotasDpPonto(app);
  await registrarRotasDpAvaliacaoSetor(app);
  await registrarRotasDpPlanoCargos(app);
  await registrarRotasConvites(app);
  await registrarRotasVendasPdv(app);
  await registrarRotasComandasCreare(app);
  await registrarRotasExtratoTnp(app);
  await registrarRotasCartoes(app);
  await registrarRotasWhatsapp(app);

  // Telas novas em React (servidor/telas, gerado em telas/dist), em /novo/ no mesmo domínio do site.
  // Em produção o Vercel repassa /novo/* e /api/* para cá; rota interna sem arquivo cai no index.html
  // dele (SPA). O app Nuxt que ficava em /app/ foi apagado em 25/12/2026 (Rodrigo).
  const spas = [
    { prefixo: "/novo/", pasta: pastaTelas }
  ].filter((spa) => existsSync(spa.pasta));
  for (const spa of spas) {
    await app.register(fastifyStatic, { root: spa.pasta, prefix: spa.prefixo, decorateReply: false });
  }
  if (spas.length > 0) {
    app.setNotFoundHandler((request, reply) => {
      const spa = request.method === "GET" ? spas.find((s) => request.url.startsWith(s.prefixo)) : undefined;
      if (spa) return reply.type("text/html").send(readFileSync(join(spa.pasta, "index.html")));
      return reply.status(404).send(problema(404, "Não encontrado", "NOT_FOUND"));
    });
  }

  if (env.SERVIR_SITE === "1") {
    await app.register(fastifyStatic, { root: pastaSite, index: ["index.html"] });
  }

  return app;
}
