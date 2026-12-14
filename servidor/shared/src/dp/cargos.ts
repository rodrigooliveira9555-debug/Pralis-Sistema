import { formatarNomeSistema } from "../nome-sistema.ts";

// DES - Cargos C/Salários (DP bloco 03d): regras puras do cadastro de cargos, usadas pela tela do site
// (cópia gerada em dist/dp/cargos-regras.js, window.CicluzCargosRegras). Sem migration: os documentos são os de sempre.
// - "cicluz-cargos-v1": lista dos cargos cadastrados na empresa (chave "local:i", pela posição).
// - "cicluz-cargos-referencia-v1": alterações dos 32 cargos de referência ({ "<i>": { data, deleted } }, chave "ref:i").
// É o mesmo par que o site lê em jobsCurrent() e que a projeção "cargos" leva à tabela.
// Decisões do Marco (03/12/2026):
// - Excluir vira desativar: o salário fica preso à posição ("local:i"), e apagar desalinhava o histórico dos cargos seguintes.
// - Cargo novo entra no FIM da lista. Antes entrava no começo, e isso também mudava a posição de todos os outros.
// - Nome repetido entre cargos ativos é recusado (pessoas e horas extras escolhem o cargo pelo nome).

// Nível profissional do cargo (Ficha do Produto, Bloco E1; Marco, 13/12/2026): opcional, na chave "nivel" do cargo ("" ou ausente = não se
// aplica). A escala e os nomes são os da etapa da ficha técnica (fonte única em producao/quem-executa.ts); o site lê daqui.
export { NOMES_NIVEL_PROFISSIONAL, nivelProfissional } from "../producao/quem-executa.ts";

export const CHAVE_CARGOS = "cicluz-cargos-v1";
export const CHAVE_CARGOS_REFERENCIA = "cicluz-cargos-referencia-v1";

export type DadosCargo = Record<string, unknown> & { id?: string; nome?: string; inativo?: boolean };
export type AlteracaoReferencia = { data?: DadosCargo | null; deleted?: boolean };
export type AlteracoesReferencia = Record<string, AlteracaoReferencia>;

export type Cargo = {
  chave: string;
  // Id que pessoas e postos guardam: "ref:i" ou o id próprio do cargo cadastrado.
  id: string;
  origem: "local" | "referencia";
  nome: string;
  inativo: boolean;
  dados: DadosCargo;
};

const textoDe = (valor: unknown) => (typeof valor === "string" ? valor : "");
const ehObjeto = (valor: unknown): valor is Record<string, unknown> =>
  !!valor && typeof valor === "object" && !Array.isArray(valor);

// Mesma montagem de jobsCurrent() do site: cadastrados primeiro ("local:i"), depois os de referência ("ref:i") com a
// alteração por cima. O excluído de antes (deleted) e o desativado vêm como inativos, para poder reativar.
export function montarCargos(catalogo: DadosCargo[], locais: unknown[], alteracoes: AlteracoesReferencia): Cargo[] {
  const lista: Cargo[] = [];
  locais.forEach((bruto, i) => {
    if (!ehObjeto(bruto) || typeof bruto["nome"] !== "string") return;
    const dados = bruto as DadosCargo;
    const chave = `local:${i}`;
    lista.push({ chave, id: textoDe(dados.id) || chave, origem: "local", nome: formatarNomeSistema(textoDe(dados.nome)), inativo: dados.inativo === true, dados });
  });
  catalogo.forEach((base, i) => {
    const alteracao = alteracoes[String(i)];
    const dados = ehObjeto(alteracao?.data) ? (alteracao.data as DadosCargo) : base;
    const chave = `ref:${i}`;
    lista.push({ chave, id: chave, origem: "referencia", nome: formatarNomeSistema(textoDe(dados.nome)), inativo: alteracao?.deleted === true, dados });
  });
  return lista;
}

const comparavel = (nome: string) => formatarNomeSistema(nome.trim()).toLocaleLowerCase("pt-BR");

// Outro cargo ATIVO com o mesmo nome (sem contar o próprio cargo, pela chave). Cargo inativo pode repetir: só conta
// quando for reativado.
export function nomeRepetido(nome: string, cargos: Cargo[], chave: string | null): boolean {
  const alvo = comparavel(nome);
  if (cargos.some((c) => c.chave === chave && c.inativo)) return false;
  return !!alvo && cargos.some((c) => c.chave !== chave && !c.inativo && c.nome.toLocaleLowerCase("pt-BR") === alvo);
}

export type Gravacao = { locais: unknown[]; alteracoes: AlteracoesReferencia; chave: string; mudouLocais: boolean; mudouAlteracoes: boolean };

// Grava o cargo: novo entra no fim; o cadastrado é trocado no mesmo lugar (guarda id, situação e campos desconhecidos);
// o de referência vira alteração por cima do catálogo, sem mudar a situação.
export function gravarCargo(
  catalogo: DadosCargo[],
  locais: unknown[],
  alteracoes: AlteracoesReferencia,
  chave: string | null,
  dados: DadosCargo,
  novoId: () => string
): Gravacao {
  if (chave?.startsWith("ref:")) {
    const i = chave.slice(4);
    const antes = alteracoes[i];
    const base = ehObjeto(antes?.data) ? (antes.data as DadosCargo) : (catalogo[Number(i)] ?? {});
    return {
      locais,
      alteracoes: { ...alteracoes, [i]: { ...antes, data: { ...base, ...dados }, deleted: antes?.deleted === true } },
      chave,
      mudouLocais: false,
      mudouAlteracoes: true
    };
  }
  if (chave?.startsWith("local:")) {
    const i = Number(chave.slice(6));
    const antes = ehObjeto(locais[i]) ? (locais[i] as DadosCargo) : {};
    const copia = [...locais];
    copia[i] = { ...antes, ...dados, origem: "local", id: textoDe(antes.id) || novoId() };
    return { locais: copia, alteracoes, chave, mudouLocais: true, mudouAlteracoes: false };
  }
  const novo: DadosCargo = { valor: "", ano: "", ...dados, origem: "local", id: novoId() };
  return { locais: [...locais, novo], alteracoes, chave: `local:${locais.length}`, mudouLocais: true, mudouAlteracoes: false };
}

// Desativar / reativar sem tirar o cargo do lugar (a posição é a chave do salário).
export function mudarSituacao(locais: unknown[], alteracoes: AlteracoesReferencia, chave: string, inativo: boolean): Gravacao {
  if (chave.startsWith("ref:")) {
    const i = chave.slice(4);
    const antes = alteracoes[i] ?? {};
    return { locais, alteracoes: { ...alteracoes, [i]: { ...antes, deleted: inativo } }, chave, mudouLocais: false, mudouAlteracoes: true };
  }
  const i = Number(chave.slice(6));
  const antes = ehObjeto(locais[i]) ? (locais[i] as DadosCargo) : null;
  if (!antes) return { locais, alteracoes, chave, mudouLocais: false, mudouAlteracoes: false };
  const copia = [...locais];
  const proximo: DadosCargo = { ...antes };
  if (inativo) proximo.inativo = true;
  else delete proximo.inativo;
  copia[i] = proximo;
  return { locais: copia, alteracoes, chave, mudouLocais: true, mudouAlteracoes: false };
}
