import { dobrar } from "../pessoas/regras.ts";
import type { Tipo } from "./dados.ts";

// Acesso por Tela: o que a tela lê do site, na hora de desenhar (o menu, a árvore de áreas, os cargos e as pessoas do DP, os itens dos
// grupos de Cadastros Geral). Tudo do aparelho, como na antiga (dist/acessos/telas.js): a tela é um esboço e guarda a configuração em
// cicluz-acessos-telas-v1 pelo base/acessos/hierarquia.ts, que o Pessoas com Acesso manda ao servidor.

declare const contasAtivas: (() => string[]) | undefined;
declare const tiGroups: Record<string, unknown> | undefined;
declare const formatFinancialName: ((nome: string) => string) | undefined;

export type NoDaArvore = {
  id: string;
  nome: string;
  areas: NoDaArvore[];
  cargos: { id: string; nome: string; pessoas: { id: string; nome: string }[] }[];
};
export type ConfigGuardada = {
  telas?: Record<string, string[]>;
  acoes?: string[];
  conhecidas?: string[];
  itens?: Record<string, Record<string, Record<string, string>>>;
};
/** base/acessos/hierarquia.ts (window.CicluzHierarquia), a parte que o Acesso por Tela usa. */
export type HierarquiaDaTela = {
  configs(): Record<string, ConfigGuardada>;
  salvarConfig(chave: string, config: ConfigGuardada): boolean;
  removerConfig(chave: string): boolean;
  cargos(): { id: string; nome: string }[];
  pessoas(): { id: string; name: string }[];
  arvore(): NoDaArvore[];
  semAcesso?(): { name: string }[];
  dominio?: {
    cadeiaDaArea(arvore: NoDaArvore[], areaId: string): string[];
    quemSegue(pessoas: unknown[], configs: Record<string, unknown>, arvore: NoDaArvore[]): Record<string, number>;
  };
};
/** O menu do site (window.CicluzMenu, no script do dist/index.html). */
export type MenuDoSite = {
  sections: [string, string[]][];
  cores: string[];
  cards(i: number, secao: string, tipo: string): [string, string, string][];
  temCartoes(i: number, secao: string): boolean;
  subIcone: Record<string, string>;
  marcaOrigem(i: number): string;
};
type UiDaTela = {
  corOrigem(origem: string, padrao: string): string;
  avisar(texto: string): void;
  ICONES: Record<string, string>;
  confirmar(
    titulo: string,
    texto: string,
    rotulo: string,
    acao: () => undefined,
    o?: { cor?: string; corTexto?: string },
  ): void;
};
type JanelaDaTela = {
  CicluzHierarquia?: HierarquiaDaTela;
  CicluzMenu?: MenuDoSite;
  CicluzComprasUI?: UiDaTela;
  CicluzCaixa?: { icone(): string };
};
export const daTela = () => window as unknown as JanelaDaTela;
export const H = () => daTela().CicluzHierarquia;
export const U = () => daTela().CicluzComprasUI!;
export const corDES = () => U().corOrigem("despesas", "#ef4444");

/** Uma tela do menu: a chave é a do cartão (data-menu-item-key); repetida, ganha o grupo e a seção na frente. */
export type TelaDoMenu = { chave: string; rotulo: string };
export type SecaoDoMenu = { n: string; telas: TelaDoMenu[] };
export type GrupoDoMenu = { i: number; n: string; c: string; secoes: SecaoDoMenu[] };

/** Grupo › seção › tela, lidos do menu na hora. */
export function lerMenu(): GrupoDoMenu[] {
  const m = daTela().CicluzMenu;
  if (!m) return [];
  const vistas = new Set<string>();
  return m.sections
    .map(([nome, setores], i) => {
      const secoes: SecaoDoMenu[] = [];
      setores.forEach((sec) => {
        let cartoes: [string, string, string][] = [];
        try {
          cartoes = m.cards(i, sec, m.temCartoes(i, sec) ? "tree" : "empty") || [];
        } catch {
          cartoes = [];
        }
        const telas = cartoes.map(([rotulo, , alvo]) => {
          let chave = alvo;
          if (vistas.has(chave)) chave = i + "/" + sec + "/" + alvo;
          vistas.add(chave);
          return { chave, rotulo };
        });
        if (telas.length) secoes.push({ n: sec, telas });
      });
      return { i, n: nome, c: m.cores[i] || "#7c3aed", secoes };
    })
    .filter((g) => g.secoes.length);
}

/** Uma escolha da lista de uma coluna (área, cargo ou colaborador). */
export type Opcao = {
  id: string;
  nome: string;
  detalhe: string;
  cor?: string;
  sigla?: string;
  nivel?: number;
  caminho?: string;
  areaId?: string;
  cargoId?: string;
  areaNome?: string;
};
const porNome = (a: Opcao, b: Opcao) => a.nome.localeCompare(b.nome, "pt-BR");

type NoSalvo = { id: string; name: string; sigla?: string; color?: string; inactive?: boolean; children?: NoSalvo[] };
/** Áreas de DES - Área / Setor: a árvore salva, com o caminho (Área › Setor › Subsetor); inativas ficam de fora. */
export function areasDES(): Opcao[] {
  const fora: Opcao[] = [];
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem("cicluz-location-tree-v1") || "[]");
    const arvore = (Array.isArray(salvo) ? salvo : (salvo as { tree?: NoSalvo[] }).tree || []) as NoSalvo[];
    // A cor de um nó sem cor própria é a do ramo (como no cadastro); a sigla é a do cadastro ou as três primeiras letras do nome.
    const andar = (nos: NoSalvo[], caminho: string[], corPai: string) =>
      nos.forEach((n) => {
        if (n.inactive) return;
        const c = [...caminho, n.name];
        const cor = n.color || corPai || "#7c3aed";
        const filhos = (n.children || []).filter((x) => !x.inactive).length;
        fora.push({
          id: n.id,
          nome: n.name,
          detalhe: filhos ? filhos + (filhos === 1 ? " item" : " itens") : "",
          cor,
          sigla: String(n.sigla || n.name || "")
            .slice(0, 3)
            .toUpperCase(),
          nivel: caminho.length,
          caminho: caminho.join(" "),
        });
        andar(n.children || [], c, cor);
      });
    andar(arvore, [], "");
  } catch {
    return [];
  }
  return fora;
}

/**
 * Hierarquia Área › Cargo › Pessoa (24/11/2026): cargo e colaborador só se escolhem DENTRO das áreas já escolhidas (a área vem primeiro).
 * As áreas escolhidas valem com tudo que está embaixo (setor e subsetor). O cargo tem o id "ÁREA|CARGO" (o cargo configurado naquela
 * área); o colaborador tem o id dele, e o cargo dele é um só.
 */
function nosDasAreas(ids: Set<string>): NoDaArvore[] {
  const h = H();
  if (!h) return [];
  const out: NoDaArvore[] = [];
  const andar = (n: NoDaArvore, dentro: boolean) => {
    const agora = dentro || ids.has(n.id);
    if (agora) out.push(n);
    n.areas.forEach((f) => andar(f, agora));
  };
  h.arvore().forEach((r) => andar(r, false));
  return out;
}
export function cargosDasAreas(ids: Set<string>): Opcao[] {
  const out: Opcao[] = [];
  nosDasAreas(ids).forEach((n) =>
    n.cargos.forEach((c) =>
      out.push({
        id: n.id + "|" + c.id,
        nome: c.nome,
        detalhe: "em " + n.nome,
        areaId: n.id,
        cargoId: c.id,
        areaNome: n.nome,
        caminho: n.nome,
      }),
    ),
  );
  return out.sort(porNome);
}
export function pessoasDasAreas(ids: Set<string>): Opcao[] {
  const vistos = new Map<string, Opcao>();
  nosDasAreas(ids).forEach((n) =>
    n.cargos.forEach((c) =>
      c.pessoas.forEach((p) => {
        if (!vistos.has(p.id))
          vistos.set(p.id, {
            id: p.id,
            nome: p.nome,
            detalhe: c.nome + " · " + n.nome,
            cargoId: c.id,
            areaId: n.id,
            areaNome: n.nome,
            caminho: c.nome + " " + n.nome,
          });
      }),
    ),
  );
  return [...vistos.values()].sort(porNome);
}
/** As três linhas do cabeçalho: [tipo, rótulo, texto de escolher, ler, sem itens]. */
export const LINHAS: [Tipo, string, string, (areas: Set<string>) => Opcao[], string][] = [
  [
    "pessoa",
    "Colaborador",
    "Selecionar o colaborador",
    pessoasDasAreas,
    "Nenhum colaborador ligado a um cargo destas áreas. Ligue o colaborador ao cargo no cadastro dele e o cargo à área em DES - Área / Setor.",
  ],
  [
    "cargo",
    "Cargo",
    "Selecionar o cargo",
    cargosDasAreas,
    "Nenhum cargo ligado a estas áreas. Ligue os cargos em DES - Área / Setor.",
  ],
  ["area", "Área", "Selecionar a área", () => areasDES(), "Nenhuma área cadastrada."],
];

/** Os itens dos grupos de Cadastros Geral que abrem embaixo da tela (contas com lado; os outros com o check). */
function doGrupo(k: string): string[] {
  try {
    const grupos = typeof tiGroups !== "undefined" ? tiGroups : undefined;
    const lista = grupos && Array.isArray(grupos[k]) ? (grupos[k] as unknown[]) : [];
    return lista.filter((n): n is string => typeof n === "string" && !!n);
  } catch {
    return [];
  }
}
export type Detalhe = { lados?: boolean; itens(): string[] };
export const DETALHE: Record<string, Detalhe> = {
  "ti-contas": { lados: true, itens: () => (typeof contasAtivas === "function" ? contasAtivas() : []) },
  "ti-vendas": { itens: () => doGrupo("vendas") },
  "ti-despesas": { itens: () => doGrupo("despesas") },
  "ti-mercadorias": { itens: () => doGrupo("mercadorias") },
  "ti-retiradas": { itens: () => doGrupo("retiradas") },
};
/** O nome do item como os cadastros financeiros mostram. */
export const nomeDoItem = (nome: string) =>
  typeof formatFinancialName === "function" ? formatFinancialName(nome) : nome;
export const paraBusca = (o: Opcao) => dobrar(o.nome + " " + (o.caminho || "") + " " + (o.detalhe || ""));
