import { useRef, useState } from "react";
import {
  DEGRAUS_MAX,
  NOME_MAX,
  OBSERVACAO_MAX,
  reais,
  type CarreiraLinha,
  type PlanoResposta,
} from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { gravarCarreira } from "../../api/plano-cargos.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { dataBR } from "../../site/formato.ts";
import { degrauVazio, envioDe, rascunhoDe, type DegrauRascunho } from "./regras.ts";

// Janela da carreira: nome, observação, situação e os degraus em ordem (o 1º é a entrada). Em cada degrau: o cargo do cadastro, o
// salário de hoje (só leitura, vem da Atualização Salários), a faixa de referência e, do 2º em diante, a regra para chegar a ele.
// Os textos não são controlados (o site formata os campos): o valor inicial entra pela ref e cada tecla grava no rascunho.

export function JanelaCarreira({
  c,
  plano,
  aoGravar,
  aoFechar,
}: {
  c: CarreiraLinha | null;
  plano: PlanoResposta;
  aoGravar: (d: PlanoResposta, mensagem: string) => void;
  aoFechar: () => void;
}) {
  const rascunho = useRef(rascunhoDe(c));
  const r = rascunho.current;
  const [, redesenhar] = useState(0);
  const mudar = (f: () => void) => {
    f();
    redesenhar((n) => n + 1);
  };

  const salvar = () => {
    const e = envioDe(r, c?.versao ?? null);
    if ("erros" in e) return e.erros.join(" ");
    return gravarCarreira(c?.id ?? null, e.corpo).then((g) => {
      if (g.erro !== undefined) return g.erro;
      aoGravar(g.dados, "Carreira " + e.corpo.nome + " salva. Nenhum salário foi alterado.");
      return null;
    });
  };

  return (
    <Janela titulo={c ? "Carreira — " + c.nome : "Nova carreira"} salvar={salvar} aoFechar={aoFechar}>
      <label>
        Nome da carreira *
        <input
          ref={valorInicial(r.nome)}
          aria-label="Nome da carreira"
          maxLength={NOME_MAX}
          placeholder="Ex.: Padeiro"
          onInput={(e) => void (r.nome = e.currentTarget.value)}
        />
      </label>
      <label>
        Observação
        <textarea
          ref={valorInicial(r.observacao, true)}
          aria-label="Observação"
          rows={2}
          maxLength={OBSERVACAO_MAX}
          onInput={(e) => void (r.observacao = e.currentTarget.value)}
        />
      </label>
      {c ? (
        <label>
          Situação
          <select
            aria-label="Situação"
            value={r.ativo ? "ativo" : "inativo"}
            onChange={(e) => mudar(() => (r.ativo = e.currentTarget.value === "ativo"))}
          >
            <option value="ativo">Ativa</option>
            <option value="inativo">Desativada (o histórico fica)</option>
          </select>
        </label>
      ) : null}
      <p className="profiles-note uniforms-wide">
        Cada degrau é um cargo do cadastro de cargos. O salário de cada um muda só na Atualização Salários; a faixa
        serve de referência e só avisa.
      </p>
      <div className="uniforms-wide">
        {r.degraus.map((d, i) => (
          <Degrau key={d.id} d={d} i={i} plano={plano} mudar={mudar} />
        ))}
        <div className="people-banner-tools">
          <Botao
            secundario
            desligado={r.degraus.length >= DEGRAUS_MAX}
            onClick={() => mudar(() => (r.degraus = [...r.degraus, degrauVazio()]))}
          >
            Incluir degrau
          </Botao>
          <Botao
            secundario
            desligado={r.degraus.length <= 1}
            onClick={() => mudar(() => (r.degraus = r.degraus.slice(0, -1)))}
          >
            Tirar o último degrau
          </Botao>
        </div>
      </div>
    </Janela>
  );
}

function Degrau({
  d,
  i,
  plano,
  mudar,
}: {
  d: DegrauRascunho;
  i: number;
  plano: PlanoResposta;
  mudar: (f: () => void) => void;
}) {
  const n = i + 1;
  const cargo = plano.cargos.find((x) => x.id === d.cargoId);
  const salario = cargo?.salarioCentavos ?? null;
  // Treinamento exigido que saiu da Capacitação continua marcado, com aviso (para não sumir sem querer).
  const treinamentos = [
    ...plano.treinamentos,
    ...d.treinamentos
      .filter((t) => !plano.treinamentos.some((x) => x.id === t))
      .map((id) => ({ id, titulo: "Treinamento desativado" })),
  ];
  return (
    <fieldset className="uniforms-wide exam-complementary">
      <legend>{n === 1 ? "1º degrau (entrada)" : n + "º degrau"}</legend>
      <label>
        {"Cargo do " + n + "º degrau *"}
        <select
          aria-label={"Cargo do " + n + "º degrau"}
          value={d.cargoId}
          onChange={(e) => mudar(() => (d.cargoId = e.currentTarget.value))}
        >
          <option value="">Escolha o cargo</option>
          {d.cargoId && !cargo ? <option value={d.cargoId}>Cargo fora do cadastro</option> : null}
          {plano.cargos.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome}
            </option>
          ))}
        </select>
      </label>
      <p className="profiles-note" aria-live="polite">
        {!d.cargoId
          ? "Salário de hoje: escolha o cargo."
          : salario === null
            ? "Salário de hoje: sem valor na Atualização Salários."
            : "Salário de hoje: " +
              reais(salario) +
              (cargo?.salarioDesde ? " (desde " + dataBR(cargo.salarioDesde) + ")" : "")}
      </p>
      <label>
        Faixa mínima (R$)
        <input
          ref={valorInicial(d.faixaMinima, true)}
          aria-label={"Faixa mínima do " + n + "º degrau"}
          inputMode="decimal"
          placeholder="Opcional"
          onInput={(e) => void (d.faixaMinima = e.currentTarget.value)}
        />
      </label>
      <label>
        Faixa máxima (R$)
        <input
          ref={valorInicial(d.faixaMaxima, true)}
          aria-label={"Faixa máxima do " + n + "º degrau"}
          inputMode="decimal"
          placeholder="Opcional"
          onInput={(e) => void (d.faixaMaxima = e.currentTarget.value)}
        />
      </label>
      {n === 1 ? null : (
        <>
          <label>
            Meses mínimos no degrau anterior
            <input
              ref={valorInicial(d.meses, true)}
              aria-label={"Meses mínimos para chegar ao " + n + "º degrau"}
              inputMode="numeric"
              placeholder="Opcional"
              onInput={(e) => void (d.meses = e.currentTarget.value)}
            />
          </label>
          <label>
            Nota mínima nos treinamentos (0 a 100)
            <input
              ref={valorInicial(d.nota, true)}
              aria-label={"Nota mínima para chegar ao " + n + "º degrau"}
              inputMode="numeric"
              placeholder="Opcional"
              onInput={(e) => void (d.nota = e.currentTarget.value)}
            />
          </label>
          <fieldset className="uniforms-wide exam-complementary">
            <legend>{"Treinamentos exigidos para chegar ao " + n + "º degrau"}</legend>
            <div className="exam-comp-list">
              {treinamentos.length ? null : <p className="profiles-note">Nenhum treinamento ativo na Capacitação.</p>}
              {treinamentos.map((t) => (
                <label key={t.id} className="exam-comp-item">
                  <input
                    type="checkbox"
                    value={t.id}
                    ref={(no) => {
                      if (no && !no.dataset["iniciado"]) {
                        no.dataset["iniciado"] = "1";
                        no.checked = d.treinamentos.includes(t.id);
                      }
                    }}
                    onChange={(e) => {
                      const marcado = e.currentTarget.checked;
                      d.treinamentos = marcado ? [...d.treinamentos, t.id] : d.treinamentos.filter((x) => x !== t.id);
                    }}
                  />
                  <span>{t.titulo}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </fieldset>
  );
}
