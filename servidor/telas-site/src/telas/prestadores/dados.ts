import type { Endereco, Prestador, Prestadores } from "../exames/tipos.ts";
import { errosDoPrestador, enderecosUsados, porNome, type EnderecoNovo, type Rascunho } from "./regras.ts";

// Os prestadores deste aparelho (cicluz-prestadores-v1, sincronizado), com o mesmo JSON do antigo dist/prestadores.js. Na primeira
// abertura grava o prestador que a tela de exames já usava (AcessaMed+ Trabalho, as duas unidades), para os exames antigos continuarem a
// achar o endereço pela chave antiga (legacyKey). Nenhum outro é criado aqui: o DP cadastra com os endereços reais. Nada é apagado, e
// leitura que falha trava a gravação.

const KEY = "cicluz-prestadores-v1";
type Documento = { version: number; seeded: boolean; providers: Prestador[] };

const SEMENTE = {
  name: "AcessaMed+ Trabalho",
  service: "Medicina do Trabalho",
  phone: "(32) 3031-6269",
  mobile: "(32) 99813-4294",
  site: "www.acessamedmais.com.br",
  hours: "Horário de atendimento: de segunda a sexta-feira, das 7h às 19h.",
  notes:
    "Pagamento: boleto bancário com vencimento dez dias fora o mês em que o exame foi realizado. É reservado o direito de não atender cliente com débito vencido.",
  addresses: [
    { label: "Centro", street: "Av. Getúlio Vargas, 209 e 245", city: "Juiz de Fora — MG", legacyKey: "CENTRO" },
    { label: "Benfica", street: "R. Martins Barbosa, 175", city: "Juiz de Fora — MG", legacyKey: "BENFICA" },
  ],
};

let dados: Documento = { version: 1, seeded: false, providers: [] };
let erroLeitura = false;
const agora = () => new Date().toISOString();
const novoId = () => crypto.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);

export const leituraFalhou = () => erroLeitura;
export const todos = () => dados.providers;

export function ler() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s) {
      if (s.version !== 1 || !Array.isArray(s.providers)) throw new Error("formato");
      dados = s;
    }
    erroLeitura = false;
  } catch {
    erroLeitura = true;
  }
  if (erroLeitura || dados.seeded) return;
  dados.seeded = true;
  dados.providers.push({
    id: novoId(),
    ...SEMENTE,
    active: true,
    createdAt: agora(),
    history: [],
    addresses: SEMENTE.addresses.map((a) => ({ id: novoId(), ...a, active: true })),
  });
  try {
    localStorage.setItem(KEY, JSON.stringify(dados));
  } catch {
    // Sem espaço: vale na memória e tenta de novo na próxima leitura.
  }
}

/** Muda e grava; se não der, volta ao que estava e devolve false. */
function gravar(mudar: (d: Documento) => void): boolean {
  const antes = structuredClone(dados);
  try {
    if (erroLeitura) throw new Error("leitura");
    mudar(dados);
    localStorage.setItem(KEY, JSON.stringify(dados));
    return true;
  } catch {
    dados = antes;
    return false;
  }
}

const porId = (id: string) => dados.providers.find((p) => p.id === id) ?? null;

/** Confere e grava (novo, ou a edição de um que existe). Devolve o que impede salvar, ou "". */
export function salvar(rascunho: Rascunho, enderecos: EnderecoNovo[], editando: string | null): string {
  ler();
  const erros = errosDoPrestador(rascunho, enderecos, dados.providers, editando);
  if (erros) return erros;
  const gravado = gravar((d) => {
    const addresses: Endereco[] = enderecosUsados(enderecos).map((a) => ({
      id: a.id || novoId(),
      label: a.label.trim(),
      street: a.street.trim(),
      city: a.city.trim(),
      legacyKey: a.legacyKey || "",
      active: a.active !== false,
    }));
    const p = editando ? d.providers.find((x) => x.id === editando) : undefined;
    if (editando && !p) throw new Error("sumiu"); // a sincronização tirou o prestador: não cria outro no lugar
    if (p) {
      (p.history ??= []).push({
        at: agora(),
        before: {
          name: p.name,
          service: p.service,
          phone: p.phone,
          active: p.active,
          addresses: p.addresses.map((a) => ({ ...a })),
        },
      });
      Object.assign(p, rascunho, { updatedAt: agora(), addresses });
    } else d.providers.push({ id: novoId(), ...rascunho, addresses, createdAt: agora(), history: [] });
  });
  return gravado ? "" : "Não foi possível salvar neste navegador.";
}

/** Desativa ou reativa: exame já agendado continua com o prestador. */
export const alternarAtivo = (id: string) =>
  gravar((d) => {
    const p = d.providers.find((x) => x.id === id);
    if (!p) return;
    (p.history ??= []).push({ at: agora(), before: { active: p.active } });
    p.active = !p.active;
    p.updatedAt = agora();
  });

/** window.CicluzProviders: lido pela Agenda e pelas telas de exame. */
export const PONTE: Prestadores = {
  list: ({ service, activeOnly = true } = {}) => {
    ler();
    return dados.providers
      .filter((p) => (!service || p.service === service) && (!activeOnly || p.active))
      .sort(porNome);
  },
  byId: porId,
  /** "prestador|endereço" (de agora) ou a chave antiga dos exames, como CENTRO. */
  resolve(chave) {
    ler();
    if (!chave) return null;
    if (chave.includes("|")) {
      const [prestador = "", endereco] = chave.split("|");
      const provider = porId(prestador);
      const address = provider?.addresses.find((a) => a.id === endereco);
      return provider && address ? { provider, address } : null;
    }
    for (const provider of dados.providers) {
      const address = provider.addresses.find((a) => a.legacyKey === chave);
      if (address) return { provider, address };
    }
    return null;
  },
};
