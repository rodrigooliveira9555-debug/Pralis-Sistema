import { Tela } from "../moldura/Tela";
import { Campo } from "../componentes/Campos";
import { Secao } from "./produto/Partes";

// Configurações › Diversos › Leitura por IA (30/11/2026, Washington, P-66; migração para React, entrega 22, 21/12/2026): o LUGAR das
// informações da leitura por foto, já pronto e desligado. Pedido: "deixe essas opções já preparadas, em configurações; quando tiver
// definido, basta inserir as informações". Os campos existem (provedor, modelo, chave, limite de custo) e estão travados: ainda não há onde
// guardar. A chave NUNCA vai para o aparelho; ela é segredo do servidor e precisa de uma rota e de um lugar no banco, que dependem da
// decisão de provedor, contrato e custo. Hoje a leitura da folha e dos relatórios das maquininhas é simulada no Caixa. Era
// dist/acessos/ia-leitura.js, com os mesmos textos.
function Travado({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <Campo rotulo={rotulo}>
      {(a) => <input {...a} type="text" placeholder={texto} autoComplete="off" readOnly disabled value="" />}
    </Campo>
  );
}

export function LeituraIa() {
  return (
    <Tela
      origem="configuracoes"
      titulo="Leitura por IA"
      subtitulo="Provedor, modelo, chave e custo da leitura dos relatórios por foto (ainda desligada)"
    >
      <Secao
        titulo="Situação"
        sub="Os campos abaixo estão prontos, mas travados: falta definir o provedor, a chave e o custo. Quando isso estiver decidido, é só preenchê-los aqui."
      >
        <ul className="lista" aria-label="Situação">
          <li className="item">
            <div className="item-principal">
              <strong>Leitura por IA</strong>
            </div>
            <div className="item-acoes">
              <span className="etiqueta">Desligada</span>
            </div>
          </li>
        </ul>
      </Secao>
      <Secao
        titulo="Provedor"
        sub="A chave não é guardada neste aparelho. Ela fica no servidor, e a tela só mostra se está cadastrada, nunca o valor."
      >
        <Travado rotulo="Provedor" texto="A definir" />
        <Travado rotulo="Modelo" texto="A definir" />
        <Travado rotulo="Chave de acesso" texto="Guardada só no servidor" />
      </Secao>
      <Secao titulo="Custo">
        <Travado rotulo="Limite de custo por mês (R$)" texto="A definir" />
        <Travado rotulo="Aviso ao chegar em (%)" texto="A definir" />
      </Secao>
      <Secao
        titulo="Onde a IA lê"
        sub="Hoje essas duas leituras são simuladas no Caixa. Com a IA ligada, elas leem a foto ao anexar e os valores lidos continuam travados."
      >
        <ul className="lista" aria-label="Onde a IA lê">
          <li className="item">
            <div className="item-principal">
              <strong>Relatório de fechamento do PDV</strong>
              <small>Etapa 1 do Fechamento</small>
            </div>
          </li>
          <li className="item">
            <div className="item-principal">
              <strong>Relatório de cada maquininha</strong>
              <small>Etapa 2 do Fechamento</small>
            </div>
          </li>
        </ul>
      </Secao>
    </Tela>
  );
}
