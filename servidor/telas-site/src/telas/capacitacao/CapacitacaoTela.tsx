import { useCallback, useState, type ReactNode } from "react";
import { textoDaNota, type TreinamentosResposta } from "@cicluz/shared/dp/treinamentos-regras.ts";
import { lerColaboradores, lerTreinamentos } from "../../api/dp.ts";
import { Botao, BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Rotulo, Tabela } from "../../componentes/Campos.tsx";
import { cargosVigentes } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { JanelaQuiz, JanelaRespostas } from "./JanelaQuiz.tsx";
import { JanelaTreinamento } from "./JanelaTreinamento.tsx";
import { casaBusca, textoDosCargos, textoPerguntas, textoPessoas } from "./regras.ts";

// DES - Capacitação / Desenvolvimento (DP bloco 15.1): o cadastro dos treinamentos (link do vídeo + quiz) e quem fez, com data e nota.
// Tudo no servidor; a nota é corrigida lá. Mesmas peças das telas de Lançamentos Colaboradores (tabela, selos, janela padrão).

const NOTA =
  "Cada treinamento tem o link do vídeo e um quiz de múltipla escolha. Para lançar quem fez, a pessoa assiste, responde aqui no aparelho e o sistema corrige e guarda a nota na pasta do colaborador.";

type Estado = { tipo: "carregando" } | { tipo: "falha"; erro: string } | { tipo: "pronto"; d: TreinamentosResposta };

export function CapacitacaoTela({ registrar }: { registrar: (abrir: () => void) => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [janela, setJanela] = useState<ReactNode>(null);
  const [status, setStatus] = useState("");
  const [aviso, setAviso] = useState("");
  const [busca, setBusca] = useState("");

  const carregar = useCallback(async () => {
    setEstado({ tipo: "carregando" });
    const r = await lerTreinamentos();
    setEstado(r.dados ? { tipo: "pronto", d: r.dados } : { tipo: "falha", erro: r.erro });
  }, []);
  registrar(() => {
    setStatus("");
    setAviso("");
    void carregar();
  });

  if (estado.tipo === "carregando")
    return (
      <p className="profiles-note" role="status">
        Carregando…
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

  const d = estado.d;
  const nomes = new Map(cargosVigentes().map((c) => [c.key, c.j.nome]));
  const ativos = d.treinamentos.filter((t) => t.ativo);
  const feitos = d.registros.filter((r) => casaBusca(r, busca));
  const gravou = (dados: TreinamentosResposta, mensagem: string) => {
    setEstado({ tipo: "pronto", d: dados });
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
  const lancar = async () => {
    setAviso("");
    const r = await lerColaboradores();
    if (!r.dados) return setAviso(r.erro);
    const pessoas = r.dados.colaboradores
      .filter((p) => p.situacao === "ativo" || p.situacao === "candidato")
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    setJanela(
      <JanelaQuiz
        key={"q:" + Date.now()}
        pessoas={pessoas}
        treinamentos={ativos}
        hoje={d.hoje}
        aoGravar={gravou}
        aoFechar={fechar}
      />,
    );
  };

  return (
    <>
      <div className="form-note">{NOTA}</div>
      <p className="profiles-error" role="alert">
        {aviso}
      </p>
      <p className="profiles-note" role="status">
        {status}
      </p>
      {d.podeEditar ? (
        <div className="people-banner-tools">
          <Botao onClick={() => editar(null)}>Novo treinamento</Botao>
          <Botao secundario desligado={!ativos.length} onClick={() => void lancar()}>
            Lançar quem fez
          </Botao>
        </div>
      ) : null}
      <h3 className="uniforms-heading">Treinamentos</h3>
      <div className="uniforms-table-wrap">
        {d.treinamentos.length ? (
          <Tabela cabecalho={["Treinamento", "Vídeo", "Quiz", "Para", "Fizeram", "Situação", "Ações"]}>
            {d.treinamentos.map((t) => (
              <tr key={t.id}>
                <td>{t.titulo}</td>
                <td>
                  <a href={t.videoUrl} target="_blank" rel="noopener noreferrer">
                    Abrir vídeo
                  </a>
                </td>
                <td>{textoPerguntas(t.perguntas.length)}</td>
                <td>{textoDosCargos(t.cargos, nomes)}</td>
                <td className="uniforms-num">{textoPessoas(t.pessoas)}</td>
                <td>
                  <Selo estado={t.ativo ? "feito" : "na"}>{t.ativo ? "Ativo" : "Inativo"}</Selo>
                </td>
                <td className="uniforms-row-actions">
                  {d.podeEditar ? (
                    <BotaoIcone rotulo={"Editar " + t.titulo} icone="editar" destaque onClick={() => editar(t.id)} />
                  ) : null}
                </td>
              </tr>
            ))}
          </Tabela>
        ) : (
          <p className="profiles-empty">Nenhum treinamento cadastrado.</p>
        )}
      </div>
      <h3 className="uniforms-heading">Quem fez</h3>
      <div className="form-fields uniforms-selector">
        <Rotulo nome="Buscar por pessoa ou treinamento">
          <input
            type="search"
            aria-label="Buscar por pessoa ou treinamento"
            onInput={(e) => setBusca(e.currentTarget.value)}
          />
        </Rotulo>
      </div>
      <div className="uniforms-table-wrap">
        {feitos.length ? (
          <Tabela cabecalho={["Data", "Colaborador", "Treinamento", "Nota", "Lançado por", "Ações"]}>
            {feitos.map((r) => (
              <tr key={r.id}>
                <td>{dataBR(r.data)}</td>
                <td>{r.colaboradorNome}</td>
                <td>{r.treinamentoTitulo}</td>
                <td className="uniforms-num">{textoDaNota(r)}</td>
                <td>{r.registradoPorNome}</td>
                <td className="uniforms-row-actions">
                  <BotaoIcone
                    rotulo={"Ver respostas de " + r.colaboradorNome}
                    icone="ver"
                    onClick={() => setJanela(<JanelaRespostas key={"r:" + r.id} r={r} aoFechar={fechar} />)}
                  />
                </td>
              </tr>
            ))}
          </Tabela>
        ) : (
          <p className="profiles-empty">
            {d.registros.length ? "Nada encontrado nesta busca." : "Ninguém fez treinamento ainda."}
          </p>
        )}
      </div>
      {janela}
    </>
  );
}
