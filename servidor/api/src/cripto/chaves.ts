import { env } from "../env.ts";
import { ErroDominio } from "../erros.ts";
import { derivarChaves, lerChaveMestra, type ChavesDadosPessoais } from "./dados-pessoais.ts";

let emCache: ChavesDadosPessoais | null = null;

// Os serviços do DP pedem as chaves aqui. Sem a variável no Coolify, a rota responde 503 com aviso claro em vez de
// gravar CPF aberto ou derrubar o sistema inteiro.
export function chavesDadosPessoais(): ChavesDadosPessoais {
  if (emCache) return emCache;
  if (!env.DADOS_PESSOAIS_CHAVE) {
    throw new ErroDominio(
      "A chave dos dados pessoais não está configurada no servidor. Avise o administrador.",
      503,
      "DADOS_PESSOAIS_SEM_CHAVE"
    );
  }
  emCache = derivarChaves(lerChaveMestra(env.DADOS_PESSOAIS_CHAVE));
  return emCache;
}

/** Só para os testes: a chave é lida de novo da configuração. */
export const esquecerChave = () => {
  emCache = null;
};
