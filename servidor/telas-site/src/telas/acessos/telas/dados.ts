// Configurações → Permissões → Acesso por Tela: os dados fixos da tela (as permissões, os desenhos e as ações especiais). Antes em
// dist/acessos/telas.js e dist/acessos/telas-dados.js (removidos na migração DP/Acessos, 22/12/2026).

export type IdPerm = "lan" | "dis" | "edA" | "veA" | "pag" | "edD" | "veD" | "esp";
export type Perm = { id: IdPerm; nome: string; g: keyof typeof G; seta: "" | keyof typeof SETA };
export type Tipo = "area" | "cargo" | "pessoa";

// Desenhos do Design System (aba Ícones): lápis (editar) e olho (ver) são os de "Biblioteca — ações da linha"; a prancheta é a de
// Cadastros Geral, com um lápis pequeno dentro (lançar). O $ é o do sistema (pagar); a lista, a de discriminar.
export const G = {
  lancar:
    "M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 17l.7-2.6 5.6-5.6 1.9 1.9-5.6 5.6z",
  discriminar: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  lapis: "m4 20 4-.8L19 8l-3-3L5 16zM14.5 6.5l3 3",
  olho: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  pagar: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  mais: "M12 5v14M5 12h14",
  niveis: "m6 9 6 6 6-6",
  niveis2: "m5 9 7-6 7 6M5 15l7 6 7-6",
  seta: "m6 9 6 6 6-6",
  exclama: "M12 6.5v7M12 17.5h.01",
};
export const SETA = {
  esq: "M19 12H6m5-5-5 5 5 5",
  dir: "M5 12h13m-5-5 5 5-5 5",
  ambas: "M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4",
};

/**
 * As sete permissões de cada tela, só com o ícone. A seta diz de que lado do pagamento a permissão está (← antes de pagar, → depois de
 * pagar, ↔ o próprio pagar). O "!" não tem seta: ligar abre as Ações especiais da própria coluna; começa DESLIGADO (são sensíveis).
 */
export const PERMS: Perm[] = [
  { id: "lan", nome: "Lançar", g: "lancar", seta: "esq" },
  { id: "dis", nome: "Discriminar", g: "discriminar", seta: "esq" },
  { id: "edA", nome: "Editar antes de pagar", g: "lapis", seta: "esq" },
  { id: "veA", nome: "Visualizar antes de pagar", g: "olho", seta: "esq" },
  { id: "pag", nome: "Pagar", g: "pagar", seta: "ambas" },
  { id: "edD", nome: "Editar depois de pagar", g: "lapis", seta: "dir" },
  { id: "veD", nome: "Visualizar depois de pagar", g: "olho", seta: "dir" },
  { id: "esp", nome: "Ações especiais", g: "exclama", seta: "" },
];
/** Rótulos curtos do cabeçalho das colunas. */
export const ROTULO_PERM: Record<IdPerm, string> = {
  lan: "Lançar",
  dis: "Discrim.",
  edA: "Editar",
  veA: "Ver",
  pag: "Pagar",
  edD: "Editar",
  veD: "Ver",
  esp: "Ações",
};
/** O que a primeira escolha liga em toda tela (tudo menos o "!"). */
export const TODAS: IdPerm[] = PERMS.filter((p) => p.id !== "esp").map((p) => p.id);

// Os três cabeçalhos da matriz, na ordem: cada um tem o seu "+" (abre uma coluna do tipo) e a sua seta (oculta ou mostra as colunas dele).
export const TIPOS: Tipo[] = ["area", "cargo", "pessoa"];
export const ROTULO_GRUPO: Record<Tipo, string> = { pessoa: "Colaborador", cargo: "Cargo", area: "Área" };
export const GLIFO_TIPO: Record<Tipo, string> = {
  pessoa: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a6 6 0 0 1 14 0v1"/>',
  cargo: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
  area: '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
};

/*
 * O detalhe dos grupos de Cadastros Geral (Rodrigo, 16/12/2026): a tela do grupo abre, embaixo, um item por conta / grupo, com as mesmas
 * permissões ao lado. Nas CONTAS a marcação tem lado — cada toque passa por − (só origem: o dinheiro sai), + (só destino: entra) e ± (os
 * dois) e volta ao vazio; nos outros grupos é o check de sempre. Sem nada marcado, a pessoa não vê o item. Os itens são ligados pelo nome,
 * que é como o cadastro guarda hoje (ainda sem id; o desenho do banco em PROJECT_BRAIN/11, P-98, dá um id a cada conta).
 */
export type Lado = "" | "o" | "d" | "od";
export const CICLO: Lado[] = ["", "o", "d", "od"];
export const NOME_LADO: Record<string, string> = {
  "": "sem acesso",
  o: "só origem (−)",
  d: "só destino (+)",
  od: "origem e destino (±)",
  s: "liberado",
};
export const DESENHO_LADO: Record<string, string> = {
  o: "M7 12h10",
  d: "M12 7v10M7 12h10",
  od: "M12 4.5v7M8.5 8h7M8.5 18h7",
};
/** O próximo lado da marcação da conta (− → + → ± → vazio). */
export const proximoLado = (v: string): Lado => CICLO[(CICLO.indexOf(v as Lado) + 1) % CICLO.length]!;

/** Textos fixos da tela. */
export const NOTA_TOPO =
  "A hierarquia é Área › Cargo › Colaborador: escolha primeiro a área (vale com os setores e subsetores dela); depois, dentro dela, um cargo ou um colaborador para dar uma configuração própria. Vale sempre a mais específica: o colaborador, depois o cargo, depois a área. O colaborador tem um cargo só e pode estar em mais de uma área (valem as permissões maiores). A configuração fica guardada neste aparelho. Colaborador sem permissão (do cargo ou da área) não é ativado e não começa a usar o sistema. Cada ícone é uma permissão: ← antes de pagar · ↔ pagar · → depois de pagar; o ! abre as ações especiais da coluna.";
export const NOTA_ACOES =
  "Começam todas desligadas (são sensíveis). Valem para a área inteira (todas as telas de Lançamentos, por exemplo), como hoje.";

/**
 * Ações especiais (abertas pelo "!" de uma tela, na coluna do colaborador, cargo ou área): as permissões que não são lançar, editar,
 * pagar ou ver (verbos próprios de um fluxo). As chaves e os nomes são os do catálogo de hoje (servidor/shared/src/acessos.ts); a
 * descrição é só um apoio da tela. Valem para a ÁREA inteira, como hoje (não por tela). s = sensível (mexe em dinheiro já registrado, em
 * dado do DP ou no acesso dos outros).
 */
export type GrupoDeAcoes = { n: string; aviso?: string; i: [string, string, string, 0 | 1][] };
export const ACOES: GrupoDeAcoes[] = [
  {
    n: "Lançamentos",
    i: [
      ["lancamentos_editar_pago", "Editar lançamento já pago", "Altera um lançamento depois de pago.", 1],
      [
        "lancamentos_recorrencia",
        "Criar recorrência",
        "Cria um lançamento que se repete (por exemplo, o aluguel mensal).",
        0,
      ],
      ["lancamentos_cancelar_serie", "Cancelar série recorrente", "Cancela todas as repetições futuras de uma vez.", 0],
      ["lancamentos_pagamento_retroativo", "Pagamento com data passada", "Registra um pagamento com data antiga.", 1],
    ],
  },
  {
    n: "Caixa",
    i: [
      ["caixa_sangria", "Fazer sangria", "Retira dinheiro do caixa durante o turno.", 0],
      [
        "caixa_monitorar",
        "Ver os caixas abertos e mandar mensagem",
        "Acompanha os caixas abertos e fala com o operador.",
        0,
      ],
      [
        "caixa_conferir_fechamento",
        "Conferir fechamento (fechou certo / teve quebra)",
        "Decide se o caixa fechou certo ou teve quebra.",
        0,
      ],
    ],
  },
  {
    n: "Transferências e lacres",
    i: [
      ["transferencias_confirmar", "Confirmar recebimento de lacre", "Confirma que o malote chegou.", 0],
      ["lacres_gerenciar", "Cadastrar e baixar lacres", "Cadastra os lacres e dá baixa neles.", 0],
    ],
  },
  {
    n: "Compras e estoque",
    i: [
      ["compras_cotar", "Fazer cotação", "Cota o pedido com os fornecedores.", 0],
      ["compras_aprovar", "Aprovar pedido de compra", "Aprova o pedido antes de comprar.", 0],
      ["compras_receber", "Receber e conferir mercadoria", "Recebe a mercadoria e confere com o pedido.", 0],
    ],
  },
  {
    n: "Pessoas e DP",
    i: [
      [
        "cargos_salarios_editar",
        "Editar cargos e salários do DP",
        "Muda cargos e salários do departamento pessoal.",
        1,
      ],
    ],
  },
  {
    n: "Administração",
    aviso:
      "Estas três dão poder sobre o acesso dos outros. Ninguém libera para outra pessoa o que ele mesmo não tem; em geral ficam só com o administrador.",
    i: [
      ["usuarios_visualizar", "Ver as pessoas com acesso", "Vê quem tem conta no sistema.", 1],
      ["usuarios_gerenciar", "Criar, editar e desativar usuários", "Cria, edita e desativa contas.", 1],
      [
        "permissoes_gerenciar",
        "Montar cargos de acesso e acessos por pessoa",
        "Define o acesso de cargos e pessoas (esta tela).",
        1,
      ],
    ],
  },
];
export const TOTAL_ACOES = ACOES.reduce((n, g) => n + g.i.length, 0);
