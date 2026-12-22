import { Feriados as F, HorariosEmpresa as H } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Tela } from "../moldura/Tela";
import { CampoData, CampoTexto } from "./patrimonio/campos";
import { Secao } from "./produto/Partes";

// Configurações › Empresa › Feriados (01/12/2026, pedido do Washington; migração para React, entrega 21, 21/12/2026). O cadastro de
// feriados da empresa: GERAL, não é de colaborador nem de escala. Uma seção por ano (a de hoje começa aberta); Novo Feriado; Editar;
// Cancelar não apaga (o feriado só deixa de valer). Regras: servidor/shared/src/feriados.ts; a lista continua no documento do Compras (a
// Abertura de Caixa e a Vendas dos PDVs leem dali). Era dist/acessos/feriados.js, com os mesmos textos.
type Item = F.FeriadosResposta["feriados"][number];
type Carga =
  { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: F.FeriadosResposta };
type Modo = null | { tipo: "editar"; item: Item | null; date: string; name: string } | { tipo: "cancelar"; item: Item };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const dataBR = (iso: string) => (iso.length === 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : iso);
const diaDaSemana = (iso: string) =>
  F.dataValida(iso) ? H.nomeDoDia(String(new Date(iso + "T12:00:00").getDay())) : "";

export function Feriados() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Os anos abertos: começa só com o ano de hoje; o que a pessoa abre ou fecha fica enquanto a tela estiver aberta.
  const [abertos, setAbertos] = useState<string[]>([String(new Date().getFullYear())]);

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<F.FeriadosResposta>("/feriados") });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void ler();
  }, [ler]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const anos = d ? F.porAno(d.feriados) : [];
  // Nunca tudo fechado sem a pessoa ter fechado: sem o ano de hoje na lista, abre o primeiro.
  const abertosAgora = anos.length && !anos.some(([a]) => abertos.includes(a)) ? [...abertos, anos[0]![0]] : abertos;

  async function enviar(caminho: string, metodo: "POST" | "PUT", corpo: unknown, texto: string) {
    setOcupado(true);
    setAviso(null);
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<F.FeriadosResposta>(caminho, { metodo, corpo }) });
      setModo(null);
      setAviso({ tipo: "ok", texto });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }
  function salvar() {
    if (modo?.tipo !== "editar" || !d) return;
    const falta = F.validar({ date: modo.date, name: modo.name }, d.feriados, modo.item?.id);
    if (falta) return setAviso({ tipo: "erro", texto: falta });
    const corpo = { date: modo.date, name: modo.name.trim() };
    void (modo.item
      ? enviar("/feriados/" + encodeURIComponent(modo.item.id), "PUT", corpo, "Feriado salvo.")
      : enviar("/feriados", "POST", corpo, "Feriado salvo."));
  }

  const voltar = () => {
    setModo(null);
    setAviso(null);
  };
  const acoes =
    modo?.tipo === "editar" ? (
      <>
        <button type="button" className="botao" onClick={voltar}>
          Cancelar
        </button>
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
          {ocupado ? "Salvando…" : "Salvar"}
        </button>
      </>
    ) : modo?.tipo === "cancelar" ? (
      <>
        <button type="button" className="botao" onClick={voltar}>
          Voltar
        </button>
        <button
          type="button"
          className="botao botao-perigo"
          disabled={ocupado}
          onClick={() =>
            void enviar("/feriados/" + encodeURIComponent(modo.item.id) + "/cancelar", "POST", {}, "Feriado cancelado.")
          }
        >
          {ocupado ? "Cancelando…" : "Cancelar feriado"}
        </button>
      </>
    ) : d?.podeEditar ? (
      <button
        type="button"
        className="botao botao-cheio"
        onClick={() => {
          setAviso(null);
          setModo({ tipo: "editar", item: null, date: "", name: "" });
        }}
      >
        Novo Feriado
      </button>
    ) : null;

  const titulo =
    modo?.tipo === "editar"
      ? modo.item
        ? "Editar feriado"
        : "Novo feriado"
      : modo?.tipo === "cancelar"
        ? "Cancelar feriado"
        : "Feriados";
  return (
    <Tela
      origem="configuracoes"
      titulo={titulo}
      subtitulo="Datas de feriado da empresa, para a escala e a abertura do caixa"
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
      ) : !d ? null : modo?.tipo === "editar" ? (
        <>
          <Secao titulo="Feriado">
            <CampoData rotulo="Data do feriado *" valor={modo.date} aoMudar={(v) => setModo({ ...modo, date: v })} />
            <CampoTexto
              rotulo="Nome do feriado *"
              valor={modo.name}
              max={60}
              placeholder="Ex.: Natal"
              aoMudar={(v) => setModo({ ...modo, name: v })}
            />
          </Secao>
          <p className="texto-suave">
            O feriado vale para a empresa toda. Em Horários Empresa, a faixa "Feriado" é a que a Abertura de Caixa usa
            nesta data.
          </p>
          {modo.item ? (
            <div className="item-acoes">
              <button
                type="button"
                className="botao botao-perigo"
                onClick={() => setModo({ tipo: "cancelar", item: modo.item! })}
              >
                Cancelar este feriado
              </button>
            </div>
          ) : null}
        </>
      ) : modo?.tipo === "cancelar" ? (
        <Secao titulo={modo.item.name}>
          <p className="texto-suave">
            {modo.item.name + " em " + dataBR(modo.item.date) + " deixa de valer. O registro não é apagado."}
          </p>
        </Secao>
      ) : (
        <>
          <p className="texto-suave">
            Datas que a empresa trata como feriado, digitadas aqui: a plataforma não traz lista de feriados. Valem para
            a empresa toda: a Abertura de Caixa e a Vendas dos PDVs usam a faixa "Feriado" no dia. Os feriados do DES -
            Escala Individual são outra lista, só da escala.
          </p>
          {!anos.length ? (
            <Secao titulo="Feriados">
              <p className="texto-suave">
                Nenhum feriado cadastrado. Cadastre a data e o nome de cada feriado da empresa.
              </p>
            </Secao>
          ) : (
            <p className="texto-suave">{F.contador(d.feriados.length)}</p>
          )}
          {anos.map(([ano, doAno]) => {
            const aberto = abertosAgora.includes(ano);
            return (
              <section key={ano} className="bloco" aria-label={ano}>
                <h2 className="secao-titulo feriados-ano">
                  <span>{ano}</span>
                  <span className="texto-suave">{F.contador(doAno.length, ano)}</span>
                  <button
                    type="button"
                    className="botao"
                    aria-expanded={aberto}
                    aria-label={(aberto ? "Recolher " : "Expandir ") + ano}
                    onClick={() => setAbertos(aberto ? abertosAgora.filter((a) => a !== ano) : [...abertosAgora, ano])}
                  >
                    {aberto ? "Recolher" : "Expandir"}
                  </button>
                </h2>
                {aberto ? (
                  <ul className="lista" aria-label={"Feriados de " + ano}>
                    {doAno.map((x) => (
                      <li key={x.id} className="item">
                        <div className="item-principal">
                          <strong>{x.name}</strong>
                          <small>{dataBR(x.date) + (diaDaSemana(x.date) ? " · " + diaDaSemana(x.date) : "")}</small>
                        </div>
                        {d.podeEditar ? (
                          <div className="item-acoes">
                            <button
                              type="button"
                              className="botao"
                              aria-label={"Editar " + x.name}
                              onClick={() => {
                                setAviso(null);
                                setModo({ tipo: "editar", item: x, date: x.date, name: x.name });
                              }}
                            >
                              Editar
                            </button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </>
      )}
    </Tela>
  );
}
