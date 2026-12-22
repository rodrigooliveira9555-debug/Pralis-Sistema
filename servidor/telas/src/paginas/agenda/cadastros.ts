import { useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { nosDaArvoreDeLocais, type NoArvore } from "../../componentes/Arvore";
import { TELAS_DO_SITE } from "./telasDoSite";

// Cadastros que o editor do compromisso consulta (só leitura, sempre pelo id): áreas e setores, cargos, grupos de mercadoria, fornecedores,
// prestadores e as telas do menu. Quem não tem acesso a um deles vê a lista vazia; o que já estava escolhido continua escolhido.

export type Terceiro = { valor: string; nome: string; ativo: boolean };
export type Cadastros = {
  areas: NoArvore[];
  cargos: { id: string; nome: string }[];
  grupos: NoArvore[];
  terceiros: Terceiro[];
};
type Linha = Record<string, unknown>;
const lista = (v: unknown): Linha[] => (Array.isArray(v) ? (v as Linha[]) : []);
const texto = (v: unknown) => (typeof v === "string" ? v : "");

/** As telas do menu do site em árvore (menu › seção › tela). Só a tela se escolhe; o id é o endereço dela. */
export const NOS_DAS_TELAS: NoArvore[] = (() => {
  const nos: NoArvore[] = [];
  let menu = "";
  let secao = "";
  for (const t of TELAS_DO_SITE) {
    if (t.menu !== menu)
      nos.push({ id: "menu:" + t.menu, rotulo: t.menu, caminho: [t.menu], nivel: 1, desabilitado: true });
    if (t.menu !== menu || t.secao !== secao)
      nos.push({
        id: "secao:" + t.menu + "|" + t.secao,
        rotulo: t.secao,
        caminho: [t.menu, t.secao],
        nivel: 2,
        desabilitado: true,
      });
    menu = t.menu;
    secao = t.secao;
    nos.push({ id: t.endereco, rotulo: t.titulo, caminho: [t.menu, t.secao, t.titulo], nivel: 3 });
  }
  return nos;
})();
export const tituloDaTela = (endereco: string) => TELAS_DO_SITE.find((t) => t.endereco === endereco)?.titulo ?? "";

async function ler(): Promise<Cadastros> {
  const [docs, cargos] = await Promise.all([
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(
      "/documentos?chaves=cicluz-location-tree-v1,cicluz-financial-hierarchy-v1,cicluz-compras-v1,cicluz-prestadores-v1",
    ).catch(() => ({ documentos: [] })),
    chamarApi<{ cargos: Linha[] }>("/cargos").catch(() => ({ cargos: [] })),
  ]);
  const doc = (chave: string): Linha | null => {
    try {
      return JSON.parse(docs.documentos.find((d) => d.chave === chave)?.valor ?? "null") as Linha | null;
    } catch {
      return null;
    }
  };
  const grupos: NoArvore[] = [];
  for (const g of lista(doc("cicluz-financial-hierarchy-v1")?.["mercadorias"])) {
    if (g["id"] == null || g["active"] === false) continue;
    const id = String(g["id"]);
    const nome = texto(g["name"]);
    grupos.push({ id, rotulo: nome, caminho: [nome], nivel: 1 });
    for (const s of lista(g["children"])) {
      if (s["id"] == null || s["active"] === false) continue;
      grupos.push({
        id: id + "|" + String(s["id"]),
        rotulo: texto(s["name"]),
        caminho: [nome, texto(s["name"])],
        nivel: 2,
      });
    }
  }
  return {
    areas: nosDaArvoreDeLocais(doc("cicluz-location-tree-v1")),
    cargos: cargos.cargos
      .filter((c) => c["id"] != null && texto(c["nome"]))
      .map((c) => ({ id: String(c["id"]), nome: texto(c["nomeReduzido"]) || texto(c["nome"]) })),
    grupos,
    terceiros: [
      ...lista(doc("cicluz-compras-v1")?.["fornecedores"]).map((f) => ({
        valor: "fornecedor:" + String(f["id"]),
        nome: "Fornecedor · " + (texto(f["nome"]) || texto(f["razaoSocial"]) || "sem nome"),
        ativo: f["situacao"] === "ativo",
      })),
      ...lista(doc("cicluz-prestadores-v1")?.["providers"]).map((p) => ({
        valor: "prestador:" + String(p["id"]),
        nome: "Prestador · " + texto(p["name"]),
        ativo: p["active"] !== false,
      })),
    ],
  };
}

const VAZIO: Cadastros = { areas: [], cargos: [], grupos: [], terceiros: [] };
let lidos: Promise<Cadastros> | null = null;
/** Lê uma vez por abertura da tela (a Agenda abre e fecha o editor muitas vezes). */
export function useCadastros(): Cadastros {
  const [c, setC] = useState(VAZIO);
  useEffect(() => {
    let vivo = true;
    lidos ??= ler();
    void lidos.then((x) => vivo && setC(x));
    return () => {
      vivo = false;
    };
  }, []);
  return c;
}
export function nomeTerceiro(c: Cadastros, tipo: string, id: string): string {
  if (!tipo || !id) return "";
  return (
    c.terceiros.find((t) => t.valor === tipo + ":" + id)?.nome ??
    (tipo === "fornecedor" ? "Fornecedor" : "Prestador") + " · cadastro não encontrado"
  );
}
