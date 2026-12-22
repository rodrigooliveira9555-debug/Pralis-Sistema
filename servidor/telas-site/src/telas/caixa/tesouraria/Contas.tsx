import { createRef, useState } from "react";
import { centavos, moeda } from "@cicluz/shared/caixa/motor.ts";
import type { Conta } from "@cicluz/shared/caixa/tipos.ts";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { CampoTexto, QuadroValor, type RefDoCampo } from "../dinheiro.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Corpo, Formulario, Grupo, Leituras, LinhaCampo, Tabela } from "../pecas.tsx";
import { caixa } from "../ponte.ts";

// Caixa — Tesouraria: contas e saldos. O saldo é DERIVADO (nunca gravado). "Ajustar saldo" (só o Tesoureiro, doc 72): saldo desejado e
// justificativa de no mínimo 5 letras; o ajuste é IMUTÁVEL, corrigir é fazer outro. Mesmo HTML e mesmos textos de
// dist/caixa/tesouraria-contas.js. Dados fictícios, em centavos, só em memória.

const TIPO: Record<string, string> = { cofre: "Cofre", caixa: "Caixa (posto)", banco: "Banco" };
/** Vazio ou inválido = null (sem saldo desejado). */
const desejadoDe = (texto: string) => (texto.trim() === "" ? null : centavos(texto));

export function Contas({ atualizar }: { atualizar: () => void }) {
  const C = caixa();
  const pode = C.pode("ajustarSaldo");
  const ajustes = C.estado.lancamentos
    .filter((l) => l.tipo === "ajuste")
    .slice()
    .reverse();
  return (
    <Secao titulo="Contas e saldos" contador={C.estado.contas.length}>
      <Corpo>
        <Nota
          texto={
            pode
              ? "Ajuste de saldo auditado: os ajustes preservam os movimentos anteriores; entradas e saídas seguem abatendo normalmente."
              : "Só o Tesoureiro ajusta o saldo de uma conta (doc 72). Você pode consultar os saldos."
          }
        />
      </Corpo>
      <Tabela
        colunas={[
          ["Nome", (c) => c.nome],
          ["Tipo", (c) => TIPO[c.tipo] ?? ""],
          ["Fundo", (c) => moeda(c.inicial), "caixa-num"],
          ["Saldo atual", (c) => <span className="caixa-dinheiro">{moeda(C.saldoConta(c.id))}</span>, "caixa-num"],
          [
            "Ações",
            (c) =>
              pode ? (
                <button className="btn secondary" type="button" onClick={() => ajustar(c, atualizar)}>
                  Ajustar saldo
                </button>
              ) : (
                <small>—</small>
              ),
          ],
        ]}
        linhas={C.estado.contas}
        chave={(c) => c.id}
        vazio="Nenhuma conta cadastrada."
      />
      {ajustes.length ? (
        <>
          <h4 className="caixa-subtitulo">Ajustes registrados (imutáveis)</h4>
          <Tabela
            colunas={[
              ["Conta", (l) => C.conta(l.contaId).nome],
              ["Saldo anterior", (l) => moeda(Number(l["saldoAnterior"])), "caixa-num"],
              ["Saldo ajustado", (l) => moeda(Number(l["saldoPosterior"])), "caixa-num"],
              [
                "Diferença",
                (l) => (
                  <span className={"caixa-diferenca-linha " + (l.valor < 0 ? "falta" : "sobra")}>
                    {(l.valor < 0 ? "▼ " : "▲ ") + moeda(Math.abs(l.valor))}
                  </span>
                ),
              ],
              ["Motivo", (l) => String(l["motivo"])],
              ["Autor", (l) => l["por"] + " · " + l["em"]],
            ]}
            linhas={ajustes}
            chave={(l) => l.ref}
            vazio="Nada para mostrar."
          />
        </>
      ) : null}
    </Secao>
  );
}

/** O resumo diz sempre com sinal e palavra (nunca só cor) quanto o saldo muda. */
function resumoDoAjuste(alvo: number | null, atual: number) {
  if (alvo === null) return "Saldo atual: " + moeda(atual);
  const dif = alvo - atual;
  if (dif === 0) return "✓ Sem diferença em relação ao saldo atual de " + moeda(atual) + ".";
  return (
    (dif > 0 ? "▲ Aumenta " : "▼ Reduz ") + moeda(Math.abs(dif)) + " em relação ao saldo atual de " + moeda(atual) + "."
  );
}

function CorpoDoAjuste({ c, desejado, motivo }: { c: Conta; desejado: RefDoCampo; motivo: RefDoCampo }) {
  const [atual] = useState(() => caixa().saldoConta(c.id));
  const [alvo, setAlvo] = useState<number | null>(null);
  return (
    <Formulario>
      <QuadroValor
        rotulo="Saldo atual desejado (R$)"
        campo={desejado}
        resumo={resumoDoAjuste(alvo, atual)}
        aoDigitar={(v) => setAlvo(desejadoDe(v))}
      />
      <Grupo
        titulo="Conta"
        linhas={
          <Leituras
            pares={[
              ["Conta", c.nome],
              ["Saldo atual", moeda(atual)],
            ]}
          />
        }
      />
      <Grupo
        titulo="Justificativa"
        linhas={
          <LinhaCampo rotulo="Justificativa" obrigatorio>
            <CampoTexto campo={motivo} maxLength={500} />
          </LinhaCampo>
        }
      >
        <Nota texto="Mínimo 5 letras. Fica registrada com autor e horário e não pode ser editada." />
      </Grupo>
    </Formulario>
  );
}

function ajustar(c: Conta, atualizar: () => void) {
  const desejado: RefDoCampo = createRef();
  const motivo: RefDoCampo = createRef();
  const janela = dialogo({
    titulo: "Ajustar saldo atual",
    rotuloSalvar: "Registrar ajuste",
    padrao: true,
    corpo: <CorpoDoAjuste c={c} desejado={desejado} motivo={motivo} />,
    salvar: () => {
      const erro = caixa().ajustarSaldo(c.id, desejadoDe(desejado.current?.value ?? ""), motivo.current?.value ?? "");
      if (erro) return erro;
      avisar("Saldo atual ajustado e registrado no histórico.");
      atualizar();
      return null;
    },
  });
  // O caminho repetido no corpo sai: a conta e o saldo atual aparecem no grupo Conta.
  janela?.querySelector(".compras-dialog-sub")?.remove();
}
