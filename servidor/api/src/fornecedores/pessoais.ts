import { Fornecedores as F, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { conferirChaveDaEmpresa } from "../cripto/conferencia.ts";
import { cifrar, decifrar, hashBusca, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { gravarNoCompras } from "../producao/compras-documento.ts";
import { gravarPessoais, listarPessoais, type LinhaPessoal, type NovaLinhaPessoal } from "./fornecedores.repository.ts";

// Os dados pessoais dos fornecedores (migração para React, 22/12/2026; migration 0102; CLAUDE.md 7.5; P-107): cifrados campo a campo, fora do
// documento do Compras. O que é aberto e o que é pessoal: Fornecedores.separar (servidor/shared/src/fornecedores.ts).
//
// A cópia (os dados do aparelho são sagrados): todo registro do documento que ainda tem dado pessoal vai para a tabela, com o original
// inteiro cifrado ao lado, e o documento fica só com a parte aberta, na mesma transação e com a trava de versão. Marca:
// migracoes.fornecedoresServidor. Sem a chave (DADOS_PESSOAIS_CHAVE), nada é copiado nem mexido. A conferência olha o documento sempre, não
// só a marca: um aparelho com a página antiga aberta pode devolver um registro com dado pessoal.
export const ENTIDADE = "fornecedor";
const CTX = {
  cpf: "fornecedores_pessoais.cpf",
  razaoSocial: "fornecedores_pessoais.razao_social",
  whatsapp: "fornecedores_pessoais.whatsapp",
  email: "fornecedores_pessoais.email",
  pessoais: "fornecedores_pessoais.pessoais",
  original: "fornecedores_pessoais.original"
} as const;
export type Doc = Record<string, unknown>;
type Quem = Pick<PerfilSessao, "usuarioId"> & { empresa: { id: string } };

export const podeVerPessoais = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, F.PERMISSAO_DADOS_PESSOAIS_FORNECEDORES);
export const chavesOuNada = (): ChavesDadosPessoais | null => {
  try {
    return chavesDadosPessoais();
  } catch {
    return null;
  }
};
export const registros = (doc: Doc | null): Doc[] => (Array.isArray(doc?.["fornecedores"]) ? (doc["fornecedores"] as unknown[]).filter((x): x is Doc => Boolean(x) && typeof x === "object") : []);

/* ---------- Cifra ---------- */
export function linhaCifrada(chaves: ChavesDadosPessoais, quem: Quem, id: string, pessoais: Doc): NovaLinhaPessoal {
  const { razaoSocial, whatsapp, email, documento, ...resto } = pessoais;
  const t = (v: unknown) => (v == null ? "" : String(v));
  const digitos = t(documento).replace(/\D/g, "");
  const ehCpf = digitos.length === 11;
  const cifra = (v: string, ctx: string) => (v ? cifrar(chaves, v, ctx) : null);
  return {
    empresaId: quem.empresa.id,
    id,
    cpfCifrado: ehCpf ? cifra(t(documento), CTX.cpf) : null,
    cpfHash: ehCpf ? hashBusca(chaves, "cpf", digitos) : null,
    razaoSocialCifrada: cifra(t(razaoSocial), CTX.razaoSocial),
    whatsappCifrado: cifra(t(whatsapp), CTX.whatsapp),
    emailCifrado: cifra(t(email), CTX.email),
    // Documento que não é CPF nem CNPJ (cadastro de antes) segue no bloco.
    pessoaisCifrado: cifrar(chaves, JSON.stringify(ehCpf || !t(documento) ? resto : { ...resto, documento }), CTX.pessoais),
    criadoPor: quem.usuarioId,
    atualizadoPor: quem.usuarioId
  };
}
export function abrirLinha(chaves: ChavesDadosPessoais, l: LinhaPessoal): Doc {
  const abrir = (v: string | null, ctx: string) => (v ? decifrar(chaves, v, ctx) : "");
  const resto = JSON.parse(decifrar(chaves, l.pessoaisCifrado, CTX.pessoais)) as Doc;
  return {
    ...resto,
    razaoSocial: abrir(l.razaoSocialCifrada, CTX.razaoSocial),
    whatsapp: abrir(l.whatsappCifrado, CTX.whatsapp),
    email: abrir(l.emailCifrado, CTX.email),
    ...(l.cpfCifrado ? { documento: abrir(l.cpfCifrado, CTX.cpf) } : {})
  };
}
/** O registro inteiro de um fornecedor: a parte aberta do documento com os dados pessoais da tabela. */
export const completo = (chaves: ChavesDadosPessoais | null, aberto: Doc, linha: LinhaPessoal | undefined | null): Doc => (linha && chaves ? F.juntar(aberto, abrirLinha(chaves, linha)) : aberto);

/* ---------- A cópia do documento para a tabela ---------- */
export const precisaCopiar = (doc: Doc | null) => registros(doc).some(F.temDadoPessoal);

/** Copia os dados pessoais que ainda estão no documento, dentro da transação; devolve quantos fornecedores entraram na tabela. */
export async function copiarDoDocumento(tx: TransacaoBanco, quem: Quem, chaves: ChavesDadosPessoais): Promise<number> {
  // Com a chave errada, tudo seria cifrado com ela: antes da cópia, a chave tem de abrir o que a empresa já tem cifrado.
  await conferirChaveDaEmpresa(tx, quem.empresa.id, chaves);
  const naTabela = new Map((await listarPessoais(tx, quem.empresa.id)).map((l) => [l.id, l]));
  const novas: { id: string; pessoais: Doc; original: Doc }[] = [];
  await gravarNoCompras(tx, quem, (doc) => {
    if (!precisaCopiar(doc)) return { doc, entraram: 0 };
    const vistos = new Set<string>();
    const fornecedores = registros(doc).map((f) => {
      // Registro antigo sem id, com id repetido ou longo demais ganha um id novo (não trava a cópia).
      const idOk = typeof f["id"] === "string" && f["id"].length >= 1 && f["id"].length <= 120 && !vistos.has(f["id"]);
      const id = idOk ? String(f["id"]) : F.novoId("f");
      vistos.add(id);
      if (!F.temDadoPessoal(f)) return { ...f, id };
      // Prestador antigo sem id: o id liga a parte aberta (funções) à parte cifrada (contato).
      const prestadores = Array.isArray(f["prestadores"]) ? (f["prestadores"] as Doc[]).map((p) => ({ ...p, id: p?.["id"] || F.novoId("pr") })) : undefined;
      const { aberto, pessoais } = F.separar({ ...f, id, ...(prestadores ? { prestadores } : {}) });
      const l = naTabela.get(id);
      if (!l) {
        novas.push({ id, pessoais, original: f });
        return aberto;
      }
      // Já na tabela (uma página antiga aberta regravou o documento): vale o da tabela; o que veio fica nas versões antigas do documento.
      return { ...aberto, whatsappValido: String(abrirLinha(chaves, l)["whatsapp"] ?? "").replace(/\D/g, "").length >= 10 };
    });
    const migracoes = (doc["migracoes"] && typeof doc["migracoes"] === "object" ? doc["migracoes"] : {}) as Doc;
    return { doc: { ...doc, fornecedores, migracoes: { ...migracoes, fornecedoresServidor: new Date().toISOString() } }, entraram: 1 };
  });
  for (const n of novas) await gravarPessoais(tx, { ...linhaCifrada(chaves, quem, n.id, n.pessoais), originalCifrado: cifrar(chaves, JSON.stringify(n.original), CTX.original) });
  if (novas.length)
    await registrarAuditoria(tx, { empresaId: quem.empresa.id, atorId: quem.usuarioId, entidade: ENTIDADE, entidadeId: "copia", acao: "criou", motivo: `Cópia dos dados pessoais de ${novas.length} fornecedor(es) do documento para o servidor (cifrados)` });
  return novas.length;
}

/** O WhatsApp de cada fornecedor pedido, para o link da cotação. Só para quem pode enviar cotações (quem chama confere). Sem a chave: vazio. */
export async function comWhatsapp<T extends { fornecedorId: string; whatsapp: string }>(empresaId: string, doc: Doc | null, convites: T[]): Promise<T[]> {
  if (!convites.length) return convites;
  const chaves = chavesOuNada();
  const linhas = new Map((await listarPessoais(banco, empresaId)).map((l) => [l.id, l]));
  const abertos = new Map(registros(doc).map((f) => [String(f["id"]), f]));
  const numero = new Map<string, string>();
  for (const c of convites)
    if (!numero.has(c.fornecedorId)) numero.set(c.fornecedorId, String(completo(chaves, abertos.get(c.fornecedorId) ?? {}, linhas.get(c.fornecedorId))["whatsapp"] ?? ""));
  return convites.map((c) => ({ ...c, whatsapp: numero.get(c.fornecedorId) ?? "" }));
}
