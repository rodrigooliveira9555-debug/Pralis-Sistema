/**
 * O erro para o log, sem os valores da consulta: a mensagem do Drizzle traz os parâmetros ("Failed query: … params: …"), e neles pode ir um
 * documento inteiro com CPF e telefone. Ficam a consulta (sem os valores), o código do banco e a pilha.
 */
export function paraLog(erro: unknown): unknown {
  if (!(erro instanceof Error)) return { erro: "erro sem detalhes" };
  const comParametros = "params" in erro;
  if (!comParametros) return erro;
  const mensagem = erro.message.split("\nparams:")[0]!;
  const causa = (erro as { cause?: { code?: string; constraint?: string; table?: string } }).cause;
  const pilha = (erro.stack ?? "").split("\n").filter((l) => /^\s+at /.test(l)).join("\n");
  return { erro: mensagem, codigo: causa?.code, restricao: causa?.constraint, tabela: causa?.table, pilha };
}
