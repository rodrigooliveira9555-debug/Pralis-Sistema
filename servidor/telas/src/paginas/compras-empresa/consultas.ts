import { formatarNomeSistema } from "@cicluz/shared";

// Consultas públicas de CNPJ e de CEP, para preencher cadastro (15/11/2026, pedido do Rodrigo; telas novas, 22/12/2026). Chamada externa:
// BrasilAPI (https://brasilapi.com.br), direto do navegador. Vai SÓ o número do CNPJ (dado público de empresa) ou do CEP; nunca CPF, nome
// nem contato. Tem tempo limite e nunca trava o formulário: sem internet ou com o serviço fora do ar devolve { erro } e a pessoa digita à
// mão. Mesmo comportamento de dist/consultas-publicas.js (que os cadastros do site antigo ainda usam; sai com eles).
const BASE = "https://brasilapi.com.br/api";
const TEMPO_LIMITE_MS = 8000;
const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const texto = (v: unknown) =>
  formatarNomeSistema(
    String(v ?? "")
      .replace(/\s+/g, " ")
      .trim(),
  );
export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];
const uf = (v: unknown) => {
  const u = String(v ?? "")
    .trim()
    .toUpperCase();
  return UFS.includes(u) ? u : "";
};
export const cepMask = (v: string) => {
  const d = digitos(v).slice(0, 8);
  return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
};
export type Falha = { erro: "nao-encontrado" | "indisponivel" | "invalido"; motivo?: string };
export type EnderecoConsulta = {
  cep: string;
  logradouro: string;
  numero?: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
};
export const FALHA: Record<Falha["erro"], string> = {
  "nao-encontrado": "não encontrado",
  indisponivel: "consulta indisponível agora",
  invalido: "inválido",
};

async function buscar(caminho: string): Promise<{ dados: Record<string, unknown> } | Falha> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const r = await fetch(BASE + caminho, {
      signal: controle.signal,
      headers: { Accept: "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (r.status === 404) return { erro: "nao-encontrado" };
    if (!r.ok)
      return {
        erro: "indisponivel",
        motivo: r.status === 429 ? "limite de consultas do serviço" : "o serviço respondeu com erro " + r.status,
      };
    return { dados: (await r.json()) as Record<string, unknown> };
  } catch (e) {
    return {
      erro: "indisponivel",
      motivo: e instanceof Error && e.name === "AbortError" ? "tempo esgotado" : "sem conexão com o serviço",
    };
  } finally {
    clearTimeout(relogio);
  }
}

/** Dados públicos da empresa pelo CNPJ (14 dígitos). */
export async function consultarCnpj(
  numero: string,
): Promise<{ dados: { razaoSocial: string; nomeFantasia: string; endereco: EnderecoConsulta } } | Falha> {
  const n = digitos(numero);
  if (n.length !== 14) return { erro: "invalido" };
  const r = await buscar("/cnpj/v1/" + n);
  if ("erro" in r) return r;
  const j = r.dados;
  const tipo = texto(j["descricao_tipo_de_logradouro"]);
  const rua = texto(j["logradouro"]);
  return {
    dados: {
      razaoSocial: texto(j["razao_social"]),
      nomeFantasia: texto(j["nome_fantasia"]),
      endereco: {
        cep: cepMask(String(j["cep"] ?? "")),
        logradouro: tipo && rua && !rua.toUpperCase().startsWith(tipo.toUpperCase()) ? tipo + " " + rua : rua,
        numero: texto(j["numero"]),
        complemento: texto(j["complemento"]),
        bairro: texto(j["bairro"]),
        cidade: texto(j["municipio"]),
        uf: uf(j["uf"]),
      },
    },
  };
}

/** Endereço pelo CEP (8 dígitos). */
export async function consultarCep(numero: string): Promise<{ dados: EnderecoConsulta } | Falha> {
  const n = digitos(numero);
  if (n.length !== 8) return { erro: "invalido" };
  const r = await buscar("/cep/v2/" + n);
  if ("erro" in r) return r;
  const j = r.dados;
  return {
    dados: {
      cep: cepMask(String(j["cep"] ?? "")),
      logradouro: texto(j["street"]),
      bairro: texto(j["neighborhood"]),
      cidade: texto(j["city"]),
      uf: uf(j["state"]),
    },
  };
}
