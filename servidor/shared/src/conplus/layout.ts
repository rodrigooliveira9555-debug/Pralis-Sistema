import { COLUNAS_QUESTOR, type TabelaCodigosQuestor, type TipoColunaQuestor } from "./colunas-questor.ts";

// Layout de importação do Questor (ConPlus), registro a registro. Campo, obrigatório, códigos aceitos e tabela de códigos
// vêm das planilhas da ConPlus (colunas-questor.ts, resposta de 03/12/2026). Aqui ficam só o que a planilha não diz:
// colunas fixas (identificador, CNPJ, código da empresa), colunas copiadas de outra linha (D3/D4) e as dicas.
// Troca manual por arquivo (decisão do Marco de 27/11/2026: sem a API paga). O DP da ConPlus importa o .txt.

export type Registro = "A" | "B" | "C" | "D" | "E";
export const REGISTROS_ADMISSAO = ["A", "B", "C", "D"] as const;

export const CNPJ_HOMOLOGACAO = "84.859.909/0001-90";
export const CODIGO_EMPRESA_HOMOLOGACAO = "8999";

// Os modelos testados pela ConPlus na base de homologação (dados fictícios). Gerar exatamente estas linhas é o aceite:
// A–D do teste de 24/11/2026; E do modelo de 03/12/2026, já com o código da empresa (8999) na coluna 2, não o CNPJ.
export const MODELO: Record<Registro, string> = {
  A: "A;0;0;84.859.909/0001-90;3;900.100.237-47;MODELO ADMISSAO API;01/01/1995;01/12/2026;101;01;;45;45;;;;10786;1;2500,00;",
  B: "B;84.859.909/0001-90;;;36025-000;33;RUA DAS ACÁCIAS;100;;SÃO MATEUS;MG;420;MG;420;1;2;0;0;0;0;0;0;0;;1;7;10;;;1;;1;1234567;0010;MG;;1;01/12/2026;10;1;001.999;2;20;0;;;;0;0;0;0;0;0;0;0;0;1;1;40,00;1;;;;;;0;00;;;0;0;8794;1;9;Demais tipos de jornada;0;;;00;0;;MARIA DA CONCEIÇÃO TESTE;1;0;0",
  C: "C;84.859.909/0001-90;;;;;32;33334444;;32;999998888;modelo@exemplo.com.br;;;;;;;;;;MG1234567;;;MG;10/01/2015;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;",
  D: "D;84.859.909/0001-90;900.100.237-47;01/12/2026;1;FILHO MODELO API;01/01/2020;01;;1;1;0;;;;;;1;;;;;10;;;;;;;0;0",
  E: "E;8999;3;99;1;318;1,00;0,00;;;;;0;",
};

type DefinicaoRegistro = {
  nome: string;
  layout: string;
  grupo: "Admissao" | "EventoVariavel";
  opcional?: true; // C e D: só vão no arquivo com algum dado
  varios?: true; // D: uma linha por dependente
  pontoFinal?: true; // E: a linha termina com ";" (como o modelo da ConPlus)
  dica: string;
  faixas?: readonly (readonly [de: number, ate: number, titulo: string, dica?: string])[];
};

export const REGISTROS: Record<Registro, DefinicaoRegistro> = {
  A: {
    nome: "Contrato (pré-admissão)",
    layout: "A_FunContratoPre.nli",
    grupo: "Admissao",
    dica: "Uma pessoa por arquivo. O código do contrato (CODIGOFUNCCONTR) volta nos documentos admissionais que o DP manda.",
  },
  B: {
    nome: "Dados obrigatórios da admissão",
    layout: "B_DadosObrigatoriosAdmissao.nli",
    grupo: "Admissao",
    dica: "Vai sempre junto com o A. Depois de gravado, o B só é corrigido pela ConPlus no Questor.",
    faixas: [
      [
        5,
        14,
        "Endereço, município e naturalidade",
        "Município é o código do Questor (tabela Municípios), não o do IBGE.",
      ],
      [33, 35, "CTPS"],
      [49, 54, "Opção da contribuição sindical", "Todas obrigatórias: use 0 (Não) quando não se aplicar."],
      [61, 65, "Pagamento em conta"],
    ],
  },
  C: {
    nome: "Dados não obrigatórios",
    layout: "C_DadosNaoObrigatoriosAdmissao.nli",
    grupo: "Admissao",
    opcional: true,
    dica: "Uma linha só quando houver algum dado complementar. Linha C vazia não é enviada.",
    faixas: [
      [7, 12, "Telefone, celular e e-mail"],
      [22, 26, "RG"],
    ],
  },
  D: {
    nome: "Dependente (rascunho)",
    layout: "D_DependenteRascunho.nli",
    grupo: "Admissao",
    opcional: true,
    varios: true,
    dica: "Uma linha por dependente. CPF e admissão do titular saem do A.",
  },
  E: {
    nome: "Evento variável",
    layout: "EventoVariavel.nli",
    grupo: "EventoVariavel",
    pontoFinal: true,
    dica: "Identificado por empresa, período, SEQ e contrato. Na coluna 2 vai o código da empresa no Questor, não o CNPJ.",
  },
};

type Extra = {
  fixo?: "valor" | "cnpj" | "empresa";
  valor?: string;
  deriva?: readonly [Registro, number];
  dica?: string;
};

// O que a planilha da ConPlus não diz. "cnpj" = o CNPJ da empresa do arquivo; "empresa" = o código dela no Questor.
const EXTRAS: Record<Registro, Record<number, Extra>> = {
  A: {
    4: { fixo: "cnpj" },
    6: { dica: "Com pontuação (000.000.000-00)." },
    20: {
      dica: "Vírgula como separador decimal, sem ponto de milhar (ex.: 2500,00).",
    },
  },
  B: {
    2: { fixo: "cnpj" },
    40: { dica: "Cada empresa tem só a matriz (1)." },
    41: { dica: "Classificação analítica do organograma, como 001.999." },
    48: { dica: '0 ("Nenhum") quando a empresa não usa local contábil.' },
    56: { dica: "0 (Não) quando não se aplicar." },
    57: {
      dica: "Instituto Cicluz: 3 (não recebe). TNP, Lisboa e Burpiz: a confirmar com o DP (1, 2 ou 4).",
    },
    59: { dica: "TNP, Lisboa e Burpiz: 40,00. Instituto Cicluz: vazio." },
    60: {
      dica: "3 = Bancária pede tipo de conta, banco, agência, conta e dígito.",
    },
    63: { dica: "Só agência cadastrada no Questor (tabela Agências)." },
    74: { dica: "0 (Não se aplica) não vale para o eSocial." },
  },
  C: {
    2: { fixo: "cnpj" },
    3: { fixo: "valor", valor: "" },
  },
  D: {
    2: { fixo: "cnpj" },
    3: { deriva: ["A", 6] },
    4: { deriva: ["A", 9] },
    5: { dica: "1, 2, 3…" },
  },
  E: {
    2: { fixo: "empresa" },
    4: { dica: "Gerado uma vez e guardado pelo S2; nunca reaproveitado." },
    9: { fixo: "valor", valor: "" },
    10: { fixo: "valor", valor: "" },
    11: { fixo: "valor", valor: "" },
    12: { fixo: "valor", valor: "" },
    13: {
      fixo: "valor",
      valor: "0",
      dica: "0. O 1 só vale na rescisão complementar.",
    },
  },
};

export type Coluna = {
  n: number;
  registro: Registro;
  campo: string;
  rotulo: string;
  descricao: string;
  obrigatorio: boolean;
  tipo: TipoColunaQuestor;
  tamanho: number;
  opcoes: readonly (readonly [string, string])[];
  tabela: TabelaCodigosQuestor | "";
  fixo: "" | "valor" | "cnpj" | "empresa";
  valor: string;
  deriva: readonly [Registro, number] | null;
  dica: string;
  modelo: string;
};

const cache = new Map<Registro, readonly Coluna[]>();

/** As colunas de um registro (1..N), na ordem do arquivo. A coluna 1 é o identificador do registro. */
export function colunas(reg: Registro): readonly Coluna[] {
  const pronto = cache.get(reg);
  if (pronto) return pronto;
  const modelo = MODELO[reg].split(";");
  const faixas = REGISTROS[reg].faixas ?? [];
  const lista = COLUNAS_QUESTOR[reg].map(
    ([n, campo, rotulo, descricao, obrigatorio, tipo, tamanho, opcoes, tabela]): Coluna => {
      const x = EXTRAS[reg][n] ?? {};
      const faixa = faixas.find(([de]) => de === n);
      return {
        n,
        registro: reg,
        campo,
        rotulo,
        descricao,
        obrigatorio: obrigatorio && !(reg === "C" && n === 3),
        tipo,
        tamanho,
        opcoes,
        tabela,
        fixo: n === 1 ? "valor" : (x.fixo ?? ""),
        valor: n === 1 ? reg : (x.valor ?? ""),
        deriva: x.deriva ?? null,
        dica: [x.dica, faixa?.[3]].filter(Boolean).join(" "),
        modelo: modelo[n - 1] ?? "",
      };
    },
  );
  cache.set(reg, lista);
  return lista;
}

export const totalDeColunas = (reg: Registro) => COLUNAS_QUESTOR[reg].length;
export const ehRegistro = (r: string): r is Registro => r === "A" || r === "B" || r === "C" || r === "D" || r === "E";

/** Rótulo curto de uma coluna nos erros: "VALORSAL (coluna 20)". */
export const rotuloErro = (c: Pick<Coluna, "campo" | "rotulo" | "n">) =>
  (c.campo || c.rotulo) + " (coluna " + c.n + ")";

/** Texto de um código aceito ("2 · Feminino"), ou só o código. */
export function textoDoCodigo(c: Pick<Coluna, "opcoes">, codigo: string) {
  const achado = c.opcoes.find(([k]) => k === codigo);
  return achado ? achado[0] + " · " + achado[1] : codigo;
}
