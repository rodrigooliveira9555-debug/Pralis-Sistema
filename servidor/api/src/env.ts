import { z } from "zod";
import { lerChaveMestra } from "./cripto/dados-pessoais.ts";

const segredoDev = "dev-secret-change-me-dev-secret-change-me";

const envSchema = z.object({
  // Enum fechado: um typo (ex.: "prod") derruba o boot em vez de desligar os cuidados de produção.
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url().default("postgresql://cicluz:cicluz@localhost:5545/cicluz"),
  BETTER_AUTH_SECRET: z.string().min(32).default(segredoDev),
  // Endereço público por onde o navegador fala com a API (em produção, o próprio domínio do site,
  // porque o Vercel repassa /api/* para cá e o cookie fica sendo do site).
  AUTH_BASE_URL: z.string().url().default("http://localhost:4200"),
  WEB_ORIGINS: z.string().default("http://localhost:4200"),
  PORT: z.coerce.number().int().default(4200),
  HOST: z.string().default("0.0.0.0"),
  // "1" = a API também entrega o site de dist/ (desenvolvimento local ou servidor único).
  SERVIR_SITE: z.enum(["0", "1"]).default("0"),
  // Quantos proxies ficam na frente da API (ex.: Vercel → Traefik = 2). É o que define de onde sai o
  // IP real do cliente para o limite de tentativas. 0 = sem proxy: X-Forwarded-For é ignorado (um
  // atacante não consegue trocar de "IP" a cada tentativa só mudando o cabeçalho).
  PROXIES_CONFIAVEIS: z.coerce.number().int().min(0).max(5).default(0),
  // Vendas dos PDVs: o S2 lê do Sistema Pralis (S1) ao vivo, com o token de leitura que o S1 aceita
  // (S2_LEITURA_TOKEN lá). Sem os dois, a tela avisa que a integração não está configurada.
  // Vazio = desligado (o compose do Coolify entrega "" quando a variável não está no painel).
  S1_VENDAS_URL: z.union([z.literal(""), z.string().url()]).default(""),
  S1_VENDAS_TOKEN: z.string().default(""),
  // A empresa do S2 que pode ver essas vendas (o token do S1 é de uma loja só). Vazio = leitura desligada.
  S1_VENDAS_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  // Extrato da Caixa PJ da TNP (Open Finance pelo Meu Pluggy): o coletor da TNP (GET /api/v1/extrato) e o token
  // dele (S2_TOKEN lá). A empresa do S2 que pode ver. Vazio = desligado.
  TNP_EXTRATO_URL: z.union([z.literal(""), z.string().url()]).default(""),
  TNP_EXTRATO_TOKEN: z.string().default(""),
  TNP_EXTRATO_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  // Extrato do restaurante HORA (Bradesco PJ + cartão), outro coletor do Meu Pluggy: mesmo contrato, token próprio.
  HORA_EXTRATO_URL: z.union([z.literal(""), z.string().url()]).default(""),
  HORA_EXTRATO_TOKEN: z.string().default(""),
  HORA_EXTRATO_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  // Extrato da Padaria Lisboa, terceiro coletor do Meu Pluggy: mesmo contrato, token próprio.
  LISBOA_EXTRATO_URL: z.union([z.literal(""), z.string().url()]).default(""),
  LISBOA_EXTRATO_TOKEN: z.string().default(""),
  LISBOA_EXTRATO_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  // Vendas de cartão (Stone): o painel Stone de cada negócio (GET /api/v1/dados), o token dele (S2_TOKEN lá) e a
  // empresa do S2 que pode ver. Vazio = desligado.
  CARTOES_TNP_URL: z.union([z.literal(""), z.string().url()]).default(""),
  CARTOES_TNP_TOKEN: z.string().default(""),
  CARTOES_TNP_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  CARTOES_HORA_URL: z.union([z.literal(""), z.string().url()]).default(""),
  CARTOES_HORA_TOKEN: z.string().default(""),
  CARTOES_HORA_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  CARTOES_LISBOA_URL: z.union([z.literal(""), z.string().url()]).default(""),
  CARTOES_LISBOA_TOKEN: z.string().default(""),
  CARTOES_LISBOA_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  // WhatsApp pela Evolution API, só TESTE (decisão do Marco, 10/12/2026). Desligado por padrão: sem LIGADO=1 e tudo preenchido, as
  // telas abrem o link wa.me como antes. NUMEROS_TESTE é obrigatória: número fora dela nunca recebe envio (cai no wa.me).
  EVOLUTION_LIGADO: z.enum(["0", "1"]).default("0"),
  EVOLUTION_URL: z.union([z.literal(""), z.string().url()]).default(""),
  EVOLUTION_API_KEY: z.string().default(""),
  EVOLUTION_INSTANCIA: z.string().max(100).default(""),
  EVOLUTION_EMPRESA_ID: z.union([z.literal(""), z.string().uuid()]).default(""),
  EVOLUTION_WEBHOOK_SEGREDO: z.union([z.literal(""), z.string().min(32)]).default(""),
  EVOLUTION_NUMEROS_TESTE: z.string().default(""),
  // Cotação: a página que o fornecedor abre pelo link, SEM login (/api/publico/cotacao). Desligada por padrão: só o valor exato "ligado"
  // abre. Ausente, vazia ou qualquer outro valor: as rotas nem existem. Texto livre de propósito, para um valor errado não derrubar o boot.
  COTACAO_LINK_EXTERNO: z.string().default(""),
  // Chave mestra dos dados pessoais do DP (D-02): 32 bytes em base64 (openssl rand -base64 32), só no painel do
  // Coolify. Vazio = o sistema sobe, mas qualquer gravação/leitura de CPF ou salário falha com aviso claro.
  // Preenchida errado = o boot falha (melhor parar do que gravar com chave quebrada).
  DADOS_PESSOAIS_CHAVE: z
    .string()
    .default("")
    .refine((valor) => {
      if (!valor) return true;
      try {
        lerChaveMestra(valor);
        return true;
      } catch {
        return false;
      }
    }, "DADOS_PESSOAIS_CHAVE precisa ter 32 bytes em base64 (gere com: openssl rand -base64 32)")
});

const lido = envSchema.parse(process.env);

export const origensWebPermitidas = lido.WEB_ORIGINS.split(",")
  .map((origem) => origem.trim())
  .filter(Boolean);

if (lido.NODE_ENV === "production") {
  if (lido.BETTER_AUTH_SECRET === segredoDev) {
    throw new Error("BETTER_AUTH_SECRET de desenvolvimento em produção: defina um segredo próprio");
  }
  // Sem https o cookie de sessão sai sem Secure.
  if (![lido.AUTH_BASE_URL, ...origensWebPermitidas].every((url) => url.startsWith("https://"))) {
    throw new Error("Em produção, AUTH_BASE_URL e WEB_ORIGINS precisam ser https");
  }
  // O token de leitura das vendas não pode trafegar em texto aberto.
  if (lido.S1_VENDAS_URL && !lido.S1_VENDAS_URL.startsWith("https://")) {
    throw new Error("Em produção, S1_VENDAS_URL precisa ser https");
  }
  if (lido.TNP_EXTRATO_URL && !lido.TNP_EXTRATO_URL.startsWith("https://")) {
    throw new Error("Em produção, TNP_EXTRATO_URL precisa ser https");
  }
  if (lido.HORA_EXTRATO_URL && !lido.HORA_EXTRATO_URL.startsWith("https://")) {
    throw new Error("Em produção, HORA_EXTRATO_URL precisa ser https");
  }
  if (lido.LISBOA_EXTRATO_URL && !lido.LISBOA_EXTRATO_URL.startsWith("https://")) {
    throw new Error("Em produção, LISBOA_EXTRATO_URL precisa ser https");
  }
  // A apikey da Evolution também não trafega em texto aberto.
  for (const nome of ["CARTOES_TNP_URL", "CARTOES_HORA_URL", "CARTOES_LISBOA_URL", "EVOLUTION_URL"] as const) {
    if (lido[nome] && !lido[nome].startsWith("https://")) throw new Error(`Em produção, ${nome} precisa ser https`);
  }
}

export const env = lido;
/** O fornecedor pode responder a cotação pelo link, sem login? Só com COTACAO_LINK_EXTERNO=ligado, exatamente assim. */
export const cotacaoLinkExternoLigado = () => env.COTACAO_LINK_EXTERNO === "ligado";
