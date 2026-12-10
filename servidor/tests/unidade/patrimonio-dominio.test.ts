import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PatrimonioDominio as P } from "@cicluz/shared";

// Regras puras do cadastro de patrimônio (shared/src/patrimonio-dominio.ts). Os casos completos rodam em tests/patrimonio-dominio.cjs
// (raiz), contra a cópia gerada dist/producao/patrimonio-dominio.js. Aqui: a cópia está igual à fonte e a mesma regra vale no TypeScript.
// Dados fictícios.

describe("regras do patrimônio", () => {
  it("arquivo gerado dist/producao/patrimonio-dominio.js igual à fonte", () => {
    const script = fileURLToPath(
      new URL("../../scripts/gerar-regras-patrimonio.mjs", import.meta.url),
    );
    expect(() =>
      execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" }),
    ).not.toThrow();
  });

  it("próximo número de patrimônio: depois do maior e sem repetir", () => {
    expect(P.proximoNumero([])).toBe("PAT-000001");
    expect(
      P.proximoNumero([
        { numeroPatrimonio: "PAT-000007" },
        { numeroPatrimonio: "PAT-000002" },
        { numeroPatrimonio: "OUTRO-9" },
      ]),
    ).toBe("PAT-000008");
  });

  it("validar: bem mínimo em ordem; sem nome ou sem categoria avisa na etapa 1", () => {
    const ctx = { bens: [], hoje: "2026-11-17" };
    expect(
      P.validar(
        P.normalizar({ id: "b1", nome: "Masseira", categoria: "MAC" }),
        ctx,
      ),
    ).toEqual(["", "", "", "", "", ""]);
    expect(
      P.validar(P.normalizar({ id: "b1", categoria: "MAC" }), ctx)[0],
    ).toBe("Informe o nome simplificado.");
    expect(
      P.validar(P.normalizar({ id: "b1", nome: "Masseira" }), ctx)[0],
    ).toBe("Escolha a categoria.");
    expect(
      P.validar(P.normalizar({ id: "b1", nome: "Masseira" }), {
        ...ctx,
        categoriaObrigatoria: false,
      })[0],
    ).toBe("");
  });

  it("normalizar mantém exatamente uma imagem principal", () => {
    const nenhuma = P.normalizar({ imagens: [{ id: "i1" }, { id: "i2" }] });
    expect(nenhuma.imagens.map((i) => i.principal)).toEqual([true, false]);
    const duas = P.normalizar({
      imagens: [
        { id: "i1" },
        { id: "i2", principal: true },
        { id: "i3", principal: true },
        { name: "sem id" },
      ],
    });
    expect(duas.imagens.map((i) => [i.id, i.principal])).toEqual([
      ["i1", false],
      ["i2", true],
      ["i3", false],
    ]);
  });

  it("valor total de aquisição em centavos exatos (descontos abatem)", () => {
    expect(
      P.valorTotalAquisicao({
        valorAquisicao: 0.1,
        frete: 0.2,
        instalacao: 10,
        custosAdicionais: 5.05,
        descontos: 1.15,
      }),
    ).toBe(14.2);
    expect(P.valorTotalAquisicao(null)).toBe(0);
  });
});

// Parte 1 da entrega 4 (09/12/2026): as regras de gravar o bem, antes só em dist/producao/servico.js e dist/producao/dominio.js.
describe("gravar o bem: preparar, conferir e a próxima manutenção", () => {
  let n = 0;
  const novoId = (prefixo: string) => `${prefixo}-${++n}`;
  it("próxima data = última + N meses; mês sem o dia cai no último dia", () => {
    expect(P.proximaData("2026-01-31", 1)).toBe("2026-02-28");
    expect(P.proximaData("2026-11-15", 3)).toBe("2027-02-15");
    expect(P.proximaData("", 3)).toBe("");
    expect(P.proximaData("2026-01-10", 0)).toBe("");
    expect(P.situacaoManutencao("2026-12-01", "2026-12-09")).toBe("vencida");
    expect(P.situacaoManutencao("2026-12-20", "2026-12-09")).toBe("proxima");
    expect(P.situacaoManutencao("2027-03-01", "2026-12-09")).toBe("");
  });
  it("preparar: nome em maiúsculas, peça em branco sai, próxima troca calculada, sem energia zera o consumo, ativo segue a situação", () => {
    const b = P.prepararBem(
      {
        nome: "  forno turbo ",
        energia: "",
        consumoHora: 2,
        situacaoPatrimonial: "inativo",
        pecas: [
          {
            nome: "correia",
            ultimaTroca: "2026-01-31",
            intervaloMeses: "1",
            valor: "10.005",
          },
          {},
        ],
      },
      novoId,
    );
    expect([b.nome, b.energia, b.consumoHora, b.ativo]).toEqual([
      "FORNO TURBO",
      "nenhuma",
      null,
      false,
    ]);
    expect(b.pecas).toHaveLength(1);
    expect(b.pecas[0]).toMatchObject({
      nome: "CORREIA",
      proximaTroca: "2026-02-28",
      intervaloMeses: 1,
      valor: 10.01,
    });
    expect(String(b.pecas[0]?.["id"])).toMatch(/^peca-/);
  });
  it("conferir: a lista traz todos os problemas na ordem da tela; o primeiro é o que a tela mostra", () => {
    const bens = [
      {
        id: "b1",
        nome: "PC DO CAIXA",
        nomeMaquina: "TNP-PC-1",
        numeroPatrimonio: "PAT-000001",
      },
    ];
    const b = P.prepararBem(
      {
        id: "b2",
        nome: "pc novo",
        categoria: "MAC",
        valor: -1,
        nomeMaquina: " tnp-pc-1 ",
        numeroPatrimonio: "PAT-000001",
        pecas: [{ nome: "fonte", ultimaTroca: "2026-13-01" }],
      },
      novoId,
    );
    const lista = P.problemasDoBem(b, {
      bens,
      hoje: "2026-12-09",
      categoriaObrigatoria: false,
    });
    expect(lista.slice(0, 4)).toEqual([
      "O valor não pode ser negativo.",
      "Já existe um bem com o número de patrimônio PAT-000001.",
      'O nome da máquina tnp-pc-1 já está no bem "PC DO CAIXA". Cada máquina tem um nome só.',
      "Data inválida na peça FONTE.",
    ]);
    expect(
      P.validarBem(b, {
        bens,
        hoje: "2026-12-09",
        categoriaObrigatoria: false,
      }),
    ).toBe(lista[0]);
    expect(
      P.problemasDoBem(
        P.prepararBem({ id: "b3", nome: "mesa", categoria: "MOB" }, novoId),
        { hoje: "2026-12-09" },
      ),
    ).toEqual([]);
  });
  it("a manutenção guarda o documento escolhido (antes a limpeza o perdia)", () => {
    const n = P.normalizar({
      manutencoes: [
        {
          id: "m1",
          data: "2026-11-30",
          tipo: "preventiva",
          documentoId: "arq-1",
        },
        { id: "m2", documento: { id: "arq-2", name: "nf.pdf" } },
      ],
    });
    expect(n.manutencoes.map((m) => m.documentoId)).toEqual(["arq-1", "arq-2"]);
  });
  it("o bem da API vira o formato da tela (o mesmo do site)", () => {
    expect(
      P.bemDaApi({
        id: "b1",
        numero: null,
        nome: "MESA",
        categoria: null,
        situacao: "ativo",
        localId: null,
        utensilioIds: ["u1"],
        dados: { cor: "azul" },
      }),
    ).toEqual({
      cor: "azul",
      id: "b1",
      numeroPatrimonio: "",
      nome: "MESA",
      categoria: "",
      situacaoPatrimonial: "ativo",
      localId: "",
      processoIds: [],
      utensiliosIds: ["u1"],
    });
  });
});
