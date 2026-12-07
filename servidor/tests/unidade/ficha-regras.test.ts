import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  arredondarAoPedido,
  AVISO_NOME_COM_NUMERO,
  ciclosDoPedido,
  conferirQuantidade,
  fichaEtapa1Schema,
  horarioLimite,
  horasDoPedido,
  modoDoEquipamento,
  regraDaLoja,
  motivoSemPedido,
  opcoesDeMinimo,
  passoDaRegra,
  textoCiclos,
  utensiliosPorCiclo
} from "@cicluz/shared";

// Ficha do Produto, Etapa 1: exemplos do documento do Rodrigo (pão de sal no forno turbo; torta com pão de ló). Dados fictícios.
const ASSADEIRA_60 = { id: "bem-6060", dados: { equivalencias: [{ utensilioId: "bem-7030", quantidade: 2 }] } };
const ASSADEIRA_30 = { id: "bem-7030", dados: {} };
const ASSADEIRA_20 = { id: "bem-7020", dados: { equivalencias: [{ utensilioId: "bem-6060", quantidade: 1 / 3 }] } };
const FORNO = { id: "bem-forno", dados: { ciclos: [{ tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", maximo: 8 }] } };
const BENS = [ASSADEIRA_60, ASSADEIRA_30, ASSADEIRA_20, FORNO];

const base = {
  nome: "Pão de sal", papel: "final", processoId: "proc-assa", equipamentoId: "bem-forno",
  utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }], minimo: 30, utensilioPadraoId: "bem-6060",
  modelo: "estoque", modoEstoque: "automatico"
};

describe("Etapa 1: identidade e pedido", () => {
  it("nome com número é recusado com o aviso de RN03", () => {
    const r = fichaEtapa1Schema.safeParse({ ...base, nome: "Pão de sal 50g" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe(AVISO_NOME_COM_NUMERO);
  });

  it("E1.04: a foto que o produto já tem (endereço do app de produtos) é aceita; só imagem ou endereço web", () => {
    // Bug de 04/12/2026: o produto importado do app traz foto_url (https://…); a Ficha recusava e o Avançar travava sem aviso.
    expect(fichaEtapa1Schema.safeParse({ ...base, foto: "https://imagens.exemplo.com/produtos/mini-pao.jpg" }).success).toBe(true);
    expect(fichaEtapa1Schema.safeParse({ ...base, foto: "data:image/jpeg;base64,AAAA" }).success).toBe(true);
    expect(fichaEtapa1Schema.safeParse({ ...base, foto: "javascript:alert(1)" }).success).toBe(false);
    expect(fichaEtapa1Schema.safeParse({ ...base, foto: "data:text/html;base64,AAAA" }).success).toBe(false);
  });

  it("ficha completa do pão de sal passa; o base não tem modelo de pedido e o final tem", () => {
    expect(fichaEtapa1Schema.safeParse(base).success).toBe(true);
    expect(fichaEtapa1Schema.safeParse({ ...base, papel: "base" }).success).toBe(false);
    expect(fichaEtapa1Schema.safeParse({ ...base, papel: "base", modelo: null, modoEstoque: null }).success).toBe(true);
    expect(fichaEtapa1Schema.safeParse({ ...base, modelo: null, modoEstoque: null }).success).toBe(false);
  });

  it("produto montado: sem equipamento; base do estoque ou base feita na hora", () => {
    const montado = { ...base, montagem: true, equipamentoId: null, processoId: null, utensilios: [], utensilioPadraoId: null, minimo: null };
    expect(fichaEtapa1Schema.safeParse({ ...montado, baseDoEstoque: true }).success).toBe(true);
    expect(fichaEtapa1Schema.safeParse({ ...montado, baseDoEstoque: false }).success).toBe(false);
    expect(fichaEtapa1Schema.safeParse({ ...montado, baseDoEstoque: false, baseProdutoId: "p-pao-de-lo" }).success).toBe(true);
  });

  it("E1.20: opções de mínimo vêm do que cabe em cada utensílio", () => {
    const o = opcoesDeMinimo([{ utensilioId: "bem-6060", nome: "ASSADEIRA 70X60", quantidade: 30 }, { utensilioId: "bem-7030", nome: "ASSADEIRA 70X30", quantidade: 15 }], "un");
    expect(o.map((x) => x.rotulo)).toEqual(["1 ASSADEIRA 70X60 = 30 un", "1 ASSADEIRA 70X30 = 15 un"]);
  });

  it("RN05: mínimo 30 sai em 60, 90, 120…; sem múltiplos aceita 45; máximo pode passar de um ciclo", () => {
    const r = { minimo: 30, multiplo: true, maximo: 600 };
    expect(conferirQuantidade(90, r)).toBe("");
    expect(conferirQuantidade(45, r)).toMatch(/múltiplos de 30/);
    expect(conferirQuantidade(20, r)).toMatch(/menor que o mínimo/);
    expect(conferirQuantidade(45, { ...r, multiplo: false })).toBe("");
    expect(conferirQuantidade(630, r)).toMatch(/máximo/);
  });

  it("RN06: ciclos só informam (sem arredondar); contínuo em horas", () => {
    expect(utensiliosPorCiclo(FORNO, "bem-6060", BENS)).toBe(8);
    expect(utensiliosPorCiclo(FORNO, "bem-7030", BENS)).toBe(16); // 1 de 70x60 = 2 de 70x30
    expect(utensiliosPorCiclo(FORNO, "bem-7020", BENS)).toBe(24); // 1 de 70x20 = 1/3 de 70x60
    expect(ciclosDoPedido(360, 30, 8)).toBe(1.5);
    expect(textoCiclos(1.5)).toBe("Isso equivale a 1,5 ciclos.");
    expect(textoCiclos(1)).toBe("Isso equivale a 1 ciclo.");
    expect(horasDoPedido(300, 120)).toBe(2.5);
    expect(modoDoEquipamento(FORNO)).toBe("ciclo");
    expect(modoDoEquipamento({ id: "m", dados: { ciclos: [{ tipo: "continuo", maximo: 100 }] } })).toBe("continuo");
  });

  it("RN10: horário limite por leitura reversa; sem tempo, null (manual com o aviso)", () => {
    expect(horarioLimite("09:00", 150)).toEqual({ hora: "06:30", diaAnterior: false });
    expect(horarioLimite("01:00", 120)).toEqual({ hora: "23:00", diaAnterior: true });
    expect(horarioLimite("09:00", null)).toBeNull();
  });
});

describe("regras da ficha para o motor da Produção (passo 5)", () => {
  it("arquivo gerado dist/producao/ficha-regras.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-ficha.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });

  it("o que falta produzir sobe ao mínimo e ao próximo múltiplo, e para no máximo", () => {
    const r = { minimo: 30, multiplo: true, maximo: 600 };
    expect(passoDaRegra(r)).toBe(30);
    expect(passoDaRegra({ ...r, multiplo: false })).toBe(0);
    expect(arredondarAoPedido(0, r)).toBe(0);
    expect(arredondarAoPedido(10, r)).toBe(30);
    expect(arredondarAoPedido(45, r)).toBe(60);
    expect(arredondarAoPedido(45, { ...r, multiplo: false })).toBe(45);
    expect(arredondarAoPedido(700, r)).toBe(600);
    expect(arredondarAoPedido(12, null)).toBe(12);
  });

  it("RN01/RN02: sem Etapa 1 ou com a ficha pendente, o pedido não sai", () => {
    expect(motivoSemPedido("PÃO DE SAL", null)).toMatch(/Etapa 1/);
    expect(motivoSemPedido("PÃO DE SAL", { situacaoFicha: "pendente" })).toMatch(/ficha técnica/);
    expect(motivoSemPedido("PÃO DE SAL", { situacaoFicha: "completa" })).toBe("");
  });
});
describe("regraDaLoja (P-76: duas regras de pedido)", () => {
  const ficha = { minimo: 30, multiplo: true, maximo: 240, utensilioPadraoId: "bem-assadeira" };
  it("no pede ao estoque, a loja pede de N em N ao estoque (vazio = de 1 em 1), sem o máximo nem o utensílio da produção", () => {
    expect(regraDaLoja({ ...ficha, modelo: "estoque", pedidoLoja: null })).toMatchObject({ minimo: 1, multiplo: true, maximo: null, utensilioPadraoId: null });
    expect(regraDaLoja({ ...ficha, modelo: "estoque", pedidoLoja: 6 })).toMatchObject({ minimo: 6, multiplo: true, maximo: null });
  });
  it("nos outros modelos, a loja pede pela regra da Ficha", () => {
    expect(regraDaLoja({ ...ficha, modelo: "direto", pedidoLoja: 6 })).toMatchObject(ficha);
    expect(regraDaLoja({ ...ficha, modelo: "estoque_horario" })).toMatchObject(ficha);
  });
});
