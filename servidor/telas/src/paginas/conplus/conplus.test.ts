import { Conplus } from "@cicluz/shared";
import { describe, expect, it } from "vitest";
import {
  conferirAdmissao,
  formularioDasLinhas,
  formularioDoModelo,
  formularioVazio,
  mudarValor,
  nomeDoArquivoAdmissao,
  valorFixo,
} from "./admissao";
import {
  agenciaCom,
  carimbo,
  conferirCom,
  empresasDoArquivo,
  HOMOLOGACAO,
  opcoesDaTabela,
  pessoasDoAparelho,
} from "./dados";

// Dados fictícios (empresa e CPF da homologação da ConPlus).
const EMPRESA_FICTICIA: Conplus.ItemCodigo = {
  cnpj: "",
  codigo: "257",
  descricao: "EMPRESA FICTICIA LTDA",
  dados: { CNPJ: "11222333000181" },
};

describe("área ConPlus: empresas do arquivo", () => {
  it("homologação primeiro, depois as da tabela Empresas com o código no Questor", () => {
    const lista = empresasDoArquivo([EMPRESA_FICTICIA]);
    expect(lista[0]).toEqual(HOMOLOGACAO);
    expect(lista[1]).toEqual({
      cnpj: "11.222.333/0001-81",
      codigo: "257",
      nome: "EMPRESA FICTICIA LTDA",
      homologacao: false,
    });
  });

  it("a homologação não aparece duas vezes", () => {
    const homolog = { ...EMPRESA_FICTICIA, codigo: "8999", dados: { CNPJ: "84859909000190" } };
    expect(empresasDoArquivo([homolog])).toHaveLength(1);
  });
});

describe("área ConPlus: conferência com as tabelas importadas", () => {
  const tabelas = {
    cargos: [{ cnpj: "11222333000181", codigo: "10", descricao: "CARGO", dados: {} }],
    agencias: [{ cnpj: "", codigo: "1", descricao: "AG", dados: { CODIGOBANCO: "001", NUMEROAGENCIA: "0123" } }],
  };

  it("código da empresa confere; tabela não importada não bloqueia", () => {
    const conferir = conferirCom(tabelas, "11.222.333/0001-81");
    expect(conferir("cargos", "10")).toBe(true);
    expect(conferir("cargos", "99")).toBe(false);
    expect(conferir("escalas", "1")).toBeNull();
    expect(conferirCom(tabelas, "84.859.909/0001-90")("cargos", "10")).toBeNull();
  });

  it("agência confere com o banco, sem ligar para zeros à esquerda", () => {
    expect(agenciaCom(tabelas)("1", "123")).toBe(true);
    expect(agenciaCom(tabelas)("1", "999")).toBe(false);
    expect(agenciaCom({})("1", "123")).toBeNull();
  });

  it("opções do campo só da empresa escolhida", () => {
    expect(opcoesDaTabela(tabelas, "cargos", "11222333000181")).toEqual([["10", "CARGO"]]);
    expect(opcoesDaTabela(tabelas, "cargos", "84859909000190")).toEqual([]);
    expect(opcoesDaTabela(tabelas, "", "11222333000181")).toEqual([]);
  });
});

describe("área ConPlus: formulário de admissão", () => {
  it("o modelo gera as linhas aceitas pela ConPlus, sem problema", () => {
    const r = conferirAdmissao(formularioDoModelo(), HOMOLOGACAO, {});
    expect(r.linhas).toEqual([Conplus.MODELO.A, Conplus.MODELO.B, Conplus.MODELO.C, Conplus.MODELO.D]);
    expect(r.conferencia.erros).toEqual([]);
    expect(r.igualAoModelo).toBe(true);
    expect(r.blocoDaLinha).toEqual(["A", "B", "C", "D0"]);
  });

  it("o problema volta para o bloco e a coluna do formulário", () => {
    const f = mudarValor(formularioDoModelo(), "D0", 7, "31/02/2020");
    const r = conferirAdmissao(f, HOMOLOGACAO, {});
    expect(r.problemas.get("D0")?.get(7)).toMatch(/data inválida/);
    expect(r.problemas.has("A")).toBe(false);
  });

  it("formulário vazio aponta os obrigatórios de A e B; C vazio não vai no arquivo", () => {
    const r = conferirAdmissao(formularioVazio(), HOMOLOGACAO, {});
    expect(r.linhas.map((l) => l[0])).toEqual(["A", "B"]);
    expect(r.problemas.get("A")?.size).toBeGreaterThan(0);
  });

  it("D3 e D4 copiam CPF e admissão do titular; CNPJ é o da empresa", () => {
    const f = formularioDoModelo();
    const [d3, d4] = [Conplus.colunas("D")[2], Conplus.colunas("D")[3]];
    expect(d3 && valorFixo(d3, HOMOLOGACAO, f)).toBe(f.a[6]);
    expect(d4 && valorFixo(d4, HOMOLOGACAO, f)).toBe(f.a[9]);
    const b2 = Conplus.colunas("B")[1];
    expect(b2 && valorFixo(b2, HOMOLOGACAO, f)).toBe(Conplus.CNPJ_HOMOLOGACAO);
  });

  it("um arquivo lido volta como formulário", () => {
    const lidas = Conplus.ler(Conplus.juntar([Conplus.MODELO.A, Conplus.MODELO.B]));
    const f = formularioDasLinhas(lidas);
    expect(f.a[7]).toBe("MODELO ADMISSAO API");
    expect(f.d).toEqual([]);
  });

  it("nome do arquivo: homologação ou o código da empresa", () => {
    expect(nomeDoArquivoAdmissao(HOMOLOGACAO, "2026-12-03 10h00")).toBe("Admissao homologacao 2026-12-03 10h00.txt");
    const real = empresasDoArquivo([EMPRESA_FICTICIA])[1];
    expect(real && nomeDoArquivoAdmissao(real, "x")).toBe("Admissao 257 x.txt");
    expect(carimbo(new Date(2026, 11, 3, 9, 5))).toBe("2026-12-03 09h05");
  });
});

describe("área ConPlus: cadastro deste aparelho (só leitura)", () => {
  it("lê as pessoas e deixa de fora as de demonstração; formato estranho vira lista vazia", () => {
    const guardado = {
      version: 1,
      people: [
        { name: "Pessoa Teste", cpf: "90010023747" },
        { name: "Demo", demo: true },
      ],
    };
    expect(pessoasDoAparelho({ getItem: () => JSON.stringify(guardado) }).map((p) => p.name)).toEqual(["Pessoa Teste"]);
    expect(pessoasDoAparelho({ getItem: () => "{quebrado" })).toEqual([]);
    expect(pessoasDoAparelho({ getItem: () => null })).toEqual([]);
  });
});
