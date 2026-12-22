import { createRef, useState } from "react";
import { centavos, moeda } from "@cicluz/shared/caixa/motor.ts";
import type { Transferencia } from "@cicluz/shared/caixa/tipos.ts";
import { Chave, Linha } from "../../../componentes/JanelaDoSite.tsx";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { CampoTexto, LinhaDinheiro, QuadroTotal, type RefDoCampo } from "../dinheiro.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Formulario, Grupo, Leituras, LinhaCampo } from "../pecas.tsx";
import { caixa } from "../ponte.ts";

// Caixa — Tesouraria: conferir o recebimento. A Tesouraria CONTA o retorno do caixa (sangria e retorno final): valor, dinheiro, moedas e
// lacre precisam bater com o declarado, que nunca é mostrado (contagem cega). Qualquer diferença NÃO confirma: o caminho é a recusa com
// motivo. Transferência comum: confirma direto (R-189). Mesmo HTML e mesmos textos de dist/caixa/tesouraria-conferir.js. Só em memória.

const NOME: Record<string, string> = {
  sangria: "sangria",
  retorno_final: "retorno final do caixa",
  comum: "transferência",
};
const texto = (campo: RefDoCampo) => campo.current?.value ?? "";
/** Vazio = 0; inválido = null. */
function valorDe(campo: RefDoCampo) {
  const c = centavos(texto(campo));
  return c === null && !texto(campo).trim() ? 0 : c;
}
const reais = (c: number) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");
const nomeConta = (id: string) => caixa().conta(id).nome;

type Campos = { especie: RefDoCampo; moedas: RefDoCampo; lacre: RefDoCampo };
const novosCampos = (): Campos => ({ especie: createRef(), moedas: createRef(), lacre: createRef() });

function CorpoDaConferencia({ t, campos, aoRecusar }: { t: Transferencia; campos: Campos; aoRecusar: () => void }) {
  const [total, setTotal] = useState(0);
  const somar = () => setTotal((valorDe(campos.especie) || 0) + (valorDe(campos.moedas) || 0));
  return (
    <Formulario>
      <QuadroTotal rotulo="Total contado" valor={moeda(total)} />
      <Nota
        texto={
          "Conte o que veio no lacre: " +
          NOME[t.tipo] +
          " de " +
          nomeConta(t.origem) +
          " para " +
          nomeConta(t.destino) +
          ". O valor declarado não é mostrado."
        }
      />
      <Grupo
        titulo="Contagem"
        linhas={
          <>
            <LinhaDinheiro rotulo="Dinheiro físico contado (R$)" campo={campos.especie} aoDigitar={somar} />
            <LinhaDinheiro rotulo="Moedas contadas (R$)" campo={campos.moedas} aoDigitar={somar} />
          </>
        }
      />
      <Grupo
        titulo="Lacre"
        linhas={
          <LinhaCampo rotulo="Lacre conferido" obrigatorio>
            <CampoTexto campo={campos.lacre} placeholder="Número do lacre" comoDigitado />
          </LinhaCampo>
        }
      >
        <Nota texto="Digite o número que está no envelope." />
      </Grupo>
      <Nota texto="Se o que você contou não bate com o declarado, a confirmação é recusada e o caminho é registrar a recusa com o motivo." />
      <div className="caixa-acoes">
        <button className="btn secondary caixa-perigo" type="button" onClick={aoRecusar}>
          Registrar recusa…
        </button>
      </div>
    </Formulario>
  );
}

export function conferir(t: Transferencia, atualizar: () => void) {
  if (t.tipo === "comum") return confirmarSimples(t, atualizar);
  const campos = novosCampos();
  const janela = dialogo({
    titulo: "Conferir recebimento",
    rotuloSalvar: "Confirmar recebimento",
    padrao: true,
    corpo: (
      <CorpoDaConferencia
        t={t}
        campos={campos}
        aoRecusar={() => {
          const previa = {
            especie: valorDe(campos.especie) || 0,
            moedas: valorDe(campos.moedas) || 0,
            lacre: texto(campos.lacre),
          };
          (janela as HTMLDialogElement | null)?.close();
          recusar(t, previa, atualizar);
        }}
      />
    ),
    salvar: () => {
      const especie = valorDe(campos.especie);
      const moedas = valorDe(campos.moedas);
      if (especie === null || moedas === null) return "Informe valores válidos (ex.: 120,50).";
      if (!texto(campos.lacre).trim()) return "Informe o lacre conferido.";
      const r = caixa().conferirTransferencia(t.id, { especie, moedas, lacre: texto(campos.lacre) });
      if (r.erro) return r.erro;
      avisar("Recebimento conferido: " + moeda(t.valor) + " entrou em " + nomeConta(t.destino) + ".");
      atualizar();
      return null;
    },
  });
  // O caminho repetido no corpo sai: o quadro do total é o primeiro item.
  janela?.querySelector(".compras-dialog-sub")?.remove();
}

function confirmarSimples(t: Transferencia, atualizar: () => void) {
  dialogo({
    titulo: "Confirmar transferência",
    rotuloSalvar: "Confirmar recebimento",
    padrao: true,
    corpo: (
      <Formulario>
        <Grupo
          titulo="Transferência"
          linhas={
            <Leituras
              pares={[
                ["Valor", moeda(t.valor)],
                ["Origem", nomeConta(t.origem)],
                ["Destino", nomeConta(t.destino)],
              ]}
            />
          }
        >
          <Nota texto="A Tesouraria pode confirmar a transferência comum (R-189)." />
        </Grupo>
      </Formulario>
    ),
    salvar: () => {
      const r = caixa().conferirTransferencia(t.id, { especie: t.especie, moedas: t.moedas, lacre: "" });
      if (r.erro) return r.erro;
      avisar("Transferência confirmada: " + moeda(t.valor) + " entrou em " + nomeConta(t.destino) + ".");
      atualizar();
      return null;
    },
  });
}

function recusar(t: Transferencia, previa: { especie: number; moedas: number; lacre: string }, atualizar: () => void) {
  const campos = novosCampos();
  const motivo: RefDoCampo = createRef();
  let encerrar = false;
  let sobra = false;
  const decisao = (titulo: string, aoMudar: (sim: boolean) => void) => (
    <Linha rotulo={titulo}>
      <Chave titulo={titulo} ligada={false} textos={["Sim", "Não"]} aoMudar={aoMudar} />
    </Linha>
  );
  dialogo({
    titulo: "Registrar recusa da conferência",
    subtitulo:
      "Divergência na " +
      NOME[t.tipo] +
      " de " +
      nomeConta(t.origem) +
      ". A decisão fica no histórico da transferência.",
    rotuloSalvar: "Registrar recusa",
    padrao: true,
    corpo: (
      <Formulario>
        <Grupo
          titulo="Contagem"
          linhas={
            <>
              <LinhaDinheiro
                rotulo="Dinheiro físico contado (R$)"
                campo={campos.especie}
                valor={reais(previa.especie)}
              />
              <LinhaDinheiro rotulo="Moedas contadas (R$)" campo={campos.moedas} valor={reais(previa.moedas)} />
              <LinhaCampo rotulo="Lacre informado">
                <CampoTexto campo={campos.lacre} valor={previa.lacre} comoDigitado />
              </LinhaCampo>
            </>
          }
        />
        <Grupo
          titulo="Motivo"
          linhas={
            <LinhaCampo rotulo="Motivo da recusa" obrigatorio>
              <CampoTexto campo={motivo} maxLength={500} />
            </LinhaCampo>
          }
        >
          <Nota texto="Obrigatório, até 500 caracteres." />
        </Grupo>
        <Grupo
          titulo="Decisão"
          linhas={
            <>
              {decisao("Encerrar a divergência", (sim) => {
                encerrar = sim;
              })}
              {decisao("Confirmo a sobra", (sim) => {
                sobra = sim;
              })}
            </>
          }
        >
          <Nota texto="Encerrar a divergência: o que foi contado entra no destino e a falta vira quebra (não volta ao caixa)." />
          <Nota texto="Confirmo a sobra: contei mais que o declarado." />
        </Grupo>
      </Formulario>
    ),
    salvar: () => {
      const especie = valorDe(campos.especie);
      const moedas = valorDe(campos.moedas);
      if (especie === null || moedas === null) return "Informe valores válidos (use 0,00 quando nada foi contado).";
      const r = caixa().recusarConferencia(t.id, {
        motivo: texto(motivo),
        especie,
        moedas,
        lacre: texto(campos.lacre),
        encerrar,
        sobraConfirmada: sobra,
      });
      if (r.erro) return r.erro;
      const contado = especie + moedas;
      avisar(
        encerrar
          ? "Divergência encerrada: " +
              moeda(contado) +
              " entrou em " +
              nomeConta(t.destino) +
              (contado < t.valor ? " e a falta virou quebra." : ".")
          : "Recusa registrada: a transferência continua pendente.",
      );
      atualizar();
      return null;
    },
  });
}
