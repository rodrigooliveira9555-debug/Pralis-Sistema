import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import type { ControleExames } from "./controle.ts";
import { JanelaDoExame } from "./Janelas.tsx";
import { PorCargo, type ControlePorCargo } from "./PorCargo.tsx";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";

// Corpo de DES - Exames Ocupacionais (antes dist/exams.js e dist/dp/exames-cargo.js): a explicação, o quadro do histórico, a seção
// Exames por cargo e as janelas. O formulário da guia não está aqui: tem raiz própria (Formulario.tsx) e o montar o põe entre a
// explicação e o histórico.

const NOTA =
  "Guia de encaminhamento de exames. Demonstração local: registros neste navegador; a assinatura desenhada fica só na memória e não tem validade jurídica. Nenhuma mensagem é enviada automaticamente.";
const SEM_SAUDE =
  'Seu acesso não inclui dado de saúde (exames e ASO). Peça a quem cuida das permissões para ligar "Dado de saúde" na sua conta, em Configurações › Usuários › Pessoas com Acesso.';

export function ExamesTela({ ctl, cargo }: { ctl: ControleExames; cargo: ControlePorCargo }) {
  return (
    <>
      <div className="form-note">{NOTA}</div>
      <Historico ctl={ctl} />
      <PorCargo ctl={cargo} />
      <JanelaDoExame ctl={ctl} />
    </>
  );
}

function Historico({ ctl }: { ctl: ControleExames }) {
  useLoja(ctl.loja);
  const { P } = ctl;
  // Sem a permissão de saúde o servidor não manda exame nenhum: a tela diz por quê em vez de mostrar a lista vazia.
  const saude = P.podeVerSaude();
  const todos = saude ? ctl.exames() : [];
  return (
    <div className="uniforms-history">
      <QuadroHistorico
        rotulo="Lançamento de Exame Ocupacional"
        dica="Novo encaminhamento de exame ocupacional"
        aoNovo={ctl.novo}
        total={todos.length}
      >
        <p className="profiles-note" role="status">
          {saude ? R.fraseDoHistorico(todos.length) : ""}
        </p>
        <div className="uniforms-table-wrap">
          {!saude ? (
            <p className="people-alert">{SEM_SAUDE}</p>
          ) : todos.length ? (
            <Tabela cabecalho={["Agendado para", "Colaborador", "Tipo", "Unidade", "Status", "Resultado", "Ações"]}>
              {R.ordenarHistorico(todos).map((x) => (
                <Linha key={x.id} ctl={ctl} x={x} />
              ))}
            </Tabela>
          ) : null}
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
