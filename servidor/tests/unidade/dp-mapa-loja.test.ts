import { MapaLoja as M, type LugarDp } from "@cicluz/shared";
import { describe, expect, it } from "vitest";
import { padariaDeExemplo } from "../../api/src/dp/mapa-loja.exemplo.ts";
import { presencaSimulada } from "../../api/src/dp/mapa-loja.presenca.ts";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): regras puras do mapa e a presença simulada. Dados fictícios.

const lugar = (id: string, paiId: string | null, nivel: number, ordem: number, nome: string): LugarDp => ({
  id,
  paiId,
  nivel,
  ordem,
  nome,
  sigla: null,
  cor: null
});
const posto = (id: string, localId: string, vagasPrevistas: number, hoje: M.HorarioDoDia | null): M.PostoDoMapa => ({
  id,
  localId,
  cargoId: "ref:1",
  cargoNome: "Padeiro",
  horarioId: null,
  horarioNome: null,
  contratacao: "clt",
  pagamento: "mensalista",
  vagasPrevistas,
  hoje
});
const pessoa = (id: string, postoId: string, marca: M.MarcaPresenca): M.PessoaDoMapa => ({ id, nome: "Pessoa " + id, postoId, marca, batida: null });
const MANHA = { entrada: "06:00", saida: "14:00" };

describe("horário do dia", () => {
  const h = { diasSemana: [1, 2, 3, 4, 5, 6], entrada: "06:00", saida: "14:00", porDia: { "6": { entrada: "07:00", saida: "12:00" } }, ativo: true };
  it("dia de trabalho, horário diferente no sábado e folga no domingo", () => {
    expect(M.horarioDoDia(h, 1)).toEqual(MANHA);
    expect(M.horarioDoDia(h, 6)).toEqual({ entrada: "07:00", saida: "12:00" });
    expect(M.horarioDoDia(h, 0)).toBeNull();
  });
  it('a hora do banco ("hh:mm:ss") sai em "hh:mm"', () => {
    expect(M.horarioDoDia({ ...h, entrada: "06:00:00", saida: "14:00:00", porDia: {} }, 1)).toEqual(MANHA);
  });
  it("posto sem horário trabalha todo dia, sem hora; horário inativo não trabalha", () => {
    expect(M.horarioDoDia(undefined, 0)).toEqual({ entrada: null, saida: null });
    expect(M.horarioDoDia({ ...h, ativo: false }, 1)).toBeNull();
  });
  it("dia da semana e turno", () => {
    expect(M.diaDaSemana("2026-12-10")).toBe(4);
    expect(M.turnoDoHorario(MANHA)).toBe("Manhã");
    expect(M.turnoDoHorario({ entrada: "14:00", saida: "22:00" })).toBe("Tarde");
  });
});

describe("presença simulada", () => {
  const pessoas = Array.from({ length: 200 }, (_, i) => ({ id: "c" + i, hoje: MANHA }));
  it("é a mesma no mesmo dia e muda de um dia para o outro", () => {
    const a = M.presencaSimulada("2026-12-10", "10:00", 5, pessoas);
    expect(M.presencaSimulada("2026-12-10", "10:00", 5, pessoas)).toEqual(a);
    expect(M.presencaSimulada("2026-12-11", "10:00", 5, pessoas)).not.toEqual(a);
  });
  it("antes da entrada ninguém bateu; depois, a maioria presente e alguns atrasados ou sem entrada", () => {
    expect(M.presencaSimulada("2026-12-10", "05:00", 5, pessoas).every((p) => ["aguardando", "presente"].includes(p.marca))).toBe(true);
    const dia = M.presencaSimulada("2026-12-10", "10:00", 5, pessoas);
    const conta = (m: M.MarcaPresenca) => dia.filter((p) => p.marca === m).length;
    expect(conta("presente")).toBeGreaterThan(120);
    expect(conta("atrasado")).toBeGreaterThan(5);
    expect(conta("sem-entrada")).toBeGreaterThan(5);
    expect(conta("aguardando")).toBe(0);
  });
  it("atrasado bateu depois da tolerância e ninguém bateu no futuro", () => {
    for (const p of M.presencaSimulada("2026-12-10", "06:20", 5, pessoas)) {
      if (p.batida) expect(M.minutos(p.batida)).toBeLessThanOrEqual(M.minutos("06:20"));
      if (p.marca === "atrasado") expect(M.minutos(p.batida!)).toBeGreaterThan(M.minutos("06:05"));
      if (p.marca === "presente") expect(M.minutos(p.batida!)).toBeLessThanOrEqual(M.minutos("06:05"));
    }
  });
  it("sem horário hoje é folga", () => {
    expect(M.presencaSimulada("2026-12-10", "10:00", 5, [{ id: "x", hoje: null }])).toEqual([{ id: "x", marca: "folga", batida: null }]);
  });
  it("a fonte simulada do servidor usa a mesma regra (sem ponto do relógio no dia)", async () => {
    const f = presencaSimulada;
    expect(f.nome).toBe("simulada");
    expect(await f.presencaDoDia({ empresaId: "e", dia: "2026-12-10", agora: "10:00", toleranciaMin: 5, pessoas, lugaresDe: () => null })).toEqual(
      M.presencaSimulada("2026-12-10", "10:00", 5, pessoas)
    );
  });
});

describe("linha do posto", () => {
  it("vago hoje quando falta alguém e ninguém mais vem", () => {
    const l = M.linhaDoPosto(posto("p", "s", 2, MANHA), "Loja › Padaria", [pessoa("1", "p", "presente"), pessoa("2", "p", "sem-entrada")]);
    expect(l).toMatchObject({ situacao: "vago", vagas: 1, previstas: 2, vagasReais: 0 });
    // Sem batida não é falta comprovada (conversa L1096): "sem entrada", e "(simulado)" enquanto não há ponto.
    expect(M.motivoDoVago(l)).toBe("Pessoa 2 sem entrada");
    expect(M.motivoDoVago(l, true)).toBe("Pessoa 2 sem entrada (simulado)");
  });
  it("com a presença simulada, convite só para vaga real (posto sem gente ou ausência registrada)", () => {
    const soSimulada = M.linhaDoPosto(posto("p", "s", 1, MANHA), "", [pessoa("1", "p", "sem-entrada")]);
    expect(M.conviteLiberado(soSimulada, true)).toBe(false);
    expect(M.conviteLiberado(soSimulada, false)).toBe(true);
    const avisou = M.linhaDoPosto(posto("p", "s", 1, MANHA), "", [pessoa("1", "p", "avisou")]);
    expect(avisou.vagasReais).toBe(1);
    expect(M.conviteLiberado(avisou, true)).toBe(true);
    expect(M.conviteLiberado(M.linhaDoPosto(posto("p", "s", 2, MANHA), "", [pessoa("1", "p", "sem-entrada")]), true)).toBe(true);
  });
  it("atrasado conta como presente; aguardando segura a vaga", () => {
    expect(M.linhaDoPosto(posto("p", "s", 2, MANHA), "", [pessoa("1", "p", "atrasado"), pessoa("2", "p", "presente")])).toMatchObject({
      situacao: "completo",
      vagas: 0
    });
    expect(M.linhaDoPosto(posto("p", "s", 1, MANHA), "", [pessoa("1", "p", "aguardando")]).situacao).toBe("aguardando");
  });
  it("posto sem ninguém, aviso e ausência entram no motivo", () => {
    const l = M.linhaDoPosto(posto("p", "s", 4, MANHA), "", [pessoa("1", "p", "avisou"), pessoa("2", "p", "ausente")]);
    expect(l.vagas).toBe(4);
    expect(M.motivoDoVago(l)).toBe("Pessoa 1 avisou que não vem · Pessoa 2 está ausente hoje · 2 vagas sem ninguém no posto");
  });
  it("posto de folga hoje e posto sem vaga prevista não ficam vagos", () => {
    expect(M.linhaDoPosto(posto("p", "s", 2, null), "", [pessoa("1", "p", "folga")])).toMatchObject({ situacao: "folga", previstas: 0 });
    expect(M.linhaDoPosto(posto("p", "s", 0, MANHA), "", []).situacao).toBe("sem-vaga");
  });
});

describe("ausências das Ocorrências e quem não bateu", () => {
  it("falta comunicada = avisou; qualquer outra ausência no dia = ausente", () => {
    expect(M.marcaDaAusencia([])).toBeNull();
    expect(M.marcaDaAusencia([{ tipo: "falta_justificada", comunicado: true }])).toBe("avisou");
    expect(M.marcaDaAusencia([{ tipo: "falta_injustificada", comunicado: false }])).toBe("ausente");
    expect(M.marcaDaAusencia([{ tipo: "ferias", comunicado: true }])).toBe("ausente");
    expect(M.marcaDaAusencia([{ tipo: "falta_justificada", comunicado: true }, { tipo: "afastamento", comunicado: false }])).toBe("ausente");
  });
  it("os tipos que tiram do dia são os que têm dias", () => {
    expect([...M.TIPOS_AUSENCIA].sort()).toEqual(["afastamento", "falta_injustificada", "falta_justificada", "falta_legal", "ferias", "licenca", "suspensao"]);
  });
  it("quem a fonte não devolveu: folga, ainda não é a hora ou sem entrada", () => {
    expect(M.marcaSemBatida(null, "10:00", 5)).toBe("folga");
    expect(M.marcaSemBatida({ entrada: null, saida: null }, "10:00", 5)).toBe("aguardando");
    expect(M.marcaSemBatida(MANHA, "06:05", 5)).toBe("aguardando");
    expect(M.marcaSemBatida(MANHA, "06:06", 5)).toBe("sem-entrada");
  });
});

describe("mapa", () => {
  it("grupos na ordem da árvore, resumo e vagos", () => {
    const lugares = [lugar("a", null, 1, 0, "Loja"), lugar("s2", "a", 2, 1, "Caixa"), lugar("s1", "a", 2, 0, "Padaria")];
    const postos = [posto("caixa", "s2", 1, MANHA), posto("pad", "s1", 2, MANHA)];
    const pessoas = [pessoa("1", "pad", "presente"), pessoa("2", "pad", "atrasado"), pessoa("3", "caixa", "avisou")];
    const m = M.montarMapa({ lugares, postos, pessoas });
    expect(m.grupos.map((g) => g.caminho)).toEqual(["Loja › Padaria", "Loja › Caixa"]);
    expect(m.resumo).toEqual({ previstas: 3, presentes: 2, atrasados: 1, faltando: 1, postosVagos: 1 });
    expect(m.vagos.map((l) => l.posto.id)).toEqual(["caixa"]);
  });
  it("a padaria de exemplo tem todas as partes e é montável", () => {
    const ex = padariaDeExemplo();
    const areas = ex.lugares.filter((l) => l.nivel === 1).map((l) => l.nome);
    expect(areas).toEqual(["Produção", "Atendimento", "Caixa", "Estoque e limpeza", "Gerência"]);
    expect(ex.lugares.filter((l) => l.paiId === "ex-producao").map((l) => l.nome)).toEqual(["Padaria", "Confeitaria", "Cozinha", "Copa"]);
    expect(ex.lugares.filter((l) => l.paiId === "ex-caixa").map((l) => l.nome)).toEqual(["PDV 1", "PDV 2", "PDV 3"]);
    expect(new Set(ex.pessoas.map((p) => p.id)).size).toBe(ex.pessoas.length);
    expect(ex.postos.every((p) => ex.horarios.has(p.horarioId!))).toBe(true);
  });
});

describe("reservas", () => {
  const vago = M.linhaDoPosto(posto("p", "s", 1, MANHA), "Loja › Padaria", []);
  it("quem prefere o turno do posto (ou Integral) vem primeiro, sem preferência depois", () => {
    const r = (id: string, turno: string | null) => ({ id, nome: id, situacao: "candidato", turno, whatsapp: null });
    const lista = M.reservasDoPosto(vago, [r("Tarde", "Tarde"), r("Sem", null), r("Manhã", "Manhã"), r("Integral", "Integral")]);
    expect(lista.map((x) => [x.nome, x.combina])).toEqual([
      ["Integral", true],
      ["Manhã", true],
      ["Sem", false],
      ["Tarde", false]
    ]);
  });
  it("mensagem da ESP §6.3 e link wa.me só com número válido", () => {
    const texto = M.mensagemReserva(vago);
    expect(texto).toBe("Você pode vir trabalhar hoje, das 06:00 às 14:00, no posto Padeiro (Loja › Padaria)?");
    expect(M.linkWhatsapp("(11) 98765-4321", texto)).toBe("https://wa.me/5511987654321?text=" + encodeURIComponent(texto));
    expect(M.linkWhatsapp("123", texto)).toBeNull();
    expect(M.linkWhatsapp(null, texto)).toBeNull();
  });
});
