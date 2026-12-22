import { describe, expect, it } from "vitest";
import { ARQUITETURA_SOFTWARE } from "./arquiteturaSoftware";
import { PADRAO_CADASTRO_CLIENTE } from "./padraoCadastroCliente";
import { QUADRO_TAREFAS_MIGRACAO } from "./quadroTarefasMigracao";
import type { Documento } from "./tipos";

// Documentos do menu Desenvolvimento do Sistema (frente 2, entrega 24): as conferências do antigo tests/documentacao-tecnica.cjs, agora
// sobre o texto em TypeScript. O tipo dos blocos já é conferido na compilação; aqui ficam a forma de cada bloco e o conteúdo que não
// pode sumir (uma frase de cada parte dos documentos do Rodrigo).
const DOCUMENTOS: Record<string, Documento> = {
  quadroTarefas: QUADRO_TAREFAS_MIGRACAO,
  arquiteturaSoftware: ARQUITETURA_SOFTWARE,
  designSystem: PADRAO_CADASTRO_CLIENTE,
};
const texto = (d: Documento) => JSON.stringify(d.blocos);

describe("documentos do Desenvolvimento do Sistema", () => {
  for (const [id, d] of Object.entries(DOCUMENTOS)) {
    it(`${id}: título, fonte e blocos bem formados`, () => {
      expect(d.titulo.trim()).not.toBe("");
      expect(d.fonte.trim()).not.toBe("");
      expect(d.blocos.length).toBeGreaterThan(5);
      for (const b of d.blocos) {
        if (b.t === "tabela") {
          expect(b.cab.length).toBeGreaterThan(1);
          expect(b.linhas.length).toBeGreaterThan(0);
          for (const linha of b.linhas) expect(linha.length).toBe(b.cab.length);
        } else if (b.t === "ul" || b.t === "ol" || b.t === "codigo") {
          expect(b.x.length).toBeGreaterThan(0);
          if (b.t === "codigo") for (const l of b.x) expect(l.includes("\t")).toBe(false);
        } else if (typeof b.x === "string") expect(b.x.trim()).not.toBe("");
        else throw new Error("bloco de texto sem texto");
      }
    });
  }

  it("Arquitetura de Software: o documento único, com o quadro de migração inteiro no Anexo A", () => {
    const A = texto(ARQUITETURA_SOFTWARE);
    for (const frase of [
      "O sistema é uma casa com três alas",
      "Todas as vendas e todos os produtos ficam no mesmo banco",
      "Revisão por advogado especialista em LGPD antes do lançamento.",
      "Teste de invasão feito por empresa externa.",
      "É proibido criar telas novas em JavaScript puro ou em Vue.",
      "PostgreSQL + Drizzle, com migrations numeradas",
      "Toda rota do servidor confere login, cargo e empresa.",
      "(Compras por último)",
      "com teste de restauração mensal",
      "Anexo A — Plano de Migração de Saldos e Quadro de Tarefas",
      "MER – Mercadorias (resp.: Zé)",
      "main().finally(() => prisma.$disconnect());",
    ])
      expect(A).toContain(frase);
    // No anexo, as seções do quadro descem um nível: o h2 vira h3 "A.n …" e o h3 vira rótulo.
    const h2DoQuadro = QUADRO_TAREFAS_MIGRACAO.blocos.filter((b) => b.t === "h2").length;
    const secoesDoAnexo = ARQUITETURA_SOFTWARE.blocos.filter((b) => b.t === "h3" && /^A\.\d+ /.test(b.x));
    expect(secoesDoAnexo.length).toBe(h2DoQuadro);
    expect(ARQUITETURA_SOFTWARE.blocos.slice(-QUADRO_TAREFAS_MIGRACAO.blocos.length).length).toBe(
      QUADRO_TAREFAS_MIGRACAO.blocos.length,
    );
  });

  it("Quadro de Tarefas – Migração de Saldos: as partes do PDF", () => {
    const Q = texto(QUADRO_TAREFAS_MIGRACAO);
    for (const frase of [
      "MER – Mercadorias (resp.: Zé)",
      "Grupo › Área (6 por grupo) › Menu de acesso › Tela",
      "Saídas – Retiradas / Investimentos",
      "export default function PainelDesenvolvimento()",
      "@@index([telaId, ordem])",
      "main().finally(() => prisma.$disconnect());",
      "trocar os e-mails provisórios pelos reais",
    ])
      expect(Q).toContain(frase);
  });

  it("Padrão do Cadastro de Cliente: linha de campo, datas e roteiro", () => {
    const D = texto(PADRAO_CADASTRO_CLIENTE);
    for (const frase of ["Altura fixa de 52 px", "Formato na tela: DD/MM/AA", "Roteiro para aplicar numa tela"])
      expect(D).toContain(frase);
  });
});
