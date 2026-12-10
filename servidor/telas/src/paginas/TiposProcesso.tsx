import type { TipoProcesso } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Tela } from "../moldura/Tela";

// Catálogo de processos (pré-pesar, misturar, assar, embalar...): a lista única da empresa (Ficha do Produto — Estrutura e Processos,
// A1, 10/12/2026), com a carga inicial dos 19 do PDF. Usada pelo Patrimônio (PT.01: quais processos o equipamento faz), pela Ficha do
// Produto (E1.10) e pelas etapas da Ficha Técnica (as 9 etapas fixas de antes saíram). Processo em uso não se apaga: inativa (RI03).
type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; tipos: TipoProcesso[] } | { situacao: "erro"; mensagem: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";

export function TiposProcesso() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [novoNome, setNovoNome] = useState("");
  const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setEstado({ situacao: "pronta", tipos: await chamarApi<TipoProcesso[]>("/patrimonio/tipos-processo") });
    } catch (erro) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(erro) });
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function executar(acao: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      setAviso({ tipo: "ok", texto: ok });
      await carregar();
      return true;
    } catch (erro) {
      setAviso({ tipo: "erro", texto: mensagemDe(erro) });
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function adicionar() {
    const nome = novoNome.trim();
    if (!nome) {
      setAviso({ tipo: "erro", texto: "Informe o nome do processo." });
      return;
    }
    await executar(async () => {
      await chamarApi("/patrimonio/tipos-processo", { metodo: "POST", corpo: { nome } });
      // Limpa já (antes de recarregar a lista) e só se o campo ainda tem este nome: quem já digitou o próximo não perde.
      setNovoNome((atual) => (atual.trim() === nome ? "" : atual));
    }, `${nome} cadastrado.`);
  }

  async function salvarNome(tipo: TipoProcesso) {
    if (!editando) return;
    const nome = editando.nome.trim();
    if (!nome) {
      setAviso({ tipo: "erro", texto: "Informe o nome do processo." });
      return;
    }
    const corpo = { nome, ativo: tipo.ativo };
    if (
      await executar(
        () => chamarApi(`/patrimonio/tipos-processo/${tipo.id}`, { metodo: "PUT", corpo }),
        "Nome alterado.",
      )
    ) {
      setEditando(null);
    }
  }

  function alternar(tipo: TipoProcesso) {
    // RI03: inativar o que uma ficha usa (Ficha do Produto ou Ficha Técnica) avisa antes e pede o segundo clique.
    const tecnicas = tipo.fichasTecnicas ?? 0;
    if (tipo.ativo && tipo.fichas + tecnicas > 0 && confirmando !== tipo.id) {
      const onde = [
        tipo.fichas ? (tipo.fichas === 1 ? "1 Ficha do Produto" : `${tipo.fichas} Fichas do Produto`) : "",
        tecnicas ? (tecnicas === 1 ? "1 Ficha Técnica" : `${tecnicas} Fichas Técnicas`) : "",
      ]
        .filter(Boolean)
        .join(" e ");
      setConfirmando(tipo.id);
      setAviso({
        tipo: "erro",
        texto: `${tipo.nome} está em ${onde}. Inativado, ele continua nelas, mas sai das escolhas: ao editar, escolha outro processo. Clique em Inativar de novo para confirmar.`,
      });
      return;
    }
    setConfirmando(null);
    const corpo = { nome: tipo.nome, ativo: !tipo.ativo };
    void executar(
      () => chamarApi(`/patrimonio/tipos-processo/${tipo.id}`, { metodo: "PUT", corpo }),
      tipo.ativo ? `${tipo.nome} inativado.` : `${tipo.nome} ativado.`,
    );
  }

  return (
    <Tela origem="retiradas" titulo="Tipos de processo" subtitulo="Catálogo de processos: pré-pesar, misturar, assar…">
      <p className="texto-suave">
        Uma lista só para a empresa toda: cada equipamento do Patrimônio diz quais destes processos faz, e as fichas
        escolhem daqui o processo de cada etapa. Processo em uso não se apaga: inative-o.
      </p>

      <div className="campo-linha">
        <label className="campo">
          <span className="rotulo">Novo processo</span>
          <input
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            maxLength={60}
            placeholder="Ex.: Glaciar"
            autoComplete="off"
          />
        </label>
        <button type="button" className="botao botao-cheio" onClick={() => void adicionar()} disabled={ocupado}>
          Adicionar
        </button>
      </div>

      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}

      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem}
        </p>
      ) : estado.tipos.length === 0 ? (
        <p className="texto-suave">Nenhum processo cadastrado ainda.</p>
      ) : (
        <ul className="lista" aria-label="Tipos de processo">
          {estado.tipos.map((t) => (
            <li key={t.id} className={t.ativo ? "item" : "item item-inativo"}>
              {editando?.id === t.id ? (
                <label className="campo item-principal">
                  <span className="rotulo">Nome</span>
                  <input
                    value={editando.nome}
                    onChange={(e) => setEditando({ id: t.id, nome: e.target.value })}
                    maxLength={60}
                    autoComplete="off"
                    autoFocus
                  />
                </label>
              ) : (
                <div className="item-principal">
                  <strong>{t.nome}</strong>
                  <small>
                    {t.ativo ? "Ativo" : "Inativo"} ·{" "}
                    {t.usos === 0 ? "nenhum equipamento" : t.usos === 1 ? "1 equipamento" : `${t.usos} equipamentos`}
                    {t.fichas ? ` · ${t.fichas === 1 ? "1 ficha do produto" : `${t.fichas} fichas do produto`}` : ""}
                    {t.fichasTecnicas
                      ? ` · ${t.fichasTecnicas === 1 ? "1 ficha técnica" : `${t.fichasTecnicas} fichas técnicas`}`
                      : ""}
                  </small>
                </div>
              )}
              <div className="item-acoes">
                {editando?.id === t.id ? (
                  <>
                    <button
                      type="button"
                      className="botao botao-cheio"
                      onClick={() => void salvarNome(t)}
                      disabled={ocupado}
                    >
                      Salvar
                    </button>
                    <button type="button" className="botao" onClick={() => setEditando(null)}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="botao"
                      onClick={() => setEditando({ id: t.id, nome: t.nome })}
                      aria-label={`Renomear ${t.nome}`}
                    >
                      Renomear
                    </button>
                    <button type="button" className="botao" onClick={() => alternar(t)} disabled={ocupado}>
                      {t.ativo ? "Inativar" : "Ativar"}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Tela>
  );
}
