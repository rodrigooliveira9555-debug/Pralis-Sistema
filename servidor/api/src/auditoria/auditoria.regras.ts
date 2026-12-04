import { isDeepStrictEqual } from "node:util";

// O que a trilha guarda de uma alteração: só os campos que mudaram, com o valor de antes e o de depois.
// Campo protegido (dado pessoal cifrado, salário) entra como "[protegido]": a trilha diz QUE mudou, nunca o valor.
export const PROTEGIDO = "[protegido]";

// Campos que mudam sozinhos a cada gravação e não dizem nada sobre quem alterou o quê.
const IGNORADOS = new Set(["atualizadoEm", "atualizado_em", "versao"]);

export type Diferencas = { antes: Record<string, unknown>; depois: Record<string, unknown> };

export function diferencas(
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null,
  protegidos: readonly string[] = []
): Diferencas | null {
  const sigilo = new Set(protegidos);
  const chaves = new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})]);
  const resultado: Diferencas = { antes: {}, depois: {} };
  let mudou = false;
  for (const chave of [...chaves].sort()) {
    if (IGNORADOS.has(chave)) continue;
    const valorAntes = antes?.[chave];
    const valorDepois = depois?.[chave];
    if (isDeepStrictEqual(valorAntes, valorDepois)) continue;
    mudou = true;
    if (antes) resultado.antes[chave] = sigilo.has(chave) && valorAntes != null ? PROTEGIDO : (valorAntes ?? null);
    if (depois) resultado.depois[chave] = sigilo.has(chave) && valorDepois != null ? PROTEGIDO : (valorDepois ?? null);
  }
  return mudou ? resultado : null;
}
