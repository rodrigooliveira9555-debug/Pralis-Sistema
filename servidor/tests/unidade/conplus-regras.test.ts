import { describe, expect, it } from "vitest";
import { Conplus } from "@cicluz/shared";

// Dados fictícios: o CPF 900.100.237-47 e a empresa 84.859.909/0001-90 são os da homologação da ConPlus. Nada real aqui.
const M = Conplus.MODELO;
const HOMOLOGACAO = Conplus.EMPRESA_HOMOLOGACAO;
const valoresDe = (reg: Conplus.Registro) => Conplus.valoresDaLinha(M[reg]);
const troca = (linha: string, col: number, valor: string) => {
  const p = linha.split(";");
  p[col - 1] = valor;
  return p.join(";");
};
const arquivo = (...linhas: string[]) => linhas.join("\r\n") + "\r\n";

describe("ConPlus: layout e modelos aceitos", () => {
  it("cada modelo tem o total de colunas do layout", () => {
    for (const r of ["A", "B", "C", "D"] as const) expect(M[r].split(";").length).toBe(Conplus.totalDeColunas(r));
    // E termina com ";" (ponto final), como o modelo da ConPlus.
    expect(M.E.split(";").length).toBe(Conplus.totalDeColunas("E") + 1);
  });

  it("montar a admissão do modelo devolve as linhas A–D byte a byte", () => {
    const linhas = Conplus.montarAdmissao(
      {
        a: valoresDe("A"),
        b: valoresDe("B"),
        c: valoresDe("C"),
        d: [valoresDe("D")],
      },
      HOMOLOGACAO,
    );
    expect(linhas).toEqual([M.A, M.B, M.C, M.D]);
    expect(Conplus.igualAoModelo(linhas)).toBe(true);
  });

  it("o evento sai com o código da empresa (8999) na coluna 2, não o CNPJ", () => {
    const [linha] = Conplus.montarEventos(
      [
        {
          periodo: "3",
          seq: "99",
          contrato: "1",
          evento: "318",
          referencia: "1,00",
          valor: "0,00",
        },
      ],
      HOMOLOGACAO,
    );
    expect(linha).toBe(M.E);
  });

  it("os modelos passam na conferência sem erro", () => {
    const adm = Conplus.validar(arquivo(M.A, M.B, M.C, M.D));
    expect(adm.erros).toEqual([]);
    expect(adm.grupo).toBe("Admissao");
    const ev = Conplus.validar(arquivo(M.E));
    expect(ev.erros).toEqual([]);
    expect(ev.grupo).toBe("EventoVariavel");
  });

  it("obrigatórios da resposta de 03/12: B30, B75, E7 e E8 passam a valer; A12 e B3, não", () => {
    const obrig = (r: Conplus.Registro, n: number) => Conplus.colunas(r)[n - 1]?.obrigatorio;
    expect(obrig("B", 30)).toBe(true);
    expect(obrig("B", 75)).toBe(true);
    expect(obrig("E", 7)).toBe(true);
    expect(obrig("E", 8)).toBe(true);
    expect(obrig("A", 12)).toBe(false);
    expect(obrig("B", 3)).toBe(false);
  });
});

describe("ConPlus: conferência do arquivo", () => {
  it("aponta coluna, campo e motivo", () => {
    const r = Conplus.validar(arquivo(troca(M.A, 8, "31/02/1995"), M.B));
    expect(r.erros.some((e) => e.registro === "A" && e.coluna === 8 && /data inválida/.test(e.msg))).toBe(true);
  });

  it("negativo e ponto decimal não passam", () => {
    const neg = Conplus.validar(arquivo(troca(M.A, 20, "-2500,00"), M.B));
    expect(neg.erros.some((e) => e.coluna === 20 && /negativo/.test(e.msg))).toBe(true);
    const ponto = Conplus.validar(arquivo(troca(M.A, 20, "2500.00"), M.B));
    expect(ponto.erros.some((e) => e.coluna === 20 && /vírgula/.test(e.msg))).toBe(true);
  });

  it("linha com colunas a menos é erro", () => {
    const r = Conplus.validar(arquivo(M.A.split(";").slice(0, 10).join(";"), M.B));
    expect(r.erros.length).toBeGreaterThan(0);
  });

  it("pagamento em conta (MODOPGTO = 3) exige banco e agência; agência é conferida com o banco", () => {
    const semBanco = troca(troca(troca(M.B, 60, "3"), 62, ""), 63, "");
    const r = Conplus.validar(arquivo(M.A, semBanco));
    expect(r.erros.some((e) => e.registro === "B" && e.coluna === 62)).toBe(true);
    const comBanco = troca(troca(troca(troca(troca(M.B, 60, "3"), 61, "1"), 62, "1"), 63, "9999"), 64, "1");
    const agencia = Conplus.validar(arquivo(M.A, troca(comBanco, 65, "1234")), {
      agenciaDoBanco: () => false,
    });
    expect(agencia.erros.some((e) => e.coluna === 63 && /agência não cadastrada/.test(e.msg))).toBe(true);
  });

  it("CPF com contrato ativo vira aviso, não erro", () => {
    const r = Conplus.validar(arquivo(M.A, M.B), {
      cpfComContrato: (cpf) => cpf === "90010023747",
    });
    expect(r.erros).toEqual([]);
    expect(r.avisos.some((e) => e.coluna === 6 && /contrato ativo/.test(e.msg))).toBe(true);
  });

  it("CNPJ na coluna 2 do evento é erro; evento repetido é aviso", () => {
    const cnpj = Conplus.validar(arquivo(troca(M.E, 2, "84859909000190")));
    expect(cnpj.erros.some((e) => e.coluna === 2 && /não o CNPJ/.test(e.msg))).toBe(true);
    const repetido = Conplus.validar(arquivo(M.E, M.E));
    expect(repetido.avisos.some((e) => /Questor ignora o repetido/.test(e.msg))).toBe(true);
  });

  it("código fora da tabela importada é erro; tabela não importada não bloqueia", () => {
    const fora = Conplus.validar(arquivo(M.E), {
      conferir: (t, c) => (t === "periodos_calculo" ? c !== "3" : null),
    });
    expect(fora.erros.some((e) => e.coluna === 3 && /fora da tabela/.test(e.msg))).toBe(true);
    expect(Conplus.validar(arquivo(M.E), { conferir: () => null }).erros).toEqual([]);
  });
});

describe("ConPlus: Windows-1252", () => {
  it("acentos viram um byte cada e voltam iguais", () => {
    const bytes = Conplus.paraWindows1252("AÇÃO é");
    expect(Array.from(bytes)).toEqual([0x41, 0xc7, 0xc3, 0x4f, 0x20, 0xe9]);
    expect(Conplus.lerBytes(bytes)).toEqual({
      texto: "AÇÃO é",
      codificacao: "Windows-1252",
    });
  });

  it("UTF-8 é reconhecido e caractere fora do 1252 é apontado", () => {
    expect(Conplus.lerBytes(new TextEncoder().encode("SÃO")).codificacao).toBe("UTF-8");
    expect(Conplus.foraDo1252("ok ✓")).toEqual(["✓"]);
  });
});

describe("ConPlus: tabelas de códigos", () => {
  it("reconhece a planilha pelo cabeçalho e guarda o código e a descrição", () => {
    const t = Conplus.lerTabelaDaConplus(
      "CNPJ;CODIGOESCALA;DESCRESCALA\r\n84859909000190;1;ESCALA FICTICIA 6X1\r\n84859909000190;2;ESCALA FICTICIA 12X36\r\n",
    );
    expect(t.tabela).toBe("escalas");
    expect(t.itens.map((x) => x.codigo)).toEqual(["1", "2"]);
  });

  it("a planilha de colaboradores não é confundida com a de empresas", () => {
    expect(
      Conplus.tabelaPeloCabecalho(["CNPJ", "CODIGOEMPRESA", "RAZAOSOCIAL", "CODIGOFUNCCONTR", "NOMEFUNC", "CPFFUNC"]),
    ).toBeNull();
  });

  it("CSV com aspas e ponto e vírgula dentro do campo", () => {
    expect(Conplus.linhasDoCsv('a;"b;c";"d ""e"""\r\n')).toEqual([["a", "b;c", 'd "e"']]);
  });

  it("código da empresa pelo CNPJ", () => {
    const empresas = [
      {
        cnpj: "",
        codigo: "8999",
        descricao: "EMPRESA FICTICIA",
        dados: { CNPJ: "84859909000190" },
      },
    ];
    expect(Conplus.codigoDaEmpresa(empresas, "84859909000190")).toBe("8999");
    expect(Conplus.codigoDaEmpresa(empresas, "11111111111111")).toBeNull();
  });
});

describe("ConPlus: contratos (colaboradores ativos)", () => {
  const csv =
    "CNPJ;CODIGOEMPRESA;RAZAOSOCIAL;CODIGOESTAB;NOMEESTAB;CODIGOFUNCCONTR;NOMEFUNC;CPFFUNC;DATAADM;CODIGOTIPOCONTR;DESCRTIPOCONTR\r\n84859909000190;8999;EMPRESA FICTICIA;1;MATRIZ;7;PESSOA TESTE;90010023747;01/12/2026;1;EMPREGADO\r\n";

  it("lê a planilha e formata o CPF", () => {
    const r = Conplus.contratosDoCsv(csv);
    expect(r.erros).toEqual([]);
    expect(r.itens[0]).toMatchObject({
      cnpj: "84859909000190",
      contrato: 7,
      nome: "PESSOA TESTE",
      cpf: "900.100.237-47",
      dataAdmissao: "01/12/2026",
    });
  });

  it("contrato repetido e CPF inválido viram erro de linha", () => {
    const linha = csv.split("\r\n")[1] ?? "";
    const r = Conplus.contratosDoCsv(csv + linha + "\r\n" + linha.replace("90010023747", "11111111111") + "\r\n");
    expect(r.itens).toHaveLength(1);
    expect(r.erros).toHaveLength(2);
  });

  it("CPF do contrato só quando é de uma empresa só (ou a empresa foi dada)", () => {
    const lista = [
      { cnpj: "84859909000190", contrato: 7, cpf: "900.100.237-47" },
      { cnpj: "56941765000180", contrato: 7, cpf: "000.000.001-91" },
    ];
    expect(Conplus.cpfDoContrato(lista, 7)).toBe("");
    expect(Conplus.cpfDoContrato(lista, "7", "84.859.909/0001-90")).toBe("900.100.237-47");
    expect(Conplus.mascararCpf("900.100.237-47")).toBe("***.100.237-**");
  });
});

describe("ConPlus: eventos do mês", () => {
  it("centésimos ida e volta", () => {
    expect(Conplus.centesimos("1,5")).toBe(150);
    expect(Conplus.centesimos("12")).toBe(1200);
    expect(Conplus.deCentesimos(150)).toBe("1,50");
    expect(Conplus.deCentesimos(5)).toBe("0,05");
  });

  it("referência e valor zerados não passam", () => {
    const r = Conplus.lancamentoNovoSchema.safeParse({
      cnpj: "84859909000190",
      periodo: 3,
      contrato: 1,
      evento: 318,
      referencia: "0,00",
      valor: "0",
    });
    expect(r.success).toBe(false);
  });

  it("avisa quando o lançamento não bate com o tipo do evento", () => {
    const eventos = [
      {
        cnpj: "84859909000190",
        codigo: "318",
        descricao: "HORA EXTRA FICTICIA",
        dados: { TIPOHRV: "H" },
      },
      {
        cnpj: "84859909000190",
        codigo: "500",
        descricao: "DESCONTO FICTICIO",
        dados: { TIPOHRV: "V" },
      },
    ];
    expect(Conplus.avisosDoLancamento({ evento: 318, referencia: "2,00", valor: "0,00" }, eventos)).toEqual([]);
    expect(Conplus.avisosDoLancamento({ evento: 500, referencia: "2,00", valor: "0,00" }, eventos)).toHaveLength(2);
    expect(Conplus.avisosDoLancamento({ evento: 999, referencia: "1,00", valor: "0,00" }, eventos)[0]).toMatch(
      /não está na tabela/,
    );
    expect(Conplus.avisosDoLancamento({ evento: 999, referencia: "1,00", valor: "0,00" }, null)).toEqual([]);
  });
});

describe("ConPlus: admissão a partir do cadastro", () => {
  const pessoa: Conplus.PessoaDoCadastro = {
    name: "Pessoa Teste",
    cpf: "90010023747",
    birthDate: "1995-01-01",
    jobName: "Atendente Ficticio",
    shift: "Escala Ficticia",
    complete: {
      summary: [
        ["CEP", "36025000"],
        ["Logradouro", "Rua das Acácias"],
        ["Número", "100"],
        ["Bairro", "São Mateus"],
        ["UF", "MG"],
        ["Município", "Cidade Ficticia"],
        ["UF onde nasceu", "MG"],
        ["Naturalidade", "Cidade Ficticia"],
        ["Sexo", "Feminino"],
        ["Raça/cor", "Parda"],
        ["Estado civil", "União estável"],
        ["Escolaridade", "Ensino médio completo"],
        ["Nacionalidade", "Brasileira"],
        ["Primeiro emprego com carteira assinada?", "Não"],
        ["Nome da mãe", "Maria Teste"],
        ["Telefone", "(32) 99999-8888"],
      ],
      deps: [
        [
          ["Nome completo", "Filho Teste"],
          ["Data de nascimento", "01/01/2020"],
          ["Parentesco", "Filho(a)"],
        ],
      ],
    },
  };
  const codigos: Conplus.CodigosParaAdmissao = {
    cargos: [
      {
        cnpj: "84859909000190",
        codigo: "10786",
        descricao: "ATENDENTE FICTICIO",
        dados: {},
      },
    ],
    escalas: [
      {
        cnpj: "84859909000190",
        codigo: "1",
        descricao: "ESCALA FICTICIA",
        dados: {},
      },
    ],
    filiais: [{ cnpj: "84859909000190", codigo: "1", descricao: "MATRIZ", dados: {} }],
    municipios: [
      {
        cnpj: "",
        codigo: "420",
        descricao: "CIDADE FICTICIA",
        dados: { SIGLAESTADO: "MG" },
      },
    ],
    tipos_logradouro: [{ cnpj: "", codigo: "33", descricao: "RUA", dados: { SIGLA: "R" } }],
  };

  it("preenche da ficha e das tabelas; o resto vira pendência com quem resolve", () => {
    const r = Conplus.montarDaPessoa(pessoa, "84859909000190", codigos);
    expect(r.a).toMatchObject({
      6: "900.100.237-47",
      7: "PESSOA TESTE",
      8: "01/01/1995",
      18: "10786",
    });
    expect(r.b).toMatchObject({
      5: "36025-000",
      6: "33",
      12: "420",
      14: "420",
      15: "2",
      16: "8",
      26: "7",
      27: "10",
      40: "1",
      72: "1",
      84: "0",
      42: "2",
      43: "20",
    });
    expect(r.c).toMatchObject({ 10: "32", 11: "999998888" });
    expect(r.d[0]).toMatchObject({
      5: "1",
      6: "FILHO TESTE",
      7: "01/01/2020",
      8: "01",
    });
    const campos = r.pendencias.map((p) => p.campo);
    expect(campos).toContain("ESTADOCIVIL"); // União estável: depende da ConPlus
    expect(campos).toContain("TMPRESID");
    expect(campos).toContain("DESCRTIPOJORNADA");
    expect(campos).not.toContain("PISFUNC");
    expect(campos).not.toContain("CODIGOSIND");
  });

  it("adiantamento: TNP, Lisboa e Burpiz 40% com RECEBEADTO a confirmar; Instituto Cicluz não recebe", () => {
    const outra = Conplus.montarDaPessoa(pessoa, "84859909000190", codigos);
    expect(outra.b[59]).toBe("40,00");
    expect(outra.pendencias.some((p) => p.campo === "RECEBEADTO" && p.com === "DP")).toBe(true);
    const instituto = Conplus.montarDaPessoa(pessoa, "56941765000180", codigos);
    expect(instituto.b[57]).toBe("3");
    expect(instituto.b[59]).toBeUndefined();
    expect(instituto.pendencias.some((p) => p.campo === "RECEBEADTO")).toBe(false);
  });

  it("sem tabelas importadas, aponta a importação em vez de chutar código", () => {
    const r = Conplus.montarDaPessoa(pessoa, "84859909000190");
    expect(r.pendencias.filter((p) => p.com === "códigos").map((p) => p.campo)).toEqual(
      expect.arrayContaining(["CODIGOCARGO", "CODIGOMUNIC", "CODIGOESTAB"]),
    );
    expect(Conplus.resumo(r.pendencias).códigos).toBeGreaterThan(0);
  });
});
