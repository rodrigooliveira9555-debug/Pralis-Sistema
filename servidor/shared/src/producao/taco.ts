/*
 * Tabela TACO e ingredientes da ficha técnica — regras puras (18/11/2026, pedido do Rodrigo; fonte única em TypeScript desde a migração,
 * entrega 5, 10/12/2026). A Tabela TACO (NEPA/UNICAMP) é a tabela de nutrição: cada alimento tem um código oficial e os valores por 100 g.
 * O cadastro de ingredientes é uma lista própria (separada do MER - Produtos, decisão do Rodrigo): cada ingrediente tem nome e pode ser
 * ligado a um alimento da TACO pelo código. Aqui não há cálculo nenhum: só leitura, busca, conferência e importação.
 * Sem tela e sem armazenamento. A tela nova e o servidor importam daqui; o site usa a cópia gerada dist/producao/taco.js
 * (window.CicluzTaco), feita por servidor/scripts/gerar-taco.mjs. Testes: tests/producao-taco.cjs e servidor/tests/unidade.
 */
import type { TabelaTaco, ValorTaco } from "./taco-oficial.ts";

export const semAcento = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();

/** Nutrientes mostrados no resumo, na ordem do rótulo de alimentos: [chave, nome, unidade]. */
export const RESUMO: [string, string, string][] = [
  ["kcal", "Valor energético", "kcal"],
  ["carboidrato", "Carboidratos", "g"],
  ["proteina", "Proteínas", "g"],
  ["lipideos", "Gorduras totais", "g"],
  ["saturados", "Gorduras saturadas", "g"],
  ["fibra", "Fibra alimentar", "g"],
  ["sodio", "Sódio", "mg"],
];
/** Nome de cada coluna da tabela, para a ficha completa do alimento. */
export const NOMES: Record<string, string> = {
  umidade: "Umidade",
  kcal: "Energia",
  kj: "Energia",
  proteina: "Proteína",
  lipideos: "Lipídeos",
  colesterol: "Colesterol",
  carboidrato: "Carboidrato",
  fibra: "Fibra alimentar",
  cinzas: "Cinzas",
  calcio: "Cálcio",
  magnesio: "Magnésio",
  manganes: "Manganês",
  fosforo: "Fósforo",
  ferro: "Ferro",
  sodio: "Sódio",
  potassio: "Potássio",
  cobre: "Cobre",
  zinco: "Zinco",
  retinol: "Retinol",
  re: "RE",
  rae: "RAE",
  tiamina: "Tiamina",
  riboflavina: "Riboflavina",
  piridoxina: "Piridoxina",
  niacina: "Niacina",
  vitaminaC: "Vitamina C",
  saturados: "Saturados",
  monoinsaturados: "Monoinsaturados",
  poliinsaturados: "Poli-insaturados",
};

export type ItemTaco = {
  codigo: number;
  descricao: string;
  grupo: string;
  valores: Record<string, ValorTaco>;
};
type TabelaCompacta = Pick<TabelaTaco, "colunas" | "linhas"> | null | undefined;

/** Transforma a tabela compacta ({ colunas: [[chave, unidade]], linhas: [[código, descrição, grupo, ...valores]] }) em itens. */
export function itensDe(tabela: TabelaCompacta): ItemTaco[] {
  if (
    !tabela ||
    !Array.isArray(tabela.linhas) ||
    !Array.isArray(tabela.colunas)
  )
    return [];
  return tabela.linhas.map((l) => ({
    codigo: l[0],
    descricao: l[1],
    grupo: l[2],
    valores: Object.fromEntries(
      tabela.colunas.map(([k], i) => [
        k,
        l[3 + i] === undefined ? null : (l[3 + i] as ValorTaco),
      ]),
    ),
  }));
}
/** Valor para mostrar: número com vírgula e a unidade; "Tr" = traço; sem valor = "não analisado". */
export function valorTexto(v: unknown, unidade?: string): string {
  if (v === null || v === undefined || v === "") return "não analisado";
  if (typeof v === "number")
    return String(v).replace(".", ",") + (unidade ? " " + unidade : "");
  if (v === "Tr") return "traço";
  return String(v);
}
/** Linhas [nome, texto] do resumo nutricional de um alimento (por 100 g). */
export const resumo = (
  item: ItemTaco | null | undefined,
): [string, string][] =>
  item
    ? RESUMO.map(([k, nome, un]) => [nome, valorTexto(item.valores[k], un)])
    : [];
/** Todas as linhas [nome, texto] do alimento, na ordem das colunas da tabela. */
export const completo = (
  item: ItemTaco | null | undefined,
  colunas: [string, string][] | null | undefined,
): [string, string][] =>
  item
    ? (colunas || []).map(([k, un]) => [
        (NOMES[k] || k) + (k === "kj" ? " (kJ)" : ""),
        valorTexto(item.valores[k], un),
      ])
    : [];
export const porCodigo = (
  itens: ItemTaco[] | null | undefined,
  codigo: unknown,
): ItemTaco | null =>
  (itens || []).find(
    (i) => String(i.codigo) === String(codigo == null ? "" : codigo).trim(),
  ) || null;
/** Busca por código exato ou por pedaços da descrição (sem diferenciar acento nem maiúscula); todos os pedaços precisam aparecer. */
export function buscar(
  itens: ItemTaco[] | null | undefined,
  texto: unknown,
  limite = 30,
): ItemTaco[] {
  const t = semAcento(texto);
  if (!t) return (itens || []).slice(0, limite);
  if (/^\d+$/.test(t)) {
    const exato = porCodigo(itens, t);
    return exato ? [exato] : [];
  }
  const partes = t.split(/[\s,]+/).filter(Boolean);
  return (itens || [])
    .filter((i) => {
      const d = semAcento(i.descricao);
      return partes.every((p) => d.includes(p));
    })
    .slice(0, limite);
}

export type IngredienteBasico = {
  id?: string | undefined;
  nome?: unknown;
  tacoCodigo?: unknown;
  ativo?: unknown;
};
/**
 * P-97, entrega 1 (Zé, 15/12/2026): o nome comum é o da TACO. Com o item da TACO escolhido, o nome do ingrediente é a descrição dele (até
 * 80 letras); sem item (água, melhorador), vale o nome digitado.
 */
export function nomeComum(ing: IngredienteBasico, itens: ItemTaco[]): string {
  const cod = ing.tacoCodigo;
  const item = cod !== null && cod !== undefined && cod !== "" ? porCodigo(itens, cod) : null;
  return item ? item.descricao.trim().slice(0, 80) : String(ing.nome ?? "").trim();
}
/** O que impede salvar o ingrediente, ou ''. lista: os ingredientes já gravados; itens: a tabela TACO em uso. */
export function validarIngrediente(
  ing: IngredienteBasico,
  lista: IngredienteBasico[],
  itens: ItemTaco[],
): string {
  const nome = String((ing && ing.nome) || "").trim();
  if (!nome) return "Informe o nome do ingrediente.";
  if (nome.length > 80)
    return "O nome do ingrediente deve ter no máximo 80 caracteres.";
  const cod = ing.tacoCodigo;
  if (cod !== null && cod !== undefined && cod !== "" && !porCodigo(itens, cod))
    return "O código " + String(cod) + " não existe na Tabela TACO em uso.";
  // Um item da TACO = um nome comum (entre os ativos; o banco confere também, 0083). Vem antes do nome repetido: com a TACO, o nome é o dela.
  if (cod !== null && cod !== undefined && cod !== "" && ing.ativo !== false) {
    const outro = (lista || []).find(
      (x) => x.id !== ing.id && x.ativo !== false && Number(x.tacoCodigo) === Number(cod),
    );
    if (outro)
      return `Este item da TACO já é o nome comum "${String(outro.nome)}": ligue as marcas a ele.`;
  }
  if (
    (lista || []).some(
      (x) => x.id !== ing.id && semAcento(x.nome) === semAcento(nome),
    )
  )
    return "Já existe um ingrediente com este nome.";
  return "";
}

/**
 * Importação de uma tabela em CSV (separado por ponto e vírgula), para atualizar a tabela em uso. A primeira linha é o
 * cabeçalho: "codigo;descricao;grupo" e, em seguida, as colunas de valores com os mesmos nomes da tabela oficial (kcal,
 * proteina, lipideos, carboidrato, fibra, sodio…). Número com vírgula ou ponto; "Tr" é traço; vazio ou "NA" é não analisado.
 * Devolve { tabela, erros }: com qualquer erro, nada é importado.
 */
export function lerCsv(
  texto: unknown,
  colunasOficiais: [string, string][] | null | undefined,
): {
  tabela: { colunas: [string, string][]; linhas: TabelaTaco["linhas"] } | null;
  erros: string[];
} {
  const linhas = String(texto || "")
    .replace(new RegExp("^" + String.fromCharCode(0xfeff)), "") // marca BOM do Excel no começo do arquivo
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (linhas.length < 2)
    return {
      tabela: null,
      erros: [
        "O arquivo está vazio: precisa do cabeçalho e de pelo menos um alimento.",
      ],
    };
  const cab = (linhas[0] ?? "").split(";").map((c) => semAcento(c));
  const erros: string[] = [];
  ["codigo", "descricao"].forEach((c) => {
    if (!cab.includes(c))
      erros.push('Falta a coluna "' + c + '" no cabeçalho.');
  });
  const unidades = Object.fromEntries(
    (colunasOficiais || []).map(([k, u]) => [semAcento(k), [k, u] as const]),
  );
  const colunas = cab
    .map((c, i) => {
      const u = unidades[c];
      return u ? { i, chave: u[0], unidade: u[1] } : null;
    })
    .filter((x): x is { i: number; chave: string; unidade: string } =>
      Boolean(x),
    );
  if (!colunas.length)
    erros.push(
      "Nenhuma coluna de valores reconhecida (ex.: kcal, proteina, lipideos, carboidrato, fibra, sodio).",
    );
  if (erros.length) return { tabela: null, erros };
  const iCod = cab.indexOf("codigo");
  const iDesc = cab.indexOf("descricao");
  const iGrupo = cab.indexOf("grupo");
  const vistos = new Set<string>();
  const saida: TabelaTaco["linhas"] = [];
  linhas.slice(1).forEach((l, n) => {
    const c = l.split(";").map((x) => x.trim());
    const onde = "Linha " + (n + 2) + ": ";
    const cod = c[iCod] ?? "";
    if (!/^\d+$/.test(cod)) {
      erros.push(onde + "o código deve ser um número inteiro.");
      return;
    }
    if (vistos.has(cod)) {
      erros.push(onde + "código " + cod + " repetido.");
      return;
    }
    if (!c[iDesc]) {
      erros.push(onde + "falta a descrição do alimento.");
      return;
    }
    vistos.add(cod);
    const valores: ValorTaco[] = colunas.map(({ i, chave }) => {
      const v = c[i] === undefined ? "" : (c[i] as string);
      if (v === "" || /^na$/i.test(v)) return null;
      if (/^tr$/i.test(v)) return "Tr";
      const num = Number(v.replace(",", "."));
      if (Number.isNaN(num)) {
        erros.push(
          onde + 'valor "' + v + '" inválido na coluna ' + chave + ".",
        );
        return null;
      }
      return Math.round(num * 100) / 100;
    });
    saida.push([
      Number(cod),
      c[iDesc] as string,
      iGrupo >= 0 ? c[iGrupo] || "" : "",
      ...valores,
    ]);
  });
  if (erros.length) return { tabela: null, erros: erros.slice(0, 12) };
  return {
    tabela: {
      colunas: colunas.map((x) => [x.chave, x.unidade] as [string, string]),
      linhas: saida,
    },
    erros: [],
  };
}
/** CSV-modelo (só o cabeçalho e um exemplo da própria tabela oficial), para quem for importar. */
export function modeloCsv(tabela: TabelaCompacta): string {
  const cols = (tabela && tabela.colunas) || [];
  const cab = ["codigo", "descricao", "grupo", ...cols.map(([k]) => k)].join(
    ";",
  );
  const l = tabela && tabela.linhas && tabela.linhas[0];
  return (
    cab +
    "\r\n" +
    (l
      ? l
          .map((v) =>
            v === null
              ? ""
              : typeof v === "number"
                ? String(v).replace(".", ",")
                : String(v),
          )
          .join(";") + "\r\n"
      : "")
  );
}
