import { Campo, Nota, Quadro } from "../../componentes/Etapas.tsx";
import { dobrar, mascaraData } from "../../site/formato.ts";
import type { ControleOcorrencias, EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import { diasDaSugestao, escadaDoLancamento } from "./escada.ts";
import { CamposDaCategoria, HistoricoDaCategoria } from "./Categoria.tsx";
import * as M from "./matriz.ts";
import * as R from "./regras.ts";
import { doSite } from "./site.ts";

// Etapas 1 e 2 do lançamento de ocorrência: quem, quando e o tipo (com a orientação do tipo); depois a categoria e a subcategoria do
// cadastro (Categoria.tsx, com o documento associado e o apoio à decisão), a sugestão da escada, os avisos, os dias e o histórico da
// pessoa na mesma categoria.

type P = { ctl: ControleOcorrencias; e: EstadoOcorrencias };
const MENOS = "M5 12h14",
  MAIS = "M12 5v14M5 12h14";

export function EtapaQuem({ ctl, e }: P) {
  const q = dobrar(e.busca);
  const todas = D.pessoas();
  const lista = todas.filter((c) => c.id === e.pessoa || dobrar(c.name).includes(q));
  const propria = ctl.editada();
  const preservada = propria && propria.collaboratorId === e.pessoa && !todas.some((c) => c.id === e.pessoa);
  const C = doSite().CicluzOccurrenceCatalog;
  // Tipos sem cadastro, ou com alguma linha ativa; o tipo da ocorrência editada fica mesmo sem cadastro ativo.
  const tipos = R.TIPOS.map(([t]) => t).filter((t) => {
    const l = C?.catsOf(t, true) || [];
    return !l.length || l.some((x) => x.active);
  });
  const cfg = R.configDoTipo(e.tipo);
  return (
    <>
      <Quadro titulo="Colaborador e data">
        <Campo rotulo="Buscar colaborador" iconeDe="Buscar">
          <input type="search" value={e.busca} onChange={(ev) => ctl.mudar({ busca: ev.currentTarget.value })} />
        </Campo>
        <Campo rotulo="Colaborador *" iconeDe="Colaborador">
          <select value={e.pessoa} onChange={(ev) => ctl.campo("pessoa", ev.currentTarget.value)}>
            <option value="">Selecione o colaborador</option>
            {lista.map((c) => (
              <option key={c.id} value={c.id}>
                {D.rotuloDaPessoa(c)}
              </option>
            ))}
            {preservada ? <option value={e.pessoa}>{propria.collaboratorName + " (preservado)"}</option> : null}
          </select>
        </Campo>
        <Campo rotulo="Data da ocorrência *" iconeDe="Data">
          <input
            type="text"
            inputMode="numeric"
            maxLength={10}
            placeholder="DD/MM/AAAA"
            autoComplete="off"
            value={e.data}
            onChange={(ev) => ctl.campo("data", mascaraData(ev.currentTarget.value))}
          />
        </Campo>
      </Quadro>
      <Quadro titulo="Tipo de ocorrência">
        <Campo rotulo="Tipo de ocorrência *" iconeDe="Tipo">
          <select value={e.tipo} onChange={(ev) => ctl.campo("tipo", ev.currentTarget.value)}>
            <option value="">Selecione</option>
            {tipos.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
            {e.tipo && !tipos.includes(e.tipo) ? (
              <option value={e.tipo}>{e.tipo + " (sem cadastro ativo)"}</option>
            ) : null}
          </select>
        </Campo>
        <Nota>{e.tipo ? cfg.hint : "Selecione o tipo para ver as orientações do registro."}</Nota>
      </Quadro>
    </>
  );
}

export function EtapaCategoria({ ctl, e }: P) {
  const S = doSite();
  const C = S.CicluzOccurrenceCatalog;
  const cfg = R.configDoTipo(e.tipo);
  const linha = M.linhaPorId(M.escolha(e.tipo, e.categoria, e.linha).linha);
  const data = ctl.iso();
  const escada = escadaDoLancamento(
    {
      id: e.editando || "",
      pessoa: e.pessoa,
      tipo: e.tipo,
      data,
      dias: Number(e.dias) || null,
      situacao: e.situacao,
      comunicado: e.comunicado,
    },
    linha,
    D.registros(),
    C,
    C?.estado() || null,
    R.ehDisciplinar(e.tipo),
  );
  const doc = linha && C?.docInfo(linha);
  const n = parseInt(e.dias, 10) || 0;
  const valido = /^\d+$/.test(e.dias) && n >= 1;
  const chips = e.tipo === "SUSPENSÃO" ? diasDaSugestao(escada.sugestao) : [];
  return (
    <>
      {C ? (
        <CamposDaCategoria ctl={ctl} e={e}>
          {e.tipo ? (
            <div className="compras-largo occurrences-model">
              {doc ? (
                <>
                  <span>{"Documento associado: " + doc.name + " "}</span>
                  {doc.url ? (
                    <button className="btn" type="button" onClick={() => window.open(doc.url, "_blank", "noopener")}>
                      Ver modelo
                    </button>
                  ) : (
                    <small className="profiles-note">{doc.note}</small>
                  )}
                </>
              ) : R.ehDisciplinar(e.tipo) ? (
                <p className="profiles-note">
                  {"Sem modelo cadastrado para " +
                    (linha ? "esta categoria" : "este tipo") +
                    ". Anexe o documento assinado na etapa Motivo e documentos; a plataforma não gera o texto do documento."}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="compras-largo people-alerts occurrences-rules" aria-live="polite">
            {escada.semNivel ? (
              <p className="profiles-note">
                Este cadastro não tem nível Leve, Médio ou Grave: defina em DES - Tipos de Ocorrência para ver a
                sugestão da escada.
              </p>
            ) : null}
            {escada.textoDaSugestao ? <div className="people-alert">{escada.textoDaSugestao}</div> : null}
            {escada.avisos.map((t) => (
              <div key={t} className="people-alert">
                {t}
              </div>
            ))}
          </div>
        </CamposDaCategoria>
      ) : (
        <Nota>A classificação por categoria não carregou: recarregue a página.</Nota>
      )}
      <Quadro titulo="Dias" visivel={!!cfg.days}>
        <Campo rotulo={"Quantidade de dias" + (cfg.days ? " *" : "")} iconeDe="Dias">
          <input
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            placeholder="Ex.: 3"
            value={e.dias}
            onKeyDown={(ev) => {
              if (["e", "E", "+", "-", ".", ","].includes(ev.key)) ev.preventDefault();
            }}
            onChange={(ev) => ctl.campo("dias", ev.currentTarget.value)}
          />
        </Campo>
        <div className="compras-largo occurrences-day-tools">
          <Botao rotulo="Diminuir quantidade de dias" d={MENOS} desligado={n <= 1} fazer={() => ctl.passoDeDias(-1)} />
          <Botao rotulo="Aumentar quantidade de dias" d={MAIS} fazer={() => ctl.passoDeDias(1)} />
          <div className="occurrences-day-chips">
            {chips.map((k) => (
              <button
                key={k}
                type="button"
                className={"btn secondary" + (String(k) === e.dias ? " is-selected" : "")}
                aria-pressed={String(k) === e.dias}
                onClick={() => ctl.campo("dias", String(k))}
              >
                {k + (k > 1 ? " dias" : " dia")}
              </button>
            ))}
          </div>
        </div>
        <p className={"compras-largo occurrences-period" + (cfg.period ? " is-emphasis" : "")} aria-live="polite">
          {valido && data
            ? "Período demonstrativo: " + R.textoDoPeriodo(data, n)
            : valido
              ? "Informe uma data válida para calcular o período."
              : "Informe a quantidade de dias para ver o período."}
        </p>
      </Quadro>
      <HistoricoDaCategoria ctl={ctl} e={e} />
    </>
  );
}

const Botao = ({
  rotulo,
  d,
  fazer,
  desligado,
}: {
  rotulo: string;
  d: string;
  fazer: () => void;
  desligado?: boolean;
}) => (
  <button
    className="shortcut-circle compras-redondo"
    type="button"
    title={rotulo}
    aria-label={rotulo}
    disabled={desligado}
    onClick={fazer}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  </button>
);
