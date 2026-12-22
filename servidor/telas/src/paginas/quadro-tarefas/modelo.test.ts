import { describe, expect, it } from "vitest";
import {
  alternarManualTela,
  concluido,
  criarGrupo,
  criarMenu,
  criarMenus,
  criarTela,
  faseAtual,
  fmt,
  itensDaFase,
  passosDeMenu,
  pct,
  podeManual,
  rodarVerificacao,
  somaDias,
  telasAtrasadas,
  vencida,
} from "./modelo";

// Regras do protótipo do Quadro de Tarefas (frente 2, entrega 25): as mesmas do dist/prototipo-quadro/quadro.js.
const HOJE = "2026-12-22";
const menu = (id: string) => {
  const m = criarMenus(HOJE).find((x) => x.id === id);
  if (!m) throw new Error(id);
  return m;
};

describe("Quadro de Tarefas (protótipo)", () => {
  it("o quadro de exemplo: menus do sistema, avanço e as reprovações de exemplo", () => {
    const menus = criarMenus(HOJE);
    expect(menus.filter((m) => !m.segundo).map((m) => m.cod)).toEqual(["VND", "CNT", "DES", "MER", "RET", "RES"]);
    expect(menus.filter((m) => m.segundo).map((m) => m.cod)).toEqual(["VG", "AG", "EN", "AV", "CF"]);
    const vnd = menus[0];
    if (!vnd) throw new Error("vnd");
    // VND › Criar / Lançar: 3 fases feitas; a 4ª da primeira tela foi reprovada no item 5 (rota sem permissão).
    const t = vnd.grupos[0]?.telas[0];
    expect(t?.passos.slice(0, 3).every(concluido)).toBe(true);
    expect(t?.passos[3]?.auto).toBe("falha");
    expect(t?.passos[3]?.obs[0]?.t).toBe("Rota sem permissão");
    // Prazos contados a partir de hoje: o grupo de -6 dias está vencido e as telas dele atrasadas.
    expect(vnd.grupos[0]?.prazo).toBe(somaDias(HOJE, -6));
    expect(vencida(vnd.grupos[0]!, HOJE)).toBe(true);
    expect(telasAtrasadas([vnd.grupos[0]!], HOJE)).toBe(3);
  });

  it("o item 7 (nenhum .js restante) só vale na fase 2", () => {
    expect(itensDaFase(0).map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(itensDaFase(1).map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("check duplo: o manual só com a máquina verde e a fase anterior concluída; desmarcar leva as seguintes", () => {
    const t = menu("ret").grupos[0]!.telas[0]!;
    expect(podeManual(t, 0)).toBe(false);
    rodarVerificacao(t, 0, [], HOJE);
    expect(podeManual(t, 0)).toBe(true);
    alternarManualTela(t, 0);
    expect(concluido(t.passos[0]!)).toBe(true);
    rodarVerificacao(t, 1, [], HOJE);
    alternarManualTela(t, 1);
    expect(faseAtual(t)).toBe(2);
    // Reprovar a fase 1 desmarca o manual dela e das seguintes; a observação fica aberta e some quando passar.
    rodarVerificacao(t, 0, [3], HOJE);
    expect(t.passos[0]!.manual || t.passos[1]!.manual).toBe(false);
    expect(t.passos[0]!.obs).toEqual([{ t: "Teste falhando", s: "média", st: "aberta", data: HOJE, item: 3 }]);
    rodarVerificacao(t, 0, [], HOJE);
    expect(t.passos[0]!.obs[0]!.st).toBe("resolvida");
    // Desmarcar o manual da fase 1 desmarca as seguintes.
    alternarManualTela(t, 0);
    alternarManualTela(t, 0);
    expect(t.passos[0]!.manual).toBe(false);
  });

  it("percentual: um passo só conta com os dois checks", () => {
    const m = menu("ret");
    const total = passosDeMenu(m).length;
    expect(pct(passosDeMenu(m))).toBe(0);
    const t = m.grupos[0]!.telas[0]!;
    rodarVerificacao(t, 0, [], HOJE);
    expect(pct(passosDeMenu(m))).toBe(0);
    alternarManualTela(t, 0);
    expect(pct(passosDeMenu(m))).toBe(Math.round((1 / total) * 100));
  });

  it("o sistema cria tela, grupo e menu: herdam o responsável e não repetem o nome", () => {
    const menus = criarMenus(HOJE);
    const mer = menus.find((m) => m.id === "mer")!;
    const g = criarGrupo(mer, "Conciliação");
    expect(typeof g === "string" ? g : g.resp).toBe("Zé");
    expect(criarGrupo(mer, "conciliação")).toBe("Já existe um grupo com esse nome neste menu.");
    const grupo = mer.grupos[0]!;
    const t = criarTela(grupo, "  MER - Nova  ");
    expect(typeof t === "string" ? t : [t.nome, t.resp, t.passos.length]).toEqual(["MER - Nova", "Zé", 6]);
    expect(criarTela(grupo, "")).toBe("Informe o nome da tela.");
    const m = criarMenu(menus, "Estoque · Inventário", "Marcos");
    expect(typeof m === "string" ? m : [m.cod, m.resp, m.segundo]).toEqual(["EST", "Marcos", false]);
    expect(criarMenu(menus, "estoque · inventário", "Zé")).toBe("Já existe um menu com esse nome.");
  });

  it("datas na tela em DD/MM/AA", () => {
    expect(fmt("2026-12-05")).toBe("05/12/26");
    expect(fmt(null)).toBe("");
    expect(somaDias("2026-12-30", 3)).toBe("2027-01-02");
  });
});
