import { nomeDoRetorno, resumoDoAceite, TRANSF_MAX_DIAS_ACEITE } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { EscolhaVarias, Interruptor } from "../../componentes/Campos";
import { Tela } from "../../moldura/Tela";
import { voltaSegura } from "../../navegacao";
import { useSessao } from "../../sessao/sessao";
import { Calculadora } from "../lancamentos/Calculadora";
import { AVISO_ABRIR_PELO_MENU, AVISO_SEM_CONTAS, contasDoLado } from "../lancamentos/contasLiberadas";
import { Barra, Quadro, QuadroAnexar } from "../lancamentos/Pecas";
import { CampoData, CampoLista, CampoTexto } from "../patrimonio/campos";
import {
  adicionarRetorno,
  formInicial,
  montarTransferencia,
  trocarOrigem,
  type FormTransferencia,
  type Retorno,
} from "./modelo";
import "../../tema/lancamentos.css";

// CNT - Transferências › Nova Transferência (/novo/transferencias), em React desde 22/12/2026 (antes o esboço de
// dist/transferencias/transferencias.js, que só conferia). Agora GRAVA no servidor (/api/transferencias, tabela da 0110; P-48), com as
// regras que o esboço conferia: valor na calculadora (centavos, Notas e Moedas à parte), data, origem e destino (ou vários, com Múltiplo
// destino), lacre do destino, transferências de retorno, tempo de aceite e observação. Os anexos continuam só de tela (P-47).

const CAMINHO = "Transferências · Contas / Locais / Lançamentos / CNT - Transferências";
const mensagemDe = (e: unknown) =>
  e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo.";
type Carga =
  { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; contas: string[] };

/** Linha de lacre: a chave C/lacre · S/lacre e, com lacre, o número. */
function LinhaDeLacre(p: { nome: string; valor: Retorno; aoMudar: (r: Retorno) => void; aoExcluir?: () => void }) {
  return (
    <div className="transferencia-lacre">
      <Interruptor
        rotulo={p.nome}
        ligado={p.valor.com}
        textos={["C/lacre", "S/lacre"]}
        aoMudar={(com) => p.aoMudar({ com, numero: com ? p.valor.numero : "" })}
      />
      {p.valor.com ? (
        <CampoTexto
          rotulo={/^Lacre\b/.test(p.nome) ? "Nº do lacre" : "Nº do lacre do " + p.nome.toLowerCase()}
          valor={p.valor.numero}
          max={100}
          placeholder="Ex.: 001"
          aoMudar={(numero) => p.aoMudar({ ...p.valor, numero })}
        />
      ) : null}
      {p.aoExcluir ? (
        <div className="lancamento-lista-acoes">
          <button
            type="button"
            className="botao botao-perigo"
            aria-label={"Excluir " + p.nome.toLowerCase()}
            onClick={p.aoExcluir}
          >
            Excluir
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Transferencias() {
  const perfil = useSessao();
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [f, setF] = useState<FormTransferencia>(formInicial);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [rodada, setRodada] = useState(0);
  const [pedirTeclado, setPedirTeclado] = useState(0);
  const [anexos, setAnexos] = useState(0);
  const busca = new URLSearchParams(window.location.search);
  const voltar = () => window.location.assign(voltaSegura(busca.get("volta")));
  const mudar = (parte: Partial<FormTransferencia>) => setF((x) => ({ ...x, ...parte }));

  useEffect(() => {
    let ativo = true;
    chamarApi<{ contas: { nome: string; situacao: string }[] }>("/contas")
      .then(
        (r) =>
          ativo &&
          setCarga({ situacao: "pronta", contas: r.contas.filter((c) => c.situacao === "ATIVA").map((c) => c.nome) }),
      )
      .catch((e: unknown) => ativo && setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
    return () => {
      ativo = false;
    };
  }, []);

  if (carga.situacao !== "pronta") {
    return (
      <Tela padrao origem="transferencias" titulo="Nova Transferência" subtitulo={CAMINHO}>
        {carga.situacao === "erro" ? (
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
        ) : (
          <p className="texto-suave" role="status">
            Carregando…
          </p>
        )}
      </Tela>
    );
  }
  // Só as contas liberadas para quem entrou (Rodrigo, 16/12/2026): na Origem as marcadas com − ou ±, no Destino as com + ou ±.
  const origens = contasDoLado(perfil, carga.contas, "o");
  const destinos = contasDoLado(
    perfil,
    carga.contas.filter((n) => n !== f.origem),
    "d",
  );
  const semDados = origens.semDados || destinos.semDados;
  const avisoContas = semDados ? AVISO_ABRIR_PELO_MENU : AVISO_SEM_CONTAS;
  const par = (n: string) => [n, n] as [string, string];

  async function salvar(criarOutra: boolean) {
    const r = montarTransferencia(f);
    if ("erro" in r) {
      setAviso({ tipo: "erro", texto: r.erro });
      if (r.erro === "Clique em = para fechar o valor.") setPedirTeclado((n) => n + 1);
      return;
    }
    setOcupado(true);
    setAviso(null);
    try {
      await chamarApi("/transferencias", { metodo: "POST", corpo: r.corpo });
      const texto = "Transferência salva." + (anexos ? " Os anexos ainda não são gravados." : "");
      if (criarOutra) {
        setF(formInicial());
        setRodada((n) => n + 1);
        setAnexos(0);
        setAviso({ tipo: "ok", texto });
        window.scrollTo({ top: 0 });
      } else {
        try {
          sessionStorage.setItem("cicluz-aviso-volta", texto);
        } catch {
          /* só volta */
        }
        voltar();
      }
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }
  const ac = f.aceite;
  const mudarAceite = (parte: Partial<FormTransferencia["aceite"]>) => mudar({ aceite: { ...ac, ...parte } });
  const dias = parseInt(ac.dias, 10) || 0;
  return (
    <Tela
      padrao
      origem="transferencias"
      titulo="Nova Transferência"
      subtitulo={CAMINHO}
      acoes={
        <>
          <button type="button" className="botao" onClick={voltar}>
            Cancelar
          </button>
          <button type="button" className="botao" disabled={ocupado} onClick={() => void salvar(true)}>
            Salvar e criar
          </button>
          <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar(false)}>
            {ocupado ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <Calculadora
        key={"valor-" + rodada}
        rotulo="Valor da transferência *"
        estado={f.valor}
        pedirTeclado={pedirTeclado}
        aoMudar={(valor) => mudar({ valor })}
      />
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      <QuadroAnexar key={"anexar-" + rodada} linhas={[{ rotulo: "Anexar foto" }]} aoMudar={setAnexos} />
      <Quadro titulo="Transferência">
        <CampoData rotulo="Data Lançamento *" valor={f.data} aoMudar={(data) => mudar({ data })} />
        <CampoLista
          rotulo="CNT Origem (-) *"
          valor={f.origem}
          opcoes={origens.contas.map(par)}
          vazio="Selecione"
          aoMudar={(v) => setF((x) => trocarOrigem(x, v))}
        />
        {f.multiplo ? (
          <EscolhaVarias
            rotulo="CNT Destinos (+) *"
            opcoes={destinos.contas.map((n) => ({ valor: n, titulo: n }))}
            marcados={f.destinos}
            vazio={avisoContas}
            aoMudar={(v) => mudar({ destinos: v })}
          />
        ) : (
          <CampoLista
            rotulo="CNT Destino (+) *"
            valor={f.destino}
            opcoes={destinos.contas.map(par)}
            vazio="Selecione"
            aoMudar={(v) => mudar({ destino: v })}
          />
        )}
        {!origens.contas.length || !destinos.contas.length ? <p className="texto-suave">{avisoContas}</p> : null}
        <Interruptor
          rotulo="Múltiplos CNT Destinos (+)"
          ligado={f.multiplo}
          aoMudar={(multiplo) => mudar({ multiplo })}
        />
        <LinhaDeLacre nome="Lacre Destino (+)" valor={f.lacre} aoMudar={(lacre) => mudar({ lacre })} />
      </Quadro>
      <Quadro titulo="Transferência/Retorno">
        <div className="lancamento-anexar-linha">
          <span className="rotulo">
            {f.retornos.length
              ? (f.retornos.length === 1 ? "Retorno " : "Retornos ") + f.retornos.length + " (-)"
              : "Retorno (-)"}
          </span>
          <button
            type="button"
            className="botao"
            aria-label="Adicionar retorno"
            onClick={() => {
              const r = adicionarRetorno(f.retornos);
              setAviso(r.aviso ? { tipo: "erro", texto: r.aviso } : null);
              mudar({ retornos: r.lista });
            }}
          >
            Adicionar
          </button>
        </div>
        {f.retornos.map((r, k) => (
          <LinhaDeLacre
            key={k}
            nome={nomeDoRetorno(k, f.retornos.length)}
            valor={r}
            aoMudar={(novo) => mudar({ retornos: f.retornos.map((x, i) => (i === k ? novo : x)) })}
            aoExcluir={() => mudar({ retornos: f.retornos.filter((_, i) => i !== k) })}
          />
        ))}
      </Quadro>
      <Quadro titulo="Opções">
        <Interruptor rotulo="Tempo de aceite" ligado={ac.sim} aoMudar={(sim) => mudarAceite({ sim })} />
        {ac.sim ? (
          <>
            <Barra
              rotulo="Contar em"
              opcoes={[
                ["dias", "Dias"],
                ["horas", "Horas"],
                ["ambos", "Dias e horas"],
              ]}
              valor={ac.modo}
              aoMudar={(modo) => mudarAceite({ modo })}
            />
            {ac.modo && ac.modo !== "horas" ? (
              <div className="lancamento-dias">
                <span className="rotulo">Dias</span>
                <div className="lancamento-lista-acoes">
                  <button
                    type="button"
                    className="lancamento-redondo"
                    aria-label="Menos um dia"
                    onClick={() => mudarAceite({ dias: String(Math.max(1, dias - 1)) })}
                  >
                    −
                  </button>
                  <input
                    className="transferencia-dias"
                    aria-label="Dias"
                    inputMode="numeric"
                    value={ac.dias}
                    onChange={(e) => mudarAceite({ dias: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  />
                  <button
                    type="button"
                    className="lancamento-redondo"
                    aria-label="Mais um dia"
                    onClick={() => mudarAceite({ dias: String(Math.min(TRANSF_MAX_DIAS_ACEITE, dias + 1)) })}
                  >
                    +
                  </button>
                </div>
              </div>
            ) : null}
            {ac.modo && ac.modo !== "dias" ? (
              <CampoTexto
                rotulo="Horas (hh:mm)"
                valor={ac.horas}
                max={5}
                placeholder="00:00"
                aoMudar={(horas) => mudarAceite({ horas })}
              />
            ) : null}
            {ac.modo ? (
              <p className="texto-suave" role="status">
                {resumoDoAceite({ modo: ac.modo, dias, horas: ac.horas })}
              </p>
            ) : null}
          </>
        ) : null}
      </Quadro>
      <Quadro titulo="Observação">
        <Interruptor rotulo="Tem observação" ligado={f.temObs} aoMudar={(temObs) => mudar({ temObs })} />
        {f.temObs ? (
          <CampoTexto
            rotulo="Observação"
            valor={f.obs}
            max={500}
            placeholder="Ex.: Suprimento CX1 — reforço de troco"
            aoMudar={(obs) => mudar({ obs })}
          />
        ) : null}
      </Quadro>
      <p className="texto-suave">
        A transferência é gravada no servidor. Os anexos ainda não são gravados (em construção).
      </p>
    </Tela>
  );
}
