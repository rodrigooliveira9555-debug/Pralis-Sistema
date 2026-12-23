import { useRef } from "react";
import { site, type Pessoa, type Resultado } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { CampoData, Rotulo, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { Controle } from "../checklist/tipos.ts";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { textoDasPecas } from "../pessoas/regras.ts";
import { atual, avisosDaConclusao, exameDo, situacaoDoExame } from "./regras.ts";
import { pecasDaPessoa } from "./Resumo.tsx";
import { DevolucaoDaPessoa } from "./Devolucao.tsx";
import { contarDevolucoes } from "@cicluz/shared/dp/devolucoes-regras.ts";

// Situação do desligamento e os três atos (iniciar, concluir, cancelar), acima do checklist da demissão. O desligamento mora no
// servidor (gravação por telas/cadastro/registro.ts: POST /api/dp/colaboradores/:id/desligamento, .../concluir, .../cancelar). Desde 10/12/2026
// a situação vem num quadro com o exame demissional e o que a pessoa tem a devolver (peças de uniforme por nome).

export function TopoDesligamento({ pessoa: p, ctl }: { pessoa: Pessoa; ctl: Controle }) {
  const d = atual(p);
  const frase = !d
    ? p.name + " está ativo, sem desligamento em andamento. Iniciar não inativa: o DP conclui depois."
    : d.status === "andamento"
      ? "Desligamento em andamento desde " + dataBR(d.startedDay) + ". " + p.name + " segue ativo até o DP concluir."
      : "Desligamento concluído em " + dataBR(d.date) + ": " + p.name + " está inativo.";
  const confirmar = (titulo: string, texto: string, rotulo: string, ato: () => Resultado, fim: string) =>
    ctl.abrirJanela(
      <Janela
        titulo={titulo}
        salvar={ato}
        rotuloSalvar={rotulo}
        aoFechar={ctl.fecharJanela}
        depois={() => ctl.repintar(fim)}
      >
        <p className="uniforms-confirm-text">{texto}</p>
      </Janela>,
    );
  const iniciar = () =>
    confirmar(
      "Iniciar desligamento?",
      "O desligamento de " +
        p.name +
        " ficará em andamento e " +
        p.name +
        " continua ativo até o DP concluir. Depois, lance o Exame Demissional e acompanhe o checklist aqui. Nenhum dado é excluído.",
      "Iniciar Desligamento",
      () => ctl.P.startDismissal(p.id),
      "Desligamento de " + p.name + " iniciado.",
    );
  const cancelar = () =>
    confirmar(
      "Cancelar desligamento?",
      "O desligamento de " +
        p.name +
        " será cancelado e o colaborador segue ativo. Exames já registrados permanecem no histórico.",
      "Cancelar desligamento",
      () => ctl.P.cancelDismissal(p.id),
      "Desligamento de " + p.name + " cancelado.",
    );
  const concluir = () => {
    const atualizada = ctl.P.byId(p.id);
    if (!atualizada || !ctl.P.inDismissal(atualizada)) return;
    ctl.abrirJanela(<JanelaConcluir key={"concluir:" + p.id} pessoa={atualizada} ctl={ctl} />);
  };

  const atos: { texto: string; acao: () => void; secundario?: boolean }[] = [];
  if (!d && p.status === "ATIVO") atos.push({ texto: "Iniciar desligamento", acao: iniciar });
  if (d?.status === "andamento")
    atos.push(
      {
        texto: "Exame Demissional",
        acao: () => site().showExams?.({ personId: p.id, type: "DEMISSIONAL" }),
      },
      { texto: "Concluir desligamento", acao: concluir },
      { texto: "Cancelar desligamento", acao: cancelar, secundario: true },
    );
  const exame = ctl.P.podeVerSaude() ? exameDo(ctl.P, p) : undefined;
  const pecas = d ? pecasDaPessoa(p.id) : [];
  const total = pecas.reduce((a, x) => a + x.quantidade, 0);
  const outros = contarDevolucoes(ctl.extra.devolucoes.filter((x) => x.colaboradorId === p.id)).pendentes;
  return (
    <>
      <SecaoLista titulo={"Situação de " + p.name}>
        <LinhaLista
          icone="saida"
          titulo={!d ? "Sem desligamento" : d.status === "andamento" ? "Em andamento" : "Concluído"}
          texto={frase}
        />
        {d ? (
          <LinhaLista
            icone="exame"
            titulo="Exame demissional"
            texto={ctl.P.podeVerSaude() ? situacaoDoExame(exame) : "Seu acesso não inclui dado de saúde (exames)."}
            direita={
              ctl.P.podeVerSaude() ? (
                <Numero
                  valor={exame?.result === "APTO" ? "APTO" : exame ? exame.result : "Pendente"}
                  alerta={exame?.result !== "APTO"}
                />
              ) : undefined
            }
          />
        ) : null}
        {d ? (
          <LinhaLista
            icone="camisa"
            titulo="A devolver"
            texto={
              (total ? "Uniforme: " + textoDasPecas(pecas) + "." : "Nenhuma peça de uniforme com o colaborador.") +
              (outros ? " Crachá, chave e EPI: " + outros + (outros === 1 ? " item." : " itens.") : "")
            }
            direita={
              <Numero
                valor={
                  outros
                    ? total + outros + (total + outros === 1 ? " item" : " itens")
                    : total
                      ? total + (total === 1 ? " peça" : " peças")
                      : "Nada"
                }
                alerta={total + outros > 0}
              />
            }
          />
        ) : null}
      </SecaoLista>
      {atos.length ? (
        <div className="people-banner-tools">
          {atos.map((a) => (
            <Botao key={a.texto} secundario={a.secundario} onClick={a.acao}>
              {a.texto}
            </Botao>
          ))}
        </div>
      ) : null}
      {d ? <DevolucaoDaPessoa pessoa={p} ctl={ctl} podeEditar /> : null}
    </>
  );
}

function JanelaConcluir({ pessoa: p, ctl }: { pessoa: Pessoa; ctl: Controle }) {
  const e = exameDo(ctl.P, p);
  const avisos = avisosDaConclusao(e, ctl.resumo(p).abertos);
  const data = useCampoData(hoje());
  const notas = useTexto("");
  const ciente = useRef<HTMLInputElement>(null);
  const salvar = () => {
    const iso = data.iso();
    if (!iso) return "Informe a data do desligamento (DD/MM/AAAA).";
    if (avisos.length && !ciente.current?.checked) return "Marque que o DP analisou a situação antes de concluir.";
    return ctl.P.concludeDismissal(p.id, { date: iso, notes: notas.valor().trim(), ciente: avisos.length > 0 });
  };
  const info: [string, string][] = [
    ["Colaborador", p.name],
    ["Desligamento iniciado em", dataBR(p.dismissal?.startedDay)],
    ["Exame demissional", situacaoDoExame(e)],
  ];
  return (
    <Janela
      titulo={"Concluir desligamento — " + p.name}
      salvar={salvar}
      rotuloSalvar="Concluir Desligamento"
      aoFechar={ctl.fecharJanela}
      depois={() => ctl.repintar("Desligamento de " + p.name + " concluído: colaborador inativo.")}
    >
      <dl className="profiles-info">
        {info.flatMap(([k, v]) => [<dt key={"t" + k}>{k}</dt>, <dd key={"d" + k}>{v}</dd>])}
      </dl>
      <CampoData nome="Data do desligamento *" campo={data} />
      <Rotulo nome="Observações">
        <textarea ref={notas.ref} aria-label="Observações" rows={3} maxLength={1000} />
      </Rotulo>
      {avisos.length ? (
        <div className="people-alert">
          {avisos.map((a) => (
            <p key={a}>{a}</p>
          ))}
          <p>O sistema não toma decisões trabalhistas: confirme somente após a análise do DP.</p>
          <label className="profiles-choice">
            <input ref={ciente} type="checkbox" aria-label="Ciente das pendências" /> Estou ciente e o DP analisou esta
            situação.
          </label>
        </div>
      ) : null}
      <p className="profiles-note">
        Ao confirmar, o colaborador passa a Inativo. Dados cadastrais, documentos, exames, ocorrências, uniformes e
        histórico são preservados.
      </p>
    </Janela>
  );
}
