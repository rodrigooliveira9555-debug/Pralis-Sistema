// A árvore do menu: por menu (posição em sections) e submenu, os cartões fixos [título, detalhe, alvo]. Os cartões que os módulos publicam
// (Compras, Produção, Caixa, Acessos…) entram em cartoes.ts; o que cada alvo abre está em destinos.ts. Os textos são chave de endereço e de
// permissão: mudar uma letra muda o endereço da tela.
import type { Cartao } from "./site.ts";

/** Cartão sem tela própria ainda: o alvo sai da lista (lan, rel, est, doc) e do título. */
const vz = (t: string, lista: string): Cartao => [
  t,
  "",
  "vz-" +
    lista +
    "-" +
    t
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "-"),
];
const pastasDoc = (a: string[]) => a.map((t) => vz(t, "doc"));

export const menuTree: Record<number, Record<string, Cartao[]>> = {
  0: {
    Lançamentos: [], // Criar / Lançar de Entradas = os grupos de VND - Grupos de Vendas, montados sozinhos (CicluzCaixa.cardsDeVendas, 29/11/2026)
    Relatórios: [vz("VND - Vendas", "rel")],
    "Cadastros Geral": [
      ["VND - Clientes", "", "compras:clientes-vnd"],
      ["VND - Grupos de Vendas", "", "ti-vendas"],
      ["VND - Tipos de Venda", "", "ti-tipos-venda"],
      ["VND - Tipos de Bandeiras Cartões", "", "ti-bandeiras"],
      ["VND - Tipos de Operadoras Cartões", "", "ti-operadoras"],
      ["VND - Computadores", "", "ti-computadores"],
      [
        "VND - Horário de Funcionamento",
        "Horários com nome: dias da semana e feriado, hora de abrir e de fechar",
        "compras:horario-funcionamento",
      ],
    ],
    "Pastas Documentos": pastasDoc([
      "VND - Imagens Notas Vendas Lançadas",
      "VND - Contratos Clientes",
      "VND - Documentos Clientes",
    ]),
    API: [],
  },
  1: {
    Lançamentos: [vz("CNT - Transferências", "lan")],
    Relatórios: [vz("CNT - Transferências", "rel")],
    "Cadastros Geral": [["CNT - Grupos de Contas", "", "ti-contas"]],
    "Pastas Documentos": pastasDoc(["CNT - Imagens Notas Transferências"]),
    API: [],
  },
  2: {
    Lançamentos: [
      vz("DES - Despesas", "lan"),
      [
        "DES - Despesas Colaboradores",
        "Despesas de cada colaborador: hora extra, vale, adiantamento",
        "despesas-colaboradores",
      ],
      [
        "DES - Folha de Pagamento Importação Contabilidade",
        "Importar o realizado da folha entregue pela contabilidade",
        "folha-importacao",
      ],
    ],
    Relatórios: [
      vz("DES - Despesas", "rel"),
      ["DES - Folha de Pagamento", "Custo da folha por colaborador: projetado, realizado e diferença", "folha-custos"],
    ],
    "Cadastros Geral": [
      ["DES - Grupos de Despesas", "", "ti-despesas"],
      ["DES - Fornecedores", "", "compras:fornecedores-des"],
    ],
    Estoque: [
      vz("DES - Grupo Despesas", "est"),
      ["DES - Uniformes", "Saldo e estoque inicial de cada peça de uniforme", "uniforms-stock"],
    ],
    "Pastas Documentos": pastasDoc([
      "DES - Imagens Notas Despesas Lançadas",
      "DES - Contratos Fornecedores",
      "DES - Documentos Fornecedores",
    ]),
    API: [],
  },
  3: {
    Lançamentos: [vz("MER - Mercadorias", "lan")],
    Relatórios: [vz("MER - Mercadorias", "rel"), vz("MER - Pedidos", "rel")],
    "Cadastros Geral": [["MER - Grupos de Mercadorias", "", "ti-mercadorias"]],
    "Cadastros Geral Produção": [],
    Estoques: [],
    "Pastas Documentos": pastasDoc([
      "MER - Imagens Notas Mercadorias Lançadas",
      "MER - Contratos Fornecedores",
      "MER - Documentos Fornecedores",
    ]),
    API: [],
  },
  4: {
    Lançamentos: [vz("RET - Retiradas", "lan")],
    Relatórios: [vz("RET - Retiradas", "rel")],
    "Cadastros Geral": [
      ["RET - Grupos de Retiradas", "", "ti-retiradas"],
      ["RET - Tipos de Patrimônio", "Grupos e tipos: máquinas, informática, vitrines…", "asset-tipos"],
      ["RET - Patrimônios", "Cadastro de bens e equipamentos", "asset"],
    ],
    Estoque: [vz("RET - Grupo Patrimônio", "est")],
    "Pastas Documentos": pastasDoc([
      "RET - Imagens Notas Retiradas Lançadas",
      "RET - Contratos Sócios",
      "RET - Contratos Fornecedores",
      "RET - Documentos Sócios",
      "RET - Documentos Fornecedores",
    ]),
    API: [],
  },
  5: {
    Lançamentos: [
      vz("RES - Resultado", "lan"),
      vz("CAR - Cartões Relatórios", "lan"),
      vz("PDV - PDV Relatório", "lan"),
    ],
    Relatórios: [vz("RES - Resultado", "rel"), vz("CAR - Cartões Relatórios", "rel"), vz("PDV - PDV Relatório", "rel")],
    API: [],
  },
  // Gestão de Pessoas (especificação de 21/12/2026, seção 1). O que é dinheiro (Despesas Colaboradores, folha) ficou em Saídas · Despesas.
  8: {
    Cadastros: [
      ["DES - Área / Setor", "Organizar grupos e subgrupos em quatro níveis", "config-area"],
      ["DES - Cargos C/Salários", "Cadastro e organização de cargos", "jobs"],
      ["DES - Atualização Salários Dissídio Coletivo", "Valores e início de vigência", "salary-update"],
      ["DES - Plano de Cargos", "Carreiras, faixas e quem pode subir", "plano-cargos"],
      ["DES - Ficha de Cargos", "Exigências e entregas por área e cargo", "job-profiles"],
      [
        "DES - Organograma Multifuncional",
        "Área › Setor › Subsetor com cargos, horário, pessoas, patrimônio e produtos",
        "compras:organograma-multifuncional",
      ],
      ["DES - Horário / Escala", "Dias de trabalho, horário de cada dia e setor", "jornada-shifts"],
      ["DES - Tipos de Ocorrência", "Categorias, modelos e regras de suspensão", "occurrence-catalog"],
      ["DES - Vinculação Rápida", "Uniforme, EPI, risco e exame de vários cargos numa tabela só", "quick-link"],
      ["DES - Tipos de Uniforme", "Peças, tamanhos e grupos", "uniform-types"],
      ["DES - Tipos de Exame", "Código do eSocial, preparatório, clínica e exames por cargo", "exam-types"],
      ["DES - PGR / Riscos", "Riscos por cargo, EPI e componentes químicos restritos", "pgr"],
    ],
    Colaboradores: [
      ["DES - Simples Colaborador", "Primeira etapa: cadastro inicial do candidato", "simple"],
      ["DES - Completo Colaborador C/Dependente", "Dados pessoais, endereço, documentos e dependentes", "form"],
    ],
    Lançamentos: [
      ["DES - Ocorrências", "Declarações, faltas, advertências, suspensões e justa causa", "occurrences"],
      ["DES - Emissão da Guia", "Guia de encaminhamento do exame ocupacional, com clínica, dia e preparo", "exams"],
      ["DES - Resultado de Exames", "Apto ou não apto, ASO e vencimentos", "exams-result"],
      ["DES - Uniformes Entrega (-) Recebimento (+)", "Entregas, vendas, devoluções e estoque", "uniforms"],
      [
        "DES - Contrato de Trabalho",
        "Contrato por colaborador, com o que falta e o período de experiência",
        "contracts",
      ],
    ],
    "Ponto Eletrônico": [
      [
        "DES - Ponto Eletrônico Importação",
        "Importar o relógio de ponto e conferir o idealizado com o realizado",
        "ponto",
      ],
    ],
    Processos: [
      ["DES - Admissão / Contratação", "Checklist da admissão: o que falta, com responsável e prazo", "admission"],
      ["DES - Período de Teste", "Acompanhamento e decisão do DP após o exame APTO", "trial"],
      [
        "DES - Demissão / Desligamento",
        "Desligamento e checklist da demissão: iniciar, concluir e o que falta",
        "dismissal",
      ],
      ["DES - Capacitação / Desenvolvimento", "Treinamentos com vídeo e quiz, e quem fez com a nota", "capacitacao"],
    ],
    Avaliações: [
      ["Avaliação Individual", "Horário, apresentação e higiene pessoal de um colaborador", "avaliacao-individual"],
      ["Avaliação em Equipe", "Produto, ambiente e serviço de um setor", "avaliacao-em-equipe"],
      ["Avaliação Geral", "Vendas e ticket médio: referência contra realizado", "avaliacao-geral"],
      ["Avaliação do setor", "Nota do setor, com o patrimônio dele", "avaliacao-do-setor"],
      ["Avaliações salvas", "Consultar as avaliações já feitas", "avaliacoes-salvas"],
    ],
    "Pastas e Documentações": pastasDoc(["DES - Contratos Colaboradores", "DES - Documentos Colaboradores"]),
    Relatórios: [
      vz("DES - Uniformes", "rel"),
      vz("DES - Ocorrências", "rel"),
      ["DES - Exames Ocupacionais", "Exames pendentes, agendamentos próximos e realizados", "exams-report"],
      ["DES - Cadastro Colaborador", "Ficha individual e acompanhamento da admissão", "collaborators"],
      ["DES - Quadro de Lotação", "Vagas previstas e pessoas em cada posto, por setor e local", "quadro-lotacao"],
      ["DES - Mapa da Loja", "Quem está, quem falta e postos vagos hoje (presença simulada até o ponto)", "mapa-loja"],
    ],
  },
  6: { Empresa: [], Permissões: [], Usuários: [], Senhas: [], Diversos: [] },
};
