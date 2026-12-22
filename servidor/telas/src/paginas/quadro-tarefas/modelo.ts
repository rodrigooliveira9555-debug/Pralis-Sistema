// Quadro de Tarefas e Processo de Desenvolvimento: o protótipo visual do PDF "Quadro de Tarefas – Migração do Sistema" (Washington,
// 03/12/2026), em React + TypeScript desde a migração (frente 2, entrega 25, 22/12/2026; era dist/prototipo-quadro/quadro.js).
// Continua PROTÓTIPO: dados de exemplo (só os nomes de menus, grupos e telas são os do sistema), nada é salvo nem enviado; as marcas só
// valem até sair da tela. A tela de verdade (com tabelas, o check da máquina pelo pipeline e os responsáveis de verdade) depende das
// regras do Rodrigo.
//
// VOCABULÁRIO DO SISTEMA (como o menu lateral mostra):
//   MENU  = entrada principal do menu lateral: "Entradas · Vendas / Faturamento" (código VND), "Transferências · Contas / Locais"…
//   GRUPO = item que abre dentro do menu: "Criar / Lançar", "Relatórios", "Cadastros Geral", "Pastas Documentos", "API"…
//   TELA  = cada cartão dentro do grupo: "CNT - Transferências", "DES - Cargos C/Salários"…
// O PDF chama o menu de "Grupo" e o grupo de "Menu"; aqui vale o nome do sistema.
// RESPONSÁVEL: o menu tem um; o grupo herda do menu e a tela herda do grupo (copiado na criação, como o gatilho do PDF).
//
// O modelo é mutável de propósito (como o protótipo): cada objeto é a sua própria identidade (o destaque e o recolher usam o objeto),
// e a tela redesenha depois de cada mudança.

/** As seis fases do PDF: nome curto (cabeçalho do quadro), nome do passo e nome por extenso (legenda). */
export const FASES = [
  { curta: "Telas", passo: "Tela nova em React + TypeScript", longa: "Telas novas (React + TypeScript)" },
  { curta: "Migrar", passo: "Migração JS para TS", longa: "Migrar telas antigas (JS → TS)" },
  { curta: "Banco", passo: "Banco de dados", longa: "Banco de dados" },
  { curta: "Back-end", passo: "Back-end (API)", longa: "Back-end (API)" },
  { curta: "Testes", passo: "Integração e testes", longa: "Integração e testes" },
  { curta: "Implantação", passo: "Implantação", longa: "Implantação" },
] as const;

export type Gravidade = "alta" | "média" | "baixa";
type Item = { id: number; nome: string; obs: string; g: Gravidade };

/**
 * Check duplo (PDF): a tarefa só fica concluída com os dois checks verdes. Primeiro vem o da máquina (pipeline, só leitura), depois o
 * manual. Os 7 itens que a máquina avalia estão no PDF; ele não diz quais valem em cada fase. No protótipo: os itens 1 a 6 em toda fase e
 * o 7 só na fase 2.
 */
export const ITENS: readonly Item[] = [
  {
    id: 1,
    nome: "Compila sem erro de TypeScript (strict, sem any)",
    obs: "Uso de any ou erro de TypeScript",
    g: "alta",
  },
  { id: 2, nome: "Passa no ESLint e no Prettier", obs: "ESLint ou Prettier com erro", g: "baixa" },
  { id: 3, nome: "Testes automáticos da tela passam (Vitest e Playwright)", obs: "Teste falhando", g: "média" },
  { id: 4, nome: "A tela existe na rota cadastrada e abre sem erro", obs: "Tela não abre na rota", g: "alta" },
  { id: 5, nome: "A rota da API responde e exige login e permissão", obs: "Rota sem permissão", g: "alta" },
  { id: 6, nome: "A migration do banco foi aplicada", obs: "Migration não aplicada", g: "alta" },
  {
    id: 7,
    nome: "Na fase 2, nenhum arquivo .js restante na tela migrada",
    obs: "Arquivo .js restante na tela migrada",
    g: "média",
  },
];
export function itensDaFase(k: number): Item[] {
  return ITENS.filter((i) => i.id !== 7 || k === 1);
}
export function itemPorId(id: number): Item {
  const it = ITENS.find((x) => x.id === id);
  if (!it) throw new Error("Item da máquina desconhecido: " + id);
  return it;
}

export type ResultadoItem = { id: number; r: "ok" | "falha" };
export type Observacao = { t: string; s: Gravidade; st: "aberta" | "resolvida"; data: string; item: number | null };
export type Passo = {
  fase: number;
  nome: string;
  prazo: string | null;
  manual: boolean;
  /** true = a máquina aprovou; "falha" = reprovou; false = ainda não rodou. */
  auto: boolean | "falha";
  itens: ResultadoItem[] | null;
  obs: Observacao[];
};
export type TelaQ = { nome: string; resp: string; prazo: string | null; passos: Passo[] };
export type GrupoQ = { nome: string; prazo: string | null; resp: string; telas: TelaQ[] };
export type MenuQ = {
  id: string;
  cod: string;
  nome: string;
  resp: string;
  segundo: boolean;
  cor: string;
  tinta: string;
  grupos: GrupoQ[];
};

const CINZA = { cor: "#71717a", tinta: "#ffffff" };
type MenuReal = {
  id: string;
  cod: string;
  nome: string;
  resp: string;
  cor?: string;
  tinta?: string;
  segundo?: boolean;
  /** Quantas fases cada grupo já tem concluídas (exemplo). */
  avanco?: number[];
  /** Prazo de cada grupo, em dias a partir de hoje (exemplo; null = a definir). */
  prazos?: (number | null)[];
  grupos: [string, string[]][];
};

/** Menus, grupos e telas lidos do menu real do sistema (window.CicluzMenu, em 03/12/2026). Grupo sem tela no sistema não entra aqui. */
const REAL: MenuReal[] = [
  {
    id: "vnd",
    cod: "VND",
    nome: "Entradas · Vendas / Faturamento",
    resp: "Washington",
    cor: "#eab308",
    tinta: "#422006",
    avanco: [3, 2, 2, 1, 0],
    prazos: [-6, -3, 4, 8, null],
    grupos: [
      ["Criar / Lançar", ["VND - CAIXA PDV", "VND - NFE", "VND - DELIVERY"]],
      ["Relatórios", ["VND - Vendas", "VND - Fechamentos de Caixa"]],
      [
        "Cadastros Geral",
        [
          "VND - Clientes",
          "VND - Grupos de Vendas",
          "VND - Tipos de Venda",
          "VND - Tipos de Bandeiras Cartões",
          "VND - Tipos de Operadoras Cartões",
          "VND - Computadores",
          "VND - Horário de Funcionamento",
        ],
      ],
      [
        "Pastas Documentos",
        ["VND - Imagens Notas Vendas Lançadas", "VND - Contratos Clientes", "VND - Documentos Clientes"],
      ],
      [
        "API",
        [
          "VND - API Vendas Geral TNP / Sistema Criare",
          "VND - API Cartões TNP / Stone",
          "VND - API Cartões HORA / Stone",
          "VND - API Cartões LI / Stone",
          "VND - API Vendas Comandas TNP / Sistema Compilart",
        ],
      ],
    ],
  },
  {
    id: "cnt",
    cod: "CNT",
    nome: "Transferências · Contas / Locais",
    resp: "Washington",
    cor: "#f97316",
    tinta: "#ffffff",
    avanco: [2, 1, 1, 0, 0],
    prazos: [3, 10, null, null, null],
    grupos: [
      ["Criar / Lançar", ["CNT - Transferências"]],
      ["Relatórios", ["CNT - Transferências"]],
      ["Cadastros Geral", ["CNT - Grupos de Contas"]],
      ["Pastas Documentos", ["CNT - Imagens Notas Transferências"]],
      [
        "API",
        [
          "CNT - API Open Finance TNP / Banco Caixa Econômica",
          "CNT - API Open Finance HORA / Banco Bradesco",
          "CNT - API Open Finance LI / Banco Caixa Econômica",
        ],
      ],
    ],
  },
  {
    id: "des",
    cod: "DES",
    nome: "Saídas · Despesas / Custos",
    resp: "Marcos",
    cor: "#ef4444",
    tinta: "#ffffff",
    avanco: [1, 1, 0, 0, 0, 0, 0, 0],
    prazos: [20, 20, null, null, null, null, null, null],
    grupos: [
      ["Criar / Lançar", ["DES - Despesas"]],
      [
        "Criar / Lançar Colaboradores",
        [
          "DES - Despesas Colaboradores",
          "DES - Exames Ocupacionais",
          "DES - Uniformes Entrega (-) Recebimento (+)",
          "DES - Ocorrências",
          "DES - Período de Teste",
          "DES - Ponto Eletrônico Importação",
          "DES - Folha de Pagamento Importação Contabilidade",
          "DES - Admissão / Contratação",
          "DES - Demissão / Desligamento",
          "DES - Capacitação / Desenvolvimento",
        ],
      ],
      [
        "Relatórios",
        [
          "DES - Despesas",
          "DES - Folha de Pagamento",
          "DES - Uniformes",
          "DES - Ocorrências",
          "DES - Exames Ocupacionais",
          "DES - Cadastro Colaborador",
        ],
      ],
      ["Cadastros Geral", ["DES - Grupos de Despesas", "DES - Fornecedores"]],
      [
        "Cadastros Geral Colaboradores",
        [
          "DES - Simples Colaborador",
          "DES - Completo Colaborador C/Dependente",
          "DES - Área / Setor",
          "DES - Cargos C/Salários",
          "DES - Atualização Salários Dissídio Coletivo",
          "DES - Ficha de Cargos",
          "DES - Organograma Multifuncional",
          "DES - Horário / Escala",
          "DES - Tipos de Ocorrência",
          "DES - Tipos de Uniforme",
        ],
      ],
      ["Estoque", ["DES - Grupo Despesas", "DES - Uniformes"]],
      [
        "Pastas Documentos",
        [
          "DES - Imagens Notas Despesas Lançadas",
          "DES - Contratos Colaboradores",
          "DES - Contratos Fornecedores",
          "DES - Documentos Colaboradores",
          "DES - Documentos Fornecedores",
        ],
      ],
      ["API", ["DES - API Dados Contábeis TNP / Contabilidade Conplus"]],
    ],
  },
  {
    id: "mer",
    cod: "MER",
    nome: "Saídas · Mercadorias / CMV",
    resp: "Zé",
    cor: "#22c55e",
    tinta: "#ffffff",
    avanco: [1, 0, 0, 0, 0, 0, 0],
    prazos: [15, null, null, null, null, null, null],
    grupos: [
      [
        "Criar / Lançar",
        [
          "MER - Mercadorias",
          "MER - Agenda de Pedidos",
          "MER - Pedido de Compra",
          "MER - Cotação por Fornecedor",
          "MER - Pedidos a Receber",
        ],
      ],
      [
        "Criar / Lançar Produção",
        ["MER - Agenda de Produção", "MER - Pedidos de Produção", "MER - Mapa de Produção", "MER - Abastecimento"],
      ],
      ["Relatórios", ["MER - Mercadorias", "MER - Pedidos", "MER - Produção"]],
      [
        "Cadastros Geral",
        [
          "MER - Grupos de Mercadorias",
          "MER - Fornecedores",
          "MER - Produtos",
          "Unidades de Medida",
          "MER - Catálogo e Preço-Base",
        ],
      ],
      [
        "Cadastros Geral Produção",
        [
          "MER - Produtos da Produção",
          "MER - Ficha Técnica de Produtos",
          "MER - Parâmetros de Custo",
          "MER - Locais de Produção",
          "MER - Ingredientes Ficha Técnica / Tabela TACO",
        ],
      ],
      ["Estoques", ["MER - Grupo Mercadorias", "MER - Contagem de Estoque"]],
      [
        "Pastas Documentos",
        ["MER - Imagens Notas Mercadorias Lançadas", "MER - Contratos Fornecedores", "MER - Documentos Fornecedores"],
      ],
    ],
  },
  {
    id: "ret",
    cod: "RET",
    nome: "Saídas · Retiradas / Investimentos",
    resp: "Zé",
    cor: "#2563eb",
    tinta: "#ffffff",
    avanco: [0, 0, 0, 0, 0],
    prazos: [null, null, null, null, null],
    grupos: [
      ["Criar / Lançar", ["RET - Retiradas"]],
      ["Relatórios", ["RET - Retiradas"]],
      ["Cadastros Geral", ["RET - Grupos de Retiradas", "RET - Tipos de Patrimônio", "RET - Patrimônios"]],
      ["Estoque", ["RET - Grupo Patrimônio"]],
      [
        "Pastas Documentos",
        [
          "RET - Imagens Notas Retiradas Lançadas",
          "RET - Contratos Sócios",
          "RET - Contratos Fornecedores",
          "RET - Documentos Sócios",
          "RET - Documentos Fornecedores",
        ],
      ],
    ],
  },
  {
    id: "res",
    cod: "RES",
    nome: "Resultados · Relatórios",
    resp: "Marcos",
    cor: "#7c3aed",
    tinta: "#ffffff",
    avanco: [0, 0],
    prazos: [null, null],
    grupos: [
      ["Criar / Lançar", ["RES - Resultado", "CAR - Cartões Relatórios", "PDV - PDV Relatório"]],
      ["Relatórios", ["RES - Resultado", "CAR - Cartões Relatórios", "PDV - PDV Relatório"]],
    ],
  },
  // Segundo plano (PDF): quem concluir os seis primeiros assume. Só Configurações tem as telas lidas do sistema; nos outros o PDF só lista
  // os grupos.
  { id: "vg", cod: "VG", nome: "Visão Geral", resp: "a definir", segundo: true, grupos: [["Painel inicial", []]] },
  {
    id: "ag",
    cod: "AG",
    nome: "Agenda · Atividades",
    resp: "a definir",
    segundo: true,
    grupos: [
      ["Agenda", []],
      ["Configurações da Agenda", []],
    ],
  },
  { id: "en", cod: "EN", nome: "Entrevistas · Candidatos", resp: "a definir", segundo: true, grupos: [] },
  {
    id: "av",
    cod: "AV",
    nome: "Avaliações · Pessoas e equipes",
    resp: "a definir",
    segundo: true,
    grupos: [
      ["Avaliação Individual", []],
      ["Avaliação em Equipe", []],
      ["Avaliação Geral", []],
      ["Vínculos do setor", []],
      ["Avaliações salvas", []],
    ],
  },
  {
    id: "cf",
    cod: "CF",
    nome: "Configurações",
    resp: "a definir",
    segundo: true,
    grupos: [
      ["Empresa", ["Dados da Empresa", "Horários Empresa", "Feriados", "Estrutura de Dados da Empresa"]],
      ["Permissões", ["Acesso por Tela"]],
      ["Usuários", ["Pessoas com Acesso", "Dados no Servidor"]],
      ["Senhas", ["Minha Senha", "Senha de Outra Pessoa"]],
      ["Diversos", ["Salário Mínimo Vigente", "Perfis Comportamentais", "Leitura por IA"]],
      [
        "Design System",
        [
          "Formulário linha por linha (padrão da Transferência)",
          "Letras",
          "Tamanho das Letras",
          "Cores",
          "Espaçamento",
          "Ícones",
          "Cabeçalho e Barra de Baixo",
          "Botões",
          "Campos de Preenchimento",
          "Máscaras",
          "Quadros e Molduras",
          "Listas",
          "Menu e Cartões",
          "Janelas e Painéis",
          "Mensagens e Avisos",
          "Conferência Final",
        ],
      ],
      ["Design System Referência", ["Catálogo de Elementos HTML"]],
    ],
  },
];

/* ---------- datas (AAAA-MM-DD; na tela, DD/MM/AA) ---------- */
export function iso(d: Date): string {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
export function somaDias(hoje: string, n: number): string {
  const [a, m, d] = hoje.split("-").map(Number);
  return iso(new Date(a ?? 1970, (m ?? 1) - 1, (d ?? 1) + n));
}
export function fmt(s: string | null): string {
  if (!s) return "";
  const p = s.split("-");
  return (p[2] ?? "") + "/" + (p[1] ?? "") + "/" + (p[0] ?? "").slice(2);
}
export function plural(n: number, um: string, varios: string): string {
  return n + " " + (n === 1 ? um : varios);
}

/* ---------- dados: menu > grupo > tela > seis passos (uma só fonte para o quadro e para o painel) ---------- */
export function concluido(p: Passo): boolean {
  return p.manual && p.auto === true;
}
export function pct(ps: Passo[]): number {
  return ps.length ? Math.round((ps.filter(concluido).length / ps.length) * 100) : 0;
}
export function novoPasso(k: number): Passo {
  return { fase: k + 1, nome: FASES[k]?.passo ?? "", prazo: null, manual: false, auto: false, itens: null, obs: [] };
}
export function passosDeGrupo(g: GrupoQ): Passo[] {
  return g.telas.flatMap((t) => t.passos);
}
export function passosDeMenu(m: MenuQ): Passo[] {
  return m.grupos.flatMap(passosDeGrupo);
}
export function totalTelas(m: MenuQ): number {
  return m.grupos.reduce((n, g) => n + g.telas.length, 0);
}
function itensOk(k: number): ResultadoItem[] {
  return itensDaFase(k).map((i) => ({ id: i.id, r: "ok" }));
}

/** Observações que a máquina gravaria (na tela são só leitura). */
function reprovar(p: Passo, ids: number[], hoje: string): void {
  const aplic = itensDaFase(p.fase - 1);
  p.auto = "falha";
  p.manual = false;
  p.itens = aplic.map((i) => ({ id: i.id, r: ids.includes(i.id) ? "falha" : "ok" }));
  for (const id of ids) {
    const it = itemPorId(id);
    p.obs.push({ t: it.obs, s: it.g, st: "aberta", data: somaDias(hoje, -1), item: id });
  }
}

/** O quadro de exemplo, com as datas contadas a partir de hoje (como o protótipo). */
export function criarMenus(hoje: string): MenuQ[] {
  const menus: MenuQ[] = REAL.map((r) => {
    const m: MenuQ = {
      id: r.id,
      cod: r.cod,
      nome: r.nome,
      resp: r.resp,
      segundo: Boolean(r.segundo),
      cor: r.cor ?? CINZA.cor,
      tinta: r.tinta ?? CINZA.tinta,
      grupos: [],
    };
    m.grupos = r.grupos.map(([nomeGrupo, telas], i) => {
      const feitos = r.avanco?.[i] ?? 0;
      const dias = r.prazos?.[i];
      const prazo = dias === null || dias === undefined ? null : somaDias(hoje, dias);
      return {
        nome: nomeGrupo,
        prazo,
        resp: m.resp,
        telas: telas.map((nome) => ({
          nome,
          resp: m.resp,
          prazo,
          passos: FASES.map((f, k) => {
            const feito = k < feitos;
            return {
              fase: k + 1,
              nome: f.passo,
              prazo: !feito && k === feitos ? prazo : null,
              manual: feito,
              auto: feito,
              itens: feito ? itensOk(k) : null,
              obs: [],
            };
          }),
        })),
      };
    });
    return m;
  });
  const passo = (id: string, g: number, t: number, f: number): Passo => {
    const p = menus.find((m) => m.id === id)?.grupos[g]?.telas[t]?.passos[f];
    if (!p) throw new Error("exemplo sem o passo " + id);
    return p;
  };
  reprovar(passo("vnd", 0, 0, 3), [5], hoje);
  reprovar(passo("mer", 0, 0, 1), [1, 3], hoje);
  passo("cnt", 0, 0, 2).obs.push({
    t: "Campo sem validação",
    s: "média",
    st: "aberta",
    data: somaDias(hoje, -2),
    item: null,
  });
  return menus;
}

export function vencida(g: GrupoQ, hoje: string): boolean {
  return Boolean(g.prazo) && (g.prazo ?? "") < hoje && pct(passosDeGrupo(g)) < 100;
}
export function telaVencida(t: TelaQ, hoje: string): boolean {
  return Boolean(t.prazo) && (t.prazo ?? "") < hoje && pct(t.passos) < 100;
}
export function telasAtrasadas(grupos: GrupoQ[], hoje: string): number {
  return grupos.reduce((n, g) => n + g.telas.filter((t) => telaVencida(t, hoje)).length, 0);
}

/* ---------- check duplo: a máquina primeiro (só leitura), o manual depois; o manual só clica com a máquina verde ---------- */
export type EstadoAuto = "ok" | "falha" | "pend";
export function estadoAuto(p: Passo): EstadoAuto {
  return p.auto === true ? "ok" : p.auto === "falha" ? "falha" : "pend";
}
export function textoMaquina(p: Passo): string {
  return p.auto === true ? "verde" : p.auto === "falha" ? "vermelho" : "ainda não rodou";
}
export function liberadoNaTela(t: TelaQ, i: number): boolean {
  const anterior = t.passos[i - 1];
  return i === 0 || (anterior !== undefined && concluido(anterior));
}
export function podeManual(t: TelaQ, i: number): boolean {
  return t.passos[i]?.auto === true && liberadoNaTela(t, i);
}
/** Marca ou desmarca o check manual de uma fase. Desmarcar desmarca também as fases seguintes. */
export function alternarManualTela(t: TelaQ, i: number): void {
  const p = t.passos[i];
  if (!p) return;
  if (p.manual) for (const q of t.passos.slice(i)) q.manual = false;
  else if (podeManual(t, i)) p.manual = true;
}
/**
 * O pipeline roda a cada envio de código e grava o resultado (só leitura na tela). Reprovou: o check fica vermelho, o manual desmarca e
 * a tarefa volta para pendente.
 */
export function rodarVerificacao(t: TelaQ, i: number, reprovados: number[], hoje: string): void {
  const p = t.passos[i];
  if (!p) return;
  p.itens = itensDaFase(i).map((it) => ({ id: it.id, r: reprovados.includes(it.id) ? "falha" : "ok" }));
  for (const o of p.obs) if (o.item && o.st === "aberta" && !reprovados.includes(o.item)) o.st = "resolvida";
  for (const id of reprovados) {
    const it = itemPorId(id);
    if (!p.obs.some((o) => o.item === id && o.st === "aberta"))
      p.obs.push({ t: it.obs, s: it.g, st: "aberta", data: hoje, item: id });
  }
  if (reprovados.length) {
    p.auto = "falha";
    for (const q of t.passos.slice(i)) q.manual = false;
  } else p.auto = true;
}
export function resumoVerif(p: Passo): string {
  if (!p.itens) return "ainda não rodou";
  const n = p.itens.filter((r) => r.r === "falha").length;
  return n ? plural(n, "item reprovado", "itens reprovados") : "todos os itens passaram";
}
/** A primeira fase ainda não concluída da tela (a 6 quando todas estão). */
export function faseAtual(t: TelaQ): number {
  const k = t.passos.findIndex((p) => !concluido(p));
  return k < 0 ? 5 : k;
}

/* ---------- o sistema cria tela, grupo ou menu: entram sozinhos no quadro ---------- */
export const USUARIOS = ["Washington", "Zé", "Marcos"];
export function respInicial(r: string): string {
  return USUARIOS.includes(r) ? r : (USUARIOS[0] ?? "");
}
const mesmoNome = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function criarTela(g: GrupoQ, nome: string): TelaQ | string {
  const n = nome.trim();
  if (!n) return "Informe o nome da tela.";
  if (g.telas.some((t) => mesmoNome(t.nome, n))) return "Já existe uma tela com esse nome neste grupo.";
  const nova: TelaQ = { nome: n, resp: g.resp, prazo: null, passos: FASES.map((_, k) => novoPasso(k)) };
  g.telas.push(nova);
  return nova;
}
export function criarGrupo(m: MenuQ, nome: string): GrupoQ | string {
  const n = nome.trim();
  if (!n) return "Informe o nome do grupo.";
  if (m.grupos.some((g) => mesmoNome(g.nome, n))) return "Já existe um grupo com esse nome neste menu.";
  const novo: GrupoQ = { nome: n, prazo: null, resp: m.resp, telas: [] };
  m.grupos.push(novo);
  return novo;
}
export function criarMenu(menus: MenuQ[], nome: string, resp: string): MenuQ | string {
  const n = nome.trim();
  if (!n) return "Informe o nome do menu.";
  if (menus.some((m) => mesmoNome(m.nome, n))) return "Já existe um menu com esse nome.";
  const cod =
    n
      .replace(/[^A-Za-zÀ-ÿ]/g, "")
      .slice(0, 3)
      .toUpperCase() || "NOV";
  const novo: MenuQ = {
    id: "n" + menus.length,
    cod,
    nome: n,
    resp,
    segundo: false,
    cor: CINZA.cor,
    tinta: CINZA.tinta,
    grupos: [],
  };
  menus.push(novo);
  return novo;
}
