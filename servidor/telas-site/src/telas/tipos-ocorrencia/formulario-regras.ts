import {
  errosDaLinha,
  grupoSugerido,
  NIVEIS_COM_PUNICAO,
  NIVEIS_SEM_PUNICAO,
  TIPOS_GRUPO_E,
  TIPOS_SO_GRUPO_E,
  type Grupo,
  type Nivel,
} from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import { tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";

// Regras do cadastro de DES - Tipos de Ocorrência (antes dentro de dist/occurrence-catalog.js), sem DOM: o nível conforme o grupo, o grupo
// sugerido e a conferência antes de gravar.

/** A opção "+ Cadastrar nova…" das listas de categoria e subcategoria. */
export const NOVA = "__new__";
export type Campos = {
  tipo: string;
  grupo: Grupo | "";
  nivel: Nivel | "";
  cat: string;
  sub: string;
  doc: string;
  ativo: boolean;
  needsDP: boolean;
  needsLegal: boolean;
};
export const VAZIO: Campos = {
  tipo: "",
  grupo: "",
  nivel: "",
  cat: "",
  sub: "",
  doc: "",
  ativo: true,
  needsDP: false,
  needsLegal: false,
};

/** Grupos A a D com Leve, Médio e Grave; o E com Registro e Positiva. */
export const niveisDoGrupo = (grupo: Grupo | ""): readonly Nivel[] =>
  grupo === "E" ? NIVEIS_SEM_PUNICAO : NIVEIS_COM_PUNICAO;
export const nivelQueVale = (grupo: Grupo | "", nivel: Nivel | "" | null): Nivel | "" =>
  nivel && niveisDoGrupo(grupo).includes(nivel) ? nivel : "";

/** Grupo sugerido (só preenche se estiver vazio): as 4 categorias da lista do DP viram A–D; declaração e falta justificada, E. Os tipos
 *  que só existem no grupo E (férias, afastamento, retorno, licença, falta legal, reconhecimento) passam o grupo para E. */
export function comGrupoSugerido(f: Campos, nomeDaCategoria: string): Campos {
  const t = tipoDoRotulo(f.tipo);
  if (!t) return f;
  if (TIPOS_SO_GRUPO_E.includes(t)) return f.grupo === "E" ? f : { ...f, grupo: "E", nivel: "" };
  const saiuDoE = f.grupo === "E" && !TIPOS_GRUPO_E.includes(t);
  if (f.grupo && !saiuDoE) return f;
  const grupo = grupoSugerido(t, nomeDaCategoria);
  return grupo || saiuDoE ? { ...f, grupo: grupo ?? "", nivel: "" } : f;
}

/** A primeira pendência do cadastro, na ordem dos campos; null: pode gravar. */
export function pendencia(f: Campos, novaCategoria: string, novaSubcategoria: string): string | null {
  if (!f.tipo) return "Selecione o tipo de ocorrência.";
  if (!f.grupo) return "Selecione o grupo.";
  if (!f.cat) return "Selecione ou cadastre a categoria.";
  if (f.cat === NOVA && !novaCategoria.trim()) return "Informe o nome da nova categoria.";
  if (!f.sub) return "Selecione ou cadastre a subcategoria.";
  if (f.sub === NOVA && !novaSubcategoria.trim()) return "Informe o nome da nova subcategoria.";
  if (!f.doc) return 'Selecione o tipo de documento (ou "Sem documento associado").';
  const linha = { tipo: tipoDoRotulo(f.tipo) || "", grupo: f.grupo, nivel: f.nivel || null };
  return errosDaLinha({ ...linha, categoriaId: "x", categoriaNome: "x", orientacao: null })[0] ?? null;
}

/** A orientação é um campo de uma linha: o cadastro antigo com quebras aparece numa linha só. */
export const umaLinha = (t: string) => t.replace(/\s*[\r\n]+\s*/g, " ").trim();
/** Se ninguém mexeu no texto, grava como estava (com as quebras). */
export const orientacaoParaGravar = (digitado: string, original: string) =>
  digitado.trim() === umaLinha(original) ? original.trim() : digitado.trim();
