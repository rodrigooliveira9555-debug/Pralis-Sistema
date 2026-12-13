import { useCallback, useState, type ReactNode } from "react";
import {
  podeLancarPara,
  ultimasDosRegistros,
  type TreinamentosResposta,
} from "@cicluz/shared/dp/treinamentos-regras.ts";
import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import { lerColaboradores, lerTreinamentos } from "../../api/dp.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { cargosVigentes } from "../../site/globais.ts";
import { JanelaQuiz, JanelaRespostas } from "./JanelaQuiz.tsx";
import { JanelaTreinamento } from "./JanelaTreinamento.tsx";
import { montarPainel, type CargoDaTela } from "./painel.ts";
import { QuemFalta } from "./QuemFalta.tsx";
import { QuemFez } from "./QuemFez.tsx";
import { ComoFunciona, Resumo } from "./Topo.tsx";
import { Treinamentos } from "./Treinamentos.tsx";

// DES - Capacitação / Desenvolvimento (DP bloco 15.1): o cadastro dos treinamentos (link do vídeo + quiz) e quem fez, com data e nota.
// Desde 10/12/2026 (pedido do Marco: "mais rica, profissional, fácil de usar") abre com o passo a passo e o resumo em números, e
// mostra, por cargo, quem já fez e quem falta (painel.ts). Tudo no servidor; a nota é corrigida lá. Mesmas peças do DES - PGR / Riscos
// e do Quadro de Lotação (seção com contagem, linha da lista, âmbar para o que pede atenção).

type Estado =
  | { tipo: "carregando" }
  | { tipo: "falha"; erro: string }
  | { tipo: "pronto"; d: TreinamentosResposta; pessoas: ColaboradorResumo[] | null; erroPessoas: string };

export type Filtros = { cargo: string; mostrar: "" | "ativos" | "inativos" };

/** Cargos ativos como a tela de cargos mostra: a chave guardada no treinamento e o id que o posto guarda. */
const cargosDaTela = (): CargoDaTela[] =>
  cargosVigentes()
    .map((c) => ({ key: c.key, id: c.id, nome: c.j.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

export function CapacitacaoTela({ registrar }: { registrar: (abrir: () => void) => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [janela, setJanela] = useState<ReactNode>(null);
  const [status, setStatus] = useState("");
  const [aviso, setAviso] = useState("");
  const [filtros, setFiltros] = useState<Filtros>({ cargo: "", mostrar: "" });
  const [comoFunciona, setComoFunciona] = useState<boolean | null>(null);

  const carregar = useCallback(async () => {
    setEstado({ tipo: "carregando" });
    const [r, c] = await Promise.all([lerTreinamentos(), lerColaboradores()]);
    if (!r.dados) return setEstado({ tipo: "falha", erro: r.erro });
    setEstado({ tipo: "pronto", d: r.dados, pessoas: c.dados?.colaboradores ?? null, erroPessoas: c.erro ?? "" });
  }, []);
  registrar(() => {
    setStatus("");
    setAviso("");
    void carregar();
  });

  if (estado.tipo === "carregando")
    return (
      <p className="profiles-note" role="status">
        Carregando os treinamentos…
      </p>
    );
  if (estado.tipo === "falha")
    return (
      <>
        <p className="people-alert" role="alert">
          {estado.erro}
        </p>
        <Botao secundario onClick={() => void carregar()}>
          Tentar de novo
        </Botao>
      </>
    );

  const { d, pessoas } = estado;
  const cargos = cargosDaTela();
  const nomes = new Map(cargos.map((c) => [c.key, c.nome]));
  const ativos = d.treinamentos.filter((t) => t.ativo);
  // API anterior a 11/12/2026 (o site sobe antes da API): sem `ultimas`, o resumo sai da lista de quem fez.
  const painel = montarPainel(d.treinamentos, d.ultimas ?? ultimasDosRegistros(d.registros), pessoas, cargos);
  const gravou = (dados: TreinamentosResposta, mensagem: string) => {
    // A janela guarda esta função desde que abriu: atualiza o estado do momento, não o de quando abriu.
    setEstado((e) => (e.tipo === "pronto" ? { ...e, d: dados } : e));
    setStatus(mensagem);
  };
  const fechar = () => setJanela(null);
  const editar = (id: string | null) =>
    setJanela(
      <JanelaTreinamento
        key={"t:" + (id ?? "novo") + ":" + Date.now()}
        t={d.treinamentos.find((t) => t.id === id) ?? null}
        nomes={nomes}
        aoGravar={gravou}
        aoFechar={fechar}
      />,
    );
  /** Lançar quem fez; vindo de "Quem falta", a pessoa e o treinamento já vêm escolhidos. */
  const lancar = async (inicial?: { pessoaId: string; treinamentoId: string }) => {
    setAviso("");
    let lista = pessoas;
    if (!lista) {
      const r = await lerColaboradores();
      if (!r.dados) return setAviso(r.erro);
      lista = r.dados.colaboradores;
    }
    setJanela(
      <JanelaQuiz
        key={"q:" + Date.now()}
        pessoas={lista.filter((p) => podeLancarPara(p.situacao)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))}
        treinamentos={ativos}
        hoje={d.hoje}
        inicial={inicial}
        aoGravar={gravou}
        aoFechar={fechar}
      />,
    );
  };
  const aberto = comoFunciona ?? d.treinamentos.length === 0;

  return (
    <>
      <p className="profiles-error" role="alert">
        {aviso}
      </p>
      <p className="profiles-note" role="status">
        {status}
      </p>
      <ComoFunciona aberto={aberto} aoAlternar={() => setComoFunciona(!aberto)} />
      {d.treinamentos.length ? <Resumo p={painel} total={d.treinamentos.length} semPessoas={!pessoas} /> : null}
      <Treinamentos
        d={d}
        painel={painel}
        cargos={cargos}
        nomes={nomes}
        filtros={filtros}
        aoFiltrar={(f) => setFiltros({ ...filtros, ...f })}
        aoEditar={editar}
        aoLancar={ativos.length ? () => void lancar() : null}
      />
      {ativos.length ? (
        <QuemFalta
          painel={painel}
          cargos={cargos}
          cargo={filtros.cargo}
          erroPessoas={estado.erroPessoas}
          podeEditar={d.podeEditar}
          aoLancar={(pessoaId, treinamentoId) => void lancar({ pessoaId, treinamentoId })}
        />
      ) : null}
      <QuemFez d={d} aoVer={(r) => setJanela(<JanelaRespostas key={"r:" + r.id} r={r} aoFechar={fechar} />)} />
      {janela}
    </>
  );
}
