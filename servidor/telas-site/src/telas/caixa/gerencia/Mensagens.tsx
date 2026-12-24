import { createRef, useLayoutEffect, useRef, useState } from "react";
import type { Mensagem } from "@cicluz/shared/caixa/tipos.ts";
import { IconeDoCampo, Chave, Linha, Quadro, Secao as SecaoDoGrupo } from "../../../componentes/JanelaDoSite.tsx";
import { site } from "../../../site/globais.ts";
import { Chips } from "../../extrato-tnp/Filtros.tsx";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { CampoTexto, type RefDoCampo } from "../dinheiro.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Corpo, Formulario, Grupo, LinhaCampo, LinhaDaLista, Situacao } from "../pecas.tsx";
import { caixa } from "../ponte.ts";

// Caixa — Gerência: mensagens para os caixas. Título 1–120, mensagem 1–2000, validade opcional e NUNCA no passado; sem edição nem exclusão,
// só "Encerrar"; quem abrir o caixa dentro da validade (empresa ou PDV alvo) também recebe. O operador vê e responde no Turno. Mesmo HTML e
// mesmos textos de dist/caixa/gerencia-mensagens.js. Dados fictícios, só em memória.

type Alvo = "abertos" | "empresa" | "pdvs" | "operadores";
const ALVOS: [Alvo, string][] = [
  ["abertos", "Todos os caixas abertos agora"],
  ["empresa", "Toda a empresa"],
  ["pdvs", "PDVs específicos"],
  ["operadores", "Operadores específicos"],
];
const ROTULO_ENTREGA: Record<string, string> = {
  entregue: "Entregue",
  visualizada: "Visualizada",
  fechada_sem_confirmar: "Fechada sem confirmar",
  confirmada: "Confirmada",
};
const abertos = () => caixa().caixasAbertos() as { operador: string; pdv: string }[];

/** "2 entregue · 1 confirmada", na ordem em que aparecem. */
function resumoDasEntregas(m: Mensagem) {
  const cont: Record<string, number> = {};
  m.entregas.forEach((x) => {
    cont[x.situacao] = (cont[x.situacao] || 0) + 1;
  });
  return m.entregas.length
    ? Object.entries(cont)
        .map(([k, n]) => n + " " + ROTULO_ENTREGA[k]!.toLowerCase())
        .join(" · ")
    : "nenhum destinatário agora";
}

export function Mensagens({ atualizar }: { atualizar: () => void }) {
  const mensagens = caixa().estado.mensagens;
  return (
    <Secao
      titulo="Mensagens para os caixas"
      contador={mensagens.length}
      acoes={
        caixa().pode("mensagens") ? (
          <button className="btn" type="button" onClick={() => novaMensagem(atualizar)}>
            Nova mensagem
          </button>
        ) : undefined
      }
    >
      {mensagens.length ? (
        <div className="compras-lista">
          {mensagens.map((m) => (
            <LinhaDaLista
              key={String(m["id"])}
              titulo={String(m["titulo"])}
              detalhe={
                String(m["alvo"]) +
                " · " +
                resumoDasEntregas(m) +
                (m.validade ? " · válida até " + m.validade.replace("T", " ") : "")
              }
              direita={
                m.encerrada ? (
                  <Situacao texto="Encerrada" />
                ) : (
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => {
                      m.encerrada = true;
                      avisar("Mensagem encerrada. Ela para de alcançar quem abrir caixa.");
                      atualizar();
                    }}
                  >
                    Encerrar
                  </button>
                )
              }
            />
          ))}
        </div>
      ) : (
        <Corpo>
          <Nota texto="Nenhuma mensagem enviada. A Gerência avisa quem está no caixa; quem abrir dentro da validade também recebe." />
        </Corpo>
      )}
    </Secao>
  );
}

type CampoDoSite = { caixa: HTMLElement; painel: HTMLElement; input: HTMLInputElement };
/** Linha com um campo pronto do site (data ou hora): tocar em qualquer ponto dela abre o painel; com ele aberto, o toque só o fecha. */
function LinhaDoSite({ rotulo, campo }: { rotulo: string; campo: CampoDoSite }) {
  const linha = useRef<HTMLDivElement & { _aoTocar?: () => void }>(null);
  useLayoutEffect(() => {
    const no = linha.current;
    if (!no) return;
    const { caixa: caixinha, painel, input } = campo;
    no.append(caixinha, painel);
    let estavaAberto = false;
    no.addEventListener("pointerdown", (e) => {
      estavaAberto = !painel.hidden && !painel.contains(e.target as Node);
    });
    no._aoTocar = () => {
      if (estavaAberto) {
        estavaAberto = false;
        return;
      }
      input.focus();
      input.click();
    };
    // Dentro da janela, que é desenhada uma vez: o campo é o mesmo até fechar.
  }, [campo]);
  return (
    <div className="compras-campo compras-aniv" ref={linha}>
      <IconeDoCampo de={rotulo} />
      <span className="compras-rotulo">{rotulo}</span>
    </div>
  );
}

type Rascunho = { alvo: Alvo; pdvs: Set<string>; ops: Set<string> };
/** Quem recebe: o alvo é uma linha; escolhendo PDVs ou operadores, cada um vira uma linha com a chave Sim/Não no mesmo quadro. */
function QuemRecebe({ r }: { r: Rascunho }) {
  const [alvo, setAlvo] = useState<Alvo>(r.alvo);
  const marcar = (rotulo: string, conjunto: Set<string>, valor: string, i: number) => (
    <Linha key={alvo + i} rotulo={rotulo}>
      <Chave
        titulo={rotulo}
        ligada={conjunto.has(valor)}
        textos={["Sim", "Não"]}
        aoMudar={(sim) => {
          if (sim) conjunto.add(valor);
          else conjunto.delete(valor);
        }}
      />
    </Linha>
  );
  return (
    <Quadro>
      <Linha rotulo="Quem recebe">
        <Chips
          opcoes={ALVOS}
          valor={alvo}
          aoEscolher={(v) => {
            r.alvo = v;
            setAlvo(v);
          }}
        />
      </Linha>
      {alvo === "pdvs"
        ? caixa()
            .pdvs()
            .map((p, i) => marcar(p, r.pdvs, p, i))
        : null}
      {alvo === "operadores"
        ? abertos().map((a, i) => marcar(a.operador + " (" + a.pdv + ")", r.ops, a.operador, i))
        : null}
    </Quadro>
  );
}

function novaMensagem(atualizar: () => void) {
  const U = site().CicluzComprasUI;
  if (!U?.campoData || !U.campoHora) return;
  const titulo: RefDoCampo = createRef();
  const texto: RefDoCampo = createRef();
  const data = U.campoData({ rotulo: "Validade (data)", valor: "" });
  const hora = U.campoHora({ rotulo: "Validade (hora)", valor: "" });
  const r: Rascunho = { alvo: "abertos", pdvs: new Set(), ops: new Set() };
  /** Data e hora são dois campos; juntos formam AAAA-MM-DDTHH:MM (vazio se faltar uma das partes). */
  const lerValidade = () =>
    data.valor() && /^([01]\d|2[0-3]):[0-5]\d$/.test(hora.input.value) ? data.valor() + "T" + hora.input.value : "";
  dialogo({
    titulo: "Nova mensagem",
    subtitulo: "Aviso para os caixas. Não há edição nem exclusão: só encerrar.",
    rotuloSalvar: "Enviar mensagem",
    largo: true,
    padrao: true,
    corpo: (
      <Formulario>
        <Grupo
          titulo="Mensagem"
          linhas={
            <>
              <LinhaCampo rotulo="Título" obrigatorio>
                <CampoTexto campo={titulo} maxLength={120} placeholder="Ex.: Troca de maquininha às 15h" />
              </LinhaCampo>
              <LinhaCampo rotulo="Mensagem" obrigatorio>
                <CampoTexto campo={texto} maxLength={2000} />
              </LinhaCampo>
            </>
          }
        />
        <SecaoDoGrupo titulo="Quem recebe">
          <QuemRecebe r={r} />
        </SecaoDoGrupo>
        <Grupo
          titulo="Validade (opcional)"
          linhas={
            <>
              <LinhaDoSite rotulo="Validade (data)" campo={data} />
              <LinhaDoSite rotulo="Validade (hora)" campo={hora} />
            </>
          }
        >
          <Nota texto="Informe a data e a hora. Depois deste horário a mensagem para de alcançar quem abrir caixa." />
        </Grupo>
      </Formulario>
    ),
    salvar: () => {
      const t = (titulo.current?.value ?? "").trim();
      const corpo = (texto.current?.value ?? "").trim();
      const validade = lerValidade();
      if (!t) return "Informe o título da mensagem.";
      if (!corpo) return "Escreva a mensagem.";
      if (validade && new Date(validade).getTime() <= Date.now())
        return "A validade da mensagem precisa estar no futuro.";
      if (r.alvo === "pdvs" && !r.pdvs.size) return "Escolha ao menos um PDV.";
      if (r.alvo === "operadores" && !r.ops.size) return "Escolha ao menos um operador.";
      let alvos = abertos();
      let rotulo = "Todos os caixas abertos agora";
      if (r.alvo === "empresa") rotulo = "Toda a empresa";
      if (r.alvo === "pdvs") {
        alvos = alvos.filter((a) => r.pdvs.has(a.pdv));
        rotulo = "PDVs: " + [...r.pdvs].join(", ");
      }
      if (r.alvo === "operadores") {
        alvos = alvos.filter((a) => r.ops.has(a.operador));
        rotulo = "Operadores: " + [...r.ops].join(", ");
      }
      const mensagens = caixa().estado.mensagens;
      mensagens.unshift({
        id: "msg-" + (mensagens.length + 1),
        titulo: t,
        corpo,
        validade,
        alvo: rotulo,
        encerrada: false,
        alvoTipo: r.alvo,
        pdvs: [...r.pdvs],
        entregas: alvos.map((a) => ({ operador: a.operador, pdv: a.pdv, situacao: "entregue" })),
      });
      avisar(
        alvos.length
          ? "Mensagem enviada para " + alvos.length + (alvos.length === 1 ? " destinatário." : " destinatários.")
          : "Mensagem criada, mas nenhum destinatário foi alcançado agora. Quem abrir caixa dentro da validade vai receber.",
      );
      atualizar();
      return null;
    },
  });
}
