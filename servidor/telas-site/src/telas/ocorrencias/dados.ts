import { recebeOcorrencia } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { criarLoja } from "../../site/loja.ts";
import { site } from "../../site/globais.ts";
import { conta } from "./regras.ts";
import { doSite } from "./site.ts";
import type { Anexo, EstadoDoServidor, Ocorrencia } from "./tipos.ts";

// A lista de ocorrências do servidor (bloco 08a), como dist/occurrences.js guardava: ao abrir, o que ainda estiver neste navegador
// (cicluz-ocorrencias-v1) vai ao servidor uma vez (só o administrador consegue) e a lista vem do servidor. A ficha do colaborador, as
// avaliações, a matriz e o painel leem a mesma lista (window.CicluzOccurrences, index.tsx) e ouvem "cicluz-ocorrencias-atualizadas".

export type EstadoDosDados = {
  dados: EstadoDoServidor;
  carregado: boolean;
  lendo: boolean;
  falhou: boolean;
  /** Avisos da leitura: o sucesso da transferência (status) e o erro (alerta). Somem depois de mostrados uma vez. */
  ok: string;
  erro: string;
  /** Os avisos já apareceram numa abertura da tela: na próxima, somem. */
  vistos: boolean;
};
export const lojaDosDados = criarLoja<EstadoDosDados>({
  dados: { records: [], podeEditar: false, podeVerSaude: false, podeFormalizar: false },
  carregado: false,
  lendo: false,
  falhou: false,
  ok: "",
  erro: "",
  vistos: false,
});
const mudar = (p: Partial<EstadoDosDados>) => lojaDosDados.mudar(p);
export const dados = () => lojaDosDados.ler().dados;
export const registros = () => lojaDosDados.ler().dados.records;

export function aplicar(estado: EstadoDoServidor) {
  mudar({ dados: estado, falhou: false, carregado: true });
  window.dispatchEvent(new CustomEvent("cicluz-ocorrencias-atualizadas"));
}

let lendo: Promise<void> | null = null;
export function carregar(): Promise<void> {
  if (lendo) return lendo;
  const API = doSite().CicluzOcorrenciasApi;
  if (!API) {
    mudar({ falhou: true, erro: "A tela não carregou por completo. Recarregue a página." });
    return Promise.resolve();
  }
  mudar({ lendo: true });
  // O catálogo (DES - Tipos de Ocorrência, bloco 08c) é lido junto: tipos, categorias, níveis e a escada.
  lendo = (async () => {
    const catalogo = doSite().CicluzOccurrenceCatalog?.carregar();
    const t = await API.transferirDoAparelho();
    let ok = "",
      erro = "";
    if (t?.estado) {
      aplicar(t.estado);
      ok =
        "Ocorrências que estavam neste navegador foram transferidas ao servidor: " +
        t.recebidos +
        "." +
        (t.jaExistiam ? " " + conta(t.jaExistiam, "já estava lá.", "já estavam lá.") : "");
    } else if (t?.erro) erro = t.erro;
    // O que não entrou fica guardado neste navegador (cópia de segurança), nunca some em silêncio.
    if (t?.fora)
      erro =
        conta(
          t.fora,
          "ocorrência do navegador não entrou no servidor",
          "ocorrências do navegador não entraram no servidor",
        ) +
        " (pessoa fora do cadastro ou dados incompletos). Ficaram guardadas neste navegador como cópia de segurança: lance de novo pela tela, se precisar.";
    const r = await API.ler();
    if (r.estado) aplicar(r.estado);
    else {
      mudar({ falhou: !lojaDosDados.ler().carregado });
      erro = (r.erro || "") + (r.status === 403 ? "" : " Recarregue a página antes de alterar.");
    }
    const rc = await catalogo;
    if (rc?.erro && !erro) erro = "Tipos de ocorrência: " + rc.erro;
    // Uma releitura sem nada novo (a transferência é uma vez só) não apaga o aviso que ainda não foi visto.
    if (ok || erro) mudar({ ok, erro, vistos: false });
  })().finally(() => {
    lendo = null;
    mudar({ lendo: false });
    if (!lojaDosDados.ler().carregado) window.dispatchEvent(new CustomEvent("cicluz-ocorrencias-falhou"));
  });
  return lendo;
}
/** Lê uma vez (a primeira tela que pedir); depois, só carregar() relê. */
export function garantir() {
  if (!lojaDosDados.ler().carregado && !lendo) void carregar();
  return lendo || Promise.resolve();
}
/** Conflito de versão: relê a lista do servidor. */
export function recarregar() {
  mudar({ carregado: false });
  return carregar();
}
/** Os avisos da leitura aparecem uma vez (como o paintLoad antigo): na abertura seguinte da tela, somem. */
export const esquecerAvisos = () => {
  if (lendo) return;
  if (lojaDosDados.ler().vistos) mudar({ ok: "", erro: "", vistos: false });
  else mudar({ vistos: true });
};

/* ---------- Anexos: só na memória desta página (perdidos ao atualizar), até o armazenamento de arquivos ---------- */
const anexos = new Map<string, Anexo[]>();
export const anexosDe = (id: string) => anexos.get(id) || [];
const emUso = (a: Anexo) => [...anexos.values()].some((l) => l.includes(a));
/** A URL do arquivo só é solta quando nenhuma ocorrência gravada aponta para ele. */
export function soltar(a: Anexo | undefined) {
  if (a && !emUso(a)) URL.revokeObjectURL(a.url);
}
export function guardarAnexos(id: string, lista: Anexo[]) {
  const antes = anexos.get(id) || [];
  anexos.set(id, [...lista]);
  for (const a of antes) if (!lista.includes(a)) soltar(a);
}

/* ---------- Quem recebe ocorrência ---------- */
// Ativo, inativo e o candidato em período de teste (Marco, 08/12/2026; regra em @cicluz/shared/dp/ocorrencias-regras.ts).
type Pessoa = {
  id: string;
  name: string;
  status?: string;
  active?: boolean;
  trial?: { status?: string; decision?: string };
};
const recebe = (p: Pessoa) =>
  recebeOcorrencia({
    situacao: String(p.status || "").toLowerCase(),
    periodo: p.trial ? { cancelado: p.trial.status === "Cancelado", decisao: p.trial.decision || null } : null,
  });
export function pessoas(): Pessoa[] {
  const P = site().CicluzPeople as unknown as { selectable?(f: (p: Pessoa) => boolean): Pessoa[] } | undefined;
  return P?.selectable?.(recebe) || [];
}
export const rotuloDaPessoa = (c: Pessoa) =>
  c.name + (c.active ? "" : c.status === "CANDIDATO" ? " (em período de teste)" : " (inativo)");

export const ocorrenciaPorId = (id: string): Ocorrencia | undefined => registros().find((r) => r.id === id);
