/*
 * DES - Tipos de Ocorrência no servidor (DP bloco 08c, 08/12/2026). A tela continua a mesma; o catálogo (tipo + grupo + categoria +
 * subcategoria + nível + documento + revisões) e a escada por reincidência moram em /api/dp/ocorrencias-catalogo (contrato em
 * servidor/shared/src/dp/ocorrencias.ts). Aqui: a conversão entre o formato da tela (o mesmo que o lançamento e a matriz leem) e o da
 * API, a cópia em memória que as telas leem na hora, e a transferência única do que ficou no aparelho (cicluz-ocorrencias-catalogo-v1),
 * que só o administrador faz. As regras disciplinares antigas (contagem de advertências/suspensões, dias permitidos) deram lugar à
 * escada da especificação: o original inteiro fica numa cópia de segurança deste navegador, nada some.
 * Arquivo do site: dist/dp/ocorrencias-catalogo-api.js (window.CicluzOcorrenciasCatalogoApi), gerado daqui por
 * servidor/scripts/gerar-pecas-dp.mjs.
 */
import type { Passo } from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import type { CatalogoImportacaoResposta, CatalogoLinha, CatalogoResposta } from "@cicluz/shared/dp/ocorrencias.ts";
import type { CorpoDaApi, JanelaPontes, Resposta } from "./globais-pontes.ts";

const w = window as JanelaPontes;
const CHAVE_LOCAL = "cicluz-ocorrencias-catalogo-v1";
const CHAVE_RESERVA = "cicluz-ocorrencias-catalogo-v1-copia-de-seguranca";
const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
const MENSAGEM: Record<string, string> = {
  CATALOGO_VERSAO: "Alguém alterou este cadastro agora. A lista foi atualizada: abra de novo e refaça a alteração.",
  CATALOGO_REPETIDO: "Já existe um cadastro ativo deste tipo para esta categoria e subcategoria. Edite o existente.",
};
const R = () => w.CicluzOcorrenciasRegras as NonNullable<JanelaPontes["CicluzOcorrenciasRegras"]>;
const K = () => w.CicluzOcorrenciasCatalogo as NonNullable<JanelaPontes["CicluzOcorrenciasCatalogo"]>;

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/ocorrencias-catalogo" + caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: CorpoDaApi | null = null;
    try {
      j = (await r.json()) as CorpoDaApi | null;
    } catch {
      /* resposta sem corpo */
    }
    if (r.ok) return { ok: true, data: (j && j.data) as T };
    const codigo = (j && j.code) || "";
    const campos =
      codigo === "VALIDATION_ERROR" && Array.isArray(j?.details)
        ? (j.details as { mensagem?: string }[])
            .map((d) => d.mensagem)
            .filter(Boolean)
            .join(" ")
        : "";
    return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || campos || (j && j.title) || FALHOU };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
  }
}

// ---------- Servidor → tela ----------
function linhaDoServidor(l: CatalogoLinha) {
  return {
    id: l.id,
    versao: l.versao,
    tipo: l.tipo,
    type: R().TIPO_ROTULO[l.tipo] || l.tipo,
    grupo: l.grupo,
    nivel: l.nivel,
    name: l.categoriaNome,
    subcategory: l.subcategoriaNome || "",
    catId: l.categoriaId,
    subId: l.subcategoriaId || "",
    docCatId: l.documentoId || "none",
    active: !!l.ativo,
    atualizadoEm: l.atualizadoEm,
    config: {
      severity: l.nivel ? K().NIVEL_ROTULO[l.nivel] : "",
      needsDP: !!l.exigeDp,
      needsLegal: !!l.exigeJuridico,
      guidance: l.orientacao || "",
    },
  };
}
const estadoDoServidor = (d: CatalogoResposta) => ({
  linhas: d.linhas.map(linhaDoServidor),
  escala: d.escala,
  periodos: d.periodos,
  imediatidadeDias: d.imediatidadeDias,
  avisoFaltaMin: d.avisoFaltaMin,
  atestadoPrazoH: d.atestadoPrazoH,
  hoje: d.hoje,
  podeEditar: !!d.podeEditar,
  podeEditarEscala: !!d.podeEditarEscala,
});
export type EstadoCatalogo = ReturnType<typeof estadoDoServidor>;

// ---------- Tela → servidor ----------
const texto = (v: unknown, n: number) =>
  String(v || "")
    .trim()
    .slice(0, n) || null;
// f: { type, grupo, nivel, catId, name, subId, subcategory, docCatId, needsDP, needsLegal, guidance, active, versao }
type Envio = {
  type: string;
  grupo: string;
  nivel?: string | null | undefined;
  catId: string;
  name: string;
  subId?: string | null | undefined;
  subcategory?: string | null | undefined;
  docCatId?: string | null | undefined;
  needsDP?: boolean | undefined;
  needsLegal?: boolean | undefined;
  guidance?: string | null | undefined;
  active?: boolean | undefined;
  versao?: number | null | undefined;
};
const envio = (f: Envio) => ({
  tipo: R().tipoDoRotulo(f.type),
  grupo: f.grupo,
  nivel: f.nivel || null,
  categoriaId: f.catId,
  categoriaNome: f.name,
  subcategoriaId: texto(f.subId, 64),
  subcategoriaNome: texto(f.subcategory, 200),
  documentoId: f.docCatId && f.docCatId !== "none" ? f.docCatId : null,
  exigeDp: !!f.needsDP,
  exigeJuridico: !!f.needsLegal,
  orientacao: texto(f.guidance, 1000),
  ativo: !!f.active,
});

// ---------- Cópia em memória (as telas leem na hora) ----------
type Gravado = CatalogoResposta & { id?: string };
/** O que gravar() e gravarEscala() devolvem: o estado novo ou o erro (os campos do outro lado vazios, para a tela ler r.erro direto). */
type Resultado =
  | { estado: EstadoCatalogo; id: string | undefined; erro?: undefined; status?: undefined; codigo?: undefined }
  | { erro: string; status: number; codigo: string; estado?: undefined; id?: undefined };
let atual: EstadoCatalogo | null = null,
  lendo: Promise<
    { erro: string | undefined } | { transferencia: Awaited<ReturnType<typeof transferirDoAparelho>> }
  > | null = null;
function guardar(d: CatalogoResposta) {
  atual = estadoDoServidor(d);
  window.dispatchEvent(new CustomEvent("cicluz-ocorrencias-catalogo-atualizado"));
  return atual;
}
const resultado = (r: Resposta<Gravado>): Resultado =>
  r.ok ? { estado: guardar(r.data), id: r.data.id } : { erro: r.erro, status: r.status, codigo: r.codigo };
async function ler() {
  const r = await pedir<CatalogoResposta>("GET", "");
  return r.ok
    ? { estado: guardar(r.data) }
    : {
        erro:
          r.status === 403
            ? "Sua conta não tem acesso aos tipos de ocorrência. Peça a liberação de Pessoas em Configurações › Usuários."
            : r.erro,
        status: r.status,
      };
}
const gravar = async (id: string | null | undefined, f: Envio) =>
  resultado(
    await pedir<Gravado>(id ? "PUT" : "POST", id ? "/" + encodeURIComponent(id) : "", {
      ...envio(f),
      versao: id ? f.versao : null,
    }),
  );
const gravarEscala = async (nivel: string, versao: number, passos: Passo[]) =>
  resultado(await pedir<Gravado>("PUT", "/escala/" + encodeURIComponent(nivel), { versao, passos }));

// ---------- Transferência do aparelho (uma vez) ----------
type CategoriaLocal = {
  id?: string | number;
  type?: string;
  name?: string;
  catId?: string | number;
  subId?: string;
  subcategory?: string;
  docCatId?: string;
  active?: boolean;
  config?: { severity?: string; needsDP?: boolean; needsLegal?: boolean; guidance?: string };
} | null;
// Cada cadastro antigo vira uma linha: o grupo vem da categoria (as 4 da matriz viram A–D; declaração e falta justificada, E) e
// "Moderado" vira Médio. O que não tem grupo conhecido (categoria criada pela empresa) fica de fora e é contado.
function localParaServidor(local: { categories?: CategoriaLocal[] } | null) {
  const linhas = [];
  let ignorados = 0;
  for (const c of local && Array.isArray(local.categories) ? local.categories : []) {
    const tipo = c && R().tipoDoRotulo(c.type as string),
      grupo = tipo && K().grupoSugerido(tipo, c.name as string);
    if (!c || !c.id || String(c.id).length > 64 || !tipo || !grupo || !c.catId || !String(c.name || "").trim()) {
      ignorados++;
      continue;
    }
    const cf: NonNullable<NonNullable<CategoriaLocal>["config"]> = c.config || {},
      nivel = grupo === "E" ? null : K().nivelDoAparelho(cf.severity);
    linhas.push({
      id: String(c.id),
      ...envio({
        type: c.type as string,
        grupo,
        nivel,
        catId: String(c.catId).slice(0, 64),
        name: String(c.name).trim().slice(0, 200),
        subId: c.subId,
        subcategory: c.subcategory,
        docCatId: c.docCatId,
        needsDP: cf.needsDP,
        needsLegal: cf.needsLegal,
        guidance: cf.guidance,
        active: c.active !== false,
      }),
    });
  }
  return { linhas, ignorados };
}
// Carga inicial de antes: as categorias e subcategorias ativas da matriz ganham Advertência, Suspensão e Justa causa, mais as duas
// faltas de "Cumprimento de Horários e Disciplina". Nível e documento vazios. Só por clique do administrador com o catálogo vazio
// (automática, num aparelho sem o catálogo, ela tomaria o lugar do catálogo de verdade que está em outro aparelho).
function cargaInicial() {
  const M = w.CicluzMatrix,
    fold = w.CicluzUniformUI && w.CicluzUniformUI.fold;
  if (!M || !fold) return [];
  const cats = M.activeCats(),
    out: NonNullable<CategoriaLocal>[] = [],
    id = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  const add = (type: string, c: { id: string; name: string }, s: { id: string; name: string }) =>
    out.push({
      id: id(),
      type,
      name: c.name,
      catId: c.id,
      subId: s.id,
      subcategory: s.name,
      docCatId: "none",
      active: true,
      config: {},
    });
  for (const type of ["ADVERTÊNCIA", "SUSPENSÃO", "JUSTA CAUSA"])
    for (const c of cats) for (const s of c.subs.filter((x) => x.active)) add(type, c, s);
  const c1 = cats.find((c) => fold(c.name) === fold("Cumprimento de Horários e Disciplina"));
  if (c1)
    for (const [type, nome] of [
      ["FALTA INJUSTIFICADA", "Falta injustificada"],
      ["FALTA JUSTIFICADA", "Falta justificada"],
    ] as const) {
      const s = c1.subs.find((x) => fold(x.name) === fold(nome));
      if (s) add(type, c1, s);
    }
  return out;
}
// Cópia de segurança: cada transferência acrescenta o original inteiro (nunca sobrescreve uma cópia anterior).
function fecharLocal(bruto: string) {
  try {
    let copias: unknown = [];
    try {
      copias = JSON.parse(localStorage.getItem(CHAVE_RESERVA) || "[]");
    } catch {
      copias = [];
    }
    if (!Array.isArray(copias)) copias = [copias];
    (copias as unknown[]).push({ em: new Date().toISOString(), original: bruto });
    localStorage.setItem(CHAVE_RESERVA, JSON.stringify(copias));
    localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    /* sem a cópia, a chave original fica (a próxima transferência ignora o que já existe) */
  }
}
// null = nada a transferir; { erro } = falhou (a chave local fica); { estado, recebidos, jaExistiam, semGrupo, recusados } = foi ao
// servidor. Sempre passa pelo servidor (mesmo sem linha aproveitável): só o administrador fecha a chave local.
async function transferirDoAparelho() {
  let bruto = null;
  try {
    bruto = localStorage.getItem(CHAVE_LOCAL);
  } catch {
    return null;
  }
  if (!bruto) return null;
  let local: { categories?: CategoriaLocal[] } | null = null;
  try {
    local = JSON.parse(bruto) as { categories?: CategoriaLocal[] } | null;
  } catch {
    return { erro: "Os tipos de ocorrência guardados neste navegador estão ilegíveis. Nada foi transferido." };
  }
  const { linhas, ignorados } = localParaServidor(local);
  const r = await pedir<CatalogoImportacaoResposta>("POST", "/importacao", { linhas });
  if (!r.ok)
    return {
      erro:
        r.status === 403
          ? "Há tipos de ocorrência guardados só neste navegador. Entre aqui com o administrador para transferi-los ao servidor."
          : r.erro,
    };
  fecharLocal(bruto);
  return {
    estado: guardar(r.data),
    recebidos: r.data.recebidos,
    jaExistiam: r.data.jaExistiam,
    semGrupo: ignorados,
    recusados: r.data.recusados,
  };
}
// Clique do administrador com o catálogo vazio no servidor.
async function criarCargaInicial() {
  const { linhas } = localParaServidor({ categories: cargaInicial() });
  if (!linhas.length) return { erro: "Não há categorias ativas na matriz para montar a carga inicial." };
  const r = await pedir<CatalogoImportacaoResposta>("POST", "/importacao", { linhas });
  if (!r.ok) return { erro: r.status === 403 ? "A carga inicial é do administrador." : r.erro };
  return { estado: guardar(r.data), recebidos: r.data.recebidos };
}

// Abre a tela: lê e transfere o que estiver no aparelho (uma vez). Uma leitura por vez; as telas esperam a mesma.
function carregar() {
  if (lendo) return lendo;
  lendo = (async () => {
    const r = await ler();
    if (r.erro) return { erro: r.erro };
    return { transferencia: await transferirDoAparelho() };
  })().finally(() => {
    lendo = null;
  });
  return lendo;
}

const api = {
  carregar,
  ler,
  gravar,
  gravarEscala,
  criarCargaInicial,
  estado: () => atual,
  lendo: () => !!lendo,
  transferirDoAparelho,
  localParaServidor,
  envio,
};
export type ApiCatalogo = typeof api;
w.CicluzOcorrenciasCatalogoApi = api;
