import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  arredondarAoPedido,
  avisoDoPrazo,
  avisoFichaIncompleta,
  ciclosDoPedido,
  comoSePedeSchema,
  conferirQuantidade,
  motivoSemOrdemAutomatica,
  produtoEdicaoComFichaSchema,
  rotuloDaSituacao,
  horarioLimite,
  horasDoPedido,
  modoDoEquipamento,
  regraDaLoja,
  motivoSemPedido,
  opcoesDeMinimo,
  passoDaRegra,
  sugestaoDeHorarioLimite,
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
  papel: "final", processoId: "proc-assa", equipamentoId: "bem-forno",
  utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }], minimo: 30, utensilioPadraoId: "bem-6060",
  modelo: "estoque", modoEstoque: "automatico"
};

describe("Como se pede (Bloco B: no cadastro do produto)", () => {
  it("o pão de sal passa; o base trabalha com estoque ou é produzido direto (D1), nunca por horário; o final tem modelo", () => {
    expect(comoSePedeSchema.safeParse(base).success).toBe(true);
    // D1 (11/12/2026): a base pode trabalhar com estoque; o estoque de horário é só do final.
    expect(comoSePedeSchema.safeParse({ ...base, papel: "base" }).success).toBe(true);
    expect(comoSePedeSchema.safeParse({ ...base, papel: "base", modelo: "estoque_horario", modoEstoque: null }).success).toBe(false);
    expect(comoSePedeSchema.safeParse({ ...base, papel: "base", modelo: null, modoEstoque: null }).success).toBe(true);
    expect(comoSePedeSchema.safeParse({ ...base, modelo: null, modoEstoque: null }).success).toBe(false);
  });

  it("B2: a identidade não vive mais no Como se pede (nome, marca e foto são do cadastro do produto)", () => {
    const r = comoSePedeSchema.safeParse({ ...base, nome: "Pão de sal", marca: "X", foto: "javascript:alert(1)" });
    expect(r.success).toBe(true);
    expect(r.success && "nome" in r.data).toBe(false);
  });

  it("produto montado: sem equipamento; base do estoque ou base feita na hora", () => {
    const montado = { ...base, montagem: true, equipamentoId: null, processoId: null, utensilios: [], utensilioPadraoId: null, minimo: null };
    expect(comoSePedeSchema.safeParse({ ...montado, baseDoEstoque: true }).success).toBe(true);
    expect(comoSePedeSchema.safeParse({ ...montado, baseDoEstoque: false }).success).toBe(false);
    expect(comoSePedeSchema.safeParse({ ...montado, baseDoEstoque: false, baseProdutoId: "p-pao-de-lo" }).success).toBe(true);
  });

  it("o cadastro do produto leva o Como se pede (ou null = não mexe) e o prazo da ficha em AAAA-MM-DD", () => {
    const produto = { nome: "PÃO DE SAL", descricao: "PÃO DE SAL", tipo: "transformacao", status: "ativo", liberadoCompra: false, calculoAutomatico: false, versao: 1 };
    expect(produtoEdicaoComFichaSchema.safeParse({ ...produto, comoSePede: base, prazoFicha: "2026-12-31" }).success).toBe(true);
    expect(produtoEdicaoComFichaSchema.safeParse({ ...produto, comoSePede: null, prazoFicha: null }).success).toBe(true);
    expect(produtoEdicaoComFichaSchema.safeParse({ ...produto, prazoFicha: "31/12/26" }).success).toBe(false);
    expect(produtoEdicaoComFichaSchema.safeParse({ ...produto, comoSePede: { ...base, modelo: null } }).success).toBe(false);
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

  it("RN10 no Como se pede: a sugestão diz a quantidade, o tempo da ficha e o horário (minuto quebrado arredonda para cima)", () => {
    expect(sugestaoDeHorarioLimite("08:00", 130, 630, "un")).toEqual({
      hora: "05:50",
      texto: "Pela ficha técnica, 630 un levam 2 h 10 min: pedir até 05:50."
    });
    expect(sugestaoDeHorarioLimite("09:00", 44.5, 2.5, "kg")?.texto).toBe("Pela ficha técnica, 2,5 kg levam 45 min: pedir até 08:15.");
    expect(sugestaoDeHorarioLimite("01:00", 120, 30, "un")?.texto).toBe("Pela ficha técnica, 30 un levam 2 h: pedir até 23:00 do dia anterior.");
    // Sem janela ou sem tempo: nada a sugerir (o campo fica manual, com o aviso de RN11).
    expect(sugestaoDeHorarioLimite("", 130, 630, "un")).toBeNull();
    expect(sugestaoDeHorarioLimite("08:00", null, 630, "un")).toBeNull();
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

  it("RN01: sem o Como se pede, nem o pedido manual sai", () => {
    expect(motivoSemPedido("PÃO DE SAL", null)).toMatch(/Falta o Como se pede de PÃO DE SAL/);
    expect(motivoSemOrdemAutomatica("PÃO DE SAL", null)).toMatch(/Falta o Como se pede/);
    expect(avisoFichaIncompleta("PÃO DE SAL", null)).toBe("");
  });

  it("B7: a ficha incompleta só não gera a ordem automática; o pedido manual segue, com aviso", () => {
    for (const situacaoFicha of ["pendente", "basica"]) {
      expect(motivoSemPedido("PÃO DE SAL", { situacaoFicha })).toBe("");
      expect(motivoSemOrdemAutomatica("PÃO DE SAL", { situacaoFicha })).toMatch(/ordem automática só sai com a ficha completa/);
      expect(avisoFichaIncompleta("PÃO DE SAL", { situacaoFicha })).toMatch(/pedido manual segue/);
    }
    expect(motivoSemOrdemAutomatica("PÃO DE SAL", { situacaoFicha: "basica" })).toMatch(/está básica/);
    expect(motivoSemOrdemAutomatica("PÃO DE SAL", { situacaoFicha: "completa" })).toBe("");
    expect(avisoFichaIncompleta("PÃO DE SAL", { situacaoFicha: "completa" })).toBe("");
  });

  it("B5/B6: rótulo das três situações; o prazo só avisa e some com a ficha completa", () => {
    expect(["pendente", "basica", "completa"].map(rotuloDaSituacao)).toEqual(["Ficha pendente", "Ficha básica", "Ficha completa"]);
    expect(avisoDoPrazo("2026-12-20", "pendente", "2026-12-10")).toEqual({ texto: "Completar a ficha até 20/12/26.", vencido: false });
    expect(avisoDoPrazo("2026-12-20", "pendente", "2026-12-20").vencido).toBe(false); // vence no dia seguinte ao prazo
    expect(avisoDoPrazo("2026-12-20", "basica", "2026-12-21")).toEqual({ texto: "O prazo para completar a ficha venceu em 20/12/26.", vencido: true });
    expect(avisoDoPrazo("2026-12-20", "completa", "2026-12-21")).toEqual({ texto: "", vencido: false });
    expect(avisoDoPrazo(null, "pendente", "2026-12-21")).toEqual({ texto: "", vencido: false });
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
