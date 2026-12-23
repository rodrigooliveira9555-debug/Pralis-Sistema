import assert from "node:assert/strict";
import { Clientes, Fornecedores } from "@cicluz/shared";
import { describe, it } from "vitest";

// Regras do contrato de cliente e fornecedor (servidor/shared/src/clientes-regras.ts e fornecedores.ts). São os mesmos casos que rodavam
// contra dist/compras/dominio.js em tests/compras-dominio.cjs, até a etapa Contrato antiga sair do site (22/12/2026). Dados fictícios.
/* eslint-disable @typescript-eslint/no-explicit-any -- os casos passam de propósito registros incompletos e valores errados. */
const d = {
  ...Clientes,
  ...Fornecedores,
  faltasDoContrato: (f: any, papel = "fornecedor") =>
    Clientes.faltasDoContrato(f, papel as "cliente"),
  validarModeloContrato: (m: any, { modelos = [] as any[] } = {}) => {
    const [um, ...outros] = [m, ...modelos].map((x) => ({
      descricao: "",
      ...x,
    }));
    return Fornecedores.validarModelo(um, outros);
  },
  aplicarModeloAoContrato: (c: any, m: any) => Fornecedores.aplicarModelo(c, m),
  somarMesesIso: Fornecedores.somarMeses,
} as any;

describe("Contrato: regras", () => {
  it("financeiro do contrato, recorrência personalizada e frase do valor", () => {
    // Contrato (quadro "Tem contrato?" do financeiro): só é conferido quando tem; valor e índice só informados.
    const vc = (contrato: any) => {
      const c = { tem: true, ...contrato };
      return [
        "",
        "",
        "",
        "",
        "",
        d.validarContratoFinanceiro(c) || d.validarContratoDocumento(c),
      ];
    };
    assert.deepEqual(
      vc({
        formaPagamento: "boleto",
        recorrencia: "mes",
        vencimentoDia: 10,
        valorCentavos: 150000,
        inicio: "2026-01-01",
        fim: "2026-12-31",
        reajuste: "ipca",
        observacoes: "Mensal",
      }),
      ["", "", "", "", "", ""],
    );
    assert.deepEqual(vc({}), ["", "", "", "", "", ""]);
    assert.match(
      vc({ inicio: "2026-12-31", fim: "2026-01-01" })[5],
      /antes do início/,
    );
    assert.match(vc({ inicio: "31/12/2026" })[5], /datas do contrato/);
    assert.match(vc({ valorCentavos: 10.5 })[5], /Valor do contrato/);
    assert.match(vc({ valorCentavos: NaN })[5], /Valor do contrato/);
    assert.match(vc({ formaPagamento: "cheque" })[5], /Forma de pagamento/);
    assert.match(vc({ recorrencia: "semana" })[5], /Recorrência/);
    assert.match(vc({ vencimentoDia: 32 })[5], /1 a 31/);
    assert.match(vc({ vencimentoData: "10/01/2026" })[5], /vencimento/);
    assert.match(vc({ reajuste: "dolar" })[5], /Reajuste/);
    assert.match(vc({ reajuste: "percentual" })[5], /percentual/);
    assert.match(
      vc({ reajuste: "percentual", reajustePercentual: 150 })[5],
      /percentual/,
    );
    assert.equal(
      vc({ reajuste: "percentual", reajustePercentual: 4.5 })[5],
      "",
    );
    assert.match(vc({ observacoes: "x".repeat(2001) })[5], /2000/);
    // Sem contrato, nada é conferido (o que estiver preenchido fica guardado como está).
    assert.deepEqual(
      [
        d.FORMAS_PAGAMENTO_CONTRATO.length,
        d.RECORRENCIAS_CONTRATO.length,
        d.REAJUSTES_CONTRATO.length,
      ],
      [4, 7, 6],
    );
    assert.deepEqual(d.FORMAS_PAGAMENTO_FORNECEDOR, [
      ["boleto", "Boleto"],
      ["dinheiro", "Dinheiro"],
    ]);
    assert.deepEqual(
      d.RECORRENCIAS_CONTRATO.map(([, n]: any) => n),
      [
        "Por visita",
        "Por solicitação",
        "Por hora",
        "Por dia",
        "Por mês",
        "Por ano",
        "Personalizado",
      ],
    );
    // Forma de pagamento, recorrência, valor e referência ao salário mínimo (16/11/2026): só informação, sem cálculo.
    assert.equal(
      vc({
        formaPagamento: "dinheiro",
        diaPagamento: "sexta",
        recorrencia: "visita",
        valorCentavos: 15000,
      })[5],
      "",
    );
    assert.equal(vc({ formaPagamento: "pix", recorrencia: "mes" })[5], ""); // valor antigo continua válido
    assert.match(vc({ diaPagamento: "segunda" })[5], /Dia de pagamento/);
    assert.equal(
      vc({ salarioMinimo: { ativo: true, percentual: 150.5 } })[5],
      "",
    ); // acima de 100% vale
    assert.equal(
      vc({ salarioMinimo: { ativo: false, percentual: null } })[5],
      "",
    );
    assert.match(
      vc({ salarioMinimo: { ativo: true, percentual: 0 } })[5],
      /percentual do salário mínimo/,
    );
    assert.match(
      vc({ salarioMinimo: { ativo: true, percentual: NaN } })[5],
      /percentual do salário mínimo/,
    );
    assert.match(
      vc({ salarioMinimo: { ativo: true, percentual: null } })[5],
      /percentual do salário mínimo/,
    );
    assert.match(
      vc({ recorrencia: "personalizado" })[5],
      /recorrência personalizada/i,
    );
    assert.equal(
      vc({
        recorrencia: "personalizado",
        recorrenciaPersonalizada: {
          intervalo: 2,
          unidade: "semana",
          diasSemana: [1, 5],
          termina: { tipo: "nunca" },
        },
      })[5],
      "",
    );
    // Recorrência personalizada (modelo Calendário/Lembretes).
    const rp = (x: any) =>
      d.validarRecorrenciaPersonalizada({
        intervalo: 1,
        unidade: "dia",
        termina: { tipo: "nunca" },
        ...x,
      });
    assert.equal(rp({}), "");
    assert.match(rp({ intervalo: 0 }), /número inteiro a partir de 1/);
    assert.match(rp({ intervalo: -2 }), /a partir de 1/);
    assert.match(rp({ intervalo: 1.5 }), /a partir de 1/);
    assert.match(rp({ unidade: "minuto" }), /unidade/);
    assert.match(rp({ unidade: "semana" }), /ao menos um dia da semana/);
    assert.match(rp({ unidade: "semana", diasSemana: [] }), /ao menos um dia/);
    assert.match(
      rp({ unidade: "semana", diasSemana: [7] }),
      /Dia da semana inválido/,
    );
    assert.equal(rp({ unidade: "semana", diasSemana: [0, 3] }), "");
    assert.match(rp({ unidade: "mes" }), /como repetir no mês/);
    assert.match(
      rp({ unidade: "mes", mensal: { modo: "dia", dia: 32 } }),
      /1 a 31/,
    );
    assert.match(
      rp({ unidade: "mes", mensal: { modo: "dia", dia: null } }),
      /1 a 31/,
    );
    assert.equal(rp({ unidade: "mes", mensal: { modo: "dia", dia: 10 } }), "");
    assert.match(
      rp({
        unidade: "mes",
        mensal: { modo: "posicao", posicao: "5", diaSemana: 1 },
      }),
      /posição/,
    );
    assert.match(
      rp({
        unidade: "mes",
        mensal: { modo: "posicao", posicao: "1", diaSemana: 9 },
      }),
      /dia da semana/,
    );
    assert.equal(
      rp({
        unidade: "mes",
        mensal: { modo: "posicao", posicao: "ultima", diaSemana: 5 },
      }),
      "",
    );
    assert.match(rp({ termina: { tipo: "data" } }), /data de término/);
    assert.match(
      rp({ termina: { tipo: "data", data: "10/01/2027" } }),
      /data de término/,
    );
    assert.equal(rp({ termina: { tipo: "data", data: "2027-01-10" } }), "");
    assert.match(
      rp({ termina: { tipo: "ocorrencias", ocorrencias: 0 } }),
      /quantidade de ocorrências/,
    );
    assert.match(
      rp({ termina: { tipo: "ocorrencias" } }),
      /quantidade de ocorrências/,
    );
    assert.equal(rp({ termina: { tipo: "ocorrencias", ocorrencias: 3 } }), "");
    assert.match(rp({ termina: { tipo: "jamais" } }), /termina/);
    assert.match(d.validarRecorrenciaPersonalizada(null), /Configure/);
    // Resumo automático.
    const rs = (x: any) =>
      d.resumoRecorrenciaPersonalizada({
        intervalo: 1,
        unidade: "dia",
        termina: { tipo: "nunca" },
        ...x,
      });
    assert.equal(
      rs({ intervalo: 2, unidade: "semana", diasSemana: [1, 5] }),
      "Repete a cada 2 semanas, às segundas e sextas-feiras, sem data de término.",
    );
    assert.equal(
      rs({ unidade: "semana", diasSemana: [1, 3, 5] }),
      "Repete toda semana, às segundas, quartas e sextas-feiras, sem data de término.",
    );
    assert.equal(
      rs({ unidade: "semana", diasSemana: [0, 6] }),
      "Repete toda semana, aos domingos e sábados, sem data de término.",
    );
    assert.equal(
      rs({ unidade: "mes", mensal: { modo: "dia", dia: 10 } }),
      "Repete todo dia 10 de cada mês, sem data de término.",
    );
    assert.equal(
      rs({ intervalo: 3, unidade: "mes", mensal: { modo: "dia", dia: 10 } }),
      "Repete a cada 3 meses, no dia 10, sem data de término.",
    );
    assert.equal(
      rs({
        unidade: "mes",
        mensal: { modo: "posicao", posicao: "1", diaSemana: 1 },
      }),
      "Repete toda primeira segunda-feira do mês, sem data de término.",
    );
    assert.equal(
      rs({
        unidade: "mes",
        mensal: { modo: "posicao", posicao: "ultima", diaSemana: 5 },
      }),
      "Repete toda última sexta-feira do mês, sem data de término.",
    );
    assert.equal(
      rs({
        unidade: "mes",
        mensal: { modo: "posicao", posicao: "1", diaSemana: 0 },
      }),
      "Repete todo primeiro domingo do mês, sem data de término.",
    );
    assert.equal(
      rs({ intervalo: 2, unidade: "hora" }),
      "Repete a cada 2 horas, sem data de término.",
    );
    assert.equal(
      rs({ unidade: "hora" }),
      "Repete toda hora, sem data de término.",
    );
    assert.equal(
      rs({ intervalo: 3 }),
      "Repete a cada 3 dias, sem data de término.",
    );
    assert.equal(rs({}), "Repete todos os dias, sem data de término.");
    assert.equal(
      rs({ unidade: "ano" }),
      "Repete todo ano, sem data de término.",
    );
    assert.equal(
      rs({
        intervalo: 2,
        unidade: "ano",
        termina: { tipo: "ocorrencias", ocorrencias: 4 },
      }),
      "Repete a cada 2 anos, por 4 ocorrências.",
    );
    assert.equal(
      rs({ termina: { tipo: "ocorrencias", ocorrencias: 1 } }),
      "Repete todos os dias, por 1 ocorrência.",
    );
    assert.equal(
      rs({ termina: { tipo: "data", data: "2027-03-05" } }),
      "Repete todos os dias, até 05/03/2027.",
    );
    assert.equal(rs({ unidade: "semana" }), ""); // incompleto não vira frase
    // Frase informativa do valor: só texto.
    const nb = (t: string) => t.replace(/\u00a0/g, " ");
    assert.equal(
      nb(d.resumoValorRecorrencia(15000, "visita")),
      "R$ 150,00 por visita.",
    );
    assert.equal(
      nb(d.resumoValorRecorrencia(20000, "solicitacao")),
      "R$ 200,00 por solicitação.",
    );
    assert.equal(
      nb(d.resumoValorRecorrencia(8000, "hora")),
      "R$ 80,00 por hora.",
    );
    assert.equal(
      nb(d.resumoValorRecorrencia(150000, "mes")),
      "R$ 1.500,00 por mês.",
    );
    assert.equal(
      nb(d.resumoValorRecorrencia(1200000, "ano")),
      "R$ 12.000,00 por ano.",
    );
    assert.equal(
      nb(d.resumoValorRecorrencia(30000, "personalizado")),
      "R$ 300,00 conforme recorrência personalizada.",
    );
    assert.equal(d.resumoValorRecorrencia(null, "mes"), "");
  });
  it("documento, atividades, tipos de contrato e o que falta para imprimir", () => {
    // Pessoa física com contrato: dados do cliente, contrato e revisão.
    assert.deepEqual(
      d.faltasDoContrato(
        {
          tipoPessoa: "fisica",
          nome: "",
          cpf: "",
          contrato: {
            temDocumento: true,
            contratadaEmpresaId: "e1",
            atividadesIncluidas: [{ id: "a", texto: "Entrega" }],
            inicio: "2026-11-18",
          },
        },
        "cliente",
      ),
      ["nome do cliente", "CPF do cliente"],
    );
    // Cliente mensal e Compra Mensal (18/11/2026)
    assert.deepEqual(d.periodoMensal(2026, 11), {
      inicio: "2026-11-01",
      fim: "2026-11-30",
    });
    assert.deepEqual(d.periodoMensal(2026, 2), {
      inicio: "2026-02-01",
      fim: "2026-02-28",
    });
    assert.deepEqual(d.periodoMensal(2028, 2), {
      inicio: "2028-02-01",
      fim: "2028-02-29",
    });
    assert.deepEqual(d.periodoMensal(2026, 12), {
      inicio: "2026-12-01",
      fim: "2026-12-31",
    });
    assert.deepEqual(d.CLIENTE_MENSAL, {
      formaPagamento: "boleto",
      vencimentoDia: 10,
    });
    assert.ok(
      d.RECORRENCIAS_CLIENTE.some(([id]: any) => id === "compra-mensal") &&
        !d.RECORRENCIAS_CONTRATO.some(([id]: any) => id === "compra-mensal"),
    );
    assert.equal(
      d.validarContratoFinanceiro({
        tem: true,
        recorrencia: "compra-mensal",
        terminoMensal: { tipo: "nunca" },
      }),
      "",
    );
    assert.match(
      d.validarContratoFinanceiro({
        tem: true,
        recorrencia: "compra-mensal",
        terminoMensal: { tipo: "data", data: "" },
      }),
      /data de término/,
    );
    assert.match(
      d.validarContratoFinanceiro({ tem: true, recorrencia: "compra-mensal" }),
      /termina/,
    );
    assert.equal(
      d.validarContratoFinanceiro({
        tem: true,
        clienteMensal: true,
        formaPagamento: "boleto",
        vencimentoDia: 10,
      }),
      "",
    );
    assert.match(
      d.validarContratoFinanceiro({
        tem: true,
        clienteMensal: true,
        formaPagamento: "dinheiro",
      }),
      /boleto/,
    );
    // Objeto do contrato (18/11/2026): vínculos por id com produtos, grupos de despesa e patrimônios; opcional.
    assert.equal(
      d.validarContratoDocumento({
        objeto: {
          produtoIds: ["p1", "p2"],
          despesaIds: ["g1|s1"],
          patrimonioIds: [],
        },
      }),
      "",
    );
    assert.equal(d.validarContratoDocumento({}), "");
    assert.match(
      d.validarContratoDocumento({ objeto: { produtoIds: ["p1", "p1"] } }),
      /Objeto do contrato inválido/,
    );
    assert.match(
      d.validarContratoDocumento({ objeto: { patrimonioIds: [""] } }),
      /Objeto do contrato inválido/,
    );
    assert.match(
      d.validarContratoDocumento({ objeto: ["p1"] }),
      /Objeto do contrato inválido/,
    );
    assert.deepEqual(d.CHAVES_OBJETO_CONTRATO, [
      "produtoIds",
      "produtoGrupoIds",
      "despesaIds",
      "patrimonioIds",
      "patrimonioGrupoIds",
    ]);
    assert.equal(
      d.validarContratoDocumento({
        objeto: {
          produtoGrupoIds: ["g1", "g1|s1"],
          patrimonioGrupoIds: ["maquina"],
        },
      }),
      "",
    );
    assert.match(
      d.validarContratoDocumento({ objeto: { produtoGrupoIds: ["g1", "g1"] } }),
      /Objeto do contrato inválido/,
    );
    // Contrato em blocos no cliente (18/11/2026): o mesmo do fornecedor, com o cliente como contratante e a empresa como contratada.
    assert.deepEqual(d.papelContrato("cliente"), {
      tem: "temDocumento",
      empresa: "contratadaEmpresaId",
    });
    assert.deepEqual(d.papelContrato("fornecedor"), {
      tem: "tem",
      empresa: "contratanteEmpresaId",
    });
    const cliCt = {
      razaoSocial: "Empresa Teste Ltda",
      cnpj: "11.222.333/0001-81",
      contrato: {
        tem: true,
        temDocumento: true,
        contratadaEmpresaId: "e1",
        atividadesIncluidas: [{ id: "a1", texto: "Entrega diária" }],
        inicio: "2026-11-18",
      },
    };
    assert.deepEqual(d.faltasDoContrato(cliCt, "cliente"), []);
    assert.equal(
      d.faltasDoContrato({ ...cliCt, contrato: { tem: true } }, "cliente")
        .length,
      1,
    ); // "tem" antigo do cliente não é "Tem contrato?"
    assert.deepEqual(
      d.faltasDoContrato(
        { ...cliCt, contrato: { ...cliCt.contrato, contratadaEmpresaId: "" } },
        "cliente",
      ),
      ["empresa contratada"],
    );
    assert.deepEqual(
      d.faltasDoContrato({ ...cliCt, cnpj: "", razaoSocial: "" }, "cliente"),
      ["razão social do cliente", "CNPJ do cliente"],
    );
    assert.equal(
      d.resumoTermino({ tipo: "ocorrencias", ocorrencias: 3 }),
      "por 3 ocorrências",
    );
    // Contratos: atividades incluídas e não incluídas, modelos e documento (18/11/2026)
    assert.equal(
      d.novaAtividade([], [], "  Limpeza   das áreas ").item.texto,
      "Limpeza das áreas",
    );
    assert.match(d.novaAtividade([], [], "   ").erro, /Escreva/);
    assert.match(
      d.novaAtividade([{ id: "a", texto: "Limpeza" }], [], "limpeza").erro,
      /já está na lista/,
    );
    assert.match(
      d.novaAtividade([], [{ id: "b", texto: "Pintura" }], "PINTURA").erro,
      /outra lista/,
    );
    assert.equal(
      d.novaAtividade([{ id: "a", texto: "Limpeza" }], [], "Limpeza geral", {
        ignorarId: "a",
      }).item.id,
      "a",
    ); // editar o próprio item
    assert.match(
      d.novaAtividade([{ id: "a", texto: "X", ref: "g1" }], [], "Y", {
        ref: "g1",
      }).erro,
      /já está/,
    );
    assert.equal(
      d.validarAtividadesContrato(
        [{ id: "1", texto: "A" }],
        [{ id: "2", texto: "B" }],
      ),
      "",
    );
    assert.match(
      d.validarAtividadesContrato(
        [{ id: "1", texto: "A" }],
        [{ id: "2", texto: "a" }],
      ),
      /nas incluídas e nas não incluídas/,
    );
    assert.match(
      d.validarAtividadesContrato(
        [
          { id: "1", texto: "A" },
          { id: "2", texto: "a" },
        ],
        [],
      ),
      /repetida/,
    );
    assert.match(
      d.validarAtividadesContrato([{ id: "1", texto: "" }], []),
      /sem texto/,
    );
    const mod = {
      id: "m1",
      nome: "Prestação de serviços",
      versao: 3,
      clausulas: [{ titulo: "Objeto", texto: "Texto cadastrado." }],
      incluidas: [{ id: "i1", texto: "Limpeza" }],
      excluidas: [{ id: "e1", texto: "Pintura" }],
      valorCentavos: 150000,
      recorrencia: "mes",
      vigenciaMeses: 12,
      renovacao: "automatica",
      camposAdicionais: [
        { id: "c1", rotulo: "Local", tipo: "texto", obrigatorio: true },
      ],
    };
    assert.equal(d.validarModeloContrato(mod), "");
    assert.match(
      d.validarModeloContrato({ ...mod, nome: " " }),
      /nome do tipo/,
    );
    assert.match(
      d.validarModeloContrato({ ...mod, id: "m2" }, { modelos: [mod] }),
      /Já existe/,
    );
    assert.equal(d.validarModeloContrato(mod, { modelos: [mod] }), ""); // o próprio modelo não conta como repetido
    assert.match(
      d.validarModeloContrato({
        ...mod,
        clausulas: [{ titulo: "x", texto: "" }],
      }),
      /cláusula sem texto/,
    );
    assert.match(
      d.validarModeloContrato({
        ...mod,
        camposAdicionais: [{ id: "c1", rotulo: "A", tipo: "script" }],
      }),
      /Tipo inválido/,
    );
    assert.match(
      d.validarModeloContrato({
        ...mod,
        camposAdicionais: [
          { id: "c1", rotulo: "A", tipo: "texto" },
          { id: "c2", rotulo: "a", tipo: "data" },
        ],
      }),
      /repetido/,
    );
    assert.match(
      d.validarModeloContrato({ ...mod, vigenciaMeses: 0 }),
      /vigência/,
    );
    assert.match(
      d.validarModeloContrato({
        ...mod,
        incluidas: [{ id: "i", texto: "A" }],
        excluidas: [{ id: "e", texto: "A" }],
      }),
      /ao mesmo tempo/,
    );
    // aplicar o modelo: só preenche o vazio, nunca sobrescreve
    const r1 = d.aplicarModeloAoContrato(
      { tem: true, inicio: "2026-01-31" },
      mod,
    );
    assert.equal(r1.contrato.valorCentavos, 150000);
    assert.equal(r1.contrato.recorrencia, "mes");
    assert.equal(r1.contrato.fim, "2027-01-31");
    assert.equal(r1.contrato.renovacao, "automatica");
    assert.equal(r1.contrato.modeloVersao, 3);
    assert.equal(r1.contrato.clausulas.length, 1);
    assert.equal(r1.contrato.atividadesIncluidas.length, 1);
    assert.equal(r1.contrato.atividadesExcluidas.length, 1);
    const r2 = d.aplicarModeloAoContrato(
      {
        tem: true,
        valorCentavos: 99900,
        recorrencia: "dia",
        fim: "2026-12-31",
        renovacao: "manual",
        inicio: "2026-01-01",
        atividadesIncluidas: [{ id: "x", texto: "Limpeza" }],
        atividadesExcluidas: [{ id: "y", texto: "Limpeza extra" }],
      },
      mod,
    );
    assert.deepEqual(
      [
        r2.contrato.valorCentavos,
        r2.contrato.recorrencia,
        r2.contrato.fim,
        r2.contrato.renovacao,
      ],
      [99900, "dia", "2026-12-31", "manual"],
    ); // nada sobrescrito
    assert.equal(r2.contrato.atividadesIncluidas.length, 1);
    assert.ok(r2.notas.some((n: string) => /mantido|mantida/.test(n)));
    const r3 = d.aplicarModeloAoContrato(
      { tem: true, atividadesExcluidas: [{ id: "y", texto: "Limpeza" }] },
      mod,
    ); // "Limpeza" já está nas não incluídas
    assert.equal(r3.contrato.atividadesIncluidas.length, 0);
    assert.ok(r3.notas.some((n: string) => /não entrou|não entraram/.test(n)));
    assert.equal(d.somarMesesIso("2026-01-31", 1), "2026-02-28");
    assert.equal(d.somarMesesIso("", 1), "");
    // contrato do fornecedor: documento só quando completo
    const forn = {
      razaoSocial: "Empresa Teste Ltda",
      documento: "11.222.333/0001-81",
      contrato: {
        tem: true,
        contratanteEmpresaId: "e1",
        modeloId: "m1",
        clausulas: [{ titulo: "", texto: "T" }],
        atividadesIncluidas: [{ id: "a", texto: "Limpeza" }],
        inicio: "2026-11-01",
        camposAdicionaisDef: [
          { id: "c1", rotulo: "Local", tipo: "texto", obrigatorio: true },
        ],
        camposAdicionais: {},
      },
    };
    assert.deepEqual(d.faltasDoContrato(forn), ['campo "Local"']);
    forn.contrato.camposAdicionais = { c1: "Loja Centro" };
    assert.deepEqual(d.faltasDoContrato(forn), []);
    assert.deepEqual(
      d.faltasDoContrato({ ...forn, contrato: { tem: false } }).length,
      1,
    );
    assert.ok(
      d.faltasDoContrato({ ...forn, contrato: { tem: true } }).length >= 3,
    ); // empresa contratante, atividade incluída e início da vigência
    assert.deepEqual(
      d.faltasDoContrato({
        ...forn,
        contrato: { ...forn.contrato, modeloId: "", clausulas: [] },
      }),
      [],
    ); // contrato padrão em blocos: o tipo de contrato e as cláusulas são opcionais
    assert.deepEqual(
      d.faltasDoContrato({
        ...forn,
        contrato: { ...forn.contrato, contratanteEmpresaId: "" },
      }),
      ["empresa contratante"],
    );
    assert.equal(d.validarContratoDocumento(forn.contrato), "");
    assert.match(
      d.validarContratoDocumento({
        ...forn.contrato,
        camposAdicionaisDef: [{ id: "c2", rotulo: "Quando", tipo: "data" }],
        camposAdicionais: { c2: "amanhã" },
      }),
      /data/,
    );
    assert.match(
      d.validarContratoDocumento({
        atividadesIncluidas: [{ id: "1", texto: "A" }],
        atividadesExcluidas: [{ id: "2", texto: "A" }],
      }),
      /ao mesmo tempo/,
    );
    assert.match(
      d.validarContratoDocumento({
        ...forn.contrato,
        atividadesExcluidas: [{ id: "2", texto: "Limpeza" }],
      }),
      /ao mesmo tempo/,
    );
    // A regra do contrato é a mesma do fornecedor (extraída para uma função só).
    assert.equal(d.validarContratoFinanceiro(null), "");
    assert.equal(
      d.validarContratoFinanceiro({ tem: false, valorCentavos: -9 }),
      "",
    );
    assert.match(
      d.validarContratoFinanceiro({ tem: true, formaPagamento: "cheque" }),
      /Forma de pagamento/,
    );
  });
});
