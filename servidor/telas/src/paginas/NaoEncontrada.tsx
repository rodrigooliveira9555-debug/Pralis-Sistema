import { Tela } from "../moldura/Tela";
import { irPara } from "../navegacao";

export function NaoEncontrada() {
  return (
    <Tela
      origem="formularios"
      titulo="Tela não encontrada"
      acoes={
        <button type="button" className="botao botao-cheio" onClick={() => irPara("")}>
          Ir para as telas novas
        </button>
      }
    >
      <p className="aviso" role="alert">
        Este endereço não corresponde a nenhuma tela nova. Confira o link ou volte ao sistema.
      </p>
    </Tela>
  );
}
