import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Aba, Pendentes } from "./sincronizacao.ts";

// O porteiro e a entrada: o que está no aparelho não se perde. Dados fictícios.
class Armazem {
  dados = new Map<string, string>();
  cheio: string | null = null;
  getItem(chave: string) {
    return this.dados.get(chave) ?? null;
  }
  setItem(chave: string, valor: string) {
    if (chave === this.cheio) throw new Error("cota cheia");
    this.dados.set(chave, String(valor));
  }
  removeItem(chave: string) {
    this.dados.delete(chave);
  }
}

type Pedido = {
  caminho: string;
  metodo: string;
  corpo: {
    itens?: { chave: string; valor: string | null; versaoBase: number }[];
  };
};
let pedidos: Pedido[];
let responder: (p: Pedido) => { status?: number; json: unknown };
let aparelho: Armazem;
let aba: Armazem;
let destino: string[];

const A = "cicluz-a-v1";
const B = "cicluz-b-v1";
const lido = <T>(onde: Armazem, chave: string) => JSON.parse(onde.getItem(chave) ?? "null") as T;
const fila = () => lido<Pendentes | null>(aparelho, "cicluz-sync-pendentes")?.itens ?? {};
const lotes = () => pedidos.filter((p) => p.metodo === "PUT").map((p) => p.corpo.itens!);

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  // O porteiro troca o setItem do protótipo: cada teste começa com um protótipo novo.
  class ArmazemDoTeste extends Armazem {}
  for (const metodo of ["setItem", "removeItem"] as const)
    ArmazemDoTeste.prototype[metodo] = Armazem.prototype[metodo] as never;
  aparelho = new ArmazemDoTeste();
  aba = new ArmazemDoTeste();
  pedidos = [];
  destino = [];
  responder = (p) => ({
    json: {
      data: {
        documentos: (p.corpo.itens ?? []).map((i) => ({
          chave: i.chave,
          valor: i.valor,
          versao: i.versaoBase + 1,
        })),
      },
    },
  });
  const elemento = () => ({
    dataset: {},
    setAttribute() {},
    append() {},
    addEventListener() {},
    replaceChildren(p?: { textContent: string }) {
      if (p) avisos.push(p.textContent);
    },
  });
  vi.stubGlobal("Storage", ArmazemDoTeste);
  vi.stubGlobal("localStorage", aparelho);
  vi.stubGlobal("sessionStorage", aba);
  vi.stubGlobal("window", {
    stop: () => destino.push("parou"),
    addEventListener() {},
  });
  vi.stubGlobal("location", {
    origin: "https://site.exemplo",
    pathname: "/index.html",
    search: "",
    hash: "#/agenda",
    replace: (url: string) => destino.push(url),
  });
  vi.stubGlobal("document", {
    hidden: false,
    readyState: "complete",
    body: { append() {} },
    createElement: elemento,
    addEventListener() {},
    dispatchEvent() {},
  });
  vi.stubGlobal("fetch", async (url: string, o: { method: string; body?: string }) => {
    const pedido = {
      caminho: url,
      metodo: o.method,
      corpo: JSON.parse(o.body ?? "{}") as Pedido["corpo"],
    };
    pedidos.push(pedido);
    const { status = 200, json } = responder(pedido);
    return {
      ok: status < 400,
      status,
      text: async () => JSON.stringify(json),
    };
  });
  avisos = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
let avisos: string[];

async function abrir(mais: Partial<Aba> = {}) {
  const perfil = {
    usuarioId: "u1",
    nome: "Pessoa Teste",
    empresa: { id: "e1", nome: "Empresa Teste" },
  };
  aba.dados.set(
    "cicluz-sync-aba",
    JSON.stringify({
      id: "aba-1",
      perfil,
      chaves: [A, B],
      versoes: { [A]: 3 },
      ...mais,
    }),
  );
  const { ligarPorteiro } = await import("./porteiro.ts");
  return ligarPorteiro();
}
const passar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("porteiro das telas", () => {
  it("aba sem dados preparados para a página e vai para a entrada, guardando a volta", async () => {
    const { ligarPorteiro } = await import("./porteiro.ts");
    expect(ligarPorteiro()).toBe(false);
    expect(destino).toEqual(["parou", "entrar.html?voltar=" + encodeURIComponent("/index.html#/agenda")]);
  });

  it("gravação de dado de negócio sobe num lote só, com a versão base da aba; o resto não sobe", async () => {
    expect(await abrir()).toBe(true);
    localStorage.setItem(A, "a1");
    localStorage.setItem(B, "b1");
    localStorage.setItem("cicluz-tema", "sombra");
    expect(Object.keys(fila())).toEqual([A, B]);
    await passar(800);
    expect(lotes()).toEqual([
      [
        { chave: A, valor: "a1", versaoBase: 3 },
        { chave: B, valor: "b1", versaoBase: 0 },
      ],
    ]);
    expect(fila()).toEqual({});
    expect(lido<Aba>(aba, "cicluz-sync-aba").versoes).toEqual({
      [A]: 4,
      [B]: 1,
    });
  });

  it("editada de novo enquanto o lote viajava: continua na fila, a partir da versão nova", async () => {
    await abrir();
    localStorage.setItem(A, "a1");
    const normal = responder;
    responder = (p) => {
      responder = normal;
      localStorage.setItem(A, "a2");
      return normal(p);
    };
    await passar(800);
    expect(fila()[A]?.versaoBase).toBe(4);
    await passar(800);
    expect(lotes()[1]).toEqual([{ chave: A, valor: "a2", versaoBase: 4 }]);
    expect(fila()).toEqual({});
  });

  it("outro aparelho gravou antes (409): sai da fila, avisa e para de enviar", async () => {
    await abrir();
    responder = () => ({
      status: 409,
      json: { code: "DOCUMENT_VERSION_CONFLICT", title: "conflito" },
    });
    localStorage.setItem(A, "a1");
    await passar(800);
    expect(fila()).toEqual({});
    expect(avisos.at(-1)).toContain("Outro aparelho salvou antes de você");
    localStorage.setItem(A, "a2");
    await passar(70000);
    expect(lotes()).toHaveLength(1);
  });

  it("sem conexão: a alteração fica na fila e é enviada quando volta", async () => {
    await abrir();
    const normal = responder;
    responder = () => ({ status: 503, json: {} });
    localStorage.setItem(A, "a1");
    await passar(800);
    expect(Object.keys(fila())).toEqual([A]);
    expect(avisos.at(-1)).toContain("Sem conexão com o servidor");
    responder = normal;
    await passar(5000);
    expect(fila()).toEqual({});
    expect(lotes()).toHaveLength(2);
  });

  it("sessão vencida (401): guarda no aparelho e não insiste", async () => {
    await abrir();
    responder = () => ({ status: 401, json: { title: "sessão" } });
    localStorage.setItem(A, "a1");
    await passar(70000);
    expect(Object.keys(fila())).toEqual([A]);
    expect(lotes()).toHaveLength(1);
    expect(avisos.at(-1)).toContain("Sua sessão terminou");
  });

  it("chave recusada por permissão sai da fila; as permitidas do mesmo lote são reenviadas", async () => {
    await abrir();
    const normal = responder;
    responder = (p) =>
      p.corpo.itens?.some((i) => i.chave === B)
        ? {
            status: 403,
            json: {
              code: "DOCUMENT_FORBIDDEN",
              title: "não pode",
              details: { chaves: [B] },
            },
          }
        : normal(p);
    localStorage.setItem(A, "a1");
    localStorage.setItem(B, "b1");
    await passar(1200);
    expect(lotes()[1]).toEqual([{ chave: A, valor: "a1", versaoBase: 3 }]);
    expect(fila()).toEqual({});
    expect(aparelho.getItem(B)).toBe("b1");
  });

  it("administrador nunca é conta de posto", async () => {
    const { postoDaConta } = await import("./porteiro.ts");
    const perfil = {
      usuarioId: "u",
      nome: "n",
      empresa: { id: "e", nome: "e" },
      posto: { pdv: 1, turno: "M" },
    };
    expect(postoDaConta(perfil)).toEqual({ pdv: 1, turno: "M" });
    expect(postoDaConta({ ...perfil, papel: "administrador" })).toBeNull();
    expect(postoDaConta({ ...perfil, posto: { pdv: 1 } })).toBeNull();
  });
});

describe("caminho de volta da entrada", () => {
  it.each([
    ["/index.html#/agenda", "/index.html#/agenda"],
    ["/novo/producao?x=1", "/novo/producao?x=1"],
    ["https://outro.exemplo/x", "index.html"],
    ["/\\outro.exemplo", "index.html"],
    ["//outro.exemplo", "index.html"],
    ["javascript:alert(1)", "index.html"],
    [null, "index.html"],
  ])("%s → %s", async (valor, esperado) => {
    const { caminhoSeguro } = await import("./sincronizacao.ts");
    expect(caminhoSeguro(valor)).toBe(esperado);
  });
});

describe("preparo dos dados do aparelho na entrada", () => {
  const chaves = {
    sincronizadas: [A, B],
    adotadas: [B],
    somenteLeitura: [] as string[],
    bloqueadas: ["cicluz-salario"],
  };
  const doServidor = new Map([[A, { chave: A, valor: "do servidor", versao: 2 }]]);

  it("troca pelo que veio do servidor, adota a chave nova da mesma empresa e tira a bloqueada", async () => {
    const { trocarDadosDoAparelho } = await import("../entrada/fila.ts");
    aparelho.dados = new Map([
      [A, "antigo"],
      [B, "só aqui"],
      ["cicluz-salario", "x"],
    ]);
    expect(trocarDadosDoAparelho(chaves, doServidor, true)).toEqual([B]);
    expect([...aparelho.dados]).toEqual([
      [A, "do servidor"],
      [B, "só aqui"],
    ]);
  });

  it("aparelho de outra empresa não adota: o que o servidor não tem sai", async () => {
    const { trocarDadosDoAparelho } = await import("../entrada/fila.ts");
    aparelho.dados = new Map([[B, "de outra empresa"]]);
    expect(trocarDadosDoAparelho(chaves, doServidor, false)).toEqual([]);
    expect(aparelho.getItem(B)).toBeNull();
  });

  it("aparelho sem espaço: volta tudo como estava", async () => {
    const { trocarDadosDoAparelho } = await import("../entrada/fila.ts");
    aparelho.dados = new Map([[A, "antigo"]]);
    aparelho.cheio = B;
    const dois = new Map([...doServidor, [B, { chave: B, valor: "grande", versao: 1 }]]);
    expect(trocarDadosDoAparelho(chaves, dois, true)).toBeNull();
    expect([...aparelho.dados]).toEqual([[A, "antigo"]]);
  });

  it("a fila só leva o que a pessoa pode gravar; o recusado sai e o resto é reenviado uma vez", async () => {
    const { basesGravaveis, enviarFila } = await import("../entrada/fila.ts");
    const item = { versaoBase: 1, aba: "x" };
    const pend = { itens: { [A]: item, [B]: item, "cicluz-fora": item } };
    expect(basesGravaveis(pend, { ...chaves, somenteLeitura: [B] })).toEqual({
      [A]: 1,
    });
    const normal = responder;
    responder = (p) =>
      p.corpo.itens!.length > 1
        ? {
            status: 403,
            json: { code: "DOCUMENT_FORBIDDEN", details: { chaves: [B] } },
          }
        : normal(p);
    await enviarFila({ [A]: 1, [B]: 1 });
    expect(lotes().map((l) => l.map((i) => i.chave))).toEqual([[A, B], [A]]);
    responder = () => ({ status: 503, json: {} });
    await expect(enviarFila({ [A]: 1 })).rejects.toThrow();
  });
});
