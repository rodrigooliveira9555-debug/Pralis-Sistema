import { useRef, useState } from "react";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import { dataBR } from "../../site/formato.ts";
import type { ControleOcorrencias } from "./controle.ts";
import * as R from "./regras.ts";
import { doSite } from "./site.ts";
import type { Ocorrencia } from "./tipos.ts";
import type { EstadoDosDados } from "./dados.ts";

// Lista das ocorrências (aba Ocorrências): a busca pelo nome e, num toque, os filtros de tipo e situação; cada ocorrência é uma linha
// (o nome, o tipo, a categoria e a data, e a situação, o aviso e o atestado na ponta) que abre a ocorrência com o que fazer com ela
// (Janelas.tsx). Antes: tabela de 9 colunas com até cinco botões de ícone em cada linha.

export function Lista({ ctl, d }: { ctl: ControleOcorrencias; d: EstadoDosDados }) {
  const [f, mudar] = useState<R.Filtro>({ busca: "", tipo: "", situacao: "" });
  const [verFiltros, setVerFiltros] = useState(false);
  const busca = useRef<HTMLInputElement>(null);
  const todas = d.dados.records;
  const lista = R.ordenar(R.filtrar(todas, f));
  const filtrando = Boolean(f.busca.trim() || f.tipo || f.situacao);
  const filtrosAbertos = verFiltros || Boolean(f.tipo || f.situacao);
  const situacoes = [...new Set(todas.map((r) => r.status))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const tipos = [...new Set(todas.map((r) => r.type))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", situacao: "" });
    busca.current?.focus();
  };
  const frase = !d.carregado
    ? d.lendo
      ? "Carregando ocorrências…"
      : "Lista indisponível: o servidor não respondeu."
    : filtrando
      ? "Mostrando " + lista.length + " de " + R.conta(todas.length, "ocorrência", "ocorrências") + "."
      : todas.length
        ? R.fraseDaLista(todas.length)
        : "";
  return (
    <div className="uniforms-history">
      <QuadroHistorico
        rotulo="Lançamento de Ocorrência"
        dica="Registrar nova ocorrência"
        aoNovo={() => ctl.novo()}
        total={todas.length}
      >
        {todas.length > 1 ? (
          <div className="form-fields uniforms-selector exames-filtros">
            <label>
              Buscar
              <input
                ref={busca}
                type="search"
                placeholder="Nome do colaborador…"
                aria-label="Buscar ocorrência pelo colaborador"
                onInput={(ev) => {
                  const v = ev.currentTarget.value;
                  mudar((a) => ({ ...a, busca: v }));
                }}
              />
            </label>
            <button
              className="btn ghost exames-filtros-botao"
              type="button"
              aria-expanded={filtrosAbertos}
              aria-controls="ocorrencias-mais-filtros"
              onClick={() => setVerFiltros(!filtrosAbertos)}
            >
              {filtrosAbertos ? "Menos filtros" : "Filtrar por tipo e situação"}
            </button>
            <div id="ocorrencias-mais-filtros" className="exames-mais-filtros" hidden={!filtrosAbertos}>
              <Escolha
                rotulo="Tipo"
                nome="Tipo de ocorrência"
                valor={f.tipo}
                opcoes={tipos}
                aoMudar={(tipo) => mudar((a) => ({ ...a, tipo }))}
              />
              <Escolha
                rotulo="Situação"
                nome="Situação da ocorrência"
                valor={f.situacao}
                opcoes={situacoes}
                aoMudar={(situacao) => mudar((a) => ({ ...a, situacao }))}
              />
            </div>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {frase}
        </p>
        {!d.carregado ? null : !todas.length ? (
          <div className="compras-vazio exames-vazio">
            <b>Nenhuma ocorrência registrada.</b>
            <p>
              Toque em Lançamento de Ocorrência e siga as etapas: quem e o quê, categoria e dias, motivo e documentos,
              situação e aviso, e a revisão. Depois, toque na ocorrência aqui para ver, editar ou cancelar.
            </p>
          </div>
        ) : lista.length ? (
          <div className="compras-lista exames-lista ocorrencias-lista" role="group" aria-label="Ocorrências lançadas">
            {lista.map((r) => (
              <LinhaDaOcorrencia key={r.id} ctl={ctl} r={r} />
            ))}
          </div>
        ) : (
          <div className="compras-vazio exames-vazio">
            <b>Nenhuma ocorrência com estes filtros.</b>
            <button className="btn secondary" type="button" onClick={limpar}>
              Limpar os filtros
            </button>
          </div>
        )}
      </QuadroHistorico>
    </div>
  );
}

function Escolha(p: { rotulo: string; nome: string; valor: string; opcoes: string[]; aoMudar: (v: string) => void }) {
  return (
    <label>
      {p.rotulo}
      <select aria-label={p.nome} value={p.valor} onChange={(ev) => p.aoMudar(ev.currentTarget.value)}>
        <option value="">Todos</option>
        {p.opcoes.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Uma linha por ocorrência: tocar abre a ocorrência (o que fazer com ela). */
function LinhaDaOcorrencia({ ctl, r }: { ctl: ControleOcorrencias; r: Ocorrencia }) {
  const S = doSite();
  const comunicado = S.CicluzOcorrenciasAvisoTela?.rotuloComunicado(r) || r.communicated;
  const atestado = S.CicluzOcorrenciasAtestadoTela?.rotulo(r) || "";
  const nome = r.collaboratorName + (r.collaboratorActive === false ? " (inativo)" : "");
  const texto = [r.type, r.matrixLabel, dataBR(r.date), r.days ? R.conta(r.days, "dia", "dias") : ""].filter(Boolean);
  return (
    <LinhaLista
      icone="ocorrencia"
      titulo={nome}
      texto={texto.join(" · ")}
      rotulo={"Abrir ocorrência de " + nome + ": " + r.type + ", " + dataBR(r.date) + ", " + r.status}
      aoClicar={() => ctl.abrirJanela({ tipo: "detalhes", id: r.id })}
      direita={
        <span className="exames-linha-pilulas">
          <span className={"pill " + R.pilulaDaSituacao(r.status, ctl.fluxo())}>{r.status}</span>
          {comunicado ? (
            <span className={"pill" + (/fora do prazo/.test(comunicado) ? " p-red" : "")}>
              {"Comunicado: " + comunicado}
            </span>
          ) : null}
          {atestado ? (
            <span
              className={
                "pill " + (/vencido|fora/.test(atestado) ? "p-red" : /pendente/.test(atestado) ? "p-yellow" : "p-green")
              }
            >
              {atestado.charAt(0).toUpperCase() + atestado.slice(1)}
            </span>
          ) : null}
        </span>
      }
    />
  );
}
