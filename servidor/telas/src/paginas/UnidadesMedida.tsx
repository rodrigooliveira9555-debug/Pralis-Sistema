import {
  ordenarUnidades,
  siglaDaUnidade,
  SIGLA_MAXIMO,
  NOME_UNIDADE_MAXIMO,
  unidadeMedidaSchema,
  type UnidadeMedida,
  type UnidadeMedidaEntrada,
  type UnidadesMedidaResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, Interruptor } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao } from "./produto/Partes";

// Unidades de Medida (Saídas · Mercadorias › Cadastros Geral; migração para React, entrega 11, 21/12/2026; tabela da 0094). As siglas do
// "como se compra" (embalagem e medida de compra), da medida base e das conversões do produto. O produto guarda a sigla: em uso, a sigla
// não se troca e a unidade não se exclui (a saída é inativar: some das escolhas novas e continua no produto que já a tem).
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: UnidadesMedidaResposta };
type Modo = null | { atual: UnidadeMedida | null; e: UnidadeMedidaEntrada };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);
const chave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

export function UnidadesMedida() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<UnidadesMedidaResposta>("/compras/unidades") });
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

  function abrir(atual: UnidadeMedida | null) {
    setAviso(null);
    setConfirmando(null);
    setModo({
      atual,
      e: atual ? { sigla: atual.sigla, nome: atual.nome, ativa: atual.ativa } : { sigla: "", nome: "", ativa: true },
    });
  }

  function salvar() {
    if (!modo) return;
    const v = unidadeMedidaSchema.safeParse(modo.e);
    if (!v.success) {
      setAviso({ tipo: "erro", texto: v.error.issues[0]?.message ?? "Confira os campos." });
      return;
    }
    const outra = (carga.situacao === "pronta" ? carga.d.unidades : []).find(
      (u) => u.id !== modo.atual?.id && u.sigla === v.data.sigla,
    );
    if (outra) {
      setAviso({ tipo: "erro", texto: `Já existe uma unidade com a sigla "${v.data.sigla}".` });
      return;
    }
    void executar(
      () =>
        modo.atual
          ? chamarApi(`/compras/unidades/${encodeURIComponent(modo.atual.id)}`, { metodo: "PUT", corpo: v.data })
          : chamarApi("/compras/unidades", { metodo: "POST", corpo: v.data }),
      "Unidade salva.",
    );
  }

  function excluir(u: UnidadeMedida) {
    if (confirmando !== u.id) {
      setConfirmando(u.id);
      setAviso({
        tipo: "erro",
        texto: `"${u.sigla} - ${u.nome}" não está em uso e será excluída. Não dá para desfazer. Toque em Excluir de novo para confirmar.`,
      });
      return;
    }
    void executar(
      () => chamarApi(`/compras/unidades/${encodeURIComponent(u.id)}`, { metodo: "DELETE" }),
      "Unidade excluída.",
    );
  }

  const d = carga.situacao === "pronta" ? carga.d : null;
  const lista = useMemo(() => {
    const k = chave(busca.trim());
    return ordenarUnidades(d?.unidades ?? []).filter(
      (u) => !k || chave(u.sigla).includes(k) || chave(u.nome).includes(k),
    );
  }, [d, busca]);
  const ativas = d ? d.unidades.filter((u) => u.ativa).length : 0;

  return (
    <Tela
      origem="mercadorias"
      titulo="Unidades de Medida"
      subtitulo="Siglas de embalagem, medida de compra e conversões"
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
          <button type="button" className="botao botao-cheio" onClick={() => abrir(null)}>
            Nova unidade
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
        <FormUnidade modo={modo} mudar={(e) => setModo({ ...modo, e: { ...modo.e, ...e } })} />
      ) : (
        <Secao
          titulo="Unidades"
          sub={
            'Siglas usadas no "como se compra" (embalagem e medida de compra), na medida base e nas conversões do produto. ' +
            plural(ativas, "unidade ativa.", "unidades ativas.")
          }
        >
          <div className="campo">
            <input
              type="search"
              aria-label="Buscar unidade pela sigla ou pelo nome"
              placeholder="Buscar sigla ou nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          {!lista.length ? (
            <p className="texto-suave">
              {busca ? "Nenhuma unidade encontrada." : 'Nenhuma unidade cadastrada. Use "Nova unidade".'}
            </p>
          ) : (
            <ul className="lista" aria-label="Unidades de medida">
              {lista.map((u) => (
                <li key={u.id} className={u.ativa ? "item" : "item item-inativo"}>
                  <div className="item-principal">
                    <strong>{u.sigla}</strong>
                    <small>
                      {[
                        u.nome,
                        u.usos ? plural(u.usos, "produto com esta unidade", "produtos com esta unidade") : "",
                        u.ativa ? "ativa" : "inativa",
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
                        aria-label={`Editar ${u.sigla} - ${u.nome}`}
                        onClick={() => abrir(u)}
                      >
                        Editar
                      </button>
                      {u.usos ? null : (
                        <button
                          type="button"
                          className="botao botao-perigo"
                          aria-label={`Excluir ${u.sigla} - ${u.nome}`}
                          disabled={ocupado}
                          onClick={() => excluir(u)}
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

function FormUnidade({
  modo,
  mudar,
}: {
  modo: { atual: UnidadeMedida | null; e: UnidadeMedidaEntrada };
  mudar: (e: Partial<UnidadeMedidaEntrada>) => void;
}) {
  const e = modo.e;
  const emUso = Boolean(modo.atual?.usos);
  return (
    <Secao titulo={modo.atual ? "Editar unidade" : "Cadastro unidade"}>
      <Interruptor rotulo="Esta unidade está ativa?" ligado={e.ativa} aoMudar={(v) => mudar({ ativa: v })} />
      <Campo
        rotulo="Sigla"
        dica={emUso ? "Sigla em uso em produtos: não pode ser trocada." : "Até 6 letras, ex.: CX, SACO, PCT."}
      >
        {(p) => (
          <input
            {...p}
            maxLength={SIGLA_MAXIMO}
            readOnly={emUso}
            autoCapitalize="characters"
            value={e.sigla}
            onChange={(x) => mudar({ sigla: siglaDaUnidade(x.target.value) })}
          />
        )}
      </Campo>
      <Campo rotulo="Nome" dica="Ex.: Caixa, Quilo, Pacote.">
        {(p) => (
          <input
            {...p}
            maxLength={NOME_UNIDADE_MAXIMO}
            value={e.nome}
            onChange={(x) => mudar({ nome: x.target.value })}
          />
        )}
      </Campo>
      <p className="texto-suave">Unidade inativa sai das listas de escolha. Nada é apagado.</p>
    </Secao>
  );
}
