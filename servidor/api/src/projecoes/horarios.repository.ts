import { eq } from "drizzle-orm";
import { horarios } from "@cicluz/db/schema";
import type { TransacaoBanco } from "../banco/conexao.ts";
import { emBlocos } from "./blocos.ts";
import type { lerHorarios } from "./horarios.leitura.ts";

// Troca os modelos de Horário / Escala da empresa pelos lidos do documento cicluz-horarios-v1.
export async function substituirHorarios(tx: TransacaoBanco, empresaId: string, linhas: ReturnType<typeof lerHorarios>) {
  await tx.delete(horarios).where(eq(horarios.empresaId, empresaId));
  await emBlocos(
    linhas.map((linha) => ({ empresaId, ...linha })),
    (bloco) => tx.insert(horarios).values(bloco)
  );
}
