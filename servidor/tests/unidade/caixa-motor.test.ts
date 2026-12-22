import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { criarMotor } from "../../shared/src/caixa/motor.ts";
// @ts-expect-error o roteiro é JavaScript (o mesmo arquivo roda no motor antigo, em caixa-motor-gerar-antigo.mjs)
import { roteiro } from "./caixa-motor-roteiro.mjs";
// @ts-expect-error idem
import { PDVS, relogio, SESSAO } from "./caixa-motor-relogio.mjs";

// Caixa — prova de que o motor em TypeScript (shared/src/caixa/motor.ts) faz o MESMO que o antigo (dist/caixa/modulo.js, dados.js e
// inicio-vendas.js, apagados na migração de 22/12/2026): o roteiro (abrir o caixa, sangria, saídas e correções, recebimentos,
// transferências, conferências e recusas, ajuste de saldo, todas as recusas do fechamento, fechar com quebra, aceitar a quebra, recomeçar)
// devolve o mesmo em cada passo e deixa o estado igual, inclusive as horas lidas na mesma ordem. O que o antigo devolveu está em
// caixa-motor-antigo.json, gerado por caixa-motor-gerar-antigo.mjs a partir do commit f8df18c6.

type Passo = { nome: string; valor: unknown };

describe("motor do Caixa: igual ao JavaScript antigo", () => {
  const antigo = JSON.parse(
    readFileSync(new URL("./caixa-motor-antigo.json", import.meta.url), "utf8"),
  ) as Passo[];
  const r = relogio();
  let papel = "administrador";
  const motor = criarMotor({
    pdvs: () => PDVS,
    hora: r.hora,
    hoje: r.hoje,
    agoraMs: r.agoraMs,
    usuarioSessao: () => ({
      id: SESSAO.usuarioId,
      colaboradorId: SESSAO.colaboradorId,
      nome: SESSAO.nome,
    }),
    usuarioLogado: () => SESSAO.nome,
    ehAdministrador: () => papel === "administrador",
  });
  const novo = roteiro(motor, (p: string) => {
    papel = p;
  }) as Passo[];

  it("o mesmo roteiro, os mesmos passos", () => {
    expect(novo.map((p) => p.nome)).toEqual(antigo.map((p) => p.nome));
    expect(r.chamadas()).toBe(20);
  });
  for (const [i, passo] of antigo.entries())
    it(passo.nome, () => {
      expect(novo[i]!.valor).toEqual(passo.valor);
    });
});
