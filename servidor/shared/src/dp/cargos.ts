import { formatarNomeSistema } from "../nome-sistema.ts";

// DES - Cargos C/Salários (DP bloco 03d): regras puras do cadastro de cargos.
// Fonte única: os documentos da tela de antes, sem migration.
// - "cicluz-cargos-v1": lista dos cargos cadastrados na empresa (chave "local:i", pela posição).
// - "cicluz-cargos-referencia-v1": alterações dos 32 cargos de referência ({ "<i>": { data, deleted } }, chave "ref:i").
// É o mesmo par que o site lê em jobsCurrent() e que a projeção "cargos" leva à tabela.
// Decisões do Marco (03/12/2026):
// - Excluir vira desativar: o salário fica preso à posição ("local:i"), e apagar desalinhava o histórico dos cargos seguintes.
// - Cargo novo entra no FIM da lista. Antes entrava no começo, e isso também mudava a posição de todos os outros.

export const CHAVE_CARGOS = "cicluz-cargos-v1";
export const CHAVE_CARGOS_REFERENCIA = "cicluz-cargos-referencia-v1";
// A tela de antes gravava sempre essa cor no cargo (a escolha de cor era ignorada).
export const COR_CARGO = "#7c3aed";

export type DadosCargo = Record<string, unknown> & {
  id?: string;
  nome?: string;
  nomeReduzido?: string;
  categoria?: string;
  cbo?: string;
  titulo?: string;
  sinonimos?: string;
  descricao?: string;
  icon?: string;
  identityMode?: string;
  sigla?: string;
  valor?: string;
  ano?: string;
  inativo?: boolean;
};

export type AlteracaoReferencia = { data?: DadosCargo | null; deleted?: boolean };
export type AlteracoesReferencia = Record<string, AlteracaoReferencia>;

export type Cargo = {
  chave: string;
  // Id que pessoas e postos guardam: "ref:i" ou o id próprio do cargo cadastrado.
  id: string;
  origem: "local" | "referencia";
  indice: number;
  nome: string;
  nomeReduzido: string;
  categoria: string;
  cbo: string;
  titulo: string;
  sinonimos: string;
  descricao: string;
  icone: string;
  modo: "icon" | "text";
  sigla: string;
  inativo: boolean;
  dados: DadosCargo;
};

const textoDe = (valor: unknown) => (typeof valor === "string" ? valor : "");
const ehObjeto = (valor: unknown): valor is Record<string, unknown> =>
  !!valor && typeof valor === "object" && !Array.isArray(valor);

// Documento do servidor (texto JSON) → lista crua. Item que não é objeto fica onde está (guarda a posição de todos).
export function lerLocais(valor: string | null | undefined): unknown[] {
  if (!valor) return [];
  try {
    const dados: unknown = JSON.parse(valor);
    return Array.isArray(dados) ? dados : [];
  } catch {
    return [];
  }
}

export function lerAlteracoes(valor: string | null | undefined): AlteracoesReferencia {
  if (!valor) return {};
  try {
    const dados: unknown = JSON.parse(valor);
    return ehObjeto(dados) ? (dados as AlteracoesReferencia) : {};
  } catch {
    return {};
  }
}

function cargoDe(dados: DadosCargo, chave: string, id: string, origem: Cargo["origem"], indice: number, inativo: boolean): Cargo {
  return {
    chave,
    id,
    origem,
    indice,
    nome: formatarNomeSistema(textoDe(dados.nome)),
    nomeReduzido: formatarNomeSistema(textoDe(dados.nomeReduzido)),
    categoria: formatarNomeSistema(textoDe(dados.categoria)),
    cbo: textoDe(dados.cbo),
    titulo: formatarNomeSistema(textoDe(dados.titulo)),
    sinonimos: formatarNomeSistema(textoDe(dados.sinonimos)),
    descricao: textoDe(dados.descricao),
    icone: textoDe(dados.icon) || "inherit",
    modo: dados.identityMode === "text" ? "text" : "icon",
    sigla: textoDe(dados.sigla),
    inativo,
    dados
  };
}

// Mesma montagem de jobsCurrent() do site: cadastrados primeiro ("local:i"), depois os de referência ("ref:i") com a
// alteração por cima. O excluído de antes (deleted) e o desativado aparecem como inativos, para poder reativar.
export function montarCargos(catalogo: DadosCargo[], locais: unknown[], alteracoes: AlteracoesReferencia): Cargo[] {
  const lista: Cargo[] = [];
  locais.forEach((bruto, i) => {
    if (!ehObjeto(bruto) || typeof bruto["nome"] !== "string") return;
    const dados = bruto as DadosCargo;
    lista.push(cargoDe(dados, `local:${i}`, textoDe(dados.id) || `local:${i}`, "local", i, dados.inativo === true));
  });
  catalogo.forEach((base, i) => {
    const alteracao = alteracoes[String(i)];
    const dados = ehObjeto(alteracao?.data) ? (alteracao.data as DadosCargo) : base;
    lista.push(cargoDe(dados, `ref:${i}`, `ref:${i}`, "referencia", i, alteracao?.deleted === true));
  });
  return lista;
}

// Regra do identificador (DESIGN_SYSTEM, 08/11/2026): automático pelas 3 primeiras letras do nome, sempre em maiúsculo.
// Exemplo da conversa de 03/12/2026: "CAI" para Caixa.
export function sugerirSigla(nome: string): string {
  return Array.from(nome.normalize("NFC").replace(/[^\p{L}\p{N}]/gu, ""))
    .slice(0, 3)
    .join("")
    .toLocaleUpperCase("pt-BR");
}

export function siglaValida(texto: string): string {
  return Array.from(texto.trim()).slice(0, 3).join("").toLocaleUpperCase("pt-BR");
}

// Nome reduzido de antes: o nome arrumado cortado em 15 caracteres.
export const nomeReduzidoDe = (nome: string) => formatarNomeSistema(nome).slice(0, 15).trimEnd();

export type FormularioCargo = {
  nome: string;
  nomeReduzido: string;
  modo: "icon" | "text";
  icone: string;
  sigla: string;
  categoria: string;
  cbo: string;
  titulo: string;
  sinonimos: string;
  descricao: string;
};

export type ResultadoCargo =
  | { ok: true; dados: DadosCargo }
  | { ok: false; erros: Partial<Record<keyof FormularioCargo, string>> };

// Valida e devolve só os campos que a tela edita. Os outros campos do cargo (salário de referência, ano, id, campos
// desconhecidos) ficam como estavam: quem grava junta por cima (gravarCargo).
export function validarCargo(form: FormularioCargo, outros: Cargo[], chave: string | null): ResultadoCargo {
  const erros: Partial<Record<keyof FormularioCargo, string>> = {};
  const nome = formatarNomeSistema(form.nome.trim());
  if (!nome) erros.nome = "Informe o nome do cargo.";
  else if (nome.length > 120) erros.nome = "Use até 120 caracteres.";
  else if (outros.some((c) => c.chave !== chave && !c.inativo && c.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR")))
    erros.nome = "Já existe um cargo ativo com esse nome.";
  const categoria = form.categoria.trim();
  if (categoria.length > 80) erros.categoria = "Use até 80 caracteres.";
  const sigla = siglaValida(form.sigla || sugerirSigla(nome));
  if (form.modo === "text" && !sigla) erros.sigla = "Informe até 3 caracteres.";
  if (Object.keys(erros).length) return { ok: false, erros };
  return {
    ok: true,
    dados: {
      identityMode: form.modo,
      sigla: form.modo === "text" ? sigla : "",
      icon: form.icone || "inherit",
      color: COR_CARGO,
      nome,
      nomeReduzido: form.nomeReduzido.trim() ? nomeReduzidoDe(form.nomeReduzido) : nomeReduzidoDe(nome),
      categoria,
      cbo: form.cbo.trim(),
      titulo: form.titulo.trim(),
      sinonimos: form.sinonimos.trim(),
      descricao: form.descricao.trim()
    }
  };
}

export type Gravacao = { locais: unknown[]; alteracoes: AlteracoesReferencia; chave: string; mudouLocais: boolean; mudouAlteracoes: boolean };

// Grava o cargo: novo entra no fim; o cadastrado é trocado no mesmo lugar; o de referência vira alteração.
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
  const novo: DadosCargo = { ...dados, valor: "", ano: "", origem: "local", id: novoId() };
  return { locais: [...locais, novo], alteracoes, chave: `local:${locais.length}`, mudouLocais: true, mudouAlteracoes: false };
}

// Desativar / reativar sem tirar o cargo do lugar (a posição é a chave do salário).
export function mudarSituacao(
  locais: unknown[],
  alteracoes: AlteracoesReferencia,
  chave: string,
  inativo: boolean
): Gravacao {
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

// Busca da lista de antes: nome, nome reduzido, CBO e categoria (sem acento e sem maiúscula).
const dobrar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");

export function filtrarCargos(cargos: Cargo[], busca: string, categoria: string): Cargo[] {
  const q = dobrar(busca.trim());
  return cargos.filter(
    (c) =>
      (!categoria || c.categoria === categoria) &&
      (!q || dobrar([c.nome, c.nomeReduzido, c.cbo, c.categoria, c.sinonimos].join(" ")).includes(q))
  );
}

export function categoriasDe(cargos: Cargo[]): string[] {
  return [...new Set(cargos.map((c) => c.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
