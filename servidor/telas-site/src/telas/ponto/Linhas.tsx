import type { ReactNode } from "react";
import type { PessoaNoDia } from "@cicluz/shared/dp/ponto-respostas.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import * as R from "./regras.ts";
import * as S from "./resumo.ts";

// As três linhas de um dia (ESP §5): Previsto (horário do posto), Realizado (as batidas brutas, como vieram do arquivo) e Ajustado
// (o que vale em cada posição: o encaixe automático ou o ajuste, que é uma camada à parte). Mesmo HTML da tabela antiga do ponto
// (classes folha-tabela / ponto-tabela em dist/ui-foundation.css).

export const Th = ({ classe, children, colunas }: { classe: string; children: ReactNode; colunas?: number }) => (
  <th className={classe} scope={colunas ? "colgroup" : "col"} colSpan={colunas}>
    {children}
  </th>
);

/** Cabeçalho: primeira coluna (Colaborador ou Dia), a linha, as quatro posições e a situação. */
export const Cabecalho = ({ primeira }: { primeira: string }) => (
  <thead>
    <tr>
      <Th classe="folha-canto">{primeira}</Th>
      <Th classe="folha-sub">Linha</Th>
      {R.ROTULOS_POSICAO.map((r, i) => (
        <Th key={r} classe={"folha-sub" + (i === 0 ? " ponto-grupo-ini" : "")}>
          {r}
        </Th>
      ))}
      <Th classe="folha-sub ponto-grupo-ini ponto-situacao">Situação</Th>
    </tr>
  </thead>
);

const Cel = ({ texto, alerta, dica, inicio }: { texto: string; alerta?: boolean; dica?: string; inicio?: boolean }) => (
  <td
    className={"ponto-hora" + (inicio ? " ponto-grupo-ini" : "") + (alerta ? " folha-dif diferente" : "")}
    title={dica || undefined}
  >
    {texto}
  </td>
);
const Larga = ({ texto, dica }: { texto: string; dica?: string }) => (
  <td className="ponto-hora ponto-sem-conplus ponto-grupo-ini" colSpan={4} title={dica || undefined}>
    {texto}
  </td>
);

export function LinhasDoDia({
  p,
  titulo,
  detalhe,
  coberto,
  ajustar,
}: {
  p: PessoaNoDia;
  titulo: string;
  detalhe: string;
  coberto: boolean;
  /** Abre a janela de ajuste; sem ela, a pessoa só consulta. */
  ajustar?: (() => void) | undefined;
}) {
  const prev = R.linhaPrevista(p);
  const exemplo = R.temExemplo(p);
  const trabalho = p.previsto.tipo === "trabalho";
  const sobras = p.dia.sobras.map((b) => b.hora).join(", ");
  return (
    <>
      <tr className="ponto-linha-conf">
        <th className="folha-pessoa" scope="rowgroup" rowSpan={3}>
          <div className="folha-pessoa-miolo">
            <span>{titulo}</span>
            <small>{detalhe}</small>
          </div>
        </th>
        <th className="folha-sub" scope="row">
          Previsto
        </th>
        {"horas" in prev ? (
          prev.horas.map((h, i) => <Cel key={i} texto={h ?? "—"} inicio={i === 0} />)
        ) : (
          <Larga texto={prev.texto} />
        )}
        <td className="ponto-estado ponto-grupo-ini" rowSpan={3}>
          <div className="ponto-estado-miolo">
            <span className="ponto-estado-texto">
              <span className={"pill " + S.corDaSituacao(p.dia.situacao)}>{R.textoSituacao(p)}</span>
              {p.dia.motivo ? <small>{p.dia.motivo}</small> : null}
              {sobras ? <small>{"Batida a mais: " + sobras}</small> : null}
            </span>
            {ajustar && trabalho ? (
              <BotaoIcone
                rotulo={"Ajustar o ponto de " + p.nome + " em " + titulo}
                icone="editar"
                destaque
                onClick={ajustar}
              />
            ) : null}
          </div>
        </td>
      </tr>
      <tr className="ponto-linha-conf">
        <th className="folha-sub" scope="row">
          Realizado
        </th>
        <Larga
          texto={R.textoRealizado(p, coberto) + (exemplo ? " · exemplo" : "")}
          dica={exemplo ? "Batidas do arquivo de exemplo (simulado)" : p.batidas.length ? "Batidas do relógio" : ""}
        />
      </tr>
      <tr className="ponto-linha-conf">
        <th className="folha-sub" scope="row">
          Ajustado
        </th>
        {trabalho ? (
          R.POSICOES.map((x, i) => {
            const c = R.celulaAjustada(p.dia.posicoes.find((y) => y.posicao === x));
            return <Cel key={x} texto={c.texto} alerta={c.alerta} dica={c.dica} inicio={i === 0} />;
          })
        ) : (
          <Larga texto="—" />
        )}
      </tr>
    </>
  );
}
