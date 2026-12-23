import { useState } from "react";
import { BotaoIcone, Svg } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR, hoje } from "../../site/formato.ts";
import { site, type Pessoa } from "../../site/globais.ts";
import { cancelarExcecao, emMemoria } from "./dados.ts";
import * as E from "./escala.ts";
import { JanelaDoHistorico, JanelaDoIntervalo } from "./JanelasDoLancamento.tsx";
import { AvisoDeLeitura, NAO_SALVOU } from "./Pecas.tsx";
import { textoDaFolga, textoDoIntervalo, textoDoModelo, textoDosDias } from "./regras.ts";
import type { Excecao } from "./tipos.ts";

const RELOGIO = "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z";
const COLUNAS = ["Colaborador", "Cargo", "Horário / Escala", "Trabalho", "Folga", "Intervalo", "Desde", "Ações"];

type Aberta = { tipo: "historico" | "intervalo"; p: Pessoa };

/** Quem tem horário / escala vinculado, com o que vale hoje e o que já está programado. */
export function Vinculados({
  versao,
  desenhar,
  avisar,
}: {
  /** Muda a cada abertura e gravação: a tabela nasce de novo, sem a busca nem a ordem que a barra de baixo deixou nas linhas. */
  versao: number;
  desenhar: () => void;
  avisar: (texto: string) => void;
}) {
  const [janela, setJanela] = useState<Aberta | null>(null);
  const d = emMemoria();
  const pessoas = versao
    ? site()
        .CicluzPeople!.get()
        .people.filter((p) => E.vinculosDaPessoa(d, p.id).length)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    : [];
  const fechar = () => setJanela(null);
  return (
    <>
      <h3 className="uniforms-heading">Colaboradores vinculados</h3>
      <p className="profiles-note">
        {pessoas.length
          ? pessoas.length + " colaborador(es) com horário / escala vinculado."
          : "Nenhum colaborador com horário / escala vinculado."}
      </p>
      <div className="uniforms-table-wrap">
        <AvisoDeLeitura />
        {pessoas.length ? (
          <Tabela key={versao} cabecalho={COLUNAS}>
            {pessoas.map((p) => (
              <Linha key={p.id} p={p} abrir={(tipo) => setJanela({ tipo, p })} />
            ))}
          </Tabela>
        ) : null}
      </div>
      {janela?.tipo === "historico" ? <JanelaDoHistorico p={janela.p} aoFechar={fechar} /> : null}
      {janela?.tipo === "intervalo" ? (
        <JanelaDoIntervalo
          p={janela.p}
          aoFechar={fechar}
          depois={(cadastro) => {
            desenhar();
            avisar("Intervalo de " + janela.p.name + ' atualizado. O cadastro "' + cadastro + '" não foi alterado.');
          }}
        />
      ) : null}
    </>
  );
}

function Linha({ p, abrir }: { p: Pessoa; abrir: (tipo: Aberta["tipo"]) => void }) {
  const d = emMemoria(),
    dia = hoje();
  const v = E.vigente(d, p.id, dia);
  const m = v.jornada;
  const futuro = E.vinculosFuturos(d, p.id, "jornada", dia)[0];
  const desde = E.vinculoNoDia(d, p.id, "jornada", dia) || v.shiftLink || v.scaleLink;
  const antigo = E.nomeDoAntigo(v);
  const semCadastro = futuro ? "A partir de " + dataBR(futuro.from) : "—";
  const trabalho = m
    ? textoDoModelo(m)
    : v.scale
      ? textoDosDias(v.scale.days) + (v.shift ? " · " + v.shift.start + " às " + v.shift.end : "")
      : "—";
  return (
    <tr className={p.status !== "ATIVO" ? "is-cancelled" : undefined}>
      <Celula texto={p.name} nota={m && !m.active ? "Cadastro inativo" : ""} />
      <td>{p.jobName || "—"}</td>
      <Celula texto={m?.name ?? (antigo || semCadastro)} nota={antigo ? "Cadastro antigo" : ""} />
      <td>{trabalho}</td>
      <td>{v.scale ? textoDaFolga(v.scale.days) : "—"}</td>
      <Celula
        texto={v.shift ? textoDoIntervalo(v.breakStart, v.breakEnd) : "—"}
        nota={v.ownBreak ? "Individual" : ""}
      />
      <Celula
        texto={desde ? dataBR(desde.from) : "—"}
        nota={futuro ? "Muda em " + dataBR(futuro.from) + ": " + (E.cadastroDoVinculo(d, futuro)?.name || "—") : ""}
      />
      <td className="uniforms-row-actions">
        <BotaoIcone
          rotulo={"Histórico de horário / escala de " + p.name}
          icone="ver"
          onClick={() => abrir("historico")}
        />
        {m && p.status === "ATIVO" ? (
          <button
            className="uniforms-icon-action is-accent"
            type="button"
            data-tip={"Intervalo individual de " + p.name}
            aria-label={"Intervalo individual de " + p.name}
            onClick={() => abrir("intervalo")}
          >
            <Svg d={RELOGIO} />
          </button>
        ) : null}
      </td>
    </tr>
  );
}
/** Célula com uma segunda linha pequena. */
const Celula = ({ texto, nota }: { texto: string; nota: string }) => (
  <td>
    {texto}
    {nota ? (
      <>
        <br />
        <small>{nota}</small>
      </>
    ) : null}
  </td>
);

/** Folgas e exceções lançadas antes da Escala Individual: só histórico; cancelar não apaga. */
export function ExcecoesAntigas({ versao, desenhar }: { versao: number; desenhar: () => void }) {
  const [cancelar, setCancelar] = useState<Excecao | null>(null);
  const d = emMemoria();
  const lista = d.exceptions.filter((x) => !x.cancelledAt).sort((a, b) => b.date.localeCompare(a.date));
  const nome = (id: string) => site().CicluzPeople?.byId(id)?.name || "—";
  const vazia = !lista.length;
  return (
    <>
      <h3 className="uniforms-heading" hidden={vazia}>
        Folgas e exceções anteriores
      </h3>
      <p className="profiles-note" hidden={vazia}>
        Registros feitos antes da Escala Individual, mantidos como histórico. Novas folgas e trocas são lançadas por
        semana em DES - Escala Individual.
      </p>
      <div className="uniforms-table-wrap" hidden={vazia}>
        {vazia ? null : (
          <Tabela key={versao} cabecalho={["Data", "Colaborador", "Tipo", "Escala na data", "Observação", "Ações"]}>
            {lista.map((x) => (
              <tr key={x.id}>
                <td>{dataBR(x.date)}</td>
                <td>{nome(x.personId)}</td>
                <td>{x.kind}</td>
                <td>{E.escalaPorId(d, x.scaleId)?.name || "—"}</td>
                <td>{x.note || "—"}</td>
                <td className="uniforms-row-actions">
                  <BotaoIcone
                    rotulo={"Cancelar registro de " + x.kind}
                    icone="proibido"
                    onClick={() => setCancelar(x)}
                  />
                </td>
              </tr>
            ))}
          </Tabela>
        )}
      </div>
      {cancelar ? (
        <Janela
          titulo="Cancelar este registro?"
          rotuloSalvar="Cancelar registro"
          salvar={() => (cancelarExcecao(cancelar.id) ? null : NAO_SALVOU)}
          aoFechar={() => setCancelar(null)}
          depois={desenhar}
        >
          <p className="uniforms-confirm-text">
            {cancelar.kind +
              " de " +
              nome(cancelar.personId) +
              " em " +
              dataBR(cancelar.date) +
              " ficará marcada como cancelada. O registro não é apagado."}
          </p>
        </Janela>
      ) : null}
    </>
  );
}
