import {
  GRUPO_ROTULO,
  NIVEL_ROTULO,
  type Grupo,
  type Nivel,
  type NivelPunicao,
  type Passo,
} from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import type { CatalogoLinha, CatalogoLinhaEnvio, CatalogoResposta } from "@cicluz/shared/dp/ocorrencias.ts";
import { TIPO_ROTULO, tipoDoRotulo, type Tipo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { pedir } from "../../api/dp.ts";
import { categoriaPorId as documentoPorId, enderecoDoModelo, MODELOS } from "../documentos/categorias.ts";

// DES - Tipos de Ocorrência no servidor (DP bloco 08c; antes dist/dp/ocorrencias-catalogo-api.js): o catálogo (tipo + grupo + categoria +
// subcategoria + nível + documento + revisões) e a escada por reincidência moram em /api/dp/ocorrencias-catalogo. Aqui: a conversão entre
// o formato das telas e o da API e a cópia em memória que as telas leem na hora (cada mudança avisa por
// "cicluz-ocorrencias-catalogo-atualizado"). O que ficou no aparelho vai ao servidor por transferencia.ts.

const CONFLITO = "CATALOGO_VERSAO";
const SEM_RESPOSTA = "A resposta do servidor não chegou inteira. Abra a tela de novo e confira antes de repetir.";
const MENSAGEM: Record<string, string> = {
  [CONFLITO]: "Alguém alterou este cadastro agora. A lista foi atualizada: abra de novo e refaça a alteração.",
  CATALOGO_REPETIDO: "Já existe um cadastro ativo deste tipo para esta categoria e subcategoria. Edite o existente.",
};

export type Linha = {
  id: string;
  versao: number;
  tipo: string;
  /** O rótulo do tipo ("ADVERTÊNCIA"). */
  type: string;
  grupo: Grupo;
  nivel: Nivel | null;
  catId: string;
  name: string;
  subId: string;
  subcategory: string;
  docCatId: string;
  active: boolean;
  atualizadoEm: string;
  config: { severity: string; needsDP: boolean; needsLegal: boolean; guidance: string };
};
export type Estado = Omit<CatalogoResposta, "linhas"> & { linhas: Linha[] };
/** O cadastro como a tela o grava. */
export type Cadastro = {
  type: string;
  grupo: Grupo;
  nivel: Nivel | null;
  catId: string;
  name: string;
  subId: string;
  subcategory: string;
  docCatId: string;
  needsDP: boolean;
  needsLegal: boolean;
  guidance: string;
  active: boolean;
};
/** conflito: outro aparelho gravou antes; a tela relê a lista. */
export type Falha = { erro: string; conflito: boolean };
export type Gravado = { erro?: undefined; id: string } | Falha;

// ---------- Servidor → tela ----------
const daTela = (l: CatalogoLinha): Linha => ({
  id: l.id,
  versao: l.versao,
  tipo: l.tipo,
  type: (TIPO_ROTULO as Record<string, string>)[l.tipo] || l.tipo,
  grupo: l.grupo,
  nivel: l.nivel,
  catId: l.categoriaId,
  name: l.categoriaNome,
  subId: l.subcategoriaId || "",
  subcategory: l.subcategoriaNome || "",
  docCatId: l.documentoId || "none",
  active: !!l.ativo,
  atualizadoEm: l.atualizadoEm,
  config: {
    severity: l.nivel ? NIVEL_ROTULO[l.nivel] : "",
    needsDP: !!l.exigeDp,
    needsLegal: !!l.exigeJuridico,
    guidance: l.orientacao || "",
  },
});

// ---------- Tela → servidor ----------
const texto = (v: string, max: number) => v.trim().slice(0, max) || null;
export const paraEnvio = (tipo: Tipo, f: Omit<Cadastro, "type">): Omit<CatalogoLinhaEnvio, "versao"> => ({
  tipo,
  grupo: f.grupo,
  nivel: f.nivel,
  categoriaId: f.catId,
  categoriaNome: f.name,
  subcategoriaId: texto(f.subId, 64),
  subcategoriaNome: texto(f.subcategory, 200),
  documentoId: f.docCatId && f.docCatId !== "none" ? f.docCatId : null,
  exigeDp: f.needsDP,
  exigeJuridico: f.needsLegal,
  orientacao: texto(f.guidance, 1000),
  ativo: f.active,
});

// ---------- Cópia em memória (as telas leem na hora) ----------
let atual: Estado | null = null;
export const estado = () => atual;
export function guardar(d: CatalogoResposta) {
  atual = { ...d, linhas: d.linhas.map(daTela), podeEditar: !!d.podeEditar, podeEditarEscala: !!d.podeEditarEscala };
  window.dispatchEvent(new CustomEvent("cicluz-ocorrencias-catalogo-atualizado"));
}
/** Uma resposta sem o catálogo (a conexão caiu no meio dela) é falha, não sucesso. */
export async function chamar<T extends CatalogoResposta>(metodo: string, caminho: string, corpo?: unknown) {
  const r = await pedir<T>(metodo, "ocorrencias-catalogo" + caminho, corpo);
  if (!r.ok || r.data?.linhas) return r;
  return { ok: false as const, status: 0, codigo: "", erro: SEM_RESPOSTA, campos: "" };
}
export const falha = (r: { codigo: string; erro: string; campos: string }): Falha => ({
  erro: MENSAGEM[r.codigo] || r.campos || r.erro,
  conflito: r.codigo === CONFLITO,
});

/** Lê o servidor; devolve o erro, ou null. */
export async function ler(): Promise<string | null> {
  const r = await chamar("GET", "");
  if (r.ok) {
    guardar(r.data);
    return null;
  }
  return r.status === 403
    ? "Sua conta não tem acesso aos tipos de ocorrência. Peça a liberação de Pessoas em Configurações › Usuários."
    : falha(r).erro;
}
async function gravarEm(metodo: string, caminho: string, corpo: unknown): Promise<Gravado> {
  const r = await chamar<CatalogoResposta & { id: string }>(metodo, caminho, corpo);
  if (!r.ok) return falha(r);
  guardar(r.data);
  return { id: r.data.id };
}
/** id null: cadastro novo; senão, a versão lida vai junto. */
export async function gravar(id: string | null, f: Cadastro, versao: number | null): Promise<Gravado> {
  const tipo = tipoDoRotulo(f.type);
  if (!tipo) return { erro: "Selecione o tipo de ocorrência.", conflito: false };
  const corpo = { ...paraEnvio(tipo, f), versao: id ? versao : null };
  return gravarEm(id ? "PUT" : "POST", id ? "/" + encodeURIComponent(id) : "", corpo);
}
export const gravarEscala = (nivel: NivelPunicao, versao: number, passos: Passo[]) =>
  gravarEm("PUT", "/escala/" + encodeURIComponent(nivel), { versao, passos });

// ---------- O que as telas leem ----------
export const linhas = () => atual?.linhas ?? [];
export const porId = (id: string | null | undefined) => linhas().find((c) => c.id === id);
const porNome = (a: Linha, b: Linha) =>
  a.name.localeCompare(b.name, "pt-BR") || a.subcategory.localeCompare(b.subcategory, "pt-BR");
export const doTipo = (tipo: string, todas?: boolean) =>
  linhas()
    .filter((c) => c.type === tipo && (todas || c.active))
    .sort(porNome);
export const emOrdem = () => [...linhas()].sort((a, b) => a.type.localeCompare(b.type, "pt-BR") || porNome(a, b));

export const nomeDaLinha = (c: { name: string; subcategory: string } | null | undefined) =>
  c ? c.name + (c.subcategory ? " · " + c.subcategory : "") : "—";
export const nomeDoDocumento = (c: { docCatId: string }) =>
  c.docCatId === "none" ? "Sem documento associado" : documentoPorId(c.docCatId)?.name || "Documento não encontrado";
/** Documento associado: modelo em Documentações (quando a empresa já enviou o PDF). */
export function documentoDaLinha(c: Linha | null | undefined): { name: string; url?: string; note?: string } | null {
  if (!c || c.docCatId === "none") return null;
  const m = MODELOS[c.docCatId];
  const name = nomeDoDocumento(c);
  if (m) return { name, url: enderecoDoModelo(m.pdf) };
  return { name, note: "Sem modelo da empresa em Documentações: anexe o documento assinado." };
}
export const textoDoGrupo = (c: Linha | null | undefined) => (c?.grupo ? GRUPO_ROTULO[c.grupo] : "—");
export const textoDoNivel = (c: Linha | null | undefined) => (c?.nivel ? NIVEL_ROTULO[c.nivel] : "Não definido");
