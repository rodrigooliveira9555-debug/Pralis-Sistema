import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { textoDoHorarioDoDia } from "@cicluz/shared/caixa/abertura-regras.ts";
import { centavos, moeda } from "@cicluz/shared/caixa/motor.ts";
import { Linha, Quadro, Secao, valorInicial } from "../../../componentes/JanelaDoSite.tsx";
import { Chips } from "../../extrato-tnp/Filtros.tsx";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { caminhoDoGrupo } from "../grupo/posto.ts";
import { avisar, criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { Acoes, LinhaSituacao, Pendencias, QuadroDeLeituras } from "../pecas-formulario.tsx";
import { LinhaDinheiro } from "../dinheiro.tsx";
import { Formulario, Leitura, LinhaCampo } from "../pecas.tsx";
import { abrir, caixa, registrar } from "../ponte.ts";
import {
  abrirOCaixa,
  bloqueios,
  consultarLacre,
  estado,
  garantirPrimeiraVenda,
  grupoAtual,
  hardwareDoPosto,
  hoje,
  MALOTE,
  nomeDoDia,
  operador,
  posto,
  recomecar,
  subgrupoAtual,
} from "./estado.ts";

// VND - Abertura de Caixa, em formulário linha por linha. O grupo e o subgrupo vêm do Criar / Lançar; escolhida a maquininha, aparece o
// lacre do malote; "Conferir e abrir caixa" abre direto e leva ao Turno. Dados FICTÍCIOS: nada é gravado e tudo some ao recarregar.
// Mesmo HTML de dist/caixa/abertura.js (migração de 22/12/2026).

function Identificacao({ pintar }: { pintar: () => void }) {
  const C = caixa();
  const g = grupoAtual();
  const sub = subgrupoAtual();
  const p = posto();
  const hw = hardwareDoPosto();
  const maqs = C.maquininhas();
  const pv = estado.pv;
  const carregando = !pv || pv.status === "carregando";
  return (
    <Secao titulo="Identificação da operação">
      <Quadro>
        <Leitura rotulo="Grupo de vendas" valor={g ? g.nome : "—"} />
        <Leitura rotulo="Subgrupo de vendas" valor={sub ? sub.nome : "—"} />
        <Leitura rotulo="Usuário logado" valor={operador()} />
        {hw ? (
          <>
            <Leitura rotulo="Hardware" valor={hw.nome} />
            <Leitura
              rotulo="Horário de funcionamento"
              valor={textoDoHorarioDoDia(hw.feriado ? "Feriado (" + hw.feriado + ")" : nomeDoDia(new Date()), hw.faixa)}
            />
          </>
        ) : null}
        {p ? (
          <>
            <Leitura rotulo="Data" valor={hoje()} />
            <Leitura
              rotulo={!carregando && pv.hora ? "Hora de abertura (primeira venda do PDV)" : "Hora de abertura"}
              valor={
                carregando
                  ? "Lendo da API de vendas…"
                  : pv.hora
                    ? pv.hora + (pv.fonte === "demo" ? " (simulada na demonstração)" : "")
                    : C.hora() + " (hora atual: o PDV não tem venda na API)"
              }
            />
          </>
        ) : null}
        {maqs.length ? (
          <LinhaCampo rotulo="Maquininha de cartão" obrigatorio>
            <select
              required
              value={estado.maquininha}
              onChange={(e) => {
                estado.maquininha = e.currentTarget.value;
                pintar();
              }}
            >
              <option value="">Escolha…</option>
              {maqs.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.rotulo}
                </option>
              ))}
            </select>
          </LinhaCampo>
        ) : (
          <Leitura rotulo="Maquininha de cartão *" valor="Nenhuma cadastrada" />
        )}
      </Quadro>
      {!C.gruposDeVendas().length ? (
        <Nota texto="Nenhum grupo de vendas cadastrado. Cadastre em Entradas › Cadastros Geral › VND - Grupos de Vendas." />
      ) : g && !g.subgrupos.length ? (
        <Nota texto="Este grupo não tem subgrupo ativo. Cadastre em VND - Grupos de Vendas." />
      ) : null}
      {sub && !p ? (
        <p className="profiles-note caixa-aviso">
          Este subgrupo não é um posto de PDV (1M, 1T, 2M…). Na demonstração, só os postos de PDV têm malote e abrem
          caixa.
        </p>
      ) : null}
      {hw && p && !hw.doCadastro ? (
        <Nota
          texto={
            "O subgrupo ainda não tem computador cadastrado: vale o PDV da conta (" +
            p.pdv +
            "). Cadastre em Entradas › Cadastros Geral › VND - Grupos de Vendas › subgrupo."
          }
        />
      ) : null}
      {hw && hw.doSubgrupo ? (
        <Nota texto={"O horário vem do próprio subgrupo (" + hw.doSubgrupo + "), não de Horários Empresa."} />
      ) : null}
      {hw && p && !hw.faixa ? (
        <Nota
          texto={
            hw.feriado
              ? "Hoje é feriado (" +
                hw.feriado +
                ") e a linha Feriado de Horários Empresa não tem horário da " +
                p.turno +
                ": cadastre em Configurações › Empresa › Horários Empresa. No feriado não vale o horário do dia da semana."
              : "Sem horário da " +
                p.turno +
                " para " +
                nomeDoDia(new Date()).toLocaleLowerCase("pt-BR") +
                " em Configurações › Empresa › Horários Empresa: o horário de funcionamento fica sem hora."
          }
        />
      ) : null}
      {p ? (
        <Nota texto="A hora de abertura é a da primeira venda do PDV, lida da API de vendas (VND - API Vendas Geral TNP / CREARE), mesmo que seja antes de você confirmar; sem venda do PDV na API, vale a hora atual. As vendas do PDV a partir dela entram neste caixa. Não há ajuste manual." />
      ) : null}
      <Nota
        texto={
          "A maquininha é obrigatória para o relatório final deste turno; escolhida ela, aparece o lacre do malote." +
          (maqs.length
            ? ""
            : " Cadastre as máquinas em Entradas › Cadastros Geral › VND - Tipos de Operadoras Cartões (etapa Cadastro das máquinas).")
        }
      />
    </Secao>
  );
}

/** A linha do lacre: a consulta espera o fim da digitação; até ela terminar, a composição antiga continua à vista (como antes). */
function Malote({ pintar }: { pintar: () => void }) {
  const [consultando, setConsultando] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const linha = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(espera.current), []);
  // A classe da linha do lacre (caixa.css): a peça da linha não a recebe.
  useLayoutEffect(() => {
    linha.current?.querySelector(".transferencia-linha")?.classList.add("caixa-malote-lacre");
  }, []);
  const erro = !consultando && estado.lacre && !estado.encontrado;
  return (
    <Secao titulo="Conferir malote de abertura">
      <div className="transferencia-quadro" ref={linha}>
        <LinhaCampo rotulo="Lacre do malote de abertura" obrigatorio>
          <input
            ref={valorInicial(estado.lacre)}
            type="text"
            placeholder="Ex.: 001"
            autoComplete="off"
            required
            onInput={(e) => {
              const digitado = e.currentTarget.value;
              clearTimeout(espera.current);
              Object.assign(estado, { lacre: digitado, encontrado: false, conferido: null, erroLacre: "" });
              setConsultando(true);
              if (!digitado.trim()) return;
              // Simula a consulta do lacre na Tesouraria.
              espera.current = setTimeout(() => {
                estado.erroLacre = consultarLacre(digitado);
                estado.encontrado = !estado.erroLacre;
                setConsultando(false);
                pintar();
              }, 500);
            }}
          />
        </LinhaCampo>
      </div>
      <Nota
        texto={MALOTE.rota + ". Use o lacre do malote recebido da Tesouraria; ele é diferente do lacre de fechamento."}
      />
      <small className={"caixa-status" + (erro ? " erro" : "")} role="status">
        {erro
          ? estado.erroLacre || "Lacre não encontrado. Confira o número no malote."
          : consultando && estado.lacre.trim()
            ? "Consultando a composição declarada do malote…"
            : ""}
      </small>
    </Secao>
  );
}

/** "Não confere": conta dinheiro e moedas; havendo diferença, o motivo é obrigatório. */
function Contagem() {
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const d = centavos(estado.dinheiro);
  const m = centavos(estado.moedas);
  const dif = d !== null && m !== null ? d + m - (MALOTE.dinheiro + MALOTE.moedas) : null;
  const digitar = (chave: "dinheiro" | "moedas") => (v: string) => {
    estado[chave] = v;
    pintar();
  };
  return (
    <>
      <LinhaDinheiro
        rotulo="Dinheiro físico contado (R$)"
        valor={estado.dinheiro}
        obrigatorio
        exigido
        semCompletar={false}
        aoDigitar={digitar("dinheiro")}
      />
      <LinhaDinheiro
        rotulo="Moedas contadas (R$)"
        valor={estado.moedas}
        obrigatorio
        exigido
        semCompletar={false}
        aoDigitar={digitar("moedas")}
      />
      {dif !== null ? (
        <div className="transferencia-linha transferencia-linha-resumo">
          <p className={"caixa-diferenca " + (dif < 0 ? "falta" : dif > 0 ? "sobra" : "bateu")} role="status">
            {dif
              ? (dif < 0 ? "▼ Falta de " : "▲ Sobra de ") + moeda(Math.abs(dif)) + " em relação ao declarado."
              : "✓ Sem diferença em relação ao declarado."}
          </p>
        </div>
      ) : null}
      <LinhaCampo rotulo="Motivo da divergência">
        <input
          ref={valorInicial(estado.motivo)}
          type="text"
          placeholder="Obrigatório se houver diferença"
          maxLength={500}
          onInput={(e) => {
            estado.motivo = e.currentTarget.value;
          }}
        />
      </LinhaCampo>
    </>
  );
}

function Composicao({ pintar }: { pintar: () => void }) {
  return (
    <>
      <Secao titulo="Composição declarada do malote">
        <QuadroDeLeituras
          pares={[
            ["Origem do valor inicial", "Transferência (malote)"],
            ["Malote declarado", moeda(MALOTE.dinheiro + MALOTE.moedas)],
            ["Dinheiro", moeda(MALOTE.dinheiro)],
            ["Moedas", moeda(MALOTE.moedas)],
            ...(MALOTE.lacresSangria.length
              ? MALOTE.lacresSangria.map((l, i): [string, string] => ["Lacre para sangria " + (i + 1), l])
              : ([["Lacres para sangria", "Nenhum"]] as [string, string][])),
            ["Lacre para fechar o caixa", MALOTE.lacreFechamento],
          ]}
        />
      </Secao>
      <Secao titulo="Conferência">
        <Quadro>
          <Linha rotulo="Confere com o recebido? *">
            <Chips
              opcoes={[
                ["sim", "Sim, confere"],
                ["nao", "Não confere"],
              ]}
              valor={estado.conferido === null ? "" : estado.conferido ? "sim" : "nao"}
              aoEscolher={(v) => {
                estado.conferido = v === "sim";
                pintar();
              }}
            />
          </Linha>
          {estado.conferido === false ? <Contagem /> : null}
        </Quadro>
      </Secao>
    </>
  );
}

function Aberto({ pintar }: { pintar: () => void }) {
  const C = caixa();
  const a = C.estado.abertura!;
  const fechando = C.estado.status === "em_fechamento";
  return (
    <Formulario>
      <Secao titulo={(fechando ? "Vendas encerradas · " : "Caixa aberto · ") + a.pdv + " · " + a.turno}>
        <Quadro>
          <LinhaSituacao
            rotulo="Situação"
            texto={fechando ? "Aguardando conferência" : "Aberto às " + a.abertoEm}
            tom={fechando ? "atencao" : "positivo"}
          />
          <Leitura rotulo="Identificador do caixa" valor={a.codigo ?? ""} />
          <Leitura rotulo="Grupo › subgrupo" valor={a.grupoNome + " › " + a.subgrupoNome} />
          <Leitura rotulo="Operador" valor={a.responsavel} />
          <Leitura rotulo="Lacre do malote" valor={String(a["lacre"] ?? "")} />
        </Quadro>
        <Nota
          texto={
            fechando
              ? "O fechamento será a próxima tela da casca."
              : "Próximo passo: acompanhar o turno (resumo, sangria, PDV e vendas)."
          }
        />
      </Secao>
      <Acoes>
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            C.reiniciar();
            pintar();
          }}
        >
          Recomeçar a demonstração
        </button>
        {fechando ? null : (
          <button className="btn" type="button" onClick={() => abrir("turno")}>
            Ir para o turno
          </button>
        )}
      </Acoes>
    </Formulario>
  );
}

function Abertura() {
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const pendencias = useRef<HTMLDivElement>(null);
  const fechado = caixa().estado.status === "fechado";
  useLayoutEffect(() => {
    if (caixa().estado.status === "fechado") garantirPrimeiraVenda(pintar);
  });
  if (!fechado) return <Aberto pintar={pintar} />;
  function tentar() {
    estado.tentou = true;
    if (bloqueios().length) {
      flushSync(pintar);
      pendencias.current?.querySelector(".caixa-pendencias")?.scrollIntoView({ block: "center" });
      return;
    }
    const r = abrirOCaixa();
    if (!r) {
      estado.maquininha = "";
      pintar();
      avisar("Essa máquina de cartão não está mais ativa. Escolha outra.");
      return;
    }
    pintar(); // quem voltar à Abertura com o caixa aberto vê o resumo dele
    avisar("Caixa " + r.codigo + " aberto às " + r.abertoEm + ".");
    abrir("turno");
  }
  return (
    <Formulario>
      <p className="profiles-note caixa-aviso">
        {
          'Demonstração: dados fictícios, nada é gravado. Use um lacre criado em "Malote da Tesouraria" (o 001 do Caixa 1M, subgrupo 1M, já existe).'
        }
      </p>
      <Nota texto="O grupo e o subgrupo vêm do Criar / Lançar; o restante vem dos cadastros. A abertura só é confirmada depois da conferência do malote." />
      <Identificacao pintar={pintar} />
      {posto() && estado.maquininha ? <Malote pintar={pintar} /> : null}
      {posto() && estado.maquininha && estado.encontrado ? <Composicao key={estado.lacre} pintar={pintar} /> : null}
      <Pendencias titulo="Antes de abrir:" lista={estado.tentou ? bloqueios() : []} />
      <Acoes>
        <small>Abra somente quando estiver no PDV.</small>
        <button
          className="btn"
          type="button"
          onClick={(e) => {
            pendencias.current = e.currentTarget.closest<HTMLDivElement>(".caixa-formulario");
            tentar();
          }}
        >
          Conferir e abrir caixa
        </button>
      </Acoes>
    </Formulario>
  );
}

export function montarAberturaDeCaixa() {
  let tela: TelaDoCaixa | null = null;
  let raiz: Root | null = null;
  let vez = 0;
  registrar("abertura", () => {
    if (!tela) {
      tela = criarTela({
        id: "caixa-abertura",
        titulo: "VND - Abertura de Caixa",
        caminho: caminhoDoGrupo() + " / Abertura de Caixa",
        voltar: caixa().voltarVendas,
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    vez += 1;
    flushSync(() => raiz!.render(<Abertura key={vez} />));
  });
  caixa().aoReiniciar(recomecar);
}
