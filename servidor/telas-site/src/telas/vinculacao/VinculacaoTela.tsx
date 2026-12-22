import { useCallback, useMemo } from "react";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import type { ControleVinculacao, EstadoVinculacao } from "./controle.ts";
import { JanelaCancelar, JanelaDaColuna, JanelaTirarRiscos } from "./Janelas.tsx";
import { Matriz } from "./Matriz.tsx";
import * as R from "./regras.ts";

// DES - Vinculação Rápida (Marco, 22/12/2026; fala do Rodrigo de 15/12: "aparece todos os cargos embaixo e em cima todos os EPIs… só vou
// marcando… depois é só salvar… tabela naval"). Quatro tabelas cargo × item e um Salvar só. Grava onde os dados já moram: o uniforme por
// cargo, os riscos do PGR e os exames por cargo; o que muda aqui aparece nas telas de origem.

const EXPLICACAO: Record<R.Aba, string> = {
  uniforme: "Quantas peças o cargo recebe, de 0 a 3: é o máximo na entrega. Célula vazia, o cargo não usa a peça.",
  epi: "Quantas peças do EPI o cargo recebe, de 0 a 3. Em amarelo, o EPI que um risco do cargo pede no PGR e ainda está sem quantidade.",
  risco:
    "O nível de cada perigo no cargo; “—” é sem o risco. Perigo novo, medidas e EPI do risco ficam em DES - PGR / Riscos.",
  exame:
    "Marcado, a guia do cargo já vem com o exame. De quantos em quantos meses é o periódico fica em DES - Tipos de Exame, na aba Por cargo.",
};
const VAZIO: Record<R.Aba, { titulo: string; texto: string; botao: string; abrir: () => void }> = {
  uniforme: {
    titulo: "Nenhum uniforme cadastrado.",
    texto: "As colunas são as peças ativas de DES - Tipos de Uniforme.",
    botao: "Abrir Tipos de Uniforme",
    abrir: () => site().showUniformTypes?.(),
  },
  epi: {
    titulo: "Nenhum EPI cadastrado.",
    texto: "As colunas são as peças da categoria EPI de DES - Tipos de Uniforme. Cadastre a primeira e volte.",
    botao: "Abrir Tipos de Uniforme",
    abrir: () => site().showUniformTypes?.(),
  },
  risco: {
    titulo: "Nenhum risco cadastrado.",
    texto:
      "As colunas são os perigos do PGR. Cadastre o perigo num cargo e, aqui, marque os outros cargos que também têm.",
    botao: "Abrir PGR / Riscos",
    abrir: () => site().showPgr?.(),
  },
  exame: {
    titulo: "Nenhum exame complementar ativo.",
    texto: "As colunas são os exames complementares de DES - Tipos de Exame.",
    botao: "Abrir Tipos de Exame",
    abrir: () => site().showExamTypes?.(),
  },
};
const mudancasEmTexto = (n: number) => (n === 1 ? "1 célula mudada" : n + " células mudadas");

export function VinculacaoTela({ ctl }: { ctl: ControleVinculacao }) {
  const e = useLoja(ctl.loja);
  const total = R.ABAS.reduce((n, [a]) => n + R.quantas(e.mudancas[a]), 0);
  const abas = R.ABAS.map(([k, nome]) => {
    const n = R.quantas(e.mudancas[k]);
    return [k, n ? nome + " (" + n + ")" : nome] as const;
  });
  const j = e.janela;
  const linhas = R.filtrarLinhas(e.grades[e.aba].linhas, e.busca, e.area);
  return (
    <>
      <Abas
        prefixo="vinculacao"
        rotulo="Vinculação Rápida"
        abas={abas}
        atual={e.aba}
        aoTrocar={(aba) => ctl.mudar({ aba, status: "", erro: "" })}
        classe="exames-abas"
      />
      <p className="profiles-error" role="alert">
        {e.erro}
      </p>
      <p className="profiles-note" role="status">
        {e.carga === "lendo" && !e.base ? "Carregando…" : e.status}
      </p>
      {R.ABAS.map(([k]) => (
        <PainelDaAba key={k} prefixo="vinculacao" chave={k} atual={e.aba}>
          {k === e.aba && e.base ? <PainelDaMatriz ctl={ctl} e={e} linhas={linhas} /> : null}
        </PainelDaAba>
      ))}
      {e.base ? (
        <div className="actions vinculacao-acoes">
          <span className="profiles-note" role="status">
            {total ? mudancasEmTexto(total) + ", falta salvar." : "Nada por salvar."}
          </span>
          <button
            className="btn ghost"
            type="button"
            disabled={!total || e.salvando}
            onClick={() => ctl.mudar({ janela: { tipo: "cancelar" } })}
          >
            Cancelar
          </button>
          <button className="btn" type="button" disabled={!total || e.salvando} onClick={() => void ctl.salvar()}>
            Salvar
          </button>
        </div>
      ) : null}
      {j?.tipo === "coluna" ? (
        <JanelaDaColuna key={j.coluna.id} ctl={ctl} e={e} coluna={j.coluna} linhas={linhas} />
      ) : null}
      {j?.tipo === "tirar" ? <JanelaTirarRiscos ctl={ctl} riscos={j.riscos} /> : null}
      {j?.tipo === "cancelar" ? <JanelaCancelar ctl={ctl} total={total} /> : null}
    </>
  );
}

function PainelDaMatriz({ ctl, e, linhas }: { ctl: ControleVinculacao; e: EstadoVinculacao; linhas: R.Linha[] }) {
  const { aba } = e;
  const g = e.grades[aba];
  const grupos = useMemo(() => [...new Set(g.colunas.map((c) => c.grupo))], [g]);
  const areas = useMemo(
    () => [...new Set(g.linhas.flatMap((l) => l.areas))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [g],
  );
  const grupo = grupos.includes(e.grupos[aba]) ? e.grupos[aba] : "";
  const colunas = useMemo(() => (grupo ? g.colunas.filter((c) => c.grupo === grupo) : g.colunas), [g, grupo]);
  const limpar = () => ctl.mudar({ busca: "", area: "", abertura: e.abertura + 1 });
  const mudar = useCallback((l: string, c: string, v: string) => ctl.celula(l, c, v), [ctl]);
  const erro = ctl.erroDaAba(aba);
  if (erro)
    return (
      <>
        <p className="people-alert" role="alert">
          {erro}
        </p>
        <button className="btn ghost" type="button" onClick={() => void ctl.carregar()}>
          Tentar de novo
        </button>
      </>
    );
  if (!g.colunas.length || !g.linhas.length) {
    const v = VAZIO[aba];
    return g.linhas.length ? (
      <div className="compras-vazio dp-vazio">
        <b>{v.titulo}</b>
        <p>{v.texto}</p>
        <button className="btn secondary" type="button" onClick={v.abrir}>
          {v.botao}
        </button>
      </div>
    ) : (
      <div className="compras-vazio dp-vazio">
        <b>Nenhum cargo cadastrado.</b>
        <p>Os cargos vêm de DES - Cargos C/Salários.</p>
      </div>
    );
  }
  const edita = ctl.podeEditar(aba);
  return (
    <>
      <p className="profiles-note">
        {EXPLICACAO[aba]}{" "}
        {edita
          ? "Toque no nome da coluna para aplicar a vários cargos."
          : "Você pode ver, mas não mudar: peça a permissão de editar pessoas."}
      </p>
      <div className="form-fields uniforms-selector exames-filtros">
        {/* A lupa do site envolve o campo: quem é refeito é o rótulo inteiro, nunca só o campo. */}
        <label key={e.abertura}>
          Cargo
          <input
            type="search"
            placeholder="Buscar cargo"
            aria-label="Buscar cargo"
            defaultValue={e.busca}
            onInput={(ev) => ctl.mudar({ busca: ev.currentTarget.value })}
          />
        </label>
        {areas.length > 1 ? (
          <label>
            Área
            <select aria-label="Área" value={e.area} onChange={(ev) => ctl.mudar({ area: ev.currentTarget.value })}>
              <option value="">Todas as áreas</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {grupos.length > 1 ? (
          <label>
            {aba === "risco" ? "Tipo de risco" : "Grupo"}
            <select
              aria-label={aba === "risco" ? "Tipo de risco" : "Grupo"}
              value={grupo}
              onChange={(ev) => ctl.mudar({ grupos: { ...e.grupos, [aba]: ev.currentTarget.value } })}
            >
              <option value="">Todos</option>
              {grupos.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className="vinculacao-filtro">
        <span className="profiles-note" role="status">
          {linhas.length < g.linhas.length
            ? "Mostrando " +
              linhas.length +
              " de " +
              g.linhas.length +
              " cargos" +
              (e.busca.trim() ? " com “" + e.busca.trim() + "”" : "") +
              (e.area ? " em " + e.area : "") +
              "."
            : ""}
        </span>
        {linhas.length && linhas.length < g.linhas.length ? (
          <button className="btn ghost" type="button" onClick={limpar}>
            Ver todos
          </button>
        ) : null}
      </div>
      {linhas.length ? (
        <Matriz
          aba={aba}
          g={g}
          linhas={linhas}
          colunas={colunas}
          mudancas={e.mudancas[aba]}
          desligado={!edita || e.salvando || e.carga === "lendo"}
          mudar={mudar}
          aoAbrirColuna={(coluna) => ctl.mudar({ janela: { tipo: "coluna", coluna } })}
        />
      ) : (
        <div className="compras-vazio dp-vazio">
          <b>Nenhum cargo com estes filtros.</b>
          <button className="btn secondary" type="button" onClick={limpar}>
            Limpar os filtros
          </button>
        </div>
      )}
    </>
  );
}
