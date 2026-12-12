import { describe, expect, it } from "vitest";
import type { Pessoa } from "../../site/globais.ts";
import { blocosDaPasta, type DadosDaPasta } from "./pasta.ts";

// A pasta do colaborador no alto da ficha do DES - Cadastro Colaborador. Dados fictícios.

const base = (p: Partial<Pessoa> = {}, d: Partial<DadosDaPasta> = {}): DadosDaPasta => ({
  p: {
    id: "c1",
    name: "Ana Teste",
    status: "ATIVO",
    ...(p.status ? {} : { activatedAt: "2026-12-01T10:00:00Z" }),
    ...p,
  },
  etapa: undefined,
  periodo: null,
  documentos: { feitos: 3, aplicaveis: 12, revisao: 1 },
  exames: [],
  podeVerSaude: true,
  ocorrencias: [],
  avaliacoes: [],
  pecas: 0,
  contratos: 0,
  ...d,
});
const por = (b: ReturnType<typeof blocosDaPasta>) => Object.fromEntries(b.map((x) => [x.titulo, x]));

describe("pasta do colaborador", () => {
  it("ativo: admissão concluída, documentos em âmbar enquanto falta conferir, e cada bloco leva à sua seção", () => {
    const b = por(blocosDaPasta(base()));
    expect(b["Admissão"]!.texto).toBe("Ativado em 01/12/2026.");
    expect(b["Documentos"]!.valor).toBe("3/12");
    expect(b["Documentos"]!.alerta).toBe(true);
    expect(b["Documentos"]!.texto).toBe("3 de 12 conferidos · 1 aguardando conferência.");
    expect(b["Exames"]!.secao).toBe("Exames ocupacionais");
    expect(b["Período de teste"]).toBeUndefined();
    expect(b["Desligamento"]).toBeUndefined();
  });

  it("candidato: a etapa atual e o período que pede decisão", () => {
    const b = por(
      blocosDaPasta(
        base(
          {
            status: "CANDIDATO",
            trial: { start: "2026-11-01", end: "2026-11-30", days: 30, status: "Prazo encerrado", notes: "" },
          },
          {
            etapa: { key: "trial", label: "Período de Teste", state: "attention", text: "Prazo encerrado" },
            periodo: { texto: "Prazo encerrado em 30/11/2026", alerta: true },
          },
        ),
      ),
    );
    expect(b["Admissão"]!.texto).toBe("Período de Teste: Prazo encerrado");
    expect(b["Admissão"]!.alerta).toBe(true);
    expect(b["Período de teste"]!.valor).toBe("Decidir");
    expect(b["Período de teste"]!.secao).toBe("Etapas de admissão");
  });

  it("exames, ocorrências e avaliações contam sem os cancelados; o último exame NÃO APTO fica em âmbar", () => {
    const b = por(
      blocosDaPasta(
        base(
          {},
          {
            exames: [
              { id: "e2", type: "PERIÓDICO", scheduleStatus: "Realizado", date: "2026-12-05", result: "NÃO APTO" },
              { id: "e1", type: "ADMISSIONAL", scheduleStatus: "Cancelado", result: "PENDENTE" },
            ],
            ocorrencias: [
              { id: "o1", collaboratorId: "c1", date: "2026-11-10", type: "Advertência", status: "Registrada" },
              { id: "o2", collaboratorId: "c1", date: "2026-12-02", type: "Falta", status: "Registrada" },
              { id: "o3", collaboratorId: "c1", date: "2026-12-03", type: "Falta", status: "Cancelada" },
            ],
            avaliacoes: [{ createdAt: "2026-12-04T10:00:00Z", mode: "individual", pct: 87.5, bad: 1 }],
            pecas: 3,
            contratos: 2,
          },
        ),
      ),
    );
    expect(b["Exames"]!.valor).toBe("1");
    expect(b["Exames"]!.alerta).toBe(true);
    expect(b["Ocorrências"]!.texto).toBe("2 registros · a última em 02/12/2026.");
    expect(b["Avaliações"]!.texto).toBe("Última em 04/12/2026 · 87,5%.");
    expect(b["Uniformes"]!.texto).toBe("3 peças com o colaborador.");
    expect(b["Contratos"]!.texto).toBe("2 versões geradas.");
  });

  it("sem acesso a dado de saúde, o bloco dos exames diz isso (não 'nenhum')", () => {
    const b = por(blocosDaPasta(base({}, { podeVerSaude: false })));
    expect(b["Exames"]!.valor).toBe("—");
    expect(b["Exames"]!.texto).toBe("Seu acesso não inclui dado de saúde (exames).");
  });

  it("desligamento em andamento aparece; cancelado não", () => {
    const andamento = por(
      blocosDaPasta(
        base({ dismissal: { status: "andamento", startedDay: "2026-12-08" } as NonNullable<Pessoa["dismissal"]> }),
      ),
    );
    expect(andamento["Desligamento"]!.texto).toBe("Iniciado em 08/12/2026, aguardando conclusão do DP.");
    const cancelado = por(
      blocosDaPasta(
        base({ dismissal: { status: "cancelado", startedDay: "2026-12-08" } as NonNullable<Pessoa["dismissal"]> }),
      ),
    );
    expect(cancelado["Desligamento"]).toBeUndefined();
  });
});
