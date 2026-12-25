import { describe, expect, it } from "vitest";
import { CamposObrigatorios as C } from "@cicluz/shared";

// P-108 (Rodrigo, 25/12/2026): campo obrigatório configurável. A regra pura, o catálogo e os esquemas Zod. Sem banco.
const CAT = C.CATALOGO_CAMPOS_OBRIGATORIOS;

describe("catálogo dos campos obrigatórios", () => {
  it("ids estáveis no formato da tabela e sem repetir dentro do formulário", () => {
    for (const [chave, f] of Object.entries(CAT)) {
      expect(f.id).toBe(chave);
      expect(f.id).toMatch(C.ID_CAMPO_OBRIGATORIO);
      const ids = f.campos.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const c of f.campos) {
        expect(c.id).toMatch(C.ID_CAMPO_OBRIGATORIO);
        expect(c.rotulo.trim()).not.toBe("");
        // Fixo é sempre obrigatório; só campo de anexo tem o padrão do anexo.
        if (c.fixo) expect(c.padrao).toBe(true);
        expect(c.anexoPadrao === undefined).toBe(!c.anexo);
      }
    }
  });

  it("fixos: nome, CPF/CNPJ e categoria no fornecedor; nome e grupo de mercadorias no produto", () => {
    const fixos = (f: string) =>
      CAT[f]!.campos.filter((c) => c.fixo)
        .map((c) => c.id)
        .sort();
    expect(fixos("fornecedor")).toEqual(["categoria", "documento", "nome"]);
    expect(fixos("produto")).toEqual(["grupo", "nome"]);
  });

  it("a foto do produto é campo de anexo, hoje sem obrigar", () => {
    const foto = CAT["produto"]!.campos.find((c) => c.id === "foto")!;
    expect(foto).toMatchObject({
      anexo: true,
      fixo: false,
      padrao: false,
      anexoPadrao: false,
      soAnexo: true,
    });
  });
});

describe("regraDoCampo", () => {
  it("sem configuração vale o padrão (o obrigatório de hoje) e diz que não foi configurado", () => {
    expect(C.regraDoCampo(CAT, [], "fornecedor", "whatsapp")).toEqual({
      obrigatorio: true,
      anexoObrigatorio: null,
      fixo: false,
      configurado: false,
    });
    expect(C.regraDoCampo(CAT, [], "fornecedor", "email")).toEqual({
      obrigatorio: false,
      anexoObrigatorio: null,
      fixo: false,
      configurado: false,
    });
    expect(C.regraDoCampo(CAT, [], "produto", "foto")).toEqual({
      obrigatorio: false,
      anexoObrigatorio: false,
      fixo: false,
      configurado: false,
    });
  });

  it("com configuração vale o que a empresa marcou", () => {
    const config = [
      { campo: "email", obrigatorio: true, anexoObrigatorio: null },
      { campo: "whatsapp", obrigatorio: false, anexoObrigatorio: null },
    ];
    expect(C.regraDoCampo(CAT, config, "fornecedor", "email")).toMatchObject({
      obrigatorio: true,
      configurado: true,
    });
    expect(C.regraDoCampo(CAT, config, "fornecedor", "whatsapp")).toMatchObject(
      { obrigatorio: false, configurado: true },
    );
    expect(
      C.regraDoCampo(
        CAT,
        [{ campo: "foto", obrigatorio: true, anexoObrigatorio: true }],
        "produto",
        "foto",
      ),
    ).toEqual({
      obrigatorio: true,
      anexoObrigatorio: true,
      fixo: false,
      configurado: true,
    });
  });

  it("fixo é sempre obrigatório, mesmo com uma configuração dizendo o contrário", () => {
    const config = [
      { campo: "nome", obrigatorio: false, anexoObrigatorio: null },
    ];
    expect(C.regraDoCampo(CAT, config, "produto", "nome")).toEqual({
      obrigatorio: true,
      anexoObrigatorio: null,
      fixo: true,
      configurado: false,
    });
  });

  it("campo que não é de anexo nunca tem Anexo obrigatório", () => {
    const config = [
      { campo: "marca", obrigatorio: true, anexoObrigatorio: true },
    ];
    expect(
      C.regraDoCampo(CAT, config, "produto", "marca")?.anexoObrigatorio,
    ).toBeNull();
  });

  it("configuração de um formulário não vale no outro", () => {
    const config = [
      { campo: "marca", obrigatorio: true, anexoObrigatorio: null },
    ];
    expect(C.regraDoCampo(CAT, config, "produto", "marca")?.obrigatorio).toBe(
      true,
    );
    // A lista vem de um formulário só; quem chama passa a do formulário certo. Campo de outro formulário não existe aqui:
    expect(C.regraDoCampo(CAT, config, "fornecedor", "marca")).toBeNull();
  });

  it("formulário ou campo fora do catálogo: null", () => {
    expect(C.regraDoCampo(CAT, [], "inventado", "nome")).toBeNull();
    expect(C.regraDoCampo(CAT, [], "produto", "inventado")).toBeNull();
  });

  it("regrasDoFormulario tem uma regra por campo do catálogo", () => {
    const r = C.regrasDoFormulario(CAT, [], "produto");
    expect(Object.keys(r).sort()).toEqual(
      CAT["produto"]!.campos.map((c) => c.id).sort(),
    );
    expect(C.regrasDoFormulario(CAT, [], "inventado")).toEqual({});
  });
});

describe("problemasDaConfiguracao", () => {
  it("em ordem: nenhum problema", () => {
    expect(
      C.problemasDaConfiguracao(CAT, "produto", [
        { campo: "marca", obrigatorio: true, anexoObrigatorio: null },
        { campo: "foto", obrigatorio: true, anexoObrigatorio: true },
      ]),
    ).toEqual([]);
  });

  it.each([
    [
      "formulário fora do catálogo",
      "inventado",
      [{ campo: "nome", obrigatorio: true, anexoObrigatorio: null }],
      /não está no catálogo/,
    ],
    [
      "campo fora do catálogo",
      "produto",
      [{ campo: "cor", obrigatorio: true, anexoObrigatorio: null }],
      /não existe/,
    ],
    [
      "fixo desmarcado",
      "fornecedor",
      [{ campo: "documento", obrigatorio: false, anexoObrigatorio: null }],
      /obrigatório fixo/,
    ],
    [
      "fixo com anexo inventado",
      "produto",
      [{ campo: "grupo", obrigatorio: true, anexoObrigatorio: true }],
      /obrigatório fixo/,
    ],
    [
      "anexo sem dizer o anexo",
      "produto",
      [{ campo: "foto", obrigatorio: true, anexoObrigatorio: null }],
      /anexo é obrigatório/,
    ],
    [
      "foto com Obrigatório diferente do Anexo obrigatório",
      "produto",
      [{ campo: "foto", obrigatorio: true, anexoObrigatorio: false }],
      /um botão só/,
    ],
    [
      "anexo em campo comum",
      "produto",
      [{ campo: "marca", obrigatorio: true, anexoObrigatorio: false }],
      /não tem Anexo obrigatório/,
    ],
  ])("recusa %s", (_nome, formulario, campos, mensagem) => {
    const erros = C.problemasDaConfiguracao(CAT, formulario, campos);
    expect(erros).toHaveLength(1);
    expect(erros[0]).toMatch(mensagem);
  });

  it("fixo mandado como já é passa, mas não é gravado", () => {
    const campos = [
      { campo: "nome", obrigatorio: true, anexoObrigatorio: null },
      { campo: "email", obrigatorio: true, anexoObrigatorio: null },
    ];
    expect(C.problemasDaConfiguracao(CAT, "fornecedor", campos)).toEqual([]);
    expect(
      C.camposParaGravar(CAT, "fornecedor", campos).map((x) => x.campo),
    ).toEqual(["email"]);
  });
});

describe("esquemas Zod", () => {
  it("o formulário da rota segue o formato da tabela", () => {
    expect(
      C.formularioParamsSchema.safeParse({ formulario: "fornecedor" }).success,
    ).toBe(true);
    for (const ruim of [
      "Fornecedor",
      "forn_ecedor",
      "",
      "a".repeat(61),
      "produto;drop",
    ])
      expect(
        C.formularioParamsSchema.safeParse({ formulario: ruim }).success,
      ).toBe(false);
  });

  it("gravação: aceita a lista em ordem", () => {
    const r = C.gravarCamposObrigatoriosSchema.safeParse({
      campos: [{ campo: "email", obrigatorio: true, anexoObrigatorio: null }],
    });
    expect(r.success).toBe(true);
  });

  it.each([
    ["lista vazia", { campos: [] }],
    [
      "campo repetido",
      {
        campos: [
          { campo: "email", obrigatorio: true, anexoObrigatorio: null },
          { campo: "email", obrigatorio: false, anexoObrigatorio: null },
        ],
      },
    ],
    [
      "obrigatório que não é Sim/Não",
      {
        campos: [
          { campo: "email", obrigatorio: "sim", anexoObrigatorio: null },
        ],
      },
    ],
    [
      "sem o anexo (nem nulo)",
      { campos: [{ campo: "email", obrigatorio: true }] },
    ],
    [
      "id fora do formato",
      {
        campos: [
          { campo: "E-mail", obrigatorio: true, anexoObrigatorio: null },
        ],
      },
    ],
    [
      "mais de 200 campos",
      {
        campos: Array.from({ length: 201 }, (_, i) => ({
          campo: "c" + i,
          obrigatorio: true,
          anexoObrigatorio: null,
        })),
      },
    ],
  ])("gravação: recusa %s", (_nome, corpo) => {
    expect(C.gravarCamposObrigatoriosSchema.safeParse(corpo).success).toBe(
      false,
    );
  });

  it("a resposta montada pelas regras passa no esquema de resposta", () => {
    const f = CAT["produto"]!;
    const resposta = {
      formulario: { id: f.id, nome: f.nome, campos: [...f.campos] },
      configuracao: [
        {
          campo: "marca",
          obrigatorio: true,
          anexoObrigatorio: null,
          atualizadoEm: new Date(0).toISOString(),
          atualizadoPorNome: "Pessoa de Teste",
        },
      ],
      regras: C.regrasDoFormulario(
        CAT,
        [{ campo: "marca", obrigatorio: true, anexoObrigatorio: null }],
        "produto",
      ),
      podeConfigurar: true,
    };
    expect(C.camposObrigatoriosRespostaSchema.safeParse(resposta).success).toBe(
      true,
    );
  });
});
