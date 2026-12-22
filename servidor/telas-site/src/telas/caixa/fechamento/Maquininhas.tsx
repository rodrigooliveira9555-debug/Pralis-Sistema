import { createRef } from "react";
import { compararLinha } from "@cicluz/shared/caixa/comparativo.ts";
import { centavos, moeda, somaMaquininhas } from "@cicluz/shared/caixa/motor.ts";
import type { Fechamento, ItemDaMaquininha } from "@cicluz/shared/caixa/tipos.ts";
import { Quadro, Secao } from "../../../componentes/JanelaDoSite.tsx";
import { Nota, Secao as SecaoDaTela } from "../../vendas-pdv/VendasTela.tsx";
import { dialogo } from "../moldura.tsx";
import { Acoes, Cadeado, LinhaHora, LinhaSituacao, QuadroDeLeituras } from "../pecas-formulario.tsx";
import { LinhaDinheiro } from "../dinheiro.tsx";
import { Alerta, Comparativo, Formulario, Leitura, LinhaCampo, Situacao } from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import { CAMPOS_FOLHA, FORMAS_CARTAO, lerRelatorios, pralis } from "./regras.ts";

// Caixa — Fechamento, etapas 2 (o relatório de cada maquininha) e 3 (Folha × PDV × Maquininha, que só informa). Mesmo HTML de
// dist/caixa/fechamento-maquininha.js.

type Livre = { id: string; rotulo: string };

/** Outra maquininha usada no dia, com a hora e o motivo da troca (P-66, Washington, 30/11/2026). */
function pedirMaquininha(itens: ItemDaMaquininha[], livres: Livre[], pintar: () => void) {
  const C = caixa();
  const escolha = createRef<HTMLSelectElement>();
  const motivo = createRef<HTMLInputElement>();
  let hora: HTMLInputElement | null = null;
  dialogo({
    padrao: true,
    titulo: "Adicionar maquininha",
    subtitulo: "Outra maquininha usada neste caixa durante o dia.",
    rotuloSalvar: "Adicionar",
    corpo: (
      <Formulario>
        <Secao titulo="Maquininha">
          <Quadro>
            <LinhaCampo rotulo="Maquininha" obrigatorio>
              <select ref={escolha} required>
                <option value="">Escolha…</option>
                {livres.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.rotulo}
                  </option>
                ))}
              </select>
            </LinhaCampo>
            <LinhaHora
              rotulo="Hora da troca *"
              valor={C.hora().slice(0, 5)}
              aoCriar={(input) => {
                hora = input;
              }}
            />
            <LinhaCampo rotulo="Motivo" obrigatorio>
              <input ref={motivo} type="text" maxLength={200} placeholder="Ex.: bateria acabou" autoComplete="off" />
            </LinhaCampo>
          </Quadro>
          <Nota texto="Use quando a maquininha falhou, descarregou ou foi trocada durante o dia: o cartão vendido neste caixa tem de bater com a soma dos relatórios de todas. A hora e o motivo ficam no registro do fechamento." />
        </Secao>
      </Formulario>
    ),
    salvar: () => {
      const x = livres.find((l) => l.id === escolha.current?.value);
      const h = hora?.value ?? "";
      const m = (motivo.current?.value ?? "").trim();
      if (!x) return "Escolha a maquininha.";
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) return "Informe a hora da troca (HH:MM).";
      if (h > C.hora().slice(0, 5)) return "A hora da troca não pode ser depois de agora.";
      if (h < String(C.estado.abertura!.abertoEm).slice(0, 5))
        return "A hora da troca não pode ser antes da abertura do caixa.";
      if (m.length < 3) return "Informe o motivo da troca.";
      itens.push({ id: x.id, rotulo: x.rotulo, desde: h, motivo: m, comprovante: null, valores: null });
      pintar();
      return null;
    },
  });
}

function Maquininha({
  itens,
  it,
  i,
  pintar,
}: {
  itens: ItemDaMaquininha[];
  it: ItemDaMaquininha;
  i: number;
  pintar: () => void;
}) {
  return (
    <>
      <Secao titulo={"Maquininha " + (i + 1) + " · " + it.rotulo}>
        <QuadroDeLeituras
          pares={[
            ...(it.desde
              ? ([
                  ["Em uso desde", it.desde],
                  ["Motivo da troca", it.motivo ?? ""],
                ] as [string, string][])
              : []),
            ["Relatório anexado", String(it.comprovante || "Nenhum")],
          ]}
        />
        {i === 0 ? (
          <Nota texto="É a maquininha escolhida na abertura. A leitura é o acumulado do dia (na tarde, desconta a manhã; não simulado na casca)." />
        ) : null}
        <Acoes esquerda>
          <button
            key={it.comprovante ? "trocar" : "anexar"}
            className="btn secondary"
            type="button"
            onClick={() => {
              it.comprovante = "relatorio-maquininha-" + (i + 1) + ".jpg";
              lerRelatorios(itens);
              pintar();
            }}
          >
            {it.comprovante ? "Trocar relatório (simulado)" : "Anexar relatório (simulado)"}
          </button>
          {i > 0 ? (
            <button
              className="btn secondary caixa-perigo"
              type="button"
              onClick={() => {
                itens.splice(i, 1);
                lerRelatorios(itens);
                pintar();
              }}
            >
              Remover maquininha
            </button>
          ) : null}
        </Acoes>
      </Secao>
      {it.comprovante && it.valores ? (
        <Secao titulo={"Acumulado do dia · maquininha " + (i + 1) + " (R$)"}>
          <Quadro>
            {FORMAS_CARTAO.map(([k, rotulo]) => (
              <LinhaDinheiro
                key={k + it.valores![k]}
                rotulo={rotulo}
                valor={it.valores![k] ?? ""}
                obrigatorio
                soLeitura
              />
            ))}
          </Quadro>
          <Cadeado texto="Valores lidos do relatório ficam travados: na maquininha não há correção manual (decisão do Marco, 29/10)." />
        </Secao>
      ) : null}
    </>
  );
}

export function EtapaMaquininhas({ f, pintar }: { f: Fechamento; pintar: () => void }) {
  const itens = f.maq.itens;
  const livres = caixa()
    .maquininhas()
    .filter((x) => !itens.some((i) => i.id === x.id));
  const lidas = itens.filter((i) => i.comprovante).length;
  return (
    <>
      <Secao titulo="Maquininhas deste caixa">
        <Quadro>
          <LinhaSituacao
            rotulo="Relatórios anexados"
            texto={lidas + " de " + itens.length}
            tom={lidas === itens.length ? "positivo" : "atencao"}
          />
          <Leitura rotulo="Maquininhas usadas" valor={String(itens.length)} />
        </Quadro>
        <Nota texto="A primeira é a escolhida na abertura. Se uma falhar, descarregar ou for trocada durante o dia, adicione a outra: a soma dos relatórios de todas tem de bater com o cartão vendido neste caixa (conferido no relatório final)." />
      </Secao>
      {itens.map((it, i) => (
        <Maquininha key={it.id ?? i} itens={itens} it={it} i={i} pintar={pintar} />
      ))}
      <Acoes esquerda>
        <button
          className="btn secondary"
          type="button"
          disabled={!livres.length}
          title={livres.length ? undefined : "Não há outra maquininha cadastrada em VND - Tipos de Operadoras Cartões."}
          onClick={() => pedirMaquininha(itens, livres, pintar)}
        >
          Adicionar outra maquininha
        </button>
      </Acoes>
    </>
  );
}

const FORMAS_PAG = ["credito", "debito", "dinheiro", "pix", "voucher", "total"];

export function EtapaRelatorio({ f }: { f: Fechamento }) {
  const C = caixa();
  const campos = f.folha.campos;
  if (!f.relatorioGerado || !campos)
    return (
      <Secao titulo="Relatório final">
        <Nota texto="Gere o relatório de vendas na etapa 1 (com a folha lida) para comparar Folha × PDV × Maquininha." />
      </Secao>
    );
  const p = pralis();
  const itens = f.maq.itens;
  // A soma dos relatórios de todas as maquininhas; sem o relatório de alguma, "sem leitura".
  const soma =
    itens.length > 0 && itens.every((i) => i.comprovante) ? (somaMaquininhas(f.maq) as Record<string, number>) : null;
  const comparar = ([k, rotulo]: [string, string, boolean]) =>
    compararLinha({
      rotulo,
      folha: centavos(campos[k]),
      pdv: p[k]!,
      maq: FORMAS_CARTAO.some(([kk]) => kk === k) ? (soma ? soma[k]! : null) : undefined,
    });
  const comparaveis = CAMPOS_FOLHA.filter(([, , comp]) => comp);
  const formas = comparaveis.filter(([k]) => FORMAS_PAG.includes(k)).map(comparar);
  const outros = comparaveis.filter(([k]) => !FORMAS_PAG.includes(k)).map(comparar);
  const parar = [...formas, ...outros].filter((l) => l.problemas.length).length;
  const api = f.totaisApi;
  const valor = (k: string) => centavos(campos[k]) || 0;
  const impresso = ["clientes", "credito", "debito", "dinheiro", "pix", "voucher"].reduce((t, k) => t + valor(k), 0);
  const r = C.resumo()!;
  const sangrias = C.sangriasDoCaixa();
  return (
    <>
      <SecaoDaTela
        titulo="Folha × PDV × Maquininha"
        acoes={
          <Situacao
            texto={parar ? parar + (parar === 1 ? " linha" : " linhas") + " para conferir" : "Tudo confere"}
            tom={parar ? "atencao" : "positivo"}
          />
        }
      >
        <Nota texto="Como ler: a Folha é o que o relatório de fechamento do PDV imprimiu; o PDV é o que o PDV vendeu (API de vendas) e é a referência; a Maquininha é a soma dos relatórios das maquininhas (só cartão, Pix e voucher). Cada linha compara a Folha e a Maquininha com o PDV, sem tolerância." />
        <h4 className="caixa-subtitulo">Formas de pagamento</h4>
        <Comparativo linhas={formas} />
        <h4 className="caixa-subtitulo">Outros campos</h4>
        <Comparativo linhas={outros} comMaquininha={false} />
        <Nota
          texto={
            api && api.fonte === "api" && api.totais
              ? "Valores do PDV: API de vendas (VND - API Vendas Geral TNP / CREARE), da abertura (" +
                C.estado.abertura!.abertoEm +
                ") até " +
                api.em +
                "." +
                (api.totais.outros
                  ? " Outras formas na API, fora das cinco acima: " + moeda(api.totais.outros) + "."
                  : "")
              : "Valores do PDV simulados na demonstração (a API de vendas não respondeu)."
          }
        />
        {itens.length > 1 ? (
          <Nota texto={"Maquininha = soma dos relatórios de " + itens.map((i) => i.rotulo).join(" + ") + "."} />
        ) : null}
        <Nota texto="Esta etapa só informa: divergência de folha ou de maquininha não bloqueia o fechamento nem vira quebra. Só a diferença da contagem física gera quebra." />
      </SecaoDaTela>
      <Secao titulo="Outros dados da folha">
        <QuadroDeLeituras
          pares={[
            ["Saldo Inicial", moeda(valor("saldoInicial"))],
            ["CLIENTES (VND/TRANS)", moeda(valor("clientes"))],
            ["Saldo Final Dinheiro", moeda(valor("saldoFinal"))],
          ]}
        />
        {impresso !== valor("total") ? (
          <Alerta>A soma das formas de pagamento da folha não dá o Total impresso.</Alerta>
        ) : null}
        {f.folha.correcao.trim() ? <Alerta>{"Correção manual da folha: " + f.folha.correcao.trim()}</Alerta> : null}
      </Secao>
      <Secao titulo="Movimentações do turno">
        <QuadroDeLeituras
          pares={[
            ["Entradas no PDV", moeda(r.entradas)],
            ["Transferências recebidas", moeda(C.estado.abertura!.valorInicial + r.recebido)],
            ["Sangrias", moeda(r.sangrias)],
            ["Despesas / Mercadorias / Retiradas (dinheiro do caixa)", moeda(r.saidasDinheiro)],
            ["Vendas canceladas", String(C.estado.turno!.canceladas.length)],
            [
              "Sangrias com lacre",
              sangrias.length ? sangrias.map((x) => x.lacre + " (" + moeda(x.valor) + ")").join(" · ") : "Nenhuma",
            ],
          ]}
        />
      </Secao>
    </>
  );
}
