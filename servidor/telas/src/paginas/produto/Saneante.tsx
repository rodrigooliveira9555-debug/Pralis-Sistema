import { useCallback, useEffect, useState } from "react";
import { Pgr } from "@cicluz/shared";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo, Interruptor } from "../../componentes/Campos";
import { Secao } from "./Partes";

// Produto de limpeza (saneante) no MER - Produtos (DP bloco 13; CONV L187–193, PLT §4.9.5; D3 do Marco em 09/12/2026: a chave "É produto
// de limpeza (saneante)?" no produto comprado). Componentes do cadastro do PGR (DES - PGR / Riscos), pelo id; nº de regularização na
// Anvisa e a FDS em texto (o arquivo espera o R2). Faltar algum só avisa; componente restrito só avisa (a compra também só avisa).
// O estado mora no formulário (useSaneante), para não se perder ao trocar de etapa, e grava junto com o produto, pela rota própria.

type Rascunho = { saneante: boolean; registroAnvisa: string; fdsReferencia: string; componentes: string[] };
const VAZIO: Rascunho = { saneante: false, registroAnvisa: "", fdsReferencia: "", componentes: [] };
const doServidor = (r: Pgr.SaneanteResposta): Rascunho =>
  r.saneante
    ? {
        saneante: true,
        registroAnvisa: r.saneante.registroAnvisa,
        fdsReferencia: r.saneante.fdsReferencia,
        componentes: [...r.saneante.componentes],
      }
    : VAZIO;

export type Saneante = ReturnType<typeof useSaneante>;

export function useSaneante(produtoId: string | null) {
  const [lido, setLido] = useState<Pgr.SaneanteResposta | null>(null);
  const [rasc, setRasc] = useState<Rascunho>(VAZIO);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!produtoId) return;
    let vivo = true;
    chamarApi<Pgr.SaneanteResposta>(`/produtos/item/${encodeURIComponent(produtoId)}/saneante`)
      .then((r) => {
        if (!vivo) return;
        setLido(r);
        setRasc(doServidor(r));
        setErro("");
      })
      .catch((e: unknown) => vivo && setErro(e instanceof Error ? e.message : "Não foi possível ler o saneante."));
    return () => {
      vivo = false;
    };
  }, [produtoId]);

  const mudou = lido ? JSON.stringify(rasc) !== JSON.stringify(doServidor(lido)) : false;

  /** Grava depois do produto. Devolve o aviso para a tela (vazio se não havia o que gravar). */
  const gravar = useCallback(
    async (id: string): Promise<string> => {
      if (!lido || !mudou) return "";
      try {
        const r = await chamarApi<Pgr.SaneanteResposta>(`/produtos/item/${encodeURIComponent(id)}/saneante`, {
          metodo: "PUT",
          corpo: { ...rasc, versao: lido.saneante?.versao ?? null },
        });
        setLido(r);
        setRasc(doServidor(r));
        return "";
      } catch (e) {
        // Outra pessoa gravou antes (409): relê a versão do servidor e mantém o que foi escrito aqui; salvar de novo grava por cima,
        // já sabendo.
        if (e instanceof ErroApi && e.status === 409) {
          const atual = await chamarApi<Pgr.SaneanteResposta>(
            `/produtos/item/${encodeURIComponent(id)}/saneante`,
          ).catch(() => null);
          if (atual) setLido(atual);
          return "O produto foi salvo, mas o saneante foi alterado por outra pessoa antes. Confira os campos e salve de novo.";
        }
        return (
          "O produto foi salvo, mas o saneante não: " +
          (e instanceof ErroApi || e instanceof Error ? e.message : "tente de novo.")
        );
      }
    },
    [lido, mudou, rasc],
  );

  return { lido, rasc, erro, mudou, gravar, mudar: (p: Partial<Rascunho>) => setRasc((r) => ({ ...r, ...p })) };
}

export function BlocoSaneante({ s, novo }: { s: Saneante; novo: boolean }) {
  const titulo = "Produto de limpeza (saneante)";
  if (novo)
    return (
      <Secao titulo={titulo}>
        <p className="texto-suave">Salve o produto primeiro; depois marque aqui se ele é produto de limpeza.</p>
      </Secao>
    );
  if (s.erro)
    return (
      <Secao titulo={titulo}>
        <p className="aviso aviso-erro">{s.erro}</p>
      </Secao>
    );
  if (!s.lido)
    return (
      <Secao titulo={titulo}>
        <p className="texto-suave" role="status">
          Lendo…
        </p>
      </Secao>
    );
  const { rasc } = s;
  const catalogo = s.lido.componentes;
  const restritos = Pgr.restritosDaComposicao(rasc.componentes, catalogo);
  const falta = Pgr.pendenciasDoSaneante(rasc);
  const alternar = (id: string, marcado: boolean) =>
    s.mudar({ componentes: marcado ? [...rasc.componentes, id] : rasc.componentes.filter((c) => c !== id) });
  return (
    <Secao titulo={titulo} sub="Componentes, regularização na Anvisa e FDS">
      <Interruptor
        rotulo="É produto de limpeza (saneante)?"
        ligado={rasc.saneante}
        aoMudar={(v) => s.mudar({ saneante: v })}
      />
      {rasc.saneante ? (
        <>
          <Campo rotulo="Nº de regularização na Anvisa">
            {(p) => (
              <input
                {...p}
                maxLength={40}
                value={rasc.registroAnvisa}
                onChange={(e) => s.mudar({ registroAnvisa: e.target.value })}
              />
            )}
          </Campo>
          <Campo
            rotulo="FDS (Ficha com Dados de Segurança)"
            dica="Onde está a FDS (pasta, link ou revisão). O arquivo virá depois."
          >
            {(p) => (
              <input
                {...p}
                maxLength={500}
                value={rasc.fdsReferencia}
                onChange={(e) => s.mudar({ fdsReferencia: e.target.value })}
              />
            )}
          </Campo>
          <fieldset className="campo">
            <legend className="rotulo">Componentes</legend>
            {catalogo.length ? (
              catalogo.map((c) => (
                <label key={c.id} className="marcar">
                  <input
                    type="checkbox"
                    checked={rasc.componentes.includes(c.id)}
                    onChange={(e) => alternar(c.id, e.target.checked)}
                  />
                  {c.nome + (c.restrito && c.ativo ? " (restrito no PGR)" : "") + (c.ativo ? "" : " (inativo)")}
                </label>
              ))
            ) : (
              <p className="texto-suave">Nenhum componente cadastrado. O DP cadastra em DES - PGR / Riscos.</p>
            )}
          </fieldset>
          {restritos.length ? (
            <p className="aviso aviso-alerta" role="status">
              {Pgr.textoDoAlerta("Este produto", { componentes: restritos })} A compra não é bloqueada: o MER - Pedido
              de Compra avisa.
            </p>
          ) : null}
          {falta.length ? <p className="texto-suave">{"Pendente: " + falta.join(", ") + "."}</p> : null}
        </>
      ) : null}
    </Secao>
  );
}
