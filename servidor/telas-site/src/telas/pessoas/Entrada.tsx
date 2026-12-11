import type { ReactNode } from "react";
import { site, type CicluzPeople, type Pessoa } from "../../site/globais.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { Linha, Valor, type NomeIcone } from "./Pecas.tsx";
import { podeAtivar } from "../colaboradores/regras.ts";
import * as R from "./regras.ts";

// Topo das listas de entrada do DES - Simples Colaborador e do DES - Completo Colaborador C/Dependente (telas do site em
// dist/people.js, lista de dist/gp-entrada.js), 10/12/2026, pedido do Marco: as etapas da admissão com quantos candidatos estão em
// cada uma e o atalho para a tela da etapa; no Completo, quem está pronto, quem espera o período e quem só falta ativar.

const nomes = (l: Pessoa[]) => R.algunsNomes(l.map((p) => p.name));

const Abrir = ({ rotulo, aoClicar }: { rotulo: string; aoClicar: () => void }) => (
  <button className="btn secondary" type="button" aria-label={rotulo} title={rotulo} onClick={aoClicar}>
    Abrir
  </button>
);

/** Valor e, quando há tela da etapa, o botão Abrir. */
const Direita = ({ v, alerta, abrir }: { v: number; alerta?: boolean | undefined; abrir?: ReactNode }) => (
  <>
    <Valor v={v} alerta={alerta} />
    {abrir}
  </>
);

const EXPLICA: Record<R.ChaveEtapa, { icone: NomeIcone; texto: string; tela?: string; abrir?: () => void }> = {
  simple: { icone: "pessoa", texto: "Nome, CPF, contato e posto, aqui nesta tela." },
  exam: {
    icone: "exame",
    texto: "Agendar e registrar o resultado (APTO libera o período de teste).",
    tela: "DES - Exames Ocupacionais",
    abrir: () => site().showExams?.(),
  },
  trial: {
    icone: "calendario",
    texto: "Início, fim e a decisão do DP sobre a continuidade.",
    tela: "DES - Período de Teste",
    abrir: () => site().showTrial?.(),
  },
  complete: { icone: "documento", texto: "Endereço, documentos e dependentes, em DES - Completo Colaborador C/Dependente." },
  active: {
    icone: "ok",
    texto: "Todas as etapas feitas: o DP ativa em DES - Cadastro Colaborador.",
    tela: "DES - Cadastro Colaborador",
    abrir: () => site().showCollaborators?.({ tab: "list" }),
  },
};

export function EtapasDaAdmissao({ P }: { P: CicluzPeople }) {
  const candidatos = P.get().people.filter((p) => P.inAdmission(p));
  const funil = R.funilDaAdmissao(candidatos, (p) => P.stages(p));
  return (
    <SecaoLista
      titulo="Etapas da admissão"
      contagem={{ total: candidatos.length, um: "candidato em admissão", varios: "candidatos em admissão" }}
    >
      {funil.map((f, i) => {
        const e = EXPLICA[f.key];
        return (
          <Linha
            key={f.key}
            icone={e.icone}
            titulo={i + 1 + ". " + f.label}
            texto={
              e.texto +
              (f.pessoas.length ? " Aqui: " + nomes(f.pessoas) + "." : "") +
              (f.atencao.length ? " Pede o DP: " + nomes(f.atencao) + "." : "")
            }
            direita={
              <Direita
                v={f.pessoas.length}
                alerta={f.atencao.length > 0}
                abrir={e.abrir ? <Abrir rotulo={"Abrir " + e.tela} aoClicar={e.abrir} /> : undefined}
              />
            }
          />
        );
      })}
    </SecaoLista>
  );
}

export function ResumoDoCompleto({ P }: { P: CicluzPeople }) {
  const pessoas = P.get().people.filter((p) => !p.demo);
  const concluido = (p: Pessoa) => p.complete?.status === "concluido";
  const prontos = pessoas.filter((p) => P.inAdmission(p) && P.completeReady(p) && !concluido(p));
  const esperando = pessoas.filter((p) => P.inAdmission(p) && P.isApto(p) && !P.completeReady(p));
  const ativar = pessoas.filter((p) => podeAtivar(P, p));
  const feitos = pessoas.filter(concluido);
  return (
    <SecaoLista titulo="Resumo">
      <Linha
        icone="documento"
        titulo="Prontos para o Cadastro Completo"
        texto={
          prontos.length
            ? nomes(prontos) + ": exame APTO e período de teste aprovado. Abra pela seta da linha."
            : "Ninguém esperando o Cadastro Completo."
        }
        direita={<Valor v={prontos.length} alerta={prontos.length > 0} />}
      />
      <Linha
        icone="relogio"
        titulo="Aguardando o período de teste"
        texto={
          esperando.length
            ? nomes(esperando) + ": exame APTO, falta a aprovação do período de teste."
            : "Ninguém com exame APTO esperando o período."
        }
        direita={
          <Direita
            v={esperando.length}
            abrir={
              esperando.length ? (
                <Abrir rotulo="Abrir DES - Período de Teste" aoClicar={() => site().showTrial?.()} />
              ) : undefined
            }
          />
        }
      />
      <Linha
        icone="ok"
        titulo="Concluídos aguardando ativação"
        texto={ativar.length ? nomes(ativar) + ": o DP ativa em DES - Cadastro Colaborador." : "Nenhum."}
        direita={
          <Direita
            v={ativar.length}
            abrir={
              ativar.length ? (
                <Abrir
                  rotulo="Abrir DES - Cadastro Colaborador"
                  aoClicar={() => site().showCollaborators?.({ tab: "list" })}
                />
              ) : undefined
            }
          />
        }
      />
      <Linha
        icone="pessoas"
        titulo="Cadastros completos concluídos"
        texto="Inclui os colaboradores já ativos."
        direita={<Valor v={feitos.length} />}
      />
    </SecaoLista>
  );
}
