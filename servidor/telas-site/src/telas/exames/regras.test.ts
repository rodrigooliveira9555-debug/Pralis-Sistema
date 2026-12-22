import { describe, expect, it } from "vitest";
import * as R from "./regras.ts";
import type { GuiaDeExame, Prestadores } from "./tipos.ts";

const guia = (extra: Partial<GuiaDeExame> = {}): GuiaDeExame => ({
  personId: "c1",
  personName: "Ana Teste",
  company: { name: "Comercial tudinupao LTDA", cnpj: "08351168000153", authorizer: "", authorizerPhone: "" },
  snapshot: { birthDate: "", cpf: "", rg: "", sector: "", jobName: "", admissionDate: "" },
  change: { sector: "", jobName: "", cbo: "" },
  whatsapp: "",
  type: "PERIÓDICO",
  complementary: "",
  complementaryList: [],
  unit: "CENTRO",
  date: "2026-12-15",
  time: "09:30",
  scheduleStatus: "Agendado",
  referrer: { name: "", date: "" },
  ...extra,
});
const PRESTADOR = {
  id: "pr1",
  name: "AcessaMed+ Trabalho",
  active: true,
  hours: "Das 7h às 19h.",
  addresses: [
    { id: "en1", label: "Centro", street: "Av. Getúlio Vargas, 209", city: "Juiz de Fora — MG", legacyKey: "CENTRO" },
    { id: "en2", label: "Benfica", street: "R. Martins Barbosa, 175", city: "Juiz de Fora — MG", active: false },
  ],
};
const PR: Prestadores = {
  list: () => [PRESTADOR],
  byId: (id) => (id === "pr1" ? PRESTADOR : null),
  resolve(chave) {
    if (chave.includes("|")) {
      const [p, a] = chave.split("|");
      const e = p === "pr1" ? PRESTADOR.addresses.find((x) => x.id === a) : undefined;
      return e ? { provider: PRESTADOR, address: e } : null;
    }
    const e = PRESTADOR.addresses.find((x) => x.legacyKey === chave);
    return e ? { provider: PRESTADOR, address: e } : null;
  },
};

describe("exames: máscaras", () => {
  it("CNPJ com pontos, barra e traço, e o dígito conferido", () => {
    expect(R.mascaraCnpj("08351168000153")).toBe("08.351.168/0001-53");
    expect(R.mascaraCnpj("0835")).toBe("08.35");
    expect(R.cnpjValido("08.351.168/0001-53")).toBe(true);
    expect(R.cnpjValido("08.351.168/0001-54")).toBe(false);
    expect(R.cnpjValido("11111111111111")).toBe(false);
  });
  it("hora HH:MM", () => {
    expect(R.mascaraHora("0930")).toBe("09:30");
    expect(R.horaValida("09:30")).toBe(true);
    expect(R.horaValida("24:00")).toBe(false);
    expect(R.horaValida("9:30")).toBe(false);
  });
  it("mudança de função aparece como riscos ocupacionais", () => {
    expect(R.rotuloDoTipo("MUDANÇA DE FUNÇÃO")).toBe("MUDANÇA DE RISCOS OCUPACIONAIS");
    expect(R.tipoBonito("PERIÓDICO")).toBe("Periódico");
  });
});

describe("exames: prestador e endereço", () => {
  it("a chave antiga (CENTRO) acha o endereço e vira a chave nova", () => {
    const opcoes = R.opcoesDeEndereco(PR, "pr1", "CENTRO");
    expect(opcoes.map((o) => o.valor)).toEqual(["", "pr1|en1"]);
    expect(R.enderecoEscolhido(PR, opcoes, "CENTRO")).toBe("pr1|en1");
    expect(R.unidadeDe(PR, "CENTRO")?.clinic.name).toBe("AcessaMed+ Trabalho");
  });
  it("endereço inativo só aparece se for o do exame editado", () => {
    expect(R.opcoesDeEndereco(PR, "pr1", "").map((o) => o.valor)).toEqual(["", "pr1|en1"]);
    expect(R.opcoesDeEndereco(PR, "pr1", "pr1|en2").map((o) => o.valor)).toEqual(["", "pr1|en1", "pr1|en2"]);
    expect(R.opcoesDeEndereco(PR, "", "")[0]!.texto).toBe("Escolha o prestador primeiro");
  });
});

describe("exames: mensagem do agendamento", () => {
  const u = R.unidadeDe(PR, "CENTRO");
  it("sem unidade, dia ou hora válida não há mensagem", () => {
    expect(R.mensagem(guia({ time: "9" }), u, "Ana", "")).toBeNull();
    expect(R.mensagem(guia({ unit: "" }), null, "Ana", "")).toBeNull();
  });
  it("periódico: tipo, data, clínica e mapa, sem CPF", () => {
    const m = R.mensagem(guia(), u, "Ana", "(32) 98888-0000")!;
    expect(m).toContain("Tipo de exame: Periódico");
    expect(m).toContain("Data: 15/12/2026");
    expect(m).toContain("https://www.google.com/maps/search/?api=1&query=");
    expect(m).toContain("envie o ASO para o WhatsApp da Gestão de Pessoas: (32) 98888-0000.");
  });
  it("demissional: nome e empresa", () => {
    const m = R.mensagem(guia({ type: "DEMISSIONAL" }), u, "Ana", "")!;
    expect(m.startsWith("Olá, Ana!\n\nSeu Exame Demissional foi agendado.")).toBe(true);
    expect(m).toContain("Empresa: Comercial tudinupao LTDA");
  });
  it("o preparo de cada exame vai antes do pedido para comparecer, nas duas mensagens", () => {
    const preparos = [
      { exame: "Glicemia", preparo: "Preparo fictício A" },
      { exame: "Audiometria", preparo: "Preparo fictício B" },
    ];
    for (const type of ["PERIÓDICO", "DEMISSIONAL"])
      expect(R.mensagem(guia({ type }), u, "Ana", "", preparos)).toContain(
        "\n\nPreparo para o exame:\nGlicemia: Preparo fictício A\nAudiometria: Preparo fictício B\n\nPor favor, compareça",
      );
    expect(R.mensagem(guia(), u, "Ana", "")).not.toContain("Preparo");
  });
});

describe("exames: guia e resultado, cada exame na sua tela", () => {
  const x = (id: string, scheduleStatus: string, result: string, createdAt = "") => ({
    id,
    personId: "c1",
    scheduleStatus,
    result,
    createdAt,
  });
  it("sem resultado fica nas duas; com resultado, só no Resultado; cancelado, só na guia", () => {
    const em = (a: string, r: string) => [R.naGuia(x("1", a, r)), R.noResultado(x("1", a, r))];
    expect(em("Agendado", R.AGUARDANDO)).toEqual([true, true]);
    expect(em("Realizado", "APTO")).toEqual([false, true]);
    expect(em("Cancelado", R.AGUARDANDO)).toEqual([true, false]);
  });
  it("o exame da pessoa é o que espera resultado; sem ele, o último lançado", () => {
    const antigo = x("1", "Agendado", R.AGUARDANDO, "2026-01-01");
    const feito = x("2", "Realizado", "APTO", "2026-02-01");
    const novo = x("3", "Realizado", "NÃO APTO", "2026-03-01");
    expect(R.exameDaPessoa([feito, antigo, novo], "c1")?.id).toBe("1");
    expect(R.exameDaPessoa([feito, novo], "c1")?.id).toBe("3");
    expect(R.exameDaPessoa([feito], "c2")).toBeUndefined();
  });
  it("aviso das clínicas: calado quando é a escolhida; diz quando é outra ou mais de uma", () => {
    const uma = [{ prestadorId: "pr1", exames: ["Audiometria"] }];
    expect(R.avisoDasClinicas(PR, [], "pr1")).toBe("");
    expect(R.avisoDasClinicas(PR, uma, "pr1")).toBe("");
    expect(R.avisoDasClinicas(PR, uma, "outra")).toContain("Audiometria em AcessaMed+ Trabalho.");
    expect(R.avisoDasClinicas(PR, [...uma, { prestadorId: "x", exames: ["Glicemia"] }], "pr1")).toContain(
      "Glicemia em clínica não encontrada",
    );
  });
});

describe("exames: conferência da guia", () => {
  const base = {
    cnpj: "",
    telefoneAutorizador: "",
    whatsapp: "",
    cpf: "",
    datas: [] as [boolean, boolean, string, number][],
    hora: "",
    cnpjOk: R.cnpjValido,
    telefoneOk: () => true,
    cpfOk: () => true,
    simplesOk: true,
    apto: false,
    proprioApto: false,
  };
  const candidato = { name: "Ana", status: "CANDIDATO", simple: { status: "ok" } };
  it("pessoa, tipo e unidade são obrigatórios", () => {
    expect(R.errosDaGuia(guia({ type: "", unit: "" }), undefined, base)).toBe(
      "Selecione o colaborador. Selecione o tipo de exame clínico. Selecione o prestador e o endereço de atendimento.",
    );
  });
  it("agendado pede dia e hora; data inválida avisa pelo nome", () => {
    const e = R.errosDaGuia(guia({ date: "" }), candidato, {
      ...base,
      datas: [[true, false, "Dia do agendamento", R.ETAPA.clinica]],
    });
    expect(e).toBe("Dia do agendamento inválida (DD/MM/AAAA). Para marcar como Agendado, informe dia e hora.");
  });
  it("cada erro diz a etapa do campo: o Avançar trava só na etapa de agora e o Salvar volta à primeira com erro", () => {
    const erros = R.errosPorEtapa(guia({ type: "", unit: "" }), candidato, {
      ...base,
      cnpj: "11.111.111/1111-11",
      datas: [[true, false, "Data de encaminhamento", R.ETAPA.responsavel]],
    });
    expect(erros.map((x) => x.etapa)).toEqual([R.ETAPA.pessoa, R.ETAPA.clinica, R.ETAPA.empresa, R.ETAPA.responsavel]);
    expect(R.primeiraEtapaComErro(erros)).toBe(R.ETAPA.pessoa);
    expect(R.errosDaEtapa(erros, R.ETAPA.empresa)).toBe("CNPJ inválido.");
    expect(R.errosDaEtapa(erros, R.ETAPA.revisao)).toBe("");
    expect(R.primeiraEtapaComErro([])).toBe(-1);
    expect(R.ETAPAS).toHaveLength(5);
  });
  it("admissional: só candidato, com o Cadastro Simples OK e sem outro APTO", () => {
    const adm = guia({ type: "ADMISSIONAL" });
    expect(R.errosDaGuia(adm, { ...candidato, status: "ATIVO" }, base)).toContain("é para candidatos em admissão");
    expect(R.errosDaGuia(adm, { ...candidato, simple: {} }, base)).toBe("O Cadastro Simples de Ana ainda não está OK.");
    expect(R.errosDaGuia(adm, candidato, { ...base, apto: true })).toBe("Ana já possui exame admissional APTO.");
    expect(R.errosDaGuia(adm, candidato, { ...base, apto: true, proprioApto: true })).toBe("");
  });
});

describe("exames: relatório e exames por cargo", () => {
  const x = (id: string, scheduleStatus: string, date: string, result = "Aguardando resultado") => ({
    id,
    scheduleStatus,
    date,
    result,
  });
  const todos = [
    x("a", "Pendente", ""),
    x("b", "Agendado", "2026-12-20"),
    x("c", "Agendado", "2026-12-09"),
    x("d", "Realizado", "2026-12-01", "APTO"),
    x("e", "Cancelado", ""),
  ];
  it("pendentes, próximos (do mais perto) e realizados; cancelado fica de fora", () => {
    expect(R.exames("pend", todos, "2026-12-08", null).map((e) => e.id)).toEqual(["a"]);
    expect(R.exames("next", todos, "2026-12-08", null).map((e) => e.id)).toEqual(["c", "b"]);
    expect(R.exames("done", todos, "2026-12-08", null).map((e) => e.id)).toEqual(["d"]);
  });
  it("periodicidade: vazio ou 1 a 60 meses", () => {
    expect(R.lerPeriodicidade(" ")).toEqual({ n: null });
    expect(R.lerPeriodicidade("12")).toEqual({ n: 12 });
    expect(R.lerPeriodicidade("61")).toHaveProperty("erro");
    expect(R.meses(1)).toBe("1 mês");
    expect(R.meses(null)).toBe("Sem periódico definido");
  });
});
