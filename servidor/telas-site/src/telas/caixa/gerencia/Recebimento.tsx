import { useReducer } from "react";
import { centavos, moeda } from "@cicluz/shared/caixa/motor.ts";
import { Linha } from "../../../componentes/JanelaDoSite.tsx";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { CampoTexto, LinhaDinheiro, LinhaEscolha, Pendencia } from "../dinheiro.tsx";
import { avisar } from "../moldura.tsx";
import { Corpo, Formulario, Grupo, LinhaCampo, Situacao, Tabela } from "../pecas.tsx";
import { caixa } from "../ponte.ts";

// Caixa — Gerência: enviar recebimento ao caixa. É a transferência SEM LACRE (R-231, só a Gerência): só vale com caixa ABERTO no destino,
// não existe sem fundo na origem, e quem enviou NÃO confirma: nasce pendente e aparece no Turno do operador. Mesmo HTML e mesmos textos de
// dist/caixa/gerencia-recebimento.js. Dados fictícios, em centavos, só em memória.

const novo = () => ({ origem: "cofre", destino: "cx-1m", especie: "", moedas: "", obs: "" });
const form = novo();
let erro = "";
export function reiniciarRecebimento() {
  Object.assign(form, novo());
  erro = "";
}

const ROTULO: Record<string, [string, string]> = {
  pendente: ["Pendente: aguarda o operador", "atencao"],
  recebida: ["Confirmado pelo operador", "positivo"],
  cancelada: ["Não recebi (voltou à origem)", "negativo"],
};

function enviar() {
  const C = caixa();
  const especie = centavos(form.especie);
  const moedas = centavos(form.moedas);
  if (especie === null || moedas === null) erro = "Informe o dinheiro físico e as moedas (use 0,00 quando não houver).";
  else if (especie + moedas <= 0) erro = "O valor precisa ser maior que zero.";
  else if (especie + moedas > 100000000) erro = "Valor acima do limite de R$ 1.000.000,00.";
  else if (C.saldoConta(form.origem) < especie + moedas)
    erro = "Saldo insuficiente em " + C.conta(form.origem).nome + ": não existe transferência sem fundo na origem.";
  else
    erro =
      C.criarSemLacre({
        origem: form.origem,
        destino: form.destino,
        especie,
        moedas,
        observacao: form.obs.trim(),
        criadoPor: "Patrícia Souza (Gerente)",
      }) || "";
  if (erro) return;
  Object.assign(form, { especie: "", moedas: "", obs: "" });
  avisar("Enviado ao " + C.conta(form.destino).nome + '. O operador precisa confirmar em "Recebimentos pendentes".');
}

/** Quem usa remonta este bloco (key) a cada redesenho da tela: os campos nascem com o que está em form. */
export function Recebimento({ atualizar }: { atualizar: () => void }) {
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const C = caixa();
  if (!C.pode("envioSemLacre"))
    return (
      <Secao titulo="Enviar recebimento ao caixa">
        <Corpo>
          <Nota texto="Só o Gerente envia dinheiro sem lacre para um caixa aberto." />
        </Corpo>
      </Secao>
    );
  const contas = C.estado.contas;
  const enviados = C.estado.transferencias.filter((t) => t.tipo === "sem_lacre");
  const mudar = (chave: "origem" | "destino") => (v: string) => {
    if (v) form[chave] = v;
    pintar();
  };
  const digitar = (chave: "especie" | "moedas") => (v: string) => {
    form[chave] = v;
    pintar();
  };
  return (
    <Secao titulo="Enviar recebimento ao caixa">
      <Corpo>
        <Formulario>
          <Grupo
            titulo="Origem e destino"
            linhas={
              <>
                <LinhaEscolha
                  rotulo="Origem"
                  opcoes={contas.filter((c) => c.tipo === "cofre").map((c) => [c.id, c.nome])}
                  valor={form.origem}
                  aoMudar={mudar("origem")}
                />
                <LinhaEscolha
                  rotulo="Destino (caixa aberto)"
                  opcoes={contas
                    .filter((c) => c.tipo === "caixa")
                    .map((c) => [c.id, c.nome + " (" + c.pdv + " · " + c.turno + ")"])}
                  valor={form.destino}
                  aoMudar={mudar("destino")}
                />
              </>
            }
          />
          <Grupo
            titulo="Valor enviado"
            linhas={
              <>
                <LinhaDinheiro
                  rotulo="Dinheiro físico (R$)"
                  obrigatorio
                  valor={form.especie}
                  aoDigitar={digitar("especie")}
                />
                <LinhaDinheiro rotulo="Moedas (R$)" obrigatorio valor={form.moedas} aoDigitar={digitar("moedas")} />
                <Linha rotulo="Total enviado">
                  <span className="transferencia-linha-valor">
                    {moeda((centavos(form.especie) || 0) + (centavos(form.moedas) || 0))}
                  </span>
                </Linha>
              </>
            }
          >
            <Nota texto="Dinheiro físico mais moedas. Use 0,00 quando não houver." />
          </Grupo>
          <Grupo
            titulo="Observação"
            linhas={
              <LinhaCampo rotulo="Observação (opcional)">
                <CampoTexto
                  valor={form.obs}
                  aoDigitar={(v) => {
                    form.obs = v;
                  }}
                />
              </LinhaCampo>
            }
          />
          <Pendencia erro={erro} />
          <div className="caixa-acoes">
            <small>{'Quem enviou não confirma: o operador confirma em "Recebimentos pendentes" no Turno.'}</small>
            <button
              className="btn"
              type="button"
              onClick={() => {
                enviar();
                atualizar();
              }}
            >
              Enviar ao caixa
            </button>
          </div>
        </Formulario>
      </Corpo>
      {enviados.length ? (
        <Tabela
          colunas={[
            ["Destino", (t) => C.conta(t.destino).nome],
            ["Origem", (t) => C.conta(t.origem).nome],
            ["Valor", (t) => moeda(t.valor), "caixa-num"],
            ["Enviado por", (t) => t.criadoPor + " · " + t.criadoEm],
            [
              "Situação",
              (t) => {
                const [texto, tom] = ROTULO[t.situacao]!;
                return <Situacao texto={texto} tom={tom} />;
              },
            ],
          ]}
          linhas={enviados}
          chave={(t) => t.id}
          vazio="Nada enviado."
        />
      ) : null}
    </Secao>
  );
}
