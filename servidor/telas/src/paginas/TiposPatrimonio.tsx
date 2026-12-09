import {
  chaveDoNomeTipo,
  formatarNomeSistema,
  tipoPatrimonioSchema,
  type GrupoPatrimonio,
  type TipoPatrimonio,
  type TipoPatrimonioEntrada,
  type TiposPatrimonioResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, Interruptor } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// RET - Tipos de Patrimônio (migração para React, entrega 3, 09/12/2026; tabela da 0056). Notebook, Masseira, Freezer...: cada tipo
// pertence a um grupo, que é um subgrupo de RET - Grupos de Retiradas › Investimento (cadastrado lá, com "Usa no patrimônio?"). No
// cadastro de RET - Patrimônios, escolhido o grupo, aparecem os tipos dele. Tipo em uso não se exclui: inative (some das escolhas novas
// e continua no bem que já o tem).
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: TiposPatrimonioResposta };
type Modo = null | { id: string | null; e: TipoPatrimonioEntrada };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);
const nomeDoGrupo = (g: GrupoPatrimonio) => formatarNomeSistema(g.nome);

export function TiposPatrimonio() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<TiposPatrimonioResposta>("/patrimonio/tipos") });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  async function executar(acao: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      // O aviso de sucesso só aparece com a lista já atualizada.
      await recarregar();
      setModo(null);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  function salvar() {
    if (!modo) return;
    const v = tipoPatrimonioSchema.safeParse(modo.e);
    if (!v.success) {
      setAviso({ tipo: "erro", texto: v.error.issues[0]?.message ?? "Confira os campos." });
      return;
    }
    void executar(
      () =>
        modo.id
          ? chamarApi(`/patrimonio/tipos/${encodeURIComponent(modo.id)}`, { metodo: "PUT", corpo: v.data })
          : chamarApi("/patrimonio/tipos", { metodo: "POST", corpo: v.data }),
      `${v.data.nome} salvo.`,
    );
  }

  function excluir(t: TipoPatrimonio) {
    if (confirmando !== t.id) {
      setConfirmando(t.id);
      setAviso({ tipo: "erro", texto: `"${t.nome}" será excluído. Toque em Excluir de novo para confirmar.` });
      return;
    }
    void executar(
      () => chamarApi(`/patrimonio/tipos/${encodeURIComponent(t.id)}`, { metodo: "DELETE" }),
      "Tipo de patrimônio excluído.",
    );
  }

  const d = carga.situacao === "pronta" ? carga.d : null;
  const grupoPorId = useMemo(() => new Map((d?.grupos ?? []).map((g) => [g.id, g])), [d]);
  const nomeGrupo = (id: string | null) => {
    const g = id ? grupoPorId.get(id) : undefined;
    return g ? nomeDoGrupo(g) : id ? "Grupo fora de RET › Investimento" : "Sem grupo";
  };
  const lista = useMemo(() => {
    const k = chaveDoNomeTipo(busca);
    const nome = (id: string | null) => {
      const g = id ? grupoPorId.get(id) : undefined;
      return g ? nomeDoGrupo(g) : "";
    };
    return [...(d?.tipos ?? [])]
      .filter((t) => !k || chaveDoNomeTipo(t.nome).includes(k) || chaveDoNomeTipo(nome(t.grupoId)).includes(k))
      .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"));
  }, [d, busca, grupoPorId]);
  const ativos = d ? d.tipos.filter((t) => t.ativo).length : 0;

  return (
    <Tela
      origem="retiradas"
      titulo="RET - Tipos de Patrimônio"
      subtitulo="Grupos e tipos: máquinas, informática, vitrines…"
      acoes={
        modo ? (
          <>
            <button type="button" className="botao" onClick={() => setModo(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : d?.podeEditar ? (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              setAviso(null);
              setConfirmando(null);
              setModo({ id: null, e: { nome: "", grupoId: "", ativo: true } });
            }}
          >
            Novo tipo
          </button>
        ) : null
      }
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : modo ? (
        <FormTipo modo={modo} grupos={carga.d.grupos} mudar={(e) => setModo({ ...modo, e: { ...modo.e, ...e } })} />
      ) : (
        <Secao
          titulo="Tipos de Patrimônio"
          sub={
            "Cada tipo pertence a um grupo; os grupos são os subgrupos de RET - Grupos de Retiradas › Investimento. No cadastro de RET - Patrimônios, escolhido o grupo, aparecem os tipos dele. " +
            plural(ativos, "tipo ativo.", "tipos ativos.")
          }
        >
          <div className="campo">
            <input
              type="search"
              aria-label="Buscar tipo ou grupo de patrimônio"
              placeholder="Buscar tipo ou grupo"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          {!lista.length ? (
            <p className="texto-suave">
              {busca ? "Nenhum tipo encontrado." : 'Nenhum tipo de patrimônio cadastrado. Use "Novo tipo".'}
            </p>
          ) : (
            <ul className="lista" aria-label="Tipos de patrimônio">
              {lista.map((t) => (
                <li key={t.id} className={t.ativo ? "item" : "item item-inativo"}>
                  <div className="item-principal">
                    <strong>{t.nome}</strong>
                    <small>
                      {[
                        nomeGrupo(t.grupoId),
                        t.usos
                          ? plural(t.usos, "patrimônio com este tipo", "patrimônios com este tipo")
                          : "nenhum patrimônio com este tipo",
                        t.ativo ? "" : "inativo",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  {carga.d.podeEditar ? (
                    <div className="item-acoes">
                      <button
                        type="button"
                        className="botao"
                        aria-label={`Editar ${t.nome}`}
                        onClick={() => {
                          setAviso(null);
                          setConfirmando(null);
                          setModo({ id: t.id, e: { nome: t.nome, grupoId: t.grupoId ?? "", ativo: t.ativo } });
                        }}
                      >
                        Editar
                      </button>
                      {t.usos ? null : (
                        <button
                          type="button"
                          className="botao botao-perigo"
                          aria-label={`Excluir ${t.nome}`}
                          disabled={ocupado}
                          onClick={() => excluir(t)}
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}
    </Tela>
  );
}

function FormTipo({
  modo,
  grupos,
  mudar,
}: {
  modo: { id: string | null; e: TipoPatrimonioEntrada };
  grupos: GrupoPatrimonio[];
  mudar: (e: Partial<TipoPatrimonioEntrada>) => void;
}) {
  const e = modo.e;
  // Os grupos ativos e o que o tipo já tem (mesmo inativo), como na tela de antes.
  const opcoes = grupos
    .filter((g) => g.ativo || g.id === e.grupoId)
    .map(
      (g) =>
        [
          g.id,
          nomeDoGrupo(g) + (!g.ativo ? " (inativo)" : !g.usaPatrimonio ? " (não usa no patrimônio)" : ""),
        ] as const,
    );
  const grupoAntigo = e.grupoId && !grupos.some((g) => g.id === e.grupoId);
  return (
    <Secao titulo={modo.id ? "Editar tipo de patrimônio" : "Novo tipo de patrimônio"}>
      {modo.id ? (
        <Interruptor rotulo="Este tipo está ativo?" ligado={e.ativo} aoMudar={(v) => mudar({ ativo: v })} />
      ) : null}
      <Campo rotulo="Nome do tipo" dica="Ex.: Notebook, Masseira, Freezer vertical.">
        {(p) => <input {...p} maxLength={60} value={e.nome} onChange={(x) => mudar({ nome: x.target.value })} />}
      </Campo>
      <Campo rotulo="Grupo">
        {(p) => (
          <Select
            id={p.id}
            valor={e.grupoId}
            vazio={opcoes.length ? "Escolha o grupo" : "Cadastre em RET - Grupos de Retiradas › Investimento"}
            opcoes={grupoAntigo ? [[e.grupoId, "Grupo fora de RET › Investimento"] as const, ...opcoes] : opcoes}
            aoMudar={(v) => mudar({ grupoId: v })}
          />
        )}
      </Campo>
      {modo.id ? (
        <p className="texto-suave">
          Tipo inativo sai das escolhas novas. Os patrimônios que já o têm continuam como estão.
        </p>
      ) : null}
    </Secao>
  );
}
