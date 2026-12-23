import { dataBr, reaisDe } from "@cicluz/shared/dp/reajuste.ts";
import { useLoja } from "../../site/loja.ts";
import type { Controle } from "./controle.ts";
import { Percentual, Previa, Resumo, type CargoDaLista, type EstadoReajuste } from "./Painel.tsx";

// DES - Atualização Salários Dissídio Coletivo (React inteira desde 23/12/2026; antes, showSalaryUpdate no script do dist/index.html): a
// vigência, um campo por cargo, a prévia e o que já foi gravado.

function Linha({ ctl, c }: { ctl: Controle; c: CargoDaLista }) {
  return (
    <label className="salary-row">
      <span className="salary-job-identity">
        {c.sigla === null ? (
          <span className="job-icon" dangerouslySetInnerHTML={{ __html: c.icone }} />
        ) : (
          <span className="job-icon financial-text-badge">{c.sigla}</span>
        )}
        <span className="job-copy">
          <b>{c.titulo}</b>
          <small>{c.detalhe}</small>
        </span>
      </span>
      <input
        inputMode="decimal"
        placeholder="R$ 0,00"
        data-key={c.chave}
        data-name={c.nome}
        aria-label={"Novo salário de " + c.nome}
        onKeyDown={(ev) => {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          ctl.proximo(ev.currentTarget);
        }}
        onInput={(ev) => ctl.digitou(ev.currentTarget)}
      />
    </label>
  );
}

/** Os botões do rodapé: o site pode levá-los para fora da raiz do React, por isso o toque fica no próprio botão. */
const aoTocar = (acao: () => void) => (n: HTMLButtonElement | null) => {
  if (n) n.onclick = acao;
};

function Historico({ e }: { e: EstadoReajuste }) {
  return (
    <>
      <h3>Atualizações registradas</h3>
      {e.historico.length ? null : <p>Nenhuma atualização nesta prévia.</p>}
      {[...e.historico].reverse().map((x, i) => [
        <p key={i}>
          {dataBr(x.start) + " · " + (x.note || "Atualização salarial") + " · " + x.values.length + " cargo(s)"}
        </p>,
        <ul key={i + "-cargos"}>
          {x.values.map((v, k) => (
            <li key={k}>{v.nome + " — " + reaisDe(v.valor * 100)}</li>
          ))}
        </ul>,
      ])}
    </>
  );
}

export function TelaReajuste({ ctl, voltar }: { ctl: Controle; voltar: () => void }) {
  const e = useLoja(ctl.loja);
  return (
    <>
      <div id="salary-painel">
        <Resumo e={e} />
      </div>
      <div className="form-note">
        Cada atualização vale a partir do início da vigência e, depois de gravada, não muda. Confira a convenção
        aplicável e os valores antes de salvar.
      </div>
      <div className="transferencia-tela transferencia-corpo salary-grupos">
        <section className="transferencia-secao">
          <h4 className="transferencia-secao-titulo">Vigência</h4>
          <div className="transferencia-quadro">
            <div className="transferencia-linha">
              <span className="transferencia-linha-rotulo">Início da vigência *</span>
              <input
                id="salary-start"
                className="transferencia-linha-controle"
                type="date"
                required
                aria-label="Início da vigência"
              />
            </div>
          </div>
        </section>
        <h4 className="transferencia-secao-titulo">Novo salário por cargo</h4>
      </div>
      <div id="salary-percentual">
        <Percentual e={e} preencher={ctl.preencher} />
      </div>
      <div id="salary-list">
        {e.cargos.map((c) => (
          <Linha key={e.geracao + c.chave} ctl={ctl} c={c} />
        ))}
      </div>
      <div id="salary-previa">
        <Previa e={e} />
      </div>
      <div className="form-actions">
        <button type="button" id="salary-back" className="btn ghost" ref={aoTocar(voltar)}>
          Cancelar
        </button>
        <button type="button" id="salary-save" className="btn" ref={aoTocar(ctl.salvar)}>
          Salvar atualização
        </button>
      </div>
      <div id="salary-history">
        <Historico e={e} />
      </div>
    </>
  );
}
