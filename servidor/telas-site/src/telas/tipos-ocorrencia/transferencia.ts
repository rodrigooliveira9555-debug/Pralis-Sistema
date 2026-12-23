import { grupoSugerido, nivelDoAparelho } from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import type { CatalogoImportacaoEnvio, CatalogoImportacaoResposta } from "@cicluz/shared/dp/ocorrencias.ts";
import { tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { novoId } from "../../site/documento.ts";
import { dobrar } from "../../site/formato.ts";
import { chamar, falha, guardar, ler, paraEnvio } from "./catalogo.ts";
import { categoriasAtivas, HORARIOS } from "./listaDoDp.ts";

// A transferência única do catálogo que ficou no aparelho (cicluz-ocorrencias-catalogo-v1), que só o administrador faz, e a carga inicial.
// As regras disciplinares antigas (contagem de advertências e suspensões, dias permitidos) deram lugar à escada: o original inteiro fica
// numa cópia de segurança deste navegador, nada some.

const CHAVE_LOCAL = "cicluz-ocorrencias-catalogo-v1";
const CHAVE_RESERVA = "cicluz-ocorrencias-catalogo-v1-copia-de-seguranca";

export type Transferencia =
  { erro: string } | { erro?: undefined; recebidos: number; jaExistiam: number; semGrupo: number; recusados: number };
type Leitura = { erro: string } | { erro?: undefined; transferencia: Transferencia | null };
type Antigo = {
  id?: string;
  type?: string;
  name?: string;
  subcategory?: string;
  catId?: string;
  subId?: string;
  docCatId?: string;
  active?: boolean;
  config?: { severity?: string; needsDP?: boolean; needsLegal?: boolean; guidance?: string };
};
type LinhaEnvio = CatalogoImportacaoEnvio["linhas"][number];

/** Cada cadastro antigo vira uma linha: o grupo vem da categoria (as 4 da lista do DP viram A–D; declaração e falta justificada, E) e
 *  "Moderado" vira Médio. O que não tem grupo conhecido (categoria criada pela empresa) fica de fora e é contado. */
export function doAparelho(antigos: readonly (Antigo | null)[]) {
  const linhas: LinhaEnvio[] = [];
  let ignorados = 0;
  for (const c of antigos) {
    const tipo = tipoDoRotulo(c?.type ?? "");
    const grupo = tipo && grupoSugerido(tipo, c?.name ?? null);
    if (!c?.id || String(c.id).length > 64 || !tipo || !grupo || !c.catId || !String(c.name || "").trim()) {
      ignorados++;
      continue;
    }
    const cf = c.config || {};
    linhas.push({
      id: String(c.id),
      ...paraEnvio(tipo, {
        grupo,
        nivel: grupo === "E" ? null : nivelDoAparelho(cf.severity),
        catId: String(c.catId).slice(0, 64),
        name: String(c.name).trim().slice(0, 200),
        subId: String(c.subId || ""),
        subcategory: String(c.subcategory || ""),
        docCatId: String(c.docCatId || ""),
        needsDP: !!cf.needsDP,
        needsLegal: !!cf.needsLegal,
        guidance: String(cf.guidance || ""),
        active: c.active !== false,
      }),
    });
  }
  return { linhas, ignorados };
}

/** Cópia de segurança: cada transferência acrescenta o original inteiro (nunca sobrescreve uma cópia anterior). */
function fecharLocal(bruto: string) {
  try {
    let copias: unknown;
    try {
      copias = JSON.parse(localStorage.getItem(CHAVE_RESERVA) || "[]");
    } catch {
      copias = [];
    }
    const lista: unknown[] = Array.isArray(copias) ? copias : [copias];
    lista.push({ em: new Date().toISOString(), original: bruto });
    localStorage.setItem(CHAVE_RESERVA, JSON.stringify(lista));
    localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    /* sem a cópia, a chave original fica (a próxima transferência ignora o que já existe) */
  }
}
const importar = (linhas: LinhaEnvio[]) => chamar<CatalogoImportacaoResposta>("POST", "/importacao", { linhas });

/** null: nada a transferir. Sempre passa pelo servidor (mesmo sem linha aproveitável): só o administrador fecha a chave local. */
async function transferir(): Promise<Transferencia | null> {
  let bruto: string | null;
  try {
    bruto = localStorage.getItem(CHAVE_LOCAL);
  } catch {
    return null;
  }
  if (!bruto) return null;
  let antigos: Antigo[];
  try {
    const local = JSON.parse(bruto) as { categories?: Antigo[] } | null;
    antigos = Array.isArray(local?.categories) ? local.categories : [];
  } catch {
    return { erro: "Os tipos de ocorrência guardados neste navegador estão ilegíveis. Nada foi transferido." };
  }
  const { linhas, ignorados } = doAparelho(antigos);
  const r = await importar(linhas);
  if (!r.ok && r.status === 403)
    return {
      erro: "Há tipos de ocorrência guardados só neste navegador. Entre aqui com o administrador para transferi-los ao servidor.",
    };
  if (!r.ok) return { erro: falha(r).erro };
  fecharLocal(bruto);
  guardar(r.data);
  const { recebidos, jaExistiam, recusados } = r.data;
  return { recebidos, jaExistiam, semGrupo: ignorados, recusados };
}

let lendo: Promise<Leitura> | null = null;
export const estaLendo = () => !!lendo;
async function lerETransferir(): Promise<Leitura> {
  const erro = await ler();
  return erro ? { erro } : { transferencia: await transferir() };
}
/** Lê e transfere o que estiver no aparelho (uma vez). Uma leitura por vez; as telas esperam a mesma. */
export function carregar(): Promise<Leitura> {
  lendo ??= lerETransferir().finally(() => {
    lendo = null;
  });
  return lendo;
}

/** Carga inicial, só por clique do administrador com o catálogo vazio (automática, num aparelho sem o catálogo, ela tomaria o lugar do de
 *  verdade): Advertência, Suspensão e Justa causa para cada subcategoria ativa, mais as duas faltas. Nível e documento vazios. */
export async function criarCargaInicial(): Promise<{ erro: string } | { erro?: undefined; recebidos: number }> {
  const cats = categoriasAtivas();
  const ativas = cats.flatMap((c) => c.subs.filter((s) => s.active).map((s) => ({ c, s })));
  const linha = (type: string, { c, s }: (typeof ativas)[number]): Antigo => ({
    id: novoId(),
    type,
    name: c.name,
    catId: c.id,
    subId: s.id,
    subcategory: s.name,
  });
  const antigos = ["ADVERTÊNCIA", "SUSPENSÃO", "JUSTA CAUSA"].flatMap((t) => ativas.map((x) => linha(t, x)));
  for (const falta of ["Falta injustificada", "Falta justificada"]) {
    const c = cats.find((x) => dobrar(x.name) === dobrar(HORARIOS));
    const s = c?.subs.find((x) => dobrar(x.name) === dobrar(falta));
    if (c && s) antigos.push(linha(falta.toUpperCase(), { c, s }));
  }
  const { linhas } = doAparelho(antigos);
  if (!linhas.length) return { erro: "Não há categorias ativas na matriz para montar a carga inicial." };
  const r = await importar(linhas);
  if (!r.ok) return { erro: r.status === 403 ? "A carga inicial é do administrador." : falha(r).erro };
  guardar(r.data);
  return { recebidos: r.data.recebidos };
}
