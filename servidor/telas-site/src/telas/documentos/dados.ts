import { useSyncExternalStore } from "react";
import { documentoDoAparelho, novoId } from "../../site/documento.ts";
import { dataBR } from "../../site/formato.ts";
import { nomeDaSessao } from "../../site/sessao.ts";
import type { ArquivoGuardado } from "../exames/tipos.ts";
import { categoriaPorId, type Categoria } from "./categorias.ts";
import {
  estadoDaCategoria,
  estadoDoRegistro,
  pessoaisEmVigor,
  type DaPessoa,
  type Pessoal,
  type Registro,
} from "./regras.ts";

// cicluz-documentos-v1, no aparelho, com o mesmo JSON do antigo dist/documents.js: os registros de cada pessoa por categoria, o histórico e
// os documentos pessoais do Cadastro Completo. O conteúdo dos arquivos fica no IndexedDB (arquivos.ts), nunca aqui.

type Documento = { version: number; people: Record<string, DaPessoa> };
const doc = documentoDoAparelho<Documento>(
  "cicluz-documentos-v1",
  { version: 1, people: {} },
  (d) => d.version === 1 && !!d.people && typeof d.people === "object",
);
export const { ler } = doc;
export const NAO_SALVOU = "Não foi possível salvar neste navegador.";

// Quem desenha documentos se redesenha a cada gravação, em qualquer tela (a de Documentos, a Ficha, Receber Documentos).
let vez = 0;
const ouvintes = new Set<() => void>();
export const useDocumentos = () =>
  useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => vez,
  );
function gravar(mudar: (d: Documento) => void) {
  const ok = doc.gravar((d) => {
    const novo = structuredClone(d);
    mudar(novo);
    return novo;
  });
  if (ok) {
    vez++;
    for (const f of ouvintes) f();
  }
  return ok;
}

export const daPessoa = (id: string): DaPessoa | undefined => doc.dados().people[id];
export const daCategoria = (id: string, cat: string) => daPessoa(id)?.cats[cat] ?? { na: null, records: [] };
export const estadoDe = (id: string, cat: string) => estadoDaCategoria(daPessoa(id)?.cats[cat]);
export const pessoaisDe = (id: string) => pessoaisEmVigor(daPessoa(id));
export const registrosDe = (id: string, cat: string) =>
  daCategoria(id, cat).records.map((r) => ({ ...r, state: estadoDoRegistro(r) }));

const pessoaEm = (d: Documento, id: string) => (d.people[id] ??= { cats: {}, history: [] });
const categoriaEm = (d: Documento, id: string, cat: string) =>
  (pessoaEm(d, id).cats[cat] ??= { na: null, records: [] });
const anotar = (d: Documento, id: string, text: string) =>
  pessoaEm(d, id).history.push({ at: new Date().toISOString(), text });
const comRotulo = (cat: Categoria, r: { label: string }) => cat.name + (r.label ? " (" + r.label + ")" : "");

/** Muda um registro e anota no histórico da pessoa. */
export const mudarRegistro = (
  pessoaId: string,
  cat: Categoria,
  registroId: string,
  mudar: (r: Registro) => void,
  /** O que vai para o histórico, depois do nome do documento. */
  texto: string,
) =>
  gravar((d) => {
    const r = categoriaEm(d, pessoaId, cat.id).records.find((x) => x.id === registroId);
    if (!r) throw new Error("registro");
    mudar(r);
    anotar(d, pessoaId, comRotulo(cat, r) + ": " + texto);
  });

/** O arquivo de agora vai para os anteriores, com a conferência que tinha. */
export function guardarAnterior(r: Registro, reason: "substituído" | "removido") {
  (r.versions ??= []).push({
    files: r.files,
    receivedAt: r.receivedAt ?? null,
    checkedAt: r.checkedAt ?? null,
    checkedBy: r.checkedBy ?? "",
    endedAt: new Date().toISOString(),
    reason,
  });
}
export type Destino = { personId: string; cat: string; recordId: string | null; mode: "new" | "replace" };
export function anexar(
  onde: Destino,
  files: ArquivoGuardado[],
  recebido: { receivedAt: string; notes: string; origin: string },
) {
  const cat = categoriaPorId(onde.cat)!;
  return gravar((d) => {
    const k = categoriaEm(d, onde.personId, onde.cat);
    let r = onde.recordId ? k.records.find((x) => x.id === onde.recordId) : undefined;
    if (!r) {
      r = { id: novoId(), label: "", files: [], versions: [], createdAt: new Date().toISOString() };
      k.records.push(r);
    }
    if (r.files.length) guardarAnterior(r, "substituído");
    r.files = files;
    r.receivedAt = recebido.receivedAt;
    r.checkedAt = null;
    r.checkedBy = "";
    if (recebido.notes) r.notes = recebido.notes;
    if (recebido.origin) r.origin = recebido.origin;
    k.na = null;
    const feito =
      onde.mode === "replace"
        ? "documento substituído; aguardando nova conferência."
        : "documento anexado" +
          (recebido.origin ? " (origem: " + recebido.origin + ")" : "") +
          "; aguardando conferência.";
    anotar(d, onde.personId, comRotulo(cat, r) + ": " + feito);
  });
}
export const conferir = (pessoaId: string, cat: Categoria, registroId: string) =>
  mudarRegistro(
    pessoaId,
    cat,
    registroId,
    (r) => {
      r.checkedAt = new Date().toISOString();
      r.checkedBy = nomeDaSessao();
    },
    "conferido pelo DP.",
  );
export const removerAnexo = (pessoaId: string, cat: Categoria, registroId: string) =>
  mudarRegistro(
    pessoaId,
    cat,
    registroId,
    (r) => {
      guardarAnterior(r, "removido");
      Object.assign(r, { files: [], receivedAt: null, checkedAt: null, checkedBy: "" });
    },
    "anexo removido; documento pendente.",
  );
export const editarRegistro = (
  pessoaId: string,
  cat: Categoria,
  registroId: string,
  c: { label: string | null; receivedAt: string; notes: string },
) =>
  gravar((d) => {
    const r = categoriaEm(d, pessoaId, cat.id).records.find((x) => x.id === registroId)!;
    if (c.label !== null) r.label = c.label;
    r.receivedAt = c.receivedAt || null;
    r.notes = c.notes;
    anotar(d, pessoaId, cat.name + ": dados do registro atualizados.");
  });
export const novoRegistro = (pessoaId: string, cat: Categoria, label: string) =>
  gravar((d) => {
    const k = categoriaEm(d, pessoaId, cat.id);
    k.records.push({ id: novoId(), label, files: [], versions: [], createdAt: new Date().toISOString() });
    k.na = null;
    anotar(d, pessoaId, `${cat.name}: novo registro "${label}" criado.`);
  });
/** motivo null desfaz. */
export const naoAplicavel = (pessoaId: string, cat: Categoria, motivo: string | null) =>
  gravar((d) => {
    categoriaEm(d, pessoaId, cat.id).na =
      motivo === null ? null : { reason: motivo, at: new Date().toISOString(), by: nomeDaSessao() };
    anotar(
      d,
      pessoaId,
      cat.name +
        (motivo === null ? ": Não aplicável desfeito." : ": marcado como não aplicável. Justificativa: " + motivo),
    );
  });
/** A versão do Contrato de Trabalho entra como registro sem arquivo; devolve o id dele, ou null. */
export function vincularGerado(
  pessoaId: string,
  g: { versionId: string; label: string; at: string; model: string },
): string | null {
  const id = novoId();
  const ok = gravar((d) => {
    categoriaEm(d, pessoaId, "contrato").records.push({
      id,
      label: g.label,
      files: [],
      versions: [],
      generated: { versionId: g.versionId, at: g.at, model: g.model || "" },
      createdAt: new Date().toISOString(),
    });
    anotar(d, pessoaId, "Contrato de Trabalho: " + g.label + " gerado; aguardando assinatura.");
  });
  return ok ? id : null;
}

export type QualPessoal = Pick<Pessoal, "docType" | "owner" | "dependent"> & { dependentName?: string };
/** Documento do Cadastro Completo: o mesmo documento anexado de novo guarda o anterior como substituído. */
export const anexarPessoal = (pessoaId: string, q: QualPessoal, file: ArquivoGuardado) =>
  gravar((d) => {
    const at = new Date().toISOString();
    const lista = (pessoaEm(d, pessoaId).personal ??= []);
    for (const r of lista)
      if (!r.replacedAt && r.docType === q.docType && r.owner === q.owner && (r.dependent ?? null) === q.dependent)
        r.replacedAt = at;
    lista.push({
      id: novoId(),
      docType: q.docType,
      owner: q.owner,
      dependent: q.dependent,
      dependentName: q.dependentName || "",
      origin: "Cadastro Completo",
      at,
      file,
      checkedAt: null,
      checkedBy: "",
    });
    const dependente =
      q.owner === "dependente" ? " do dependente" + (q.dependentName ? " " + q.dependentName : "") : "";
    anotar(d, pessoaId, "Cadastro Completo: " + q.docType + dependente + " anexado.");
  });
export const conferirPessoal = (pessoaId: string, id: string) =>
  gravar((d) => {
    const r = d.people[pessoaId]?.personal?.find((x) => x.id === id);
    if (!r) throw new Error("registro");
    r.checkedAt = new Date().toISOString();
    r.checkedBy = nomeDaSessao();
    anotar(d, pessoaId, "Documento pessoal conferido: " + r.docType + ".");
  });
export const coletada = (iso: string) => "assinatura coletada em " + dataBR(iso) + "; falta anexar e conferir.";
