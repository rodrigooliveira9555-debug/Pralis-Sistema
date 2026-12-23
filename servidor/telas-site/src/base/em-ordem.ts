/**
 * Liga as peças de um pacote na ordem. Cada uma era um <script> próprio: se uma falha, o erro aparece no console e as seguintes ligam
 * assim mesmo, como acontecia com os arquivos separados.
 */
export function ligarEmOrdem(...pecas: (() => void)[]) {
  for (const ligar of pecas)
    try {
      ligar();
    } catch (erro) {
      setTimeout(() => {
        throw erro;
      });
    }
}
