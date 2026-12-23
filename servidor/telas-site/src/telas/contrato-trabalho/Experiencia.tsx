import { useState, type RefObject } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { site, type Pessoa } from "../../site/globais.ts";
import { planejar, prorrogacaoPara, textoDoPlano, type Duracao, type Plano } from "./regras.ts";
import { experienciaDe } from "./site.ts";

// O contrato de experiência dentro do formulário (0074, P-89): os dias são do DP, as datas são calculadas e nada é gravado antes da
// confirmação. O site põe os campos do formulário num quadro: por isso estas peças são sempre as mesmas, na mesma ordem.

const DURACOES: [Duracao, string][] = [
  ["", "Selecione a duração de referência"],
  ["60", "60 dias (referência)"],
  ["90", "90 dias (limite legal)"],
  ["custom", "Outra duração"],
];
export type CamposDaExperiencia = {
  duracao: Duracao;
  setDuracao: (d: Duracao) => void;
  /** Os dias como foram digitados. */
  dias: { primeira: string; prorrogacao: string };
  setDias: (d: { primeira: string; prorrogacao: string }) => void;
  primeira: RefObject<HTMLInputElement | null>;
  prorrogacao: RefObject<HTMLInputElement | null>;
  mensagem: string;
  setMensagem: (m: string) => void;
};

export function Experiencia({
  pessoa,
  inicio,
  campos: c,
  mudou,
}: {
  pessoa: Pessoa | undefined;
  inicio: string;
  campos: CamposDaExperiencia;
  mudou: () => void;
}) {
  const [confirmar, setConfirmar] = useState<Plano | null>(null);
  const P = site().CicluzPeople!;
  const r = planejar({ pessoa: !!pessoa, inicio, duracao: c.duracao, ...c.dias });
  const x = pessoa ? experienciaDe(pessoa) : null;
  /** Relê os dias; com uma duração escolhida, a 1ª etapa acerta a prorrogação. */
  const digitou = (duracao: Duracao, acertar: boolean) => {
    const primeira = c.primeira.current!.value;
    const resto = acertar ? prorrogacaoPara(duracao, primeira) : null;
    if (resto !== null) c.prorrogacao.current!.value = resto;
    c.setDias({ primeira, prorrogacao: c.prorrogacao.current!.value });
  };
  const salvar = () => {
    if (!P.podeEditar()) return c.setMensagem("Só quem edita colaboradores grava o contrato de experiência.");
    c.setMensagem("erro" in r ? r.erro : "");
    if ("plano" in r) setConfirmar(r.plano);
  };
  const gravar = async (plano: Plano) => {
    const antes = pessoa!.experience;
    const g = await P.salvarExperiencia(pessoa!.id, {
      start: plano.inicio,
      stage1Days: plano.primeira,
      stage2Days: plano.prorrogacao,
      notes: antes?.notes ?? "",
      versao: antes?.versao ?? null,
    });
    if (g.erro) return g.erro;
    c.setMensagem("Prazos salvos: " + experienciaDe(P.byId(pessoa!.id) ?? pessoa!).status);
    mudou();
    return null;
  };
  return (
    <>
      <h4 className="uniforms-wide">Contrato de experiência</h4>
      <label>
        Duração de referência
        <select
          aria-label="Duração de referência"
          value={c.duracao}
          onChange={(e) => {
            const d = e.currentTarget.value as Duracao;
            c.setDuracao(d);
            digitou(d, true);
          }}
        >
          {DURACOES.map(([v, texto]) => (
            <option key={v} value={v}>
              {texto}
            </option>
          ))}
        </select>
      </label>
      <label>
        1ª etapa (dias)
        <input
          ref={c.primeira}
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          placeholder="Informado pelo DP"
          aria-label="1ª etapa (dias)"
          onInput={() => digitou(c.duracao, true)}
        />
      </label>
      <label>
        Prorrogação (dias)
        <input
          ref={c.prorrogacao}
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          placeholder="0 = sem prorrogação"
          aria-label="Prorrogação (dias)"
          onInput={() => digitou(c.duracao, false)}
        />
      </label>
      <p className="uniforms-wide profiles-note">
        A experiência começa na Data de início do contrato (a admissão). O limite total é de 90 dias e a prorrogação é
        uma só. As datas são calculadas como na planilha de contratos e nada é gravado antes da sua confirmação. Os dias
        são informados pelo DP e ficam no servidor.
      </p>
      <p className="uniforms-wide profiles-note" aria-live="polite">
        {"plano" in r
          ? textoDoPlano(r.plano)
          : c.dias.primeira
            ? r.erro
            : "Escolha a duração e informe as etapas para ver as datas."}
      </p>
      <Botao secundario onClick={salvar}>
        Confirmar e salvar prazos
      </Botao>
      <p className="uniforms-wide profiles-note" role="status">
        {c.mensagem}
      </p>
      <div className="uniforms-wide">
        {x?.etapa ? (
          <p className={x.aviso ? "people-alert" : "profiles-note"}>{"Situação da experiência: " + x.status}</p>
        ) : null}
        <p className="profiles-note">
          {`Os vencimentos de todos os contratos de experiência, com o aviso de ${P.avisoExperiencia()} dia(s) (muda nos Parâmetros de lá), ficam em DES - Período de Teste.`}
        </p>
        <Botao secundario onClick={() => site().showTrial?.()}>
          Ver vencimentos em DES - Período de Teste
        </Botao>
      </div>
      {confirmar ? (
        <Janela
          titulo="Confirmar os períodos?"
          rotuloSalvar="Confirmar e salvar"
          salvar={() => gravar(confirmar)}
          aoFechar={() => setConfirmar(null)}
        >
          <p className="uniforms-confirm-text">
            {textoDoPlano(confirmar) +
              " Confira as datas: a alteração fica registrada no servidor, com quem mudou e quando."}
          </p>
        </Janela>
      ) : null}
    </>
  );
}
