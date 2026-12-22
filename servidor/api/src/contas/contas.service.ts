import {
  ordenarContas,
  podeGravarDocumento,
  podeLerDocumento,
  salvarConta,
  type ContaCadastro,
  type ContaCadastroEntrada,
  type ContasCadastroResposta,
  type DocumentosDeContas,
  type PerfilSessao,
  type ResultadoContas
} from "@cicluz/shared";
import { listarDocumentos } from "../documentos/documentos.repository.ts";
import { gravarLote } from "../documentos/documentos.service.ts";
import { ErroDominio, proibido } from "../erros.ts";

// CNT - Grupos de Contas (migração para TypeScript, 22/12/2026; sem migration). O servidor grava nos dois documentos de sempre, com a versão,
// a trava e o histórico do gravarLote, que refaz a tabela `contas` na mesma transação. As telas antigas (Vendas, Caixa, Acesso por Tela)
// continuam lendo os documentos. Quem lê e quem grava: os mesmos de antes (podeLerDocumento / podeGravarDocumento).
const GRUPOS = "cicluz-ti-groups-v1";
const DETALHES = "cicluz-ti-account-details-v1";
const BIBLIOTECA = "cicluz-icon-library-v1";

const objeto = (valor: string | undefined): Record<string, unknown> => {
  if (!valor) return {};
  let v: unknown;
  try {
    v = JSON.parse(valor);
  } catch {
    // Documento estragado: não gravar por cima (nada se perde).
    throw new ErroDominio("O cadastro de contas guardado não pôde ser lido. Fale com o administrador.", 409, "CONTAS_ILEGIVEL");
  }
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
};
const texto = (v: unknown) => (typeof v === "string" ? v : "");

async function ler(perfil: PerfilSessao) {
  const linhas = new Map((await listarDocumentos(perfil.empresa.id)).map((l) => [l.chave, l]));
  const grupos = objeto(linhas.get(GRUPOS)?.valor ?? undefined);
  const contas = Array.isArray(grupos["contas"]) ? grupos["contas"].filter((x): x is string => typeof x === "string") : [];
  const docs = { grupos: { ...grupos, contas }, detalhes: objeto(linhas.get(DETALHES)?.valor ?? undefined) } as DocumentosDeContas;
  return { docs, linhas };
}

export async function obterCadastro(perfil: PerfilSessao): Promise<ContasCadastroResposta> {
  if (!podeLerDocumento(perfil, GRUPOS)) throw proibido("Você não pode ver o cadastro de contas.", "CONTAS_SEM_ACESSO");
  const { docs, linhas } = await ler(perfil);
  let custom: unknown = [];
  try {
    custom = objeto(linhas.get(BIBLIOTECA)?.valor ?? undefined)["custom"];
  } catch {
    // Sem a biblioteca, os ícones importados só não aparecem.
  }
  return {
    contas: docs.grupos.contas.map((nome): ContaCadastro => {
      const d = docs.detalhes[nome] ?? {};
      return { nome, documento: texto(d["document"]) || null, situacao: d["status"] === "INATIVA" ? "INATIVA" : "ATIVA", icone: texto(d["icon"]) || "transfer" };
    }),
    biblioteca: (Array.isArray(custom) ? (custom as Record<string, unknown>[]) : [])
      .filter((i) => /^custom-[\w-]+$/.test(texto(i?.["id"])) && texto(i["path"]))
      .map((i) => ({ id: texto(i["id"]), label: texto(i["label"]), path: texto(i["path"]) })),
    podeEditar: podeGravarDocumento(perfil, GRUPOS) && podeGravarDocumento(perfil, DETALHES)
  };
}

async function gravar(perfil: PerfilSessao, mudar: (docs: DocumentosDeContas) => ResultadoContas) {
  if (!podeGravarDocumento(perfil, GRUPOS) || !podeGravarDocumento(perfil, DETALHES))
    throw proibido("Você não pode mudar o cadastro de contas.", "CONTAS_SEM_ACESSO");
  const { docs, linhas } = await ler(perfil);
  const r = mudar(docs);
  if ("erro" in r) throw new ErroDominio(r.erro, 400, "CONTA_INVALIDA");
  // A versão lida vai junto: se outro aparelho gravou no meio, o lote inteiro é recusado (409) e nada se perde.
  await gravarLote(perfil, {
    itens: [
      { chave: GRUPOS, valor: JSON.stringify(r.docs.grupos), versaoBase: linhas.get(GRUPOS)?.versao ?? 0 },
      { chave: DETALHES, valor: JSON.stringify(r.docs.detalhes), versaoBase: linhas.get(DETALHES)?.versao ?? 0 }
    ]
  });
  return obterCadastro(perfil);
}

export const salvar = (perfil: PerfilSessao, entrada: ContaCadastroEntrada) => gravar(perfil, (docs) => salvarConta(docs, entrada));
export const ordenar = (perfil: PerfilSessao, nomes: string[]) => gravar(perfil, (docs) => ordenarContas(docs, nomes));
