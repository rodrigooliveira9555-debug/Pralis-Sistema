import { afterEach, describe, expect, it, vi } from "vitest";
import { MapaLoja as M, Whatsapp as W } from "@cicluz/shared";
import { env } from "../../api/src/env.ts";
import { enviarMidia, enviarTexto, FalhaEvolution } from "../../api/src/whatsapp/evolution.cliente.ts";
import { canalDaEmpresa, configEvolution, faltaParaLigar, type ConfigEvolution } from "../../api/src/whatsapp/whatsapp.config.ts";
import { segredoConfere } from "../../api/src/whatsapp/whatsapp.webhook.ts";
import { limiteDoTexto } from "../../api/src/whatsapp/whatsapp.retencao.ts";
import { conviteRespondido } from "../../api/src/dp/mapa-loja-convites.service.ts";

// WhatsApp pela Evolution (TESTE, 10/12/2026): regras puras, leitura do webhook, cliente HTTP com fetch falso e a configuração.
// Números fictícios (11 9xxxx-0000).

const EMPRESA = "33333333-3333-4333-8333-333333333333";
const SEGREDO = "segredo-do-webhook-de-teste-".padEnd(40, "s");

afterEach(() => {
  env.EVOLUTION_LIGADO = "0";
  env.EVOLUTION_URL = "";
  env.EVOLUTION_API_KEY = "";
  env.EVOLUTION_INSTANCIA = "";
  env.EVOLUTION_EMPRESA_ID = "";
  env.EVOLUTION_WEBHOOK_SEGREDO = "";
  env.EVOLUTION_NUMEROS_TESTE = "";
});

function ligar() {
  env.EVOLUTION_LIGADO = "1";
  env.EVOLUTION_URL = "https://evolution.exemplo.test";
  env.EVOLUTION_API_KEY = "apikey-de-teste";
  env.EVOLUTION_INSTANCIA = "chip-teste";
  env.EVOLUTION_EMPRESA_ID = EMPRESA;
  env.EVOLUTION_WEBHOOK_SEGREDO = SEGREDO;
  env.EVOLUTION_NUMEROS_TESTE = "(11) 99999-0001, 11999990002";
}

describe("WhatsApp - número e lista de teste", () => {
  it("Deve_NormalizarONumeroDoCadastroEDoWhatsapp", () => {
    expect(W.numeroInternacional("(11) 99999-0001")).toBe("5511999990001");
    expect(W.numeroInternacional("5511999990001")).toBe("5511999990001");
    expect(W.numeroInternacional("1133330000")).toBe("551133330000");
    expect(W.numeroInternacional("999")).toBeNull();
    expect(W.numeroInternacional(null)).toBeNull();
  });

  it("Deve_ReconhecerOMesmoCelularComESemONove", () => {
    expect(W.chaveDoNumero("11999990001")).toBe(W.chaveDoNumero("551199990001"));
    expect(W.chaveDoNumero("551199990001")).toBe("5511999990001");
  });

  it("Deve_CompararONumeroInteiro_NaoSoDddEOitoDigitos", () => {
    // Fixo (3xxx) e celular (9 3xxx) com os mesmos 8 últimos dígitos são números diferentes.
    expect(W.chaveDoNumero("1133330000")).toBe("551133330000");
    expect(W.chaveDoNumero("11933330000")).toBe("5511933330000");
    expect(W.chaveDoNumero("1133330000")).not.toBe(W.chaveDoNumero("11933330000"));
    // Outro DDD com o mesmo final também não casa.
    expect(W.chaveDoNumero("21999990001")).not.toBe(W.chaveDoNumero("11999990001"));
    expect(W.naLista(W.listaDeTeste("11933330000"), "1133330000")).toBe(false);
  });

  it("Deve_SoAceitarNumeroDaListaDeTeste", () => {
    const lista = W.listaDeTeste("(11) 99999-0001; 11999990002, lixo");
    expect(lista.size).toBe(2);
    expect(W.naLista(lista, "5511999990001")).toBe(true);
    expect(W.naLista(lista, "11999990003")).toBe(false);
    expect(W.naLista(new Set(), "11999990001")).toBe(false);
  });

  it("Deve_RecusarTextoComCaraDeCpf", () => {
    expect(W.temCpf("CPF 123.456.789-09")).toBe(true);
    expect(W.temCpf("12345678909")).toBe(true);
    expect(W.temCpf("Você pode vir trabalhar hoje, das 06:00 às 14:00?")).toBe(false);
    expect(W.temCpf("Olá! Recebemos seu aviso de ausência para o dia 10/12.")).toBe(false);
  });

  it("Deve_MontarOLinkWaMeDeReserva", () => {
    expect(W.linkWaMe("11999990001", "Oi")).toBe("https://wa.me/5511999990001?text=Oi");
    expect(W.linkWaMe("", "Oi")).toBeNull();
    expect(M.linkWhatsapp("11999990001", "a b")).toBe("https://wa.me/5511999990001?text=a%20b");
  });
});

describe("WhatsApp - resposta ao convite", () => {
  it.each([
    ["SIM", "aceito"],
    ["sim!", "aceito"],
    [" Sim ", "aceito"],
    ["1", "aceito"],
    ["Não", "recusado"],
    ["nao", "recusado"],
    ["2", "recusado"],
    ["sim, mas só à tarde", null],
    ["", null],
    [null, null]
  ] as const)("Deve_Ler_%s", (texto, esperado) => {
    expect(W.respostaDoConvite(texto)).toBe(esperado);
  });
});

describe("WhatsApp - hora que vale para o aviso", () => {
  it("Deve_UsarAHoraDoWhatsappESemElaADoServidor", () => {
    const servidor = new Date("2026-12-10T10:05:00Z");
    expect(W.horaQueVale(new Date("2026-12-10T09:00:00Z"), servidor)).toEqual(new Date("2026-12-10T09:00:00Z"));
    expect(W.horaQueVale(null, servidor)).toBe(servidor);
    // Relógio do aparelho no futuro: vale a chegada ao servidor.
    expect(W.horaQueVale(new Date("2026-12-10T11:00:00Z"), servidor)).toBe(servidor);
  });
});

describe("WhatsApp - leitura do webhook (messages.upsert)", () => {
  const corpo = (data: unknown, event = "messages.upsert") => W.webhookEvolutionSchema.parse({ event, instance: "chip-teste", data });

  it("Deve_LerTextoNumeroIdEHora", () => {
    const m = W.lerMensagemRecebida(
      corpo({
        key: { id: "ABC1", remoteJid: "5511999990001@s.whatsapp.net", fromMe: false },
        message: { conversation: "Sim" },
        messageTimestamp: 1796900000
      })
    );
    expect(m).toEqual({ provedorId: "ABC1", numero: "5511999990001", texto: "Sim", whatsappEm: new Date(1796900000 * 1000), respondeA: null });
  });

  it("Deve_LerTextoEstendidoEEventoEmMaiusculas", () => {
    const m = W.lerMensagemRecebida(
      corpo(
        { key: { id: "ABC2", remoteJid: "5511999990001@s.whatsapp.net" }, message: { extendedTextMessage: { text: "não vou hoje" } }, messageTimestamp: "1796900000" },
        "MESSAGES_UPSERT"
      )
    );
    expect(m?.texto).toBe("não vou hoje");
    expect(m?.whatsappEm).toEqual(new Date(1796900000 * 1000));
  });

  it("Deve_UsarONumeroAlternativoQuandoVemLid", () => {
    const m = W.lerMensagemRecebida(
      corpo({ key: { id: "ABC3", remoteJid: "12345@lid", remoteJidAlt: "5511999990001@s.whatsapp.net" }, message: { conversation: "1" } })
    );
    expect(m?.numero).toBe("5511999990001");
    expect(m?.whatsappEm).toBeNull();
  });

  it("Deve_IgnorarEnviadaPorNosGrupoLidSemNumeroEOutroEvento", () => {
    const de = (key: Record<string, unknown>) => ({ key: { id: "X", ...key }, message: { conversation: "sim" } });
    expect(W.lerMensagemRecebida(corpo(de({ remoteJid: "5511999990001@s.whatsapp.net", fromMe: true })))).toBeNull();
    expect(W.lerMensagemRecebida(corpo(de({ remoteJid: "1203630@g.us" })))).toBeNull();
    expect(W.lerMensagemRecebida(corpo(de({ remoteJid: "12345@lid" })))).toBeNull();
    expect(W.lerMensagemRecebida(corpo(de({ remoteJid: "5511999990001@s.whatsapp.net" }), "messages.update"))).toBeNull();
    expect(W.lerMensagemRecebida(corpo({ sem: "chave" }))).toBeNull();
  });

  it("Deve_LerAMensagemCitadaNaResposta", () => {
    const citando = (onde: "tipo" | "dado") =>
      W.lerMensagemRecebida(
        corpo({
          key: { id: "ABC4", remoteJid: "5511999990001@s.whatsapp.net" },
          message:
            onde === "tipo"
              ? { extendedTextMessage: { text: "sim", contextInfo: { stanzaId: "ENV-7", participant: "x" } } }
              : { conversation: "sim" },
          ...(onde === "dado" ? { contextInfo: { stanzaId: "ENV-8" } } : {})
        })
      );
    expect(citando("tipo")?.respondeA).toBe("ENV-7");
    expect(citando("dado")?.respondeA).toBe("ENV-8");
  });
});

describe("WhatsApp - qual convite o SIM/NÃO responde (P-87)", () => {
  const a = { id: "a", provedorId: "ENV-1" };
  const b = { id: "b", provedorId: "ENV-2" };
  it("Deve_UsarOConviteCitado", () => {
    expect(conviteRespondido([a, b], "ENV-2")).toEqual({ convite: b, ambiguo: false });
  });
  it("Deve_IgnorarRespostaQueCitaOutraMensagem", () => {
    expect(conviteRespondido([a], "OUTRA")).toEqual({ convite: null, ambiguo: false });
  });
  it("Deve_AceitarSemCitacaoSoComUmConviteEmAberto", () => {
    expect(conviteRespondido([a], null)).toEqual({ convite: a, ambiguo: false });
    expect(conviteRespondido([a, b], null)).toEqual({ convite: null, ambiguo: true });
    expect(conviteRespondido([], null)).toEqual({ convite: null, ambiguo: false });
  });
});

describe("WhatsApp - retenção do texto (LGPD, P-87)", () => {
  it("Deve_ApagarOTextoDepoisDe90Dias", () => {
    expect(W.DIAS_TEXTO_WHATSAPP).toBe(90);
    expect(limiteDoTexto(new Date("2026-12-11T12:00:00Z"))).toEqual(new Date("2026-09-12T12:00:00Z"));
  });
});

describe("WhatsApp - configuração", () => {
  it("Deve_FicarDesligadoPorPadrao", () => {
    expect(configEvolution()).toBeNull();
    expect(faltaParaLigar()).toEqual([]);
  });

  it("Deve_FicarDesligadoSemAListaDeTeste", () => {
    ligar();
    env.EVOLUTION_NUMEROS_TESTE = "";
    expect(configEvolution()).toBeNull();
    expect(faltaParaLigar()).toEqual(["EVOLUTION_NUMEROS_TESTE"]);
  });

  it("Deve_LigarSoParaAEmpresaDoChip", () => {
    ligar();
    expect(configEvolution()?.numerosTeste.size).toBe(2);
    expect(canalDaEmpresa(EMPRESA)).not.toBeNull();
    expect(canalDaEmpresa("44444444-4444-4444-8444-444444444444")).toBeNull();
  });

  it("Deve_ConferirOSegredoDoWebhook", () => {
    expect(segredoConfere("Bearer " + SEGREDO, SEGREDO)).toBe(true);
    expect(segredoConfere(SEGREDO, SEGREDO)).toBe(true);
    expect(segredoConfere("Bearer errado", SEGREDO)).toBe(false);
    expect(segredoConfere(undefined, SEGREDO)).toBe(false);
  });
});

describe("WhatsApp - cliente da Evolution", () => {
  const c: ConfigEvolution = {
    url: "https://evolution.exemplo.test",
    apiKey: "apikey-de-teste",
    instancia: "chip teste",
    empresaId: EMPRESA,
    segredo: SEGREDO,
    numerosTeste: new Set()
  };
  const resposta = (status: number, corpo: unknown) =>
    new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

  it("Deve_MandarTextoComApikeyNoCabecalhoEDevolverOId", async () => {
    const falso = vi.fn(async () => resposta(201, { key: { id: "MSG1", remoteJid: "5511999990001@s.whatsapp.net", fromMe: true } }));
    expect(await enviarTexto(c, "5511999990001", "Oi", falso)).toEqual({ id: "MSG1" });
    const [url, init] = falso.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://evolution.exemplo.test/message/sendText/chip%20teste");
    expect((init.headers as Record<string, string>)["apikey"]).toBe("apikey-de-teste");
    expect(JSON.parse(String(init.body))).toEqual({ number: "5511999990001", text: "Oi" });
  });

  it("Deve_MandarMidia", async () => {
    const falso = vi.fn(async () => resposta(201, { key: { id: "MSG2" } }));
    await enviarMidia(c, "5511999990001", { mediatype: "document", mimetype: "application/pdf", media: "https://x.test/a.pdf", fileName: "a.pdf" }, falso);
    const [url, init] = falso.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://evolution.exemplo.test/message/sendMedia/chip%20teste");
    expect(JSON.parse(String(init.body))).toMatchObject({ number: "5511999990001", mediatype: "document", fileName: "a.pdf" });
  });

  it.each([
    [401, { message: "Unauthorized" }, "apikey"],
    [404, {}, "Instância"],
    [500, {}, "500"],
    [201, { semKey: true }, "id da mensagem"]
  ])("Deve_VirarFalhaClaraQuandoResponde%s", async (status, corpo, trecho) => {
    const falso = vi.fn(async () => resposta(status, corpo));
    await expect(enviarTexto(c, "5511999990001", "Oi", falso)).rejects.toThrow(trecho);
  });

  it("Deve_VirarFalhaSemConexao", async () => {
    const falso = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(enviarTexto(c, "5511999990001", "Oi", falso)).rejects.toBeInstanceOf(FalhaEvolution);
  });
});

describe("Mapa da Loja - vagas do chamado de cobertura", () => {
  const linha = { vagas: 2, vagasReais: 1 } as M.LinhaMapa;
  it("Deve_AbrirSoAsVagasReaisComAPresencaSimulada", () => {
    expect(M.vagasDoChamado(linha, true)).toBe(1);
    expect(M.vagasDoChamado(linha, false)).toBe(2);
    expect(M.vagasDoChamado({ vagas: 0, vagasReais: 0 } as M.LinhaMapa, false)).toBe(1);
  });
});
