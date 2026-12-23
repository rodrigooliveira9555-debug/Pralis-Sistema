import { useLayoutEffect, useReducer } from "react";
import {
  errosDaEscala,
  MEDIDA_ROTULO,
  MEDIDAS,
  NIVEIS_COM_PUNICAO,
  NIVEL_ROTULO,
  PASSOS_MAX,
  textoDoPasso,
  type Medida,
  type NivelPunicao,
  type Passo,
} from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import { BotaoIcone, Svg } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import {
  abrirJanela as abrirJanelaDoSite,
  LinhaDe,
  Quadro,
  Secao,
  valorInicial,
} from "../../componentes/JanelaDoSite.tsx";
import { abrirJanela } from "../../componentes/Janelas.tsx";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import * as C from "./catalogo.ts";
import type { Controle } from "./controle.ts";
import { Termos } from "./Lista.tsx";
import { meses } from "./regras.ts";

// Escada por reincidência (DP bloco 08c, Rodrigo 2.8; antes dist/dp/ocorrencias-escala-tela.js): o painel recolhível mostra e edita a
// escada de cada nível (Leve, Médio e Grave). O período vem dos Parâmetros da reincidência, na mesma tela; aqui só aparece. A escada só
// SUGERE a próxima medida no lançamento: nada é aplicado.

export function PainelDaEscada({ ctl }: { ctl: Controle }) {
  const { escada: aberto, versao } = useLoja(ctl.loja);
  return (
    <section className={"rules-panel" + (aberto ? " is-open" : "")}>
      <button
        ref={ctl.botaoDaEscada}
        className="tree-toggle rules-toggle"
        type="button"
        id="rules-toggle"
        aria-controls="rules-body"
        aria-expanded={aberto}
        onClick={() => ctl.loja.mudar({ escada: !aberto })}
      >
        <Svg d="m6 9 6 6 6-6" />
        <span className="tree-name">Escada por reincidência</span>
      </button>
      <div className="rules-panel-body" id="rules-body">
        <div className="rules-panel-inner" inert={!aberto}>
          <p className="profiles-note">
            Por nível, a sequência de medidas que o lançamento sugere conforme as medidas anteriores da pessoa. A
            suspensão ou a justa causa nunca são aplicadas automaticamente: a decisão é humana, conforme as normas
            aplicáveis.
          </p>
          <div>
            <Escadas key={versao} aoMudar={ctl.repintar} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Escadas({ aoMudar }: { aoMudar: () => void }) {
  const e = C.estado();
  if (!e) return <p className="profiles-note">Carregando a escada…</p>;
  return (
    <>
      <div className="uniforms-table-wrap">
        <Tabela cabecalho={["Nível", "Período", "Escada (só sugere)", "Ações"]}>
          {NIVEIS_COM_PUNICAO.map((nivel) => {
            const { passos, padrao } = e.escala[nivel];
            const nome = NIVEL_ROTULO[nivel];
            return (
              <tr key={nivel} className="tree-leaf">
                <td data-label="Nível">{nome + (padrao ? " (padrão)" : "")}</td>
                <td data-label="Período">{meses(e.periodos[nivel])}</td>
                <td data-label="Escada (só sugere)">
                  <ol className="occurrence-ladder">
                    {passos.map((p) => (
                      <li key={p.passo}>{textoDoPasso(p)}</li>
                    ))}
                  </ol>
                </td>
                <td className="uniforms-row-actions" data-label="Ações">
                  <BotaoIcone rotulo={"Ver escada " + nome} icone="ver" onClick={() => ver(e, nivel)} />
                  {e.podeEditarEscala ? (
                    <BotaoIcone
                      rotulo={"Editar escada " + nome}
                      icone="editar"
                      destaque
                      onClick={() => editar(e, nivel, aoMudar)}
                    />
                  ) : null}
                </td>
              </tr>
            );
          })}
        </Tabela>
      </div>
      <p className="profiles-note">
        {"O período de cada nível vem dos Parâmetros da reincidência, logo acima. Contam as medidas da mesma pessoa, na mesma categoria e no mesmo nível, dentro do período; canceladas não contam." +
          (e.podeEditarEscala ? "" : " Editar a escada é de quem edita os Parâmetros do DP.")}
      </p>
    </>
  );
}

function ver(e: C.Estado, nivel: NivelPunicao) {
  const { passos, padrao } = e.escala[nivel];
  const nome = NIVEL_ROTULO[nivel];
  abrirJanela((fechar) => (
    <Janela titulo={"Escada — " + nome} aoFechar={fechar}>
      <Termos
        linhas={[
          ["Nível", nome],
          ["Período", meses(e.periodos[nivel]) + " (Parâmetros da reincidência)"],
          ...passos.map((p): [string, string] => [p.passo + "ª medida", textoDoPasso(p)]),
          ["Origem", padrao ? "Padrão da especificação" : "Definida pela empresa"],
        ]}
      />
      <p className="profiles-note">
        Depois do último passo, a sugestão repete o último. A decisão é do Departamento Pessoal: nada é aplicado
        automaticamente.
      </p>
    </Janela>
  ));
}

const avisar = (texto: string) => site().CicluzComprasUI?.avisar?.(texto);
const temDias = (m: Medida) => m === "suspensao" || m === "suspensao_ou_justa_causa";

function editar(e: C.Estado, nivel: NivelPunicao, aoMudar: () => void) {
  const { passos, versao } = e.escala[nivel];
  const nome = NIVEL_ROTULO[nivel];
  const rascunho = passos.map((p) => ({ ...p }));
  abrirJanelaDoSite({
    titulo: "Editar escada — " + nome,
    largo: true,
    corpo: (form) => <EdicaoDaEscada passos={rascunho} periodo={meses(e.periodos[nivel])} form={form} />,
    salvar: async () => {
      const novos = rascunho.map(({ medida, diasMin, diasMax }, i) => ({ passo: i + 1, medida, diasMin, diasMax }));
      const erro = errosDaEscala(novos)[0];
      if (erro) return erro;
      const r = await C.gravarEscala(nivel, versao, novos);
      if (r.erro !== undefined && !r.conflito) return r.erro;
      // Conflito: relê e fecha (a janela aberta guardava a versão antiga; abrir de novo traz a atual).
      if (r.erro !== undefined) await C.ler();
      aoMudar();
      avisar(
        r.erro === undefined
          ? "Escada " + nome + " atualizada."
          : "Outro aparelho mudou a escada " + nome + " agora. Abra de novo e refaça a alteração.",
      );
      return null;
    },
  });
}

/** passos: o rascunho que Salvar lê; a janela muda nele e se redesenha. */
function EdicaoDaEscada({ passos, periodo, form }: { passos: Passo[]; periodo: string; form: HTMLFormElement }) {
  const [vez, redesenhar] = useReducer((n: number) => n + 1, 0);
  // O ícone de cada linha é do site; a linha dos dias entra e sai conforme a medida.
  useLayoutEffect(() => {
    site().CicluzComprasUI?.iconarLinhas?.(form);
  }, [form, vez]);
  const mudar = (p: Passo, parcial: Partial<Passo>) => {
    Object.assign(p, parcial);
    redesenhar();
  };
  const escolherMedida = (p: Passo, medida: Medida) => {
    const diasMin = temDias(medida) ? p.diasMin || 1 : null;
    mudar(p, { medida, diasMin, diasMax: diasMin && (p.diasMax || diasMin) });
  };
  const dias = (p: Passo, campo: "diasMin" | "diasMax") => (
    <input
      type="number"
      min={1}
      max={30}
      step={1}
      inputMode="numeric"
      ref={valorInicial(p[campo] === null ? "" : String(p[campo]))}
      onInput={(e) => {
        const v = e.currentTarget.value === "" ? null : Number(e.currentTarget.value);
        mudar(p, campo === "diasMin" ? { diasMin: v } : { diasMax: v });
      }}
    />
  );
  const incluir = () => {
    if (passos.length >= PASSOS_MAX) return;
    passos.push({ passo: passos.length + 1, medida: "justa_causa", diasMin: null, diasMax: null });
    redesenhar();
  };
  const remover = () => {
    if (passos.length < 2) return;
    passos.pop();
    redesenhar();
  };
  return (
    <>
      <p className="profiles-note">
        {"Período: " +
          periodo +
          " (muda nos Parâmetros da reincidência, nesta tela). A sugestão conta as medidas anteriores da mesma categoria e nível dentro do período."}
      </p>
      <div>
        {passos.map((p, i) => (
          <Secao key={i} titulo={i + 1 + "ª medida"}>
            <Quadro>
              <LinhaDe rotulo="Medida *">
                <select value={p.medida} onChange={(e) => escolherMedida(p, e.currentTarget.value as Medida)}>
                  {MEDIDAS.map((m) => (
                    <option key={m} value={m}>
                      {MEDIDA_ROTULO[m]}
                    </option>
                  ))}
                </select>
              </LinhaDe>
              {/* A key: trocar a medida preenche os dias de novo, e o campo tem de mostrar o que vai gravado. */}
              {temDias(p.medida) ? (
                <LinhaDe key={"de-" + p.medida} rotulo="Dias de suspensão: de *">
                  {dias(p, "diasMin")}
                </LinhaDe>
              ) : null}
              {temDias(p.medida) ? (
                <LinhaDe key={"ate-" + p.medida} rotulo="até *">
                  {dias(p, "diasMax")}
                </LinhaDe>
              ) : null}
            </Quadro>
          </Secao>
        ))}
      </div>
      <div className="uniforms-wide actions">
        <button className="btn ghost" type="button" onClick={remover}>
          Remover o último passo
        </button>
        <button className="btn secondary" type="button" onClick={incluir}>
          Adicionar passo
        </button>
      </div>
      <Secao titulo="Resumo da escada">
        <Quadro>
          <div className="transferencia-linha transferencia-linha-resumo">
            <p className="transferencia-aceite-resumo" role="status">
              {passos.map(textoDoPasso).join(" → ")}
            </p>
          </div>
        </Quadro>
        <p className="profiles-note">
          A escada só sugere a próxima medida. Nada é aplicado automaticamente: a decisão é do Departamento Pessoal.
        </p>
      </Secao>
    </>
  );
}
