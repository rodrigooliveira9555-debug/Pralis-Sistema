import { HorariosEmpresa as H } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao } from "./produto/Partes";

// Configurações › Empresa › Horários Empresa (27/11/2026, esboço do Washington; migração para React, entrega 20, 21/12/2026). A lista: um dia
// por linha com Manhã, Tarde e Funcionamento; tocar no dia (ou em Editar Horários) abre a semana nesse dia. A edição: os dias do esboço
// (S T Q Q S S D F), um grupo por turno com Abre e Fecha, e "Copiar este dia para". Salvar grava a semana inteira; Cancelar descarta. Regras:
// servidor/shared/src/horarios-empresa.ts; o quadro continua no documento do Compras (o Caixa e o PDV leem dali). Era
// dist/acessos/horarios-empresa.js, com os mesmos textos.
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: H.HorariosEmpresaResposta };
type Edicao = { quadro: H.Quadro; dia: string; destinos: string[]; copiado: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const resumo = (d: H.Dia) => H.TURNOS.map(([t, , nome]) => nome + ": " + H.texto(d[t])).join(" · ");

export function HorariosEmpresa() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [ed, setEd] = useState<Edicao | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<H.HorariosEmpresaResposta>("/horarios-empresa") });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void ler();
  }, [ler]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const editar = (dia: string) => {
    if (!d) return;
    setAviso(null);
    setEd({ quadro: H.normalizar(d.quadro), dia, destinos: [], copiado: "" });
  };
  const mudarHora = (t: "m" | "t" | "f", campo: "abre" | "fecha", v: string) => {
    if (!ed) return;
    const dias = {
      ...ed.quadro.dias,
      [ed.dia]: { ...ed.quadro.dias[ed.dia]!, [t]: { ...ed.quadro.dias[ed.dia]![t], [campo]: v } },
    };
    setEd({ ...ed, quadro: { ...ed.quadro, dias }, copiado: "" });
  };
  const copiar = () => {
    if (!ed) return;
    if (!ed.destinos.length) return setEd({ ...ed, copiado: "Toque nos dias que vão receber o horário." });
    const nomes = ed.destinos.map((k) => H.nomeDoDia(k)).join(", ");
    setEd({
      ...ed,
      quadro: H.copiar(ed.quadro, ed.dia, ed.destinos),
      destinos: [],
      copiado: "Copiado para: " + nomes + ".",
    });
  };

  async function salvar() {
    if (!ed) return;
    const msg = H.validar(ed.quadro);
    if (msg) return setAviso({ tipo: "erro", texto: msg });
    setOcupado(true);
    setAviso(null);
    try {
      const novo = await chamarApi<H.HorariosEmpresaResposta>("/horarios-empresa", {
        metodo: "PUT",
        corpo: { dias: ed.quadro.dias },
      });
      setCarga({ situacao: "pronta", d: novo });
      setEd(null);
      setAviso({ tipo: "ok", texto: "Horários salvos." });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  const acoes = ed ? (
    <>
      <button
        type="button"
        className="botao"
        onClick={() => {
          setEd(null);
          setAviso(null);
        }}
      >
        Cancelar
      </button>
      <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
        {ocupado ? "Salvando…" : "Salvar"}
      </button>
    </>
  ) : d?.podeEditar ? (
    <button type="button" className="botao botao-cheio" onClick={() => editar("1")}>
      Editar Horários
    </button>
  ) : null;

  const com = d ? H.diasComHorario(d.quadro) : 0;
  return (
    <Tela
      origem="configuracoes"
      titulo={ed ? "Horários da semana" : "Horários Empresa"}
      subtitulo={ed ? H.nomeDoDia(ed.dia) : "Manhã, tarde e funcionamento, de segunda a domingo e feriado"}
      acoes={acoes}
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <Secao titulo="Não deu para carregar">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : !d ? null : ed ? (
        <>
          <div className="campo">
            <span className="rotulo">Dia da semana</span>
            <div className="perfis-escala" role="radiogroup" aria-label="Dia da semana">
              {H.DIAS.map(([k, letra, nome]) => {
                const tem = H.temHorario(ed.quadro.dias[k]);
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={k === ed.dia}
                    aria-label={nome + (tem ? " (com horário)" : " (sem horário)")}
                    title={nome}
                    className={tem ? "horarios-dia-tem" : undefined}
                    onClick={() => setEd({ ...ed, dia: k, destinos: [], copiado: "" })}
                  >
                    {letra}
                  </button>
                );
              })}
            </div>
          </div>
          {H.TURNOS.map(([t, , nome]) => (
            <Secao key={t} titulo={nome}>
              <Campo rotulo="Abre">
                {(a) => (
                  <input
                    {...a}
                    type="time"
                    aria-label={nome + ": abre"}
                    value={ed.quadro.dias[ed.dia]![t].abre}
                    onChange={(e) => mudarHora(t, "abre", e.target.value)}
                  />
                )}
              </Campo>
              <Campo rotulo="Fecha">
                {(a) => (
                  <input
                    {...a}
                    type="time"
                    aria-label={nome + ": fecha"}
                    value={ed.quadro.dias[ed.dia]![t].fecha}
                    onChange={(e) => mudarHora(t, "fecha", e.target.value)}
                  />
                )}
              </Campo>
            </Secao>
          ))}
          <Secao
            titulo="Copiar para outros dias"
            sub={"Copia Manhã, Tarde e Funcionamento de " + H.nomeDoDia(ed.dia) + " para os dias marcados."}
          >
            <div className="perfis-marcar" role="group" aria-label="Dias que vão receber o horário">
              {H.DIAS.filter(([k]) => k !== ed.dia).map(([k, letra, nome]) => {
                const on = ed.destinos.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    aria-label={nome}
                    title={nome}
                    onClick={() =>
                      setEd({
                        ...ed,
                        destinos: on ? ed.destinos.filter((x) => x !== k) : [...ed.destinos, k],
                        copiado: "",
                      })
                    }
                  >
                    {letra}
                  </button>
                );
              })}
            </div>
            {ed.copiado ? (
              <p className="texto-suave" role="status">
                {ed.copiado}
              </p>
            ) : null}
            <div className="item-acoes">
              <button type="button" className="botao" onClick={copiar}>
                Copiar
              </button>
            </div>
          </Secao>
          <p className="texto-suave">
            Cada dia tem Manhã, Tarde e Funcionamento. Deixe as duas horas de um turno vazias quando não houver. Fechar
            antes de abrir quer dizer que fecha no dia seguinte. Salvar guarda a semana inteira.
          </p>
        </>
      ) : (
        <>
          <p className="texto-suave">
            Manhã, Tarde e Funcionamento de cada dia, de segunda a domingo, e o horário de feriado.
            {d.podeEditar
              ? " Toque em um dia para editar; o botão Editar Horários abre a semana inteira."
              : " Quem muda é quem grava os cadastros de compras."}
          </p>
          {com === 0 ? (
            <p className="texto-suave">
              Nenhum horário definido.
              {d.podeEditar
                ? ' Toque em "Editar Horários" e escolha, dia a dia, a hora de abrir e a de fechar de cada turno.'
                : ""}
            </p>
          ) : null}
          <Secao titulo="Horários da semana" sub={com + " de " + H.DIAS.length + " dias com horário"}>
            <ul className="lista" aria-label="Horários da semana">
              {H.DIAS.map(([k, , nome]) => (
                <li key={k} className="item">
                  <div className="item-principal">
                    <strong>{nome}</strong>
                    <small>{resumo(d.quadro.dias[k]!)}</small>
                  </div>
                  {d.podeEditar ? (
                    <div className="item-acoes">
                      <button type="button" className="botao" aria-label={"Editar " + nome} onClick={() => editar(k)}>
                        Editar
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </Secao>
        </>
      )}
    </Tela>
  );
}
