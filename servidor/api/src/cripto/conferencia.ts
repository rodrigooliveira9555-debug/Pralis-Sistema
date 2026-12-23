import { and, eq, isNotNull } from "drizzle-orm";
import { clientes, colaboradores, empresaResponsaveis, fornecedoresPessoais } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { decifrar, type ChavesDadosPessoais } from "./dados-pessoais.ts";

export const CHAVE_ERRADA = "A chave dos dados pessoais do servidor não é a que guardou estes dados. Nada foi mudado; avise o administrador.";

/**
 * Antes de cifrar dados que saem do documento, a chave do servidor precisa abrir o que a empresa já tem cifrado (um colaborador, um cliente,
 * um assinante e um fornecedor). Uma chave válida, mas trocada, cifraria tudo com ela, e os dados se perderiam quando a certa voltasse.
 */
export async function conferirChaveDaEmpresa(executor: typeof banco | TransacaoBanco, empresaId: string, chaves: ChavesDadosPessoais) {
  const [c] = await executor.select({ v: colaboradores.cpfCifrado }).from(colaboradores).where(eq(colaboradores.empresaId, empresaId)).limit(1);
  const [k] = await executor
    .select({ v: clientes.whatsappCifrado })
    .from(clientes)
    .where(and(eq(clientes.empresaId, empresaId), isNotNull(clientes.whatsappCifrado)))
    .limit(1);
  const [a] = await executor
    .select({ v: empresaResponsaveis.pessoaisCifrado })
    .from(empresaResponsaveis)
    .where(and(eq(empresaResponsaveis.empresaId, empresaId), isNotNull(empresaResponsaveis.pessoaisCifrado)))
    .limit(1);
  const [f] = await executor.select({ v: fornecedoresPessoais.pessoaisCifrado }).from(fornecedoresPessoais).where(eq(fornecedoresPessoais.empresaId, empresaId)).limit(1);
  const amostras: [string | null | undefined, string][] = [
    [c?.v, "colaboradores.cpf"],
    [k?.v, "clientes.whatsapp"],
    [a?.v, "empresa_responsaveis.pessoais"],
    [f?.v, "fornecedores_pessoais.pessoais"],
  ];
  for (const [v, contexto] of amostras) {
    if (!v) continue;
    try {
      decifrar(chaves, v, contexto);
    } catch {
      throw new ErroDominio(CHAVE_ERRADA, 503, "DADOS_PESSOAIS_CHAVE_ERRADA");
    }
  }
}
