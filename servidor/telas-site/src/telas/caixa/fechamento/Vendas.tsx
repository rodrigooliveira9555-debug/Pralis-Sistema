import { moeda, TOLERANCIA_FOLHA_MIN } from "@cicluz/shared/caixa/motor.ts";
import type { Fechamento } from "@cicluz/shared/caixa/tipos.ts";
import { Linha, Quadro, Secao, valorInicial } from "../../../componentes/JanelaDoSite.tsx";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { Acoes, Cadeado, QuadroDeLeituras } from "../pecas-formulario.tsx";
import { LinhaDinheiro } from "../dinheiro.tsx";
import { Alerta, LinhaCampo, Situacao } from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import { anexarFolha, CAMPOS_FOLHA, ctx, somaContada } from "./regras.ts";

// Caixa — Fechamento, etapa 1: a contagem cega (cédulas e moedas), a folha do CREARE (leitura simulada) e o início das vendas. Mesmo HTML
// de dist/caixa/fechamento-vendas.js e fechamento-inicio.js.

type Etapa = { f: Fechamento; pintar: () => void };

function Contagem({ f, pintar }: Etapa) {
  const C = caixa();
  const c = f.contagem;
  const r = c.registrada;
  // Contagem cega: nada do sistema à vista, só a soma do que foi digitado; o esperado aparece na etapa 4.
  const cega = C.aCegas();
  const trancada = Boolean(r) && !ctx.corrigindoContagem;
  return (
    <>
      <Secao titulo="1 · Contagem do dinheiro">
        <Quadro>
          {(
            [
              ["especie", "Cédulas (R$)"],
              ["moedas", "Moedas (R$)"],
            ] as const
          ).map(([chave, rotulo]) => (
            <LinhaDinheiro
              key={chave}
              rotulo={rotulo}
              valor={c[chave]}
              obrigatorio
              soLeitura={trancada}
              aoDigitar={(v) => {
                c[chave] = v;
                pintar();
              }}
            />
          ))}
          <Linha rotulo="Total contado">
            <span className="transferencia-linha-valor">{moeda(somaContada(f))}</span>
          </Linha>
        </Quadro>
        <Nota
          texto={
            cega
              ? "Aqui nada vem do sistema. Conte as cédulas e as moedas do caixa e informe os dois totais; o esperado só aparece na etapa 4."
              : "Fechamento normal: conte as cédulas e as moedas do caixa e informe os dois totais; o esperado do sistema está à vista abaixo."
          }
        />
        {!cega && !r ? <Nota texto={"Esperado (sistema): " + moeda(C.resumo()!.saldo) + "."} /> : null}
        {r ? (
          <Cadeado
            texto={
              "Contagem registrada às " +
              r.em +
              ": " +
              moeda(r.total) +
              (C.estado.perfil === "gerente" || !cega ? " · esperado " + moeda(r.esperado) : "")
            }
          />
        ) : null}
        {r && !ctx.corrigindoContagem ? (
          <Acoes esquerda>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                ctx.corrigindoContagem = true;
                pintar();
              }}
            >
              Corrigir contagem
            </button>
          </Acoes>
        ) : null}
        {r && r.correcoes.length ? (
          <Nota
            texto={
              "Correções: " +
              r.correcoes.map((x) => moeda(x.de) + " → " + moeda(x.para) + " (" + x.justificativa + ")").join(" · ")
            }
          />
        ) : null}
      </Secao>
      {r && ctx.corrigindoContagem ? (
        <Secao titulo="Correção da contagem">
          <Quadro>
            <LinhaCampo rotulo="Por que a contagem mudou?" obrigatorio>
              <input
                ref={valorInicial(ctx.justContagem)}
                type="text"
                autoComplete="off"
                onInput={(e) => {
                  ctx.justContagem = e.currentTarget.value;
                  pintar();
                }}
              />
            </LinhaCampo>
          </Quadro>
          <Nota texto="Obrigatório, mínimo 5 letras. A primeira contagem fica no histórico." />
        </Secao>
      ) : null}
    </>
  );
}

/** O resumo do período: o início das vendas é a primeira venda do PDV, lida da API na Abertura (P-66 item 1; sem ajuste manual). */
function InicioDasVendas({ f }: { f: Fechamento }) {
  const a = caixa().estado.abertura!;
  const t = caixa().estado.turno!;
  const n = t.semCaixa.length;
  return (
    <Secao titulo="Abertura e início das vendas">
      <QuadroDeLeituras
        pares={[
          [
            "Abertura" + (a.pelaPrimeiraVenda ? " (primeira venda do PDV)" : ""),
            a.abertoEm + (a.pelaPrimeiraVenda && a["fontePrimeiraVenda"] === "demo" ? " (simulada)" : ""),
          ],
          ...(f.corte ? ([["Corte das vendas", f.corte]] as [string, string][]) : []),
          ["Vendas deste caixa", String(t.vendas.length)],
          ["Vendas do PDV sem caixa", n ? String(n) : "Nenhuma"],
        ]}
      />
      {n ? (
        <Nota
          texto={
            n +
            (n === 1 ? " venda do PDV foi feita" : " vendas do PDV foram feitas") +
            " antes da abertura deste caixa e " +
            (n === 1 ? "está sem caixa" : "estão sem caixa") +
            "."
          }
        />
      ) : null}
      <Nota texto="A abertura é a hora da primeira venda do PDV, lida da API de vendas (sem venda na API, a hora em que o caixa foi aberto). As vendas do PDV a partir dela entram neste caixa. Não há ajuste manual." />
    </Secao>
  );
}

/** Os valores lidos da folha; destravados, pedem o motivo da mudança. */
function ValoresDaFolha({ f, pintar }: Etapa) {
  const fo = f.folha;
  if (!fo.campos) return null;
  const c = caixa().compararFolha(fo.periodoDe);
  return (
    <>
      <Secao titulo="Valores lidos da folha (R$)">
        <Quadro>
          {CAMPOS_FOLHA.map(([k, rotulo, compara]) => (
            <LinhaDinheiro
              key={k + ctx.vezFolha}
              rotulo={rotulo + (compara ? "" : " (só exibido)")}
              valor={fo.campos![k] ?? ""}
              placeholder=""
              soLeitura={fo.travados}
              aoDigitar={(v) => {
                fo.campos![k] = v;
              }}
            />
          ))}
        </Quadro>
        {fo.travados ? (
          <Acoes esquerda>
            <Cadeado texto="Valores lidos pela folha ficam travados." />
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                fo.travados = false;
                pintar();
              }}
            >
              Corrigir manualmente
            </button>
          </Acoes>
        ) : null}
      </Secao>
      {fo.travados ? null : (
        <Secao titulo="Correção manual da folha">
          <Quadro>
            <LinhaCampo rotulo="Por que o valor mudou?" obrigatorio>
              <input
                ref={valorInicial(fo.correcao)}
                type="text"
                autoComplete="off"
                onInput={(e) => {
                  fo.correcao = e.currentTarget.value;
                  pintar();
                }}
              />
            </LinhaCampo>
          </Quadro>
          <Nota texto='Explique em pelo menos 5 letras. Fica registrado em "Correções manuais" no relatório final e no dossiê da Tesouraria.' />
        </Secao>
      )}
      {/* O "Período de" da folha contra o início das vendas: tolerância de 2 min, só aviso. */}
      {!c ? null : c.confere ? (
        <Situacao
          texto={
            "Horário da folha confere com o início das vendas (" +
            c.periodo +
            ", tolerância de " +
            TOLERANCIA_FOLHA_MIN +
            " min)"
          }
          tom="positivo"
        />
      ) : (
        <Alerta>
          {"A folha do CREARE começa às " +
            c.periodo +
            (c.depois ? ", depois do início das vendas (" : ", antes do início das vendas (") +
            c.inicio +
            "). Confira se é a folha deste turno."}
        </Alerta>
      )}
    </>
  );
}

export function EtapaVendas({ f, pintar }: Etapa) {
  return (
    <>
      <Contagem f={f} pintar={pintar} />
      <Secao titulo="2 · Relatório de fechamento do PDV">
        <QuadroDeLeituras pares={[["Relatório anexado", String(f.folha.anexo || "Nenhum")]]} />
        <Nota texto="Fotografe ou anexe o relatório de fechamento impresso do PDV. A leitura acontece ao anexar e os valores lidos ficam travados; no principal uma IA lê, aqui a leitura é simulada." />
        <Acoes esquerda>
          <button
            key={f.folha.anexo ? "trocar" : "anexar"}
            className="btn secondary"
            type="button"
            onClick={() => void anexarFolha(f).then(pintar)}
          >
            {f.folha.anexo ? "Trocar relatório (simulado)" : "Anexar relatório (simulado)"}
          </button>
        </Acoes>
      </Secao>
      <InicioDasVendas f={f} />
      <ValoresDaFolha f={f} pintar={pintar} />
    </>
  );
}
