import { SalarioMinimo as SM } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { CampoData, CampoNumero } from "../patrimonio/campos";
import { Secao } from "../produto/Partes";
import { CampoDinheiro, dataBR, reais } from "./campos";

// Configurações › Diversos › Salário Mínimo Vigente (18/11/2026, pedido e aprovação do Rodrigo; migração para React, 22/12/2026). Guarda o
// valor do salário mínimo e a data de início de cada valor, com o ano de referência e o fim previsto da vigência. O valor é digitado aqui:
// o sistema não busca o número em lugar nenhum. Vigente = o de início mais recente que não seja depois de hoje. É a base do contrato com
// "Referência do salário mínimo" (percentual ↔ valor); mudar o valor aqui não altera contrato já gravado. Regras:
// servidor/shared/src/salario-minimo.ts; a lista continua no documento do Compras (o contrato do site antigo lê dali). Era
// dist/acessos/salario-minimo.js, com os mesmos textos. Com ?novo=1 (o botão "Cadastrar salário mínimo" do contrato), abre já no valor novo.
type Item = SM.SalarioMinimoResposta["itens"][number];
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: SM.SalarioMinimoResposta };
type Modo =
  | null
  | { tipo: "editar"; item: Item | null; valorCentavos: number; ano: string; inicio: string; fim: string }
  | { tipo: "excluir"; item: Item };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const novoModo = (): Modo => ({ tipo: "editar", item: null, valorCentavos: 0, ano: "", inicio: "", fim: "" });
const abrirNoNovo = () => new URLSearchParams(window.location.search).get("novo") === "1";

export function SalarioMinimo() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      const d = await chamarApi<SM.SalarioMinimoResposta>("/salario-minimo");
      setCarga({ situacao: "pronta", d });
      if (d.podeEditar && abrirNoNovo()) setModo((m) => m ?? novoModo());
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void ler();
  }, [ler]);

  const d = carga.situacao === "pronta" ? carga.d : null;

  async function enviar(caminho: string, metodo: "POST" | "PUT" | "DELETE", corpo: unknown, texto: string) {
    setOcupado(true);
    setAviso(null);
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<SM.SalarioMinimoResposta>(caminho, { metodo, corpo }) });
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
    if (!modo.inicio) return setAviso({ tipo: "erro", texto: "Informe o início da vigência." });
    if (!/^\d{4}$/.test(modo.ano))
      return setAviso({ tipo: "erro", texto: "Informe o ano de referência com quatro números." });
    const corpo = {
      valorCentavos: modo.valorCentavos,
      inicio: modo.inicio,
      fim: modo.fim,
      ano: parseInt(modo.ano, 10),
    };
    const falta = SM.validar({ id: modo.item?.id ?? "", ...corpo }, d.itens);
    if (falta) return setAviso({ tipo: "erro", texto: falta });
    void (modo.item
      ? enviar("/salario-minimo/" + encodeURIComponent(modo.item.id), "PUT", corpo, "Salário mínimo salvo.")
      : enviar("/salario-minimo", "POST", corpo, "Salário mínimo salvo."));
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
    ) : modo?.tipo === "excluir" ? (
      <>
        <button type="button" className="botao" onClick={voltar}>
          Voltar
        </button>
        <button
          type="button"
          className="botao botao-perigo"
          disabled={ocupado}
          onClick={() =>
            void enviar("/salario-minimo/" + encodeURIComponent(modo.item.id), "DELETE", undefined, "Valor excluído.")
          }
        >
          {ocupado ? "Excluindo…" : "Excluir"}
        </button>
      </>
    ) : d?.podeEditar ? (
      <button
        type="button"
        className="botao botao-cheio"
        onClick={() => {
          setAviso(null);
          setModo(novoModo());
        }}
      >
        Novo Valor
      </button>
    ) : null;

  const titulo =
    modo?.tipo === "editar"
      ? modo.item
        ? "Editar salário mínimo"
        : "Novo valor do salário mínimo"
      : modo?.tipo === "excluir"
        ? "Excluir valor"
        : "Salário Mínimo Vigente";
  return (
    <Tela
      origem="configuracoes"
      titulo={titulo}
      subtitulo="Valor e início da vigência; base dos contratos"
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
          <Secao titulo="Valor">
            <CampoDinheiro
              rotulo="Valor do salário mínimo (R$) *"
              rotuloAcessivel="Valor do mínimo (R$)"
              centavos={modo.valorCentavos}
              aoMudar={(v) => setModo({ ...modo, valorCentavos: v })}
            />
          </Secao>
          <Secao titulo="Vigência">
            <CampoNumero
              rotulo="Ano de referência *"
              inteiro
              placeholder={"Ex.: " + new Date().getFullYear()}
              valor={modo.ano}
              aoMudar={(v) => setModo({ ...modo, ano: v.slice(0, 4) })}
            />
            <CampoData
              rotulo="Início da vigência *"
              valor={modo.inicio}
              aoMudar={(v) => setModo({ ...modo, inicio: v })}
            />
            <CampoData
              rotulo="Fim da vigência (previsto)"
              valor={modo.fim}
              aoMudar={(v) => setModo({ ...modo, fim: v })}
            />
          </Secao>
          <p className="texto-suave">
            Início: a partir desta data, este é o valor usado nos contratos. Fim: data aproximada; quando ela passar sem
            um valor novo cadastrado, o sistema avisa e o valor continua valendo até o novo entrar.
          </p>
        </>
      ) : modo?.tipo === "excluir" ? (
        <Secao titulo="Excluir valor">
          <p className="texto-suave">
            {"O valor de " +
              reais(modo.item.valorCentavos) +
              ", com início em " +
              dataBR(modo.item.inicio) +
              ", será apagado. Contratos já gravados não mudam."}
          </p>
        </Secao>
      ) : (
        <>
          {d.alerta ? (
            <p className="aviso aviso-erro" role="alert">
              {d.alerta}
            </p>
          ) : null}
          <Secao titulo="Salário mínimo">
            <p className="texto-suave">{SM.contador(d.itens.length)}</p>
            {!d.itens.length ? (
              <p className="texto-suave">
                Nenhum valor cadastrado. Cadastre o valor em vigor e a data em que ele começou a valer.
              </p>
            ) : (
              <ul className="lista" aria-label="Valores do salário mínimo">
                {d.itens.map((x) => {
                  const rotulo = reais(x.valorCentavos);
                  return (
                    <li key={x.id} className="item">
                      <div className="item-principal">
                        <strong>{(x.ano ? x.ano + " · " : "") + rotulo}</strong>
                        <small>
                          {"Vigência: de " +
                            dataBR(x.inicio) +
                            (x.fim ? " a " + dataBR(x.fim) + " (previsto)" : " · sem fim informado")}
                        </small>
                      </div>
                      <span className="texto-suave">{x.situacao}</span>
                      {d.podeEditar ? (
                        <div className="item-acoes">
                          <button
                            type="button"
                            className="botao"
                            aria-label={"Editar " + rotulo}
                            onClick={() => {
                              setAviso(null);
                              setModo({
                                tipo: "editar",
                                item: x,
                                valorCentavos: x.valorCentavos,
                                ano: x.ano ? String(x.ano) : "",
                                inicio: x.inicio,
                                fim: x.fim || "",
                              });
                            }}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="botao botao-perigo"
                            aria-label={"Excluir " + rotulo}
                            onClick={() => {
                              setAviso(null);
                              setModo({ tipo: "excluir", item: x });
                            }}
                          >
                            Excluir
                          </button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </Secao>
          <p className="texto-suave">
            {d.vigente
              ? "Vigente hoje: " +
                reais(d.vigente.valorCentavos) +
                " (desde " +
                dataBR(d.vigente.inicio) +
                "). É a base dos contratos com referência do salário mínimo."
              : "Nenhum salário mínimo em vigor. Sem ele, o contrato com referência do salário mínimo não calcula o valor."}
          </p>
        </>
      )}
    </Tela>
  );
}
