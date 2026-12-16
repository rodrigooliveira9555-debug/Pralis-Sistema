import { useRef, useState } from "react";
import { site } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import type { ControleExames } from "./controle.ts";
import { JanelaDoExame } from "./Janelas.tsx";
import { PorCargo, type ControlePorCargo } from "./PorCargo.tsx";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";
import * as V from "./vencimento.ts";
import { PorColaborador, ResumoExames, type Filtro } from "./Vencimentos.tsx";

// Corpo de DES - Exames Ocupacionais (antes dist/exams.js e dist/dp/exames-cargo.js): a explicação, o resumo do vencimento, o quadro
// do histórico (com busca e filtros), o vencimento por colaborador (com a linha do tempo de cada pessoa), a seção Exames por cargo e
// as janelas. O formulário da guia não está aqui: tem raiz própria (Formulario.tsx) e o montar o põe entre a explicação e o histórico.

const NOTA =
  "Guia de encaminhamento de exames. Os exames e o ASO gravam no servidor; a assinatura desenhada fica só na memória e não tem validade jurídica. Nenhuma mensagem é enviada automaticamente.";
/** O aviso do exame periódico muda aqui (15/12/2026, antes na tela DES - Parâmetros do DP). */
const GRUPOS_PARAMETRO = ["exames"] as const;
const SEM_SAUDE =
  'Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar "Dado de saúde" na sua conta, em Configurações › Usuários › Pessoas com Acesso.';

export function ExamesTela({ ctl, cargo }: { ctl: ControleExames; cargo: ControlePorCargo }) {
  useLoja(ctl.loja);
  const avisoDias = useLoja(cargo.loja).avisoDias;
  const [filtro, mudarFiltro] = useState<Filtro>({ situacao: "", busca: "" });
  const secao = useRef<HTMLDivElement>(null);
  const { P } = ctl;
  // Sem a permissão de saúde o servidor não manda exame nenhum: o resumo e o vencimento não aparecem (o histórico diz por quê).
  const saude = P.podeVerSaude();
  const todos = saude ? ctl.exames() : [];
  // A antecedência é o parâmetro do DP (no fim desta tela); até a primeira leitura dos exames por cargo, o padrão dele (30 dias).
  const aviso = avisoDias ?? 30;
  const vencimentos = saude ? V.vencimentoPorPessoa(P.get().people, todos, hoje(), aviso) : [];
  const ver = (s: V.Situacao) => {
    mudarFiltro({ situacao: s, busca: "" });
    secao.current?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    secao.current
      ?.querySelector<HTMLSelectElement>("select[aria-label='Situação do vencimento']")
      ?.focus({ preventScroll: true });
  };
  return (
    <>
      <div className="form-note">{NOTA}</div>
      {saude && vencimentos.length ? <ResumoExames lista={vencimentos} aviso={aviso} aoVer={ver} /> : null}
      {saude ? (
        <PorColaborador
          lista={vencimentos}
          todos={todos}
          filtro={filtro}
          mudar={(f) => mudarFiltro((a) => ({ ...a, ...f }))}
          tituloRef={secao}
        />
      ) : null}
      <Historico ctl={ctl} saude={saude} todos={todos} />
      <PorCargo ctl={cargo} />
      <ParametrosDoDp grupos={GRUPOS_PARAMETRO} />
      <JanelaDoExame ctl={ctl} />
    </>
  );
}

type FiltroHistorico = { busca: string; tipo: string; andamento: string };

function Historico({ ctl, saude, todos }: { ctl: ControleExames; saude: boolean; todos: ExameGravado[] }) {
  const [f, mudar] = useState<FiltroHistorico>({ busca: "", tipo: "", andamento: "" });
  const busca = useRef<HTMLInputElement>(null);
  const tipo = useRef<HTMLSelectElement>(null);
  const F = site().CicluzExamFlow;
  const andamentoDe = (x: ExameGravado) => (F ? F.statusOf(x)[0] : x.scheduleStatus);
  const andamentos = [...new Set(todos.map(andamentoDe))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const lista = V.filtrarHistorico(todos, f, andamentoDe);
  const filtrando = Boolean(f.busca.trim() || f.tipo || f.andamento);
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudar({ busca: "", tipo: "", andamento: "" });
    tipo.current?.focus();
  };
  return (
    <div className="uniforms-history">
      <QuadroHistorico
        rotulo="Lançamento de Exame Ocupacional"
        dica="Novo encaminhamento de exame ocupacional"
        aoNovo={ctl.novo}
        total={todos.length}
      >
        {saude && todos.length > 1 ? (
          <div className="form-fields uniforms-selector exames-filtros">
            <label>
              Buscar
              <input
                ref={busca}
                type="search"
                placeholder="Nome do colaborador…"
                aria-label="Buscar exame pelo colaborador"
                onInput={(ev) => {
                  const v = ev.currentTarget.value;
                  mudar((a) => ({ ...a, busca: v }));
                }}
              />
            </label>
            <label>
              Tipo
              <select
                ref={tipo}
                aria-label="Tipo de exame"
                value={f.tipo}
                onChange={(ev) => {
                  const v = ev.currentTarget.value;
                  mudar((a) => ({ ...a, tipo: v }));
                }}
              >
                <option value="">Todos os tipos</option>
                {R.TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {R.rotuloDoTipo(t)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Andamento
              <select
                aria-label="Andamento do exame"
                value={f.andamento}
                onChange={(ev) => {
                  const v = ev.currentTarget.value;
                  mudar((a) => ({ ...a, andamento: v }));
                }}
              >
                <option value="">Todos</option>
                {andamentos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {!saude
            ? ""
            : filtrando
              ? "Mostrando " + lista.length + " de " + todos.length + " exame(s)."
              : R.fraseDoHistorico(todos.length)}
        </p>
        <div className="uniforms-table-wrap">
          {!saude ? (
            <p className="people-alert">{SEM_SAUDE}</p>
          ) : !todos.length ? (
            <div className="compras-vazio exames-vazio">
              <b>Nenhum exame lançado ainda.</b>
              <p>
                O primeiro costuma ser o admissional: em Lançamento de Exame Ocupacional, escolha a pessoa, o tipo, o
                prestador e a data. Depois do exame, registre o resultado e receba o ASO.
              </p>
            </div>
          ) : lista.length ? (
            <Tabela cabecalho={["Agendado para", "Colaborador", "Tipo", "Unidade", "Status", "Resultado", "Ações"]}>
              {R.ordenarHistorico(lista).map((x) => (
                <Linha key={x.id} ctl={ctl} x={x} />
              ))}
            </Tabela>
          ) : (
            <div className="compras-vazio exames-vazio">
              <b>Nenhum exame com estes filtros.</b>
              <button className="btn secondary" type="button" onClick={limpar}>
                Limpar os filtros
              </button>
            </div>
          )}
        </div>
      </QuadroHistorico>
    </div>
  );
}

function Linha({ ctl, x }: { ctl: ControleExames; x: ExameGravado }) {
  const { P } = ctl;
  const w = site();
  const F = w.CicluzExamFlow;
  const p = P.byId(x.personId);
  const [situacao, cor] = F ? F.statusOf(x) : [x.scheduleStatus, R.PILL_DA_AGENDA[x.scheduleStatus]];
  const repintar = () => ctl.repintar();
  return (
    <tr className={x.scheduleStatus === "Cancelado" ? "is-cancelled" : undefined}>
      <td>{x.date ? dataBR(x.date) + (x.time ? " " + x.time : "") : "—"}</td>
      <td>{x.personName}</td>
      <td>{R.rotuloDoTipo(x.type)}</td>
      <td>{ctl.unidade(x.unit)?.label || "—"}</td>
      <td>
        <span className={"pill " + cor}>{situacao}</span>
      </td>
      <td>
        <span className={"pill " + R.PILL_DO_RESULTADO[x.result]}>{x.result}</span>
      </td>
      <td className="uniforms-row-actions">
        <BotaoIcone rotulo="Visualizar detalhes" icone="ver" onClick={() => ctl.abrirJanela({ tipo: "detalhes", x })} />
        <BotaoIcone
          rotulo="Registrar Resultado"
          icone="ok"
          destaque
          onClick={() => ctl.abrirJanela({ tipo: "resultado", x })}
        />
        <BotaoIcone rotulo="Editar exame" icone="editar" destaque onClick={() => ctl.editar(x)} />
        {ctl.mensagem(x) ? (
          <BotaoIcone
            rotulo="Enviar Agendamento por WhatsApp"
            icone="conversa"
            onClick={() => ctl.enviarPor(x, "whatsapp")}
          />
        ) : null}
        {F && x.scheduleStatus !== "Cancelado" ? (
          <>
            {!x.aso || !x.aso.checkedAt ? (
              <BotaoIcone
                rotulo={x.aso ? "Atualizar recebimento do ASO" : "Receber ASO"}
                icone="aso"
                destaque
                onClick={() => F.openAso(x, repintar)}
              />
            ) : null}
            {x.aso && !x.aso.checkedAt ? (
              <BotaoIcone rotulo="Conferir ASO" icone="ok" destaque onClick={() => F.conferAso(x, repintar)} />
            ) : null}
            {x.aso?.file ? (
              <BotaoIcone
                rotulo="Ver arquivo do ASO"
                icone="ver"
                onClick={() => w.CicluzGP?.viewFile("ASO — " + x.personName, x.aso!.file)}
              />
            ) : null}
          </>
        ) : null}
        {/* O APTO entrega o candidato ao Período de Teste; o link do Cadastro Completo só depois de o DP aprovar o período. */}
        {x.type === "ADMISSIONAL" && x.result === "APTO" && p && p.status === "CANDIDATO" ? (
          <>
            {P.trialReady(p) && !p.trial?.decision ? (
              <BotaoIcone
                rotulo="Dar Continuidade — Período de Teste"
                icone="ok"
                destaque
                onClick={() => w.showTrial?.({ personId: p.id })}
              />
            ) : null}
            {P.completeReady(p) ? (
              <BotaoIcone
                rotulo={p.complete?.token ? "Ver link do Cadastro Completo" : "Gerar Link de Cadastro Completo"}
                icone="link"
                destaque
                onClick={() => ctl.janelaDoLink(p.id)}
              />
            ) : null}
          </>
        ) : null}
        {/* O resultado nunca conclui o desligamento: o DP conclui em DES - Demissão / Desligamento; daqui só se abre aquela tela. */}
        {x.type === "DEMISSIONAL" && p && P.inDismissal(p) && P.dismissalExams(p)[0]?.id === x.id ? (
          <BotaoIcone
            rotulo={"Abrir desligamento de " + p.name}
            icone="power"
            destaque
            onClick={() => w.showDismissal?.({ personId: p.id })}
          />
        ) : null}
        <BotaoIcone rotulo="Excluir exame" icone="lixeira" perigo onClick={() => ctl.pedirExclusao(x)} />
      </td>
    </tr>
  );
}
