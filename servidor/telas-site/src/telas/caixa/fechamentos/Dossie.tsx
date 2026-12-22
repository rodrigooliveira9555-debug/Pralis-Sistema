import type { ReactNode } from "react";
import { compararLinha } from "@cicluz/shared/caixa/comparativo.ts";
import { centavos, moeda, TIPOS_SAIDA } from "@cicluz/shared/caixa/motor.ts";
import type { Saida } from "@cicluz/shared/caixa/tipos.ts";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import {
  Alerta,
  Comparativo,
  Corpo,
  Formulario,
  Grupo,
  Leituras,
  LinhaDaLista,
  Situacao,
  Tabela,
  type Par,
} from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import { classeDif, sinal, situacaoDoCaixa, type LinhaDeCaixa } from "./regras.ts";

// Caixa — Fechamentos de Caixa: o dossiê do caixa fechado (Tesouraria e Financeiro) e o detalhe da Gerência, que não mostra contagem,
// diferença, folha comparada nem decisão. Tudo vem do retrato gravado no fechamento (motor.ts, fecharCaixa), não do turno vivo. Mesmo HTML
// de dist/caixa/fechamentos-dossie.js.

const TIPO: Record<string, string> = {
  malote: "Malote",
  sem_lacre: "Sem lacre",
  sangria: "Sangria",
  retorno_final: "Retorno final",
  comum: "Comum",
};
const SITUACAO_TR: Record<string, [string, string]> = {
  pendente: ["Pendente de conferência", "atencao"],
  recebida: ["Recebida", "positivo"],
  divergente: ["Divergente", "negativo"],
  cancelada: ["Cancelada", "info"],
};
const FORMAS: [string, string, boolean][] = [
  ["Crédito", "credito", true],
  ["Débito", "debito", true],
  ["Dinheiro", "dinheiro", false],
  ["Pix", "pix", true],
  ["Voucher", "voucher", true],
];

/** Seção com um grupo de linhas de leitura e, depois do quadro, as notas e os avisos. */
const Bloco = ({
  titulo,
  acoes,
  grupo,
  pares,
  children,
}: {
  titulo: string;
  acoes?: ReactNode;
  grupo: string;
  pares: Par[];
  children?: ReactNode;
}) => (
  <Secao titulo={titulo} acoes={acoes}>
    <Corpo>
      <Formulario>
        <Grupo titulo={grupo} linhas={<Leituras pares={pares} />}>
          {children}
        </Grupo>
      </Formulario>
    </Corpo>
  </Secao>
);

function Quem({ h }: { h: LinhaDeCaixa }) {
  const [texto, tom] = situacaoDoCaixa(h);
  return (
    <Bloco
      titulo={"Dossiê · " + h.pdv + " · " + h.turno + " · " + h.data}
      acoes={<Situacao texto={texto} tom={tom} />}
      grupo="Fechamento"
      pares={[
        ...(h.codigo
          ? ([
              ["Identificador do caixa", h.codigo],
              ["Grupo › subgrupo", (h.grupo || "—") + " › " + (h.subgrupo || "—")],
            ] as Par[])
          : []),
        ["Fechamento executado por", h.fechadoPor],
        ["Gerente", h.supervisor ?? ""],
        ["Abertura → fechamento", h.abertura + " → " + h.fechamento],
        ["Lacre de fechamento usado", h.lacreFechamento],
        ["Lacre reservado pela Tesouraria", h.lacreReservado],
      ]}
    >
      {h.lacreFechamento !== h.lacreReservado ? (
        <Alerta>O lacre de fechamento não bate com o reservado pela Tesouraria. Resolva antes de confirmar.</Alerta>
      ) : null}
      {h.observacao ? <Nota texto={"Observação do operador: " + h.observacao} /> : null}
    </Bloco>
  );
}

function Contagem({ h }: { h: LinhaDeCaixa }) {
  const c = h.contagem;
  const correcoes = c.correcoes as { de: number; para: number; justificativa: string }[];
  return (
    <Bloco
      titulo="Contagem e diferença"
      grupo="Contagem"
      pares={[
        ["Cédulas", moeda(c.especie)],
        ["Moedas", moeda(c.moedas)],
        ["Contado", moeda(h.contado)],
        ["Esperado (sistema)", moeda(h.esperado)],
        ["Diferença", sinal(h.diferenca)],
      ]}
    >
      <p className={"caixa-diferenca " + classeDif(h.diferenca)}>
        {h.diferenca < 0
          ? "▼ Falta de " + moeda(-h.diferenca) + ": quebra registrada no fechamento."
          : h.diferenca > 0
            ? "▲ Sobra de " + moeda(h.diferenca) + ": sem quebra, Tesouraria avisada."
            : "✓ Bateu: sem diferença."}
      </p>
      {correcoes.length ? (
        <Nota
          texto={
            "Correções da contagem (a primeira fica no histórico): " +
            correcoes.map((x) => moeda(x.de) + " → " + moeda(x.para) + " (" + x.justificativa + ")").join(" · ")
          }
        />
      ) : null}
    </Bloco>
  );
}

function Quebra({ h }: { h: LinhaDeCaixa }) {
  if (!(h.diferenca < 0)) return null;
  const q = h.quebraAceita;
  const d = q ? caixa().estado.despesasColaborador.find((x) => x["id"] === q.despesaId) : null;
  return (
    <Bloco
      titulo="Quebra de caixa"
      grupo="Aceite e despesa"
      pares={[
        ["Valor da quebra", moeda(-h.diferenca)],
        ["Aceite do operador", q ? q.por + " · " + q.em : "Ainda não aceita"],
        ...(d
          ? ([
              ["Despesa de colaborador", "DES - " + d["tipo"] + " · " + d["colaborador"] + " · " + d["data"]],
              ["Desconto", "Na folha de pagamento (DES - Folha de Pagamento), no fim do mês"],
            ] as Par[])
          : []),
      ]}
    >
      <Nota texto="Ao aceitar, o operador lança a quebra em DES - Quebra de caixa (despesa de colaborador) e o desconto chega à folha pelo DES - Folha de Pagamento. Na casca o lançamento fica só na memória: a folha de pagamento ainda não o lê." />
    </Bloco>
  );
}

/** Despesas, mercadorias e retiradas lançadas no turno (P-66, só telas). */
function Saidas({ lista }: { lista: Saida[] }) {
  if (!lista.length) return null;
  const nome = Object.fromEntries(TIPOS_SAIDA);
  const mudou = (x: Saida) => {
    const c = x.correcoes?.[x.correcoes.length - 1];
    return x.cancelada
      ? " · cancelado por " + x.cancelada.por + " às " + x.cancelada.em
      : c
        ? " · corrigido por " + c.por + " às " + c.em
        : "";
  };
  return (
    <Secao titulo="Despesas, Mercadorias e Retiradas" contador={lista.length}>
      <Corpo>
        <div className="compras-lista">
          {lista.map((x) => (
            <LinhaDaLista
              key={x.id}
              titulo={nome[x.tipo] + " · " + x.descricao + (x.cancelada ? " (cancelado)" : "")}
              detalhe={
                x.hora +
                " · " +
                (x.forma === "dinheiro" ? "Dinheiro do caixa" : "Outra forma (fora do caixa)") +
                " · " +
                x.por +
                mudou(x)
              }
              direita={<span className="caixa-dinheiro">{moeda(x.valor)}</span>}
            />
          ))}
        </div>
      </Corpo>
    </Secao>
  );
}

function Folha({ h }: { h: LinhaDeCaixa }) {
  const campos = h.folha.campos;
  const linhas = FORMAS.map(([rotulo, k, cartao]) =>
    compararLinha({
      rotulo,
      folha: centavos(campos[k]),
      pdv: h.pdvForma[rotulo] || 0,
      maq: cartao ? centavos(h.maquininha[k]) : undefined,
    }),
  );
  const parar = linhas.filter((l) => l.problemas.length).length;
  const maquininhas = h.maquininhas || [];
  return (
    <Secao
      titulo="Folha digital × PDV × Maquininha"
      acoes={
        <Situacao
          texto={parar ? parar + (parar === 1 ? " linha" : " linhas") + " para conferir" : "Tudo confere"}
          tom={parar ? "atencao" : "positivo"}
        />
      }
    >
      <Comparativo linhas={linhas} />
      <Corpo>
        <Formulario>
          <Grupo
            titulo="Totais da folha"
            linhas={
              <Leituras
                pares={[
                  ["Troco inicial", campos["trocoInicial"] ?? ""],
                  ["CLIENTES (VND/TRANS)", campos["clientes"] ?? ""],
                  ["Total impresso", campos["total"] ?? ""],
                  ["Saldo final dinheiro", campos["saldoFinal"] ?? ""],
                ]}
              />
            }
          >
            <Nota texto="Folha e maquininha só informam: divergência delas não vira quebra. Só a diferença da contagem física gera quebra." />
            {maquininhas.length > 1 ? (
              <Nota
                texto={"Maquininha = soma dos relatórios de " + maquininhas.map((m) => m.rotulo).join(" + ") + "."}
              />
            ) : null}
            {maquininhas
              .filter((m) => m.desde)
              .map((m, i) => (
                <Nota
                  key={i}
                  texto={
                    "Troca de maquininha: " + m.rotulo + " em uso desde " + m.desde + ". Motivo: " + m.motivo + "."
                  }
                />
              ))}
            {h.folha.correcao ? <Alerta>{"Correção manual da folha: " + h.folha.correcao}</Alerta> : null}
          </Grupo>
        </Formulario>
      </Corpo>
    </Secao>
  );
}

/** Paradas do computador (PDV desligado) gravadas no turno: de quando até quando e por quê. */
function Paradas({ h }: { h: LinhaDeCaixa }) {
  const paradas = h.paradas as { desde: string; ate: string; motivos: string[]; outro: string }[];
  return (
    <Secao titulo="Paradas do computador" contador={paradas.length}>
      <Corpo>
        {paradas.length ? (
          <div className="compras-lista">
            {paradas.map((p, i) => (
              <LinhaDaLista
                key={i}
                titulo={p.desde + " → " + p.ate}
                detalhe={p.motivos.join(", ") + (p.outro ? " (" + p.outro + ")" : "")}
              />
            ))}
          </div>
        ) : (
          <Nota texto="Nenhuma parada do PDV registrada neste turno." />
        )}
      </Corpo>
    </Secao>
  );
}

function Transferencias({ h }: { h: LinhaDeCaixa }) {
  const C = caixa();
  const retorno = h.retornoId ? C.transferencia(h.retornoId) : null;
  return (
    <Secao titulo="Transferências do fechamento">
      <Tabela
        colunas={[
          ["Lançamento", (t) => t.id],
          ["Tipo", (t) => TIPO[t.tipo] || t.tipo],
          ["Valor", (t) => moeda(t.valor), "caixa-num"],
          ["Lacre", (t) => t.lacre || "Sem lacre"],
          [
            "Situação",
            (t) => {
              const [texto, tom] = SITUACAO_TR[t.situacao]!;
              return <Situacao texto={texto} tom={tom} />;
            },
          ],
        ]}
        linhas={C.estado.transferencias.filter((t) => t.caixaId === h.id)}
        chave={(t) => t.id}
        vazio="Nenhuma transferência ligada a este caixa (nada contado)."
      />
      <Corpo>
        <Nota
          texto={
            !retorno
              ? "Sem retorno ao Cofre (nada contado)."
              : retorno.situacao === "pendente"
                ? "Retorno final ainda não recebido: a Tesouraria o confere (contagem e lacre) em CNT - Tesouraria."
                : "Retorno final " +
                  (retorno.situacao === "recebida" ? "recebido pelo Cofre." : "com divergência registrada.")
          }
        />
      </Corpo>
    </Secao>
  );
}

function Provas({ h }: { h: LinhaDeCaixa }) {
  const avisos = caixa().estado.notificacoes.filter((n) => h.desta_sessao && String(n["titulo"]).includes(h.operador));
  return (
    <Secao titulo="Provas e avisos">
      <Corpo>
        <Nota
          texto={
            "Provas: Folha de fechamento " +
            h.anexos.folha +
            " · Folha CREARE " +
            h.anexos.creare +
            " · Comprovantes de cartão " +
            h.anexos.comprovantes +
            ". Vendas canceladas no turno: " +
            h.canceladas +
            " (auditoria, fora dos totais)."
          }
        />
        <Nota
          texto={
            avisos.length
              ? "Notificações geradas: " +
                avisos.map((n) => n["tipo"] + " → " + n["para"] + " (" + n["titulo"] + ")").join(" · ")
              : "Nenhuma notificação gerada por este fechamento."
          }
        />
      </Corpo>
    </Secao>
  );
}

const Historico = ({ h }: { h: LinhaDeCaixa }) => (
  <Secao titulo="Histórico da conferência" contador={h.conferencias.length}>
    <Corpo>
      {h.conferencias.length ? (
        <div className="compras-lista">
          {h.conferencias.map((c, i) => (
            <LinhaDaLista
              key={i}
              titulo={c.resultado === "conferido" ? "Conferido" : "Divergência registrada"}
              detalhe={c.por + " · " + c.em + (c.observacao ? " · " + c.observacao : "")}
            />
          ))}
        </div>
      ) : (
        <Nota texto="Ainda não conferido. Nada é apagado: cada decisão fica aqui." />
      )}
    </Corpo>
  </Secao>
);

/** O dossiê completo (Tesouraria e Financeiro); a decisão vem depois dele. */
export const Dossie = ({ h }: { h: LinhaDeCaixa }) => (
  <>
    <Quem h={h} />
    <Contagem h={h} />
    <Quebra h={h} />
    <Saidas lista={h.saidas || []} />
    <Folha h={h} />
    {/* Início das vendas = a primeira venda do PDV, lida da API na Abertura (P-66 item 1; sem ajuste manual). */}
    <Bloco
      titulo="Abertura e início das vendas"
      grupo="Horários"
      pares={[
        ["Abertura" + (h.pelaPrimeiraVenda ? " (primeira venda do PDV)" : ""), h.abertura],
        ["Folha do CREARE começa às", h.periodoFolha || "—"],
      ]}
    >
      <Nota
        texto={
          h.pelaPrimeiraVenda
            ? "A abertura é a hora da primeira venda do PDV, lida da API de vendas."
            : "A abertura é a hora em que o caixa foi aberto (o PDV não tinha venda na API)."
        }
      />
    </Bloco>
    <Paradas h={h} />
    <Transferencias h={h} />
    <Provas h={h} />
    <Historico h={h} />
  </>
);

/** Detalhe da Gerência: sem contagem cega, diferença, folha comparada, correções nem conferência da Tesouraria. */
export function DetalheGerencia({ l }: { l: LinhaDeCaixa }) {
  const a = caixa().estado.abertura;
  const fechado = l.status === "fechado";
  const pares: Par[] = fechado
    ? [
        ["Fechamento executado por", l.fechadoPor],
        ["Lacre de fechamento", l.lacreFechamento],
        ["Supervisor responsável", l.supervisor ?? ""],
      ]
    : [
        ...(l.codigo ? ([["Identificador do caixa", l.codigo]] as Par[]) : []),
        ["Responsável", l.sessao && a ? a.responsavel : l.operador],
        ["Lacre de abertura", l.sessao && a ? String(a["lacre"] ?? "") : "Não registrado"],
        ["Lacre de fechamento", "Sem lacre (ainda aberto)"],
      ];
  return (
    <>
      <Bloco
        titulo={"Detalhe · " + l.pdv + " · " + l.turno + " · " + l.data}
        grupo="Responsáveis e lacres"
        pares={pares}
      >
        <Nota
          texto={
            l.sessao && a && a.divergencia
              ? "Conferência de abertura (malote): divergente, " +
                moeda(a.divergencia) +
                " em relação ao declarado. Motivo: " +
                String(a["motivoDivergencia"])
              : "Conferência de abertura do malote: convergente."
          }
        />
        {fechado ? (
          <Nota
            texto={
              "Provas do fechamento: Folha de fechamento " +
              l.anexos.folha +
              " · Folha CREARE " +
              l.anexos.creare +
              " · Comprovante de cartão " +
              l.anexos.comprovantes +
              "."
            }
          />
        ) : null}
        <Nota texto="Alterado após o fechamento: não. Vendas canceladas são auditoria e não entram nos totais." />
        <Nota texto="A contagem cega, as correções e a conferência da Tesouraria não aparecem para a Gerência." />
      </Bloco>
      {fechado ? <Paradas h={l} /> : null}
    </>
  );
}
