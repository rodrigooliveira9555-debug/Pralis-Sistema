import { estoqueHorarioSchema, type EstoqueHorario, type EstoqueHorarioEntrada } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica, Interruptor } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";

// MER - Estoques de Horário (documento da Ficha, 8.3: EH.01 a EH.06; migration 0029). O estoque que a loja puxa aos poucos numa
// janela do dia (modelo 3 da Ficha). O produto escolhe na Ficha (E1.32) quais estoques o atendem, com a quantidade fixa diária e o
// horário limite. Estoque em uso não se apaga: inativa.
type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; lista: EstoqueHorario[] } | { situacao: "erro"; mensagem: string };
const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
export const FORMAS = { automatico: "Automático (pedido fixo diário)", manual: "Manual (o gerente pede)" } as const;
export const SOBRAS = {
  proximo: "Passa para o próximo estoque",
  reaproveitamento: "Reaproveitamento",
  perda: "Perda",
} as const;
const VAZIO: EstoqueHorarioEntrada = {
  nome: "",
  janelaInicio: "",
  janelaFim: "",
  forma: "manual",
  regraSobra: "proximo",
  ativo: true,
};

export function EstoquesHorario() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [form, setForm] = useState<{ id: string | null; versao: number; e: EstoqueHorarioEntrada } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      setEstado({ situacao: "pronta", lista: await chamarApi<EstoqueHorario[]>("/estoques-horario") });
    } catch (erro) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(erro) });
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function salvar() {
    if (!form) return;
    const v = estoqueHorarioSchema.safeParse(form.e);
    if (!v.success) {
      setAviso({ tipo: "erro", texto: v.error.issues[0]?.message ?? "Confira os campos." });
      return;
    }
    setOcupado(true);
    setAviso(null);
    try {
      if (form.id)
        await chamarApi(`/estoques-horario/${encodeURIComponent(form.id)}`, {
          metodo: "PUT",
          corpo: { estoque: v.data, versao: form.versao },
        });
      else await chamarApi("/estoques-horario", { metodo: "POST", corpo: v.data });
      setAviso({ tipo: "ok", texto: `${v.data.nome} salvo.` });
      setForm(null);
      await carregar();
    } catch (erro) {
      setAviso({ tipo: "erro", texto: mensagemDe(erro) });
    } finally {
      setOcupado(false);
    }
  }

  const mudar = <K extends keyof EstoqueHorarioEntrada>(k: K, v: EstoqueHorarioEntrada[K]) =>
    setForm((f) => (f ? { ...f, e: { ...f.e, [k]: v } } : f));
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Estoques de Horário"
      subtitulo="Janela, pedido automático ou manual e o que fazer com a sobra"
      acoes={
        form ? (
          <>
            <button type="button" className="botao" onClick={() => setForm(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              setAviso(null);
              setForm({ id: null, versao: 0, e: VAZIO });
            }}
          >
            Novo estoque
          </button>
        )
      }
    >
      <p className="texto-suave">
        A loja puxa deste estoque aos poucos, na janela dele (ex.: Pães 1, das 6h às 9h). Na Ficha do Produto, o produto
        com o modelo &quot;estoque por horário&quot; escolhe quais estoques o atendem, com a quantidade fixa diária e o
        horário limite do pedido.
      </p>
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {form ? (
        <section className="bloco" aria-label={form.id ? "Editar estoque de horário" : "Novo estoque de horário"}>
          <h2 className="secao-titulo">{form.id ? "Editar estoque de horário" : "Novo estoque de horário"}</h2>
          <Campo rotulo="Nome do estoque" dica='Ex.: "Pães 1", "Pães 2".'>
            {(p) => <input {...p} maxLength={60} value={form.e.nome} onChange={(e) => mudar("nome", e.target.value)} />}
          </Campo>
          <div className="campo-linha">
            <Campo rotulo="Atende a loja das">
              {(p) => (
                <input
                  {...p}
                  type="time"
                  value={form.e.janelaInicio}
                  onChange={(e) => mudar("janelaInicio", e.target.value)}
                />
              )}
            </Campo>
            <Campo rotulo="até as">
              {(p) => (
                <input
                  {...p}
                  type="time"
                  value={form.e.janelaFim}
                  onChange={(e) => mudar("janelaFim", e.target.value)}
                />
              )}
            </Campo>
          </div>
          <EscolhaUnica
            rotulo="Como é feito o pedido à produção?"
            valor={form.e.forma}
            aoEscolher={(v) => mudar("forma", v)}
            opcoes={[
              {
                valor: "automatico",
                titulo: FORMAS.automatico,
                detalhe: "A quantidade fixa de cada produto vai sozinha, todo dia.",
              },
              { valor: "manual", titulo: FORMAS.manual },
            ]}
          />
          <EscolhaUnica
            rotulo="O que fazer com a sobra no fim da janela?"
            valor={form.e.regraSobra}
            aoEscolher={(v) => mudar("regraSobra", v)}
            opcoes={[
              { valor: "proximo", titulo: SOBRAS.proximo },
              {
                valor: "reaproveitamento",
                titulo: SOBRAS.reaproveitamento,
                detalhe: "Processo próprio (ex.: congelar).",
              },
              { valor: "perda", titulo: SOBRAS.perda },
            ]}
          />
          {form.id ? (
            <Interruptor rotulo="Este estoque está ativo?" ligado={form.e.ativo} aoMudar={(v) => mudar("ativo", v)} />
          ) : null}
        </section>
      ) : estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem}
        </p>
      ) : !estado.lista.length ? (
        <p className="texto-suave">Nenhum estoque de horário cadastrado ainda.</p>
      ) : (
        <ul className="lista" aria-label="Estoques de horário">
          {estado.lista.map((e) => (
            <li key={e.id} className={e.ativo ? "item" : "item item-inativo"}>
              <div className="item-principal">
                <strong>{e.nome}</strong>
                <small>
                  {e.janelaInicio}–{e.janelaFim} · {FORMAS[e.forma]} · sobra: {SOBRAS[e.regraSobra].toLowerCase()} ·{" "}
                  {e.produtos === 1 ? "1 produto" : `${e.produtos} produtos`}
                  {e.ativo ? "" : " · inativo"}
                </small>
              </div>
              <div className="item-acoes">
                <button
                  type="button"
                  className="botao"
                  aria-label={`Editar ${e.nome}`}
                  onClick={() => {
                    setAviso(null);
                    setForm({
                      id: e.id,
                      versao: e.versao,
                      e: {
                        nome: e.nome,
                        janelaInicio: e.janelaInicio,
                        janelaFim: e.janelaFim,
                        forma: e.forma,
                        regraSobra: e.regraSobra,
                        ativo: e.ativo,
                      },
                    });
                  }}
                >
                  Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Tela>
  );
}
