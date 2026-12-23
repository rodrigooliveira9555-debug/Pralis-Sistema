import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoData, useCampoData } from "../../componentes/Campos.tsx";
import { abrirHorarioEscala } from "../../site/atalhos.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { emMemoria, ler, vincular } from "./dados.ts";
import { jornadaPorId, vinculoNoDia } from "./escala.ts";
import { CampoHora, Mensagens, NAO_SALVOU, porData, useIconesDasLinhas } from "./Pecas.tsx";
import { Pessoas, useMarcados } from "./Pessoas.tsx";
import { diasDeTrabalho, errosDoIntervalo, horasNaSemana, horasTexto, textoDaFolga, textoDoModelo } from "./regras.ts";
import { lugaresDoCadastro, servePara } from "./setor.ts";
import type { Modelo } from "./tipos.ts";
import { ExcecoesAntigas, Vinculados } from "./Vinculados.tsx";

// DES - Lançamento de Horário / Escala: vincula um cadastro a uma ou várias pessoas a partir de uma data e mostra quem está vinculado.
// Vínculo só se acrescenta: um novo começa na data dele e os anteriores ficam como histórico. O intervalo individual mora no vínculo.

/** versao: muda a cada vez que a tela abre ou grava, para ler os dados de novo (0: ainda não abriu). */
export type EstadoDoLancamento = { versao: number };

export function Lancamento({ loja, desenhar }: { loja: Loja<EstadoDoLancamento>; desenhar: () => void }) {
  const { versao } = useLoja(loja);
  const form = useIconesDasLinhas<HTMLFormElement>();
  const data = useCampoData("");
  const inicio = useRef<HTMLInputElement>(null),
    fim = useRef<HTMLInputElement>(null);
  const [modeloId, setModeloId] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const sel = useMarcados();

  const dados = emMemoria();
  const modelos = dados.jornadas
    .filter((x) => x.active || x.id === modeloId)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const modelo = jornadaPorId(dados, modeloId);

  // A tela abriu ou gravou: sem data válida, vale hoje; quem não está mais na lista perde a marca.
  useLayoutEffect(() => {
    if (!versao) return;
    if (!data.iso()) porData(data, hoje());
    sel.podar(modelo);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir ou gravar
  }, [versao]);

  function limpar() {
    porData(data, hoje());
    setModeloId("");
    for (const h of [inicio, fim]) if (h.current) h.current.value = "";
    sel.limpar();
    setErro("");
  }
  function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setAviso("");
    ler();
    const P = site().CicluzPeople!;
    const dia = data.iso(),
      m = jornadaPorId(emMemoria(), modeloId),
      a = inicio.current?.value || "",
      b = fim.current?.value || "";
    const ids = sel.marcados.filter((id) => P.byId(id));
    const problema = primeiroErro(dia, m, ids, a, b);
    if (problema || !m) return setErro(problema);
    const repetidos = ids.filter((id) => {
      const c = vinculoNoDia(emMemoria(), id, "jornada", dia);
      return c && c.modelId === m.id && c.from === dia && (c.breakStart || "") === a;
    }).length;
    if (!vincular("jornada", m.id, ids, dia, a ? [a, b] : null)) return setErro(NAO_SALVOU);
    limpar();
    desenhar();
    setAviso(
      ids.length +
        ' colaborador(es) vinculado(s) a "' +
        m.name +
        '" a partir de ' +
        dataBR(dia) +
        "." +
        (repetidos
          ? " " + repetidos + " já tinha(m) este vínculo nesta data; o registro foi repetido no histórico."
          : ""),
    );
  }

  return (
    <>
      <div className="form-note">
        Vincule um Horário / Escala a um ou vários colaboradores a partir de uma data. O intervalo individual vale só
        para aquele colaborador e não altera o cadastro. Vínculos anteriores ficam no histórico.
      </div>
      <form
        ref={form}
        className="form-fields uniforms-form"
        noValidate
        data-quadro="Vincular horário / escala"
        onSubmit={enviar}
      >
        <CampoData nome="Data de início *" campo={data} />
        <div className="uniforms-wide jornada-model">
          <label>
            Horário / Escala *
            <select
              aria-label="Horário / Escala"
              value={modelo ? modeloId : ""}
              onChange={(e) => {
                const id = e.currentTarget.value;
                setModeloId(id);
                sel.podar(jornadaPorId(emMemoria(), id));
              }}
            >
              <option value="">Selecione o horário / escala</option>
              {modelos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name + " · " + textoDoModelo(m)}
                </option>
              ))}
            </select>
          </label>
          {versao && !modelos.length ? (
            <>
              <p className="profiles-note">
                Nenhum cadastro ativo. Cadastre em Saídas · Despesas › Cadastros Geral Colaboradores → DES - Horário /
                Escala.
              </p>
              <Botao secundario onClick={() => abrirHorarioEscala()?.()}>
                Cadastrar horário / escala
              </Botao>
            </>
          ) : null}
        </div>
        <p className="uniforms-wide profiles-note" aria-live="polite">
          {modelo ? resumoDoModelo(modelo) : ""}
        </p>
        <CampoHora nome="Intervalo individual: início" campo={inicio} />
        <CampoHora nome="Intervalo individual: fim" campo={fim} />
        <p className="uniforms-wide profiles-note">
          Deixe o intervalo individual em branco para usar o intervalo do cadastro.
        </p>
        <Pessoas sel={sel} modelo={modelo} />
        <Mensagens erro={erro} aviso={aviso} />
        <div className="uniforms-wide actions">
          <button
            className="btn ghost"
            type="button"
            onClick={() => {
              limpar();
              setAviso("Seleção descartada. Nada foi salvo.");
            }}
          >
            Cancelar
          </button>
          <button className="btn" type="submit">
            Vincular aos selecionados
          </button>
        </div>
      </form>
      <Vinculados versao={versao} desenhar={desenhar} avisar={setAviso} />
      <ExcecoesAntigas versao={versao} desenhar={desenhar} />
    </>
  );
}

function primeiroErro(dia: string, m: Modelo | undefined, ids: string[], a: string, b: string): string {
  if (!dia) return "Informe a data de início (DD/MM/AAAA).";
  if (!m) return "Selecione o horário / escala.";
  if (!m.active) return "Este cadastro está inativo.";
  if (!ids.length) return "Selecione ao menos um colaborador.";
  if (ids.some((id) => !servePara(m, id)))
    return "Há colaborador selecionado que não é do setor deste horário / escala.";
  return (a || b ? errosDoIntervalo(m, a, b)[0] : "") || "";
}
const resumoDoModelo = (m: Modelo) => {
  const onde = lugaresDoCadastro(m);
  return (
    "Trabalho: " +
    textoDoModelo(m) +
    " · Folga: " +
    textoDaFolga(diasDeTrabalho(m)) +
    " · " +
    horasTexto(horasNaSemana(m)) +
    " na semana" +
    (onde ? " · " + onde : "")
  );
};
