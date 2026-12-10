import type { Area, Cargo, DadosDasFichas, Exigencia, Ficha, Grupo, Unidade, Vinculo } from "./tipos.ts";

// Regras da Ficha de Cargos (antes dist/job-profiles.js), sem tela: grupos de exigência, campos da ficha, áreas do quadro, contagens
// da Matriz de Exigências e do Ranking, linhas da ficha e a semente da "FICHA Caixa". Os textos são os do JavaScript antigo.

export const CHAVE = "cicluz-job-profiles-v1";
export const LIMITE_DA_FUNCAO = 240;

export const GRUPOS: [Grupo, string][] = [
  ["education", "Formação"],
  ["experience", "Experiência"],
  ["certificates", "Certificações"],
  ["technical", "Hard Skills — competências técnicas"],
  ["behavior", "Soft Skills — competências comportamentais"],
  ["individual", "Entregas individuais"],
  ["group", "Entregas em grupo"],
  ["collective", "Entregas coletivas"],
];
export const nomeDoGrupo = (g: Grupo) => GRUPOS.find((x) => x[0] === g)![1];
/** Os grupos de entrega pedem "+ Adicionar entrega"; os de exigência, "+ Selecionar exigências". */
export const ehEntrega = (g: Grupo) => g === "individual" || g === "group" || g === "collective";

/** Campos de texto da ficha, na ordem da janela. O líder direto é um cargo (select), os demais são texto. */
export const CAMPOS_DE_TEXTO: [string, string][] = [
  ["internalCode", "Código interno do cargo"],
  ["department", "Departamento / classificação"],
  ["leaderDirect", "Líder direto"],
  ["leaderIndirect", "Líder indireto"],
  ["autonomyLevel", "Nível de autonomia"],
  ["values", "Valores comportamentais"],
  ["regime", "Regime de trabalho"],
  ["workload", "Jornada / horário de referência"],
];
/** Listas da ficha (uma por linha na janela). Os riscos saíram daqui (DP bloco 13, D2): vêm do PGR (RiscosPgr.tsx); o texto antigo
 *  "risks" fica guardado na ficha e aparece como anotação antiga. */
/** O campo livre antigo de riscos da ficha (DP bloco 13, D2): só leitura, como anotação antiga, até alguém apagar. */
export const CAMPO_ANTIGO_RISCOS = "risks";
export const CAMPOS_DE_LISTA: [string, string][] = [
  ["primary", "Atividades primárias"],
  ["secondary", "Atividades secundárias"],
  ["punctual", "Atividades pontuais"],
  ["eventual", "Atividades eventuais"],
  ["respect", "Respeito — regimento interno"],
  ["qObjectives", "Qualidade — objetivos principais"],
  ["qService", "Qualidade — atendimento"],
  ["qProduct", "Qualidade — produto"],
  ["qEnvironment", "Qualidade — ambiente"],
  ["qOther", "Qualidade — outros requisitos"],
  ["awards", "Premiações"],
  ["awardCriteria", "Critérios de premiação"],
  ["benefits", "Benefícios"],
  ["kpis", "KPIs — indicadores de desempenho"],
  ["career", "Plano de carreira / evolução"],
  ["conditions", "Condições de trabalho"],
];
/** Seções da janela da ficha que começam numa lista (as outras listas ficam na seção de cima). */
export const SECAO_DA_LISTA: Record<string, string> = {
  primary: "Atividades",
  respect: "Respeito e qualidade",
  awards: "Premiações, benefícios e carreira",
};
/** Tipos de contratação da planilha TNP - LANÇAMENTOS CARGOS/HORÁRIOS/ESCALAS. */
export const TIPOS_DE_CONTRATACAO = ["CLT - MÊS", "CLT - HORA"];
export const DOCUMENTOS: [string, string][] = [
  ["contract", "Contrato de trabalho"],
  ["bylaws", "Regimento interno"],
];

export const dobrar = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");
export const linhas = (v: string) =>
  String(v || "")
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
export const listaDa = (c: Ficha, k: string) => (Array.isArray(c[k]) ? (c[k] as string[]) : []);
export const textoDa = (c: Ficha, k: string) => (typeof c[k] === "string" ? (c[k] as string) : "");

/** O cadastro de Cargos com a chave da ficha: ref:N para os de referência, custom:[nome, cbo] para os criados aqui. */
export function catalogo(vigentes: { id: string; key: string; j: Cargo["j"] }[]): Cargo[] {
  return vigentes.map((e) => ({
    ...e,
    sourceId: e.key.startsWith("ref:") ? e.key : "custom:" + JSON.stringify([e.j.nome, e.j.cbo || ""]),
    name: e.j.nomeReduzido || e.j.nome,
  }));
}

/** Áreas do quadro: as raízes da Área / Setor (cicluz-location-tree-v1) e as áreas criadas aqui, sem repetir. */
export function areasDoQuadro(raizes: { id: string; name: string }[], dados: DadosDasFichas): Area[] {
  const lista = [...raizes.map((n) => ({ id: "location:" + n.id, name: n.name })), ...dados.areas].filter(
    (n, i, a) => a.findIndex((x) => x.id === n.id) === i,
  );
  // A área que sumiu da estrutura continua aparecendo, marcada, enquanto houver cargo vinculado a ela.
  for (const r of dados.roles)
    if (!lista.some((a) => a.id === r.areaId)) lista.push({ id: r.areaId, name: r.areaName + " (área preservada)" });
  return lista;
}

/** Áreas na ordem da estrutura organizacional (as de fora vão para o fim). */
export function areasEmOrdem(areas: Area[], ordem: string[]) {
  const pos = (id: string) => {
    const i = ordem.indexOf(id);
    return i < 0 ? 99 : i;
  };
  return [...areas].sort((a, b) => pos(a.id) - pos(b.id));
}

/** Quantas exigências (que ainda existem) o cargo tem marcadas. */
export const contar = (r: Vinculo, exigencias: Exigencia[]) =>
  r.required.filter((id) => exigencias.some((q) => q.id === id)).length;

/** Cabeçalho de áreas da Matriz: uma célula por área seguida (colSpan), ou uma por cargo quando ordenada por exigência. */
export function cabecalhoDasAreas(colunas: Vinculo[], ordenada: boolean, nomeDaArea: (r: Vinculo) => string) {
  if (ordenada) return colunas.map((r) => ({ nome: nomeDaArea(r), span: 1 }));
  const out: { areaId: string; nome: string; span: number }[] = [];
  for (const r of colunas) {
    const ultima = out[out.length - 1];
    if (ultima && ultima.areaId === r.areaId) ultima.span++;
    else out.push({ areaId: r.areaId, nome: nomeDaArea(r), span: 1 });
  }
  return out;
}

/** Exigências de um grupo na Matriz: todas, ou as da área escolhida e as que algum cargo da tela marcou. */
export const exigenciasDaMatriz = (exigencias: Exigencia[], grupo: Grupo, area: string, colunas: Vinculo[]) =>
  exigencias.filter(
    (q) => q.group === grupo && (!area || q.areaId === area || colunas.some((r) => r.required.includes(q.id))),
  );

/** Validação da janela "Nova área". */
export function erroDaArea(nome: string, conhecidas: Area[]) {
  if (!nome) return "Informe o nome da área.";
  if (conhecidas.some((a) => dobrar(a.name) === dobrar(nome))) return "Esta área já está cadastrada.";
  return "";
}

/** Linhas da ficha (na tela e na impressão). */
export function linhasDaFicha(
  r: Vinculo,
  c: Ficha,
  cargo: Cargo | undefined,
  nomesDe: (ids: string[] | undefined, nivel: number) => string,
  jornadas: string,
): [string, string][] {
  const txt = (k: string) => textoDa(c, k);
  return [
    ["CBO", cargo?.j.cbo || r.cbo || "Não informado no cadastro de Cargos"],
    ["Descrição do CBO", cargo?.j.titulo || "Não informada no cadastro de Cargos"],
    ["Tipo de contratação", txt("contractType")],
    ["Área(s)", nomesDe(c.unitIds, 1)],
    ["Setor(es)", nomesDe(c.unitIds, 2)],
    ["Subsetores", nomesDe(c.unitIds, 3)],
    ...CAMPOS_DE_TEXTO.map(([k, n]): [string, string] => [n, txt(k)]),
    ...DOCUMENTOS.map(([k, n]): [string, string] => [
      n,
      txt(k) ? txt(k) + " (exigência do cargo; não indica documento assinado)" : "",
    ]),
    ["Horários / Escalas compatíveis", jornadas],
    ...CAMPOS_DE_LISTA.map(([k, n]): [string, string] => [n, listaDa(c, k).join(" · ")]),
    ["Salário de referência", c.salaryRef || "Não informado"],
  ];
}

/** Página de impressão da ficha (no iframe). */
export function paginaDeImpressao(nome: string, cbo: string, linhasDaTabela: [string, string][]) {
  const esc = (x: string) =>
    String(x || "—").replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m]!);
  return (
    '<!doctype html><meta charset="utf-8"><title>Ficha de cargo</title><body style="font:13px Arial;margin:28px"><h2>Ficha de Cargo — ' +
    esc(nome) +
    "</h2><p>CBO: " +
    esc(cbo || "não informado") +
    '</p><table style="border-collapse:collapse;width:100%">' +
    linhasDaTabela
      .map(
        ([k, v]) =>
          '<tr><th style="text-align:left;border:1px solid #ccc;padding:4px;width:32%">' +
          esc(k) +
          '</th><td style="border:1px solid #ccc;padding:4px">' +
          esc(v) +
          "</td></tr>",
      )
      .join("") +
    "</table></body>"
  );
}

/** A ficha nova a partir do que foi escrito na janela (o histórico guarda a versão anterior). */
export function fichaNova(
  atual: Ficha,
  campos: {
    textos: Record<string, string>;
    lider: Cargo | null;
    contratacao: string;
    documentos: Record<string, string>;
    listas: Record<string, string>;
    salario: string;
    unidades: string[];
    jornadas: string[];
    nome: string;
  },
  agora: string,
): Ficha {
  const next: Ficha = {
    ...atual,
    active: atual.active !== false,
    jobName: campos.nome,
    unitIds: campos.unidades,
    jornadaIds: campos.jornadas,
    salaryRef: campos.salario.trim(),
    updatedAt: agora,
  };
  for (const [k] of CAMPOS_DE_TEXTO) if (k !== "leaderDirect") next[k] = (campos.textos[k] || "").trim();
  // P-66: o líder direto é outro cargo, por id; o texto antigo fica até alguém escolher o cargo.
  next.leaderDirectJobId = campos.lider ? campos.lider.id : "";
  next.leaderDirect = campos.lider ? campos.lider.name : atual.leaderDirectJobId ? "" : atual.leaderDirect || "";
  for (const [k] of DOCUMENTOS) next[k] = campos.documentos[k] || "";
  next.contractType = campos.contratacao;
  for (const [k] of CAMPOS_DE_LISTA) next[k] = linhas(campos.listas[k] || "");
  return next;
}

/** Referência da "FICHA Caixa" enviada pela empresa (06/11/2026), aplicada uma vez. Devolve false se não há o que semear. */
export function semearCaixa(
  dados: DadosDasFichas,
  cargos: Cargo[],
  org: Unidade[],
  novoId: () => string,
  agora: string,
): boolean {
  if (dados.seeded?.["cashier"]) return false;
  const cargo = cargos.find((e) => /operador(a)? de caixa/.test(dobrar(e.j.nome + " " + e.name)));
  const loja = org.find((x) => x.level === 1 && dobrar(x.name) === "operacao de loja");
  if (!cargo || !loja) return false;
  const caixa = org.find((x) => x.parentId === loja.id && dobrar(x.name) === "caixa");
  const subs = caixa ? org.filter((x) => x.parentId === caixa.id) : [];
  const area = "location:" + loja.id;
  const REF: Partial<Record<Grupo, string[]>> = {
    technical: [
      "Operar sistema de ponto de venda (PDV)",
      "Utilizar máquina de cartão e caixa registradora",
      "Conferir e dar troco corretamente",
      "Tabuada (adição, subtração, multiplicação e divisão)",
      "Raciocínio rápido e lógico",
    ],
    behavior: [
      "Comunicação cordial com clientes",
      "Paciência em situações de estresse",
      "Resolução rápida de problemas",
      "Flexibilidade para lidar com alta demanda",
      "Comunicação com a equipe (clara, firme e educada)",
      "Capacidade de ouvir",
      "Capacidade de resolver problemas",
      "Assumir responsabilidades e consequências",
    ],
    education: ["2º Grau completo"],
    experience: ["Caixa"],
  };
  let r = dados.roles.find((x) => x.areaId === area && x.sourceId === cargo.sourceId);
  if (!r) {
    r = {
      id: novoId(),
      areaId: area,
      areaName: loja.name,
      sourceId: cargo.sourceId,
      jobName: cargo.name,
      cbo: cargo.j.cbo || "",
      mission: "",
      autonomy: "",
      required: [],
    };
    dados.roles.push(r);
  }
  for (const [g, lista] of Object.entries(REF) as [Grupo, string[]][])
    for (const text of lista) {
      let q = dados.requirements.find((x) => x.areaId === area && x.group === g && dobrar(x.text) === dobrar(text));
      if (!q) {
        q = { id: novoId(), areaId: area, group: g, text };
        dados.requirements.push(q);
      }
      if (!r.required.includes(q.id)) r.required.push(q.id);
    }
  if (!dados.cards[cargo.sourceId])
    dados.cards[cargo.sourceId] = {
      active: true,
      jobName: cargo.name,
      source: "FICHA Caixa (referência enviada em 06/11/2026)",
      department: "Operacional",
      unitIds: [loja.id, ...(caixa ? [caixa.id] : []), ...subs.map((x) => x.id)],
      leaderDirect: "Gerência Loja",
      leaderIndirect: "Treinador",
      autonomyLevel: "Total, desde que não quebre a empresa e assuma as consequências",
      values: "",
      regime: "CLT",
      workload: "",
      contract: "Exigido",
      bylaws: "Exigido",
      primary: [
        "Cuidar do recurso financeiro e do pagamento das mercadorias",
        "Abrir e fechar o caixa (PDV e máquina de cartão)",
        "Conferir e responder pela abertura e fechamento dos malotes do caixa",
      ],
      secondary: [],
      punctual: ["Fechamento da contagem de estoque semanal", "Fechamento da contagem de estoque mensal"],
      eventual: [],
      respect: ["Respeito às pessoas (cliente e equipe)"],
      qObjectives: [
        "Atendimento (ágil, gentil, olho no olho)",
        "Produto (fresco, bonito, saboroso)",
        "Ambiente (organizado, reposto, limpo)",
      ],
      qService: [],
      qProduct: [],
      qEnvironment: [],
      qOther: [],
      awards: ["Faturamento", "Mercadorias (CMV)"],
      awardCriteria: ["Valores de premiação da planilha não importados: aguardam confirmação da empresa"],
      benefits: [],
      salaryRef: "",
      jornadaIds: [],
      history: [],
      updatedAt: agora,
    };
  dados.seeded = { ...(dados.seeded || {}), cashier: agora };
  return true;
}
