import type { ColaboradorResumo, ColaboradoresResposta, PostosDpResposta, SituacaoColaborador } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { ABAS, contarPorSituacao, filtrar } from "./colaboradores/dados";
import { JanelaColaborador, type EnvioColaborador } from "./colaboradores/JanelaColaborador";
import { ACOES, LinhaColaborador } from "./colaboradores/LinhaColaborador";

// DES - Simples Colaborador (Gestão de Pessoas, bloco 04a). Fica onde o cadastro simples de antes ficava: DES › Cadastros Geral
// Colaboradores, primeiro cartão ("Primeira etapa: cadastro inicial do candidato"). Grava no servidor (GET/POST/PUT
// /api/dp/colaboradores), com CPF, WhatsApp e e-mail cifrados. As etapas seguintes da admissão (exame, período de teste, cadastro
// completo, ativação, desligamento) continuam no site até o bloco 05 e leem este mesmo cadastro.

type Dados = { lista: ColaboradoresResposta; postos: PostosDpResposta };
type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; dados: Dados } | { situacao: "erro"; mensagem: string };

const mensagemDe = (e: unknown) =>
  e instanceof ErroApi && e.codigo === "COLABORADOR_VERSAO"
    ? "Outro aparelho mudou este cadastro agora. Toque em Recarregar e confira antes de gravar de novo."
    : e instanceof Error
      ? e.message
      : "Não foi possível falar com o servidor.";
const idRepetido = (e: unknown) =>
  e instanceof ErroApi &&
  e.codigo === "COLABORADOR_CPF_REPETIDO" &&
  e.detalhes &&
  typeof e.detalhes === "object" &&
  "id" in e.detalhes
    ? String(e.detalhes.id)
    : null;

export function ColaboradoresTela() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [aba, setAba] = useState<SituacaoColaborador>("candidato");
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<ColaboradorResumo | "novo" | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [repetido, setRepetido] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const [lista, postos] = await Promise.all([
        chamarApi<ColaboradoresResposta>("/dp/colaboradores"),
        chamarApi<PostosDpResposta>("/dp/postos").catch(
          () => ({ lugares: [], postos: [] }) as unknown as PostosDpResposta,
        ),
      ]);
      setEstado({ situacao: "pronta", dados: { lista, postos } });
      return lista;
    } catch (e) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(e) });
      return null;
    }
  }, []);

  useEffect(() => {
    void carregar().then((lista) => {
      // O site (Acompanhamento e ficha individual) abre um cadastro direto: /novo/colaboradores?id=…
      const id = new URLSearchParams(window.location.search).get("id");
      const alvo = id ? lista?.colaboradores.find((x) => x.id === id) : undefined;
      if (alvo) {
        setAba(alvo.situacao);
        if (alvo.situacao !== "cancelado" && lista?.podeEditar) setEditando(alvo);
      }
    });
  }, [carregar]);

  const dados = estado.situacao === "pronta" ? estado.dados : null;
  const todos = useMemo(() => dados?.lista.colaboradores ?? [], [dados]);
  const conta = useMemo(() => contarPorSituacao(todos), [todos]);
  const visiveis = useMemo(() => filtrar(todos, aba, busca), [todos, aba, busca]);
  const abaAtual = ABAS.find((a) => a.situacao === aba)!;
  const podeEditar = !!dados?.lista.podeEditar;

  function limparAvisos() {
    setErro(null);
    setRepetido(null);
    setFeito(null);
  }

  async function salvar(envio: EnvioColaborador) {
    if (!dados || !editando) return;
    setOcupado(true);
    setErro(null);
    setRepetido(null);
    try {
      if (editando === "novo") {
        await chamarApi("/dp/colaboradores", { metodo: "POST", corpo: { ...envio.campos, postoId: envio.postoId } });
        setFeito(`${envio.campos.nome.trim()} cadastrado como candidato.`);
        setAba("candidato");
      } else {
        let versao = editando.versao;
        const antes = { nome: editando.nome, turno: editando.turno };
        const mudouDados =
          antes.nome !== envio.campos.nome.trim() ||
          antes.turno !== envio.campos.turno ||
          (editando.cpf ?? "") !== envio.campos.cpf.replace(/\D/g, "") ||
          (editando.contato?.whatsapp ?? "") !== envio.campos.whatsapp.replace(/\D/g, "") ||
          (editando.contato?.email ?? "") !== envio.campos.email.trim().toLowerCase() ||
          (editando.contato?.nascimento ?? "") !== envio.campos.nascimento;
        if (mudouDados) {
          const r = await chamarApi<ColaboradoresResposta>(`/dp/colaboradores/${encodeURIComponent(editando.id)}`, {
            metodo: "PUT",
            corpo: { ...envio.campos, versao },
          });
          versao = r.colaboradores.find((x) => x.id === editando.id)?.versao ?? versao + 1;
        }
        if (envio.mudouPosto) {
          await chamarApi(`/dp/colaboradores/${encodeURIComponent(editando.id)}/posto`, {
            metodo: "POST",
            corpo: { postoId: envio.postoId, inicio: envio.inicio, versao },
          });
        }
        setFeito(`Cadastro de ${envio.campos.nome.trim()} salvo.`);
      }
      setEditando(null);
      await carregar();
    } catch (e) {
      setErro(mensagemDe(e));
      setRepetido(idRepetido(e));
    } finally {
      setOcupado(false);
    }
  }

  async function mudarSituacao(c: ColaboradorResumo) {
    const acao = ACOES[c.situacao];
    if (!acao) return;
    setOcupado(true);
    limparAvisos();
    try {
      await chamarApi(`/dp/colaboradores/${encodeURIComponent(c.id)}/situacao`, {
        metodo: "POST",
        corpo: { situacao: acao.para, versao: c.versao },
      });
      setFeito(acao.feito(c.nome));
      setConfirmando(null);
      await carregar();
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
    }
  }

  function abrirExistente(id: string) {
    const outro = todos.find((x) => x.id === id);
    setErro(null);
    setRepetido(null);
    if (outro) {
      setAba(outro.situacao);
      setEditando(outro.situacao === "cancelado" ? null : outro);
      if (outro.situacao === "cancelado") setFeito(`${outro.nome} está em Cancelados.`);
    }
  }

  return (
    <Tela
      origem="despesas"
      titulo="DES - Simples Colaborador"
      subtitulo="Primeira etapa: cadastro inicial do candidato"
      acoes={
        podeEditar ? (
          <button type="button" className="botao botao-cheio" onClick={() => (limparAvisos(), setEditando("novo"))}>
            Novo colaborador
          </button>
        ) : null
      }
    >
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <p>{estado.mensagem}</p>
          <button type="button" className="botao" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      ) : !dados?.lista.podeVer ? (
        <p className="aviso aviso-alerta" role="status">
          Você não tem acesso ao cadastro de pessoas. Peça a permissão de ver pessoas ao administrador.
        </p>
      ) : (
        <div className="bloco">
          <div className="lista-topo">
            <div className="campo lista-busca">
              <input
                type="search"
                aria-label="Buscar por nome, cargo ou lugar"
                placeholder="Buscar por nome, cargo ou lugar"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <div className="abas" role="tablist" aria-label="Situação">
              {ABAS.map((a) => (
                <button
                  key={a.situacao}
                  type="button"
                  role="tab"
                  aria-selected={aba === a.situacao}
                  className={"aba" + (aba === a.situacao ? " aba-ativa" : "")}
                  onClick={() => (setAba(a.situacao), setConfirmando(null))}
                >
                  {a.titulo} ({conta[a.situacao]})
                </button>
              ))}
            </div>
          </div>
          {aba === "candidato" ? (
            <p className="texto-suave">
              Depois do cadastro vêm o Exame Admissional, o Período de Teste e o Cadastro Completo; a ativação é a
              última etapa, em DES - Cadastro Colaborador.
            </p>
          ) : null}
          {erro && !editando ? (
            <div className="aviso aviso-erro" role="alert">
              <p>{erro}</p>
              {erro.startsWith("Outro aparelho") ? (
                <button type="button" className="botao" onClick={() => (setErro(null), void carregar())}>
                  Recarregar
                </button>
              ) : null}
            </div>
          ) : null}
          {feito ? (
            <p className="aviso aviso-ok" role="status">
              {feito}
            </p>
          ) : null}
          <p className="texto-suave lista-conta" role="status">
            {visiveis.length} {visiveis.length === 1 ? "pessoa" : "pessoas"}
          </p>
          {visiveis.length === 0 ? (
            <p className="texto-suave">{busca ? "Ninguém encontrado." : abaAtual.vazio}</p>
          ) : (
            <ul className="lista" aria-label={abaAtual.titulo}>
              {visiveis.map((c) => (
                <LinhaColaborador
                  key={c.id}
                  c={c}
                  podeEditar={podeEditar}
                  confirmando={confirmando === c.id}
                  ocupado={ocupado}
                  aoEditar={() => (limparAvisos(), setEditando(c))}
                  aoPedir={() => (limparAvisos(), setConfirmando(c.id))}
                  aoVoltar={() => setConfirmando(null)}
                  aoConfirmar={() => void mudarSituacao(c)}
                />
              ))}
            </ul>
          )}
        </div>
      )}

      {editando && dados ? (
        <JanelaColaborador
          key={editando === "novo" ? "novo" : editando.id}
          colaborador={editando === "novo" ? null : editando}
          postos={dados.postos}
          hoje={dados.lista.hoje}
          ocupado={ocupado}
          erro={erro}
          repetidoId={repetido}
          aoFechar={() => (setEditando(null), setErro(null), setRepetido(null))}
          aoSalvar={(envio) => void salvar(envio)}
          aoAbrirExistente={abrirExistente}
        />
      ) : null}
    </Tela>
  );
}
