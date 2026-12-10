import { ProdutoRegras } from "@cicluz/shared";
import { Fragment } from "react";
import { Campo, EscolhaUnica } from "../../componentes/Campos";
import { Secao, Select } from "./Partes";
import { compraDe, type NivelForm, type Rascunho } from "./modelo";

// "Como se compra" encadeado (pedido do Zé, 09/12/2026): um select só ("UN - UNIDADE" … "UN/PLT - PALETE") e, a cada nível, "dentro
// dele tem?" até chegar em quilo ou litro (com "exatos ou aproximados") ou numa unidade sem nada dentro. Cada nível é uma forma
// possível de comprar: as marcadas viram as referências de compra, e uma é a principal. As regras são as de
// servidor/shared/src/produto/compra.ts (as mesmas do servidor e do site).

const FIM = ProdutoRegras.MEDIDAS_FIM as readonly string[];
const nomeDa = (u: string) => ProdutoRegras.UNIDADES_COMPRA.find(([x]) => x === u)?.[1] ?? `${u} (cadastro anterior)`;

/** A frase do resumo: as referências marcadas, uma por linha (a principal primeiro). */
export function legendaCompra(r: Rascunho): string {
  const refs = ProdutoRegras.referenciasDaCompra(compraDe(r), r.nome, r.unidadeEstoque || undefined);
  return refs
    .sort((a, b) => Number(b.principal) - Number(a.principal))
    .map((x) => x.texto)
    .join(" · ");
}

export function ComoSeCompra({
  rasc,
  setR,
  aviso,
}: {
  rasc: Rascunho;
  setR: (r: Rascunho) => void;
  aviso: (campo: string) => string | undefined;
}) {
  const niveis = rasc.compraNiveis;
  const nome = rasc.nome.trim().toLocaleUpperCase("pt-BR") || "PRODUTO";
  const compra = compraDe(rasc);
  const completa = ProdutoRegras.compraCompleta(compra.niveis);
  const estoque = rasc.unidadeEstoque || ProdutoRegras.unidadeDeEstoqueDaCompra(compra.niveis);

  /** Troca os níveis a partir de `i` (o que vinha depois sai) e tira as referências que deixaram de existir. */
  function trocarNiveis(novos: NivelForm[]) {
    const ficam = rasc.compraRefs.filter((u) => novos.some((x) => x.unidade === u));
    setR({
      ...rasc,
      compraNiveis: novos,
      compraRefs: ficam,
      compraPrincipal: ficam.includes(rasc.compraPrincipal) ? rasc.compraPrincipal : (ficam[0] ?? ""),
      aproximado: FIM.includes(novos.at(-1)?.unidade ?? "") ? rasc.aproximado : false,
    });
  }
  function marcar(u: string, sim: boolean) {
    const refs = sim ? [...rasc.compraRefs, u] : rasc.compraRefs.filter((x) => x !== u);
    const principal = refs.includes(rasc.compraPrincipal) ? rasc.compraPrincipal : (refs[0] ?? "");
    setR({ ...rasc, compraRefs: refs, compraPrincipal: principal });
  }

  const opcoesTopo = ProdutoRegras.UNIDADES_COMPRA.map(([u, t]) => [u, t] as [string, string]);
  const primeira = niveis[0]?.unidade ?? "";
  if (primeira && !opcoesTopo.some(([u]) => u === primeira)) opcoesTopo.push([primeira, nomeDa(primeira)]);
  const possiveis = completa ? ProdutoRegras.niveisDeReferencia(compra.niveis) : [];

  return (
    <Secao titulo="Como se compra" sub="Responda em ordem: o sistema monta as referências de compra no fim">
      <Campo rotulo="Como este produto é comprado?" aviso={niveis.length ? undefined : aviso("compra")}>
        {(p) => (
          <Select
            id={p.id}
            valor={primeira}
            vazio="Selecione"
            opcoes={opcoesTopo}
            // A forma escolhida aqui já vem marcada como referência (e principal); a pessoa desmarca se não compra assim.
            aoMudar={(v) =>
              setR({
                ...rasc,
                compraNiveis: v ? [{ unidade: v, quantidade: "" }] : [],
                compraRefs: v ? [v] : [],
                compraPrincipal: v,
                aproximado: false,
              })
            }
          />
        )}
      </Campo>
      {niveis.map((n, i) => {
        const dentro = ProdutoRegras.opcoesDentro(
          n.unidade,
          niveis.slice(0, i + 1).map((x) => x.unidade),
        );
        if (!dentro.length) return null;
        const prox = niveis[i + 1];
        const soUnidade = n.unidade === "UN";
        return (
          <Fragment key={i}>
            <Campo rotulo={`Dentro da ${n.unidade} de ${nome} tem?`}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={prox?.unidade ?? ""}
                  vazio={soUnidade ? "Nada (só a unidade)" : "Selecione"}
                  opcoes={dentro.map((u) => [u, nomeDa(u)] as [string, string])}
                  aoMudar={(v) =>
                    trocarNiveis([...niveis.slice(0, i + 1), ...(v ? [{ unidade: v, quantidade: "" }] : [])])
                  }
                />
              )}
            </Campo>
            {prox ? (
              <Campo
                rotulo={`Quantos ${prox.unidade} em 1 ${n.unidade}?`}
                dica={FIM.includes(prox.unidade) ? "Aceita decimal: 500 g = 0,500 KG." : undefined}
              >
                {(p) => (
                  <input
                    {...p}
                    inputMode={FIM.includes(prox.unidade) ? "decimal" : "numeric"}
                    placeholder={FIM.includes(prox.unidade) ? "Ex.: 0,400" : "Ex.: 36"}
                    value={prox.quantidade}
                    onChange={(e) =>
                      trocarNiveis(
                        niveis.map((x, k) =>
                          k === i + 1
                            ? {
                                ...x,
                                quantidade: FIM.includes(x.unidade)
                                  ? e.target.value.replace(/[^\d,]/g, "")
                                  : e.target.value.replace(/\D/g, ""),
                              }
                            : x,
                        ),
                      )
                    }
                  />
                )}
              </Campo>
            ) : null}
            {prox && FIM.includes(prox.unidade) && i + 1 === niveis.length - 1 ? (
              <EscolhaUnica
                rotulo={`Os ${prox.unidade} são exatos ou aproximados?`}
                valor={rasc.aproximado ? "aprox" : "exato"}
                aoEscolher={(v) => setR({ ...rasc, aproximado: v === "aprox" })}
                opcoes={[
                  { valor: "exato", titulo: "Exatos" },
                  {
                    valor: "aprox",
                    titulo: "Aproximados",
                    detalhe: "Peso variável: o peso real entra na conferência do recebimento",
                  },
                ]}
              />
            ) : null}
          </Fragment>
        );
      })}
      {possiveis.length ? (
        <div className="campo" role="group" aria-label="Referências de compra">
          <span className="rotulo">Compra-se (marque as formas que a loja compra):</span>
          {possiveis.map((i) => {
            const u = compra.niveis[i]!.unidade;
            const marcada = rasc.compraRefs.includes(u);
            const fator = ProdutoRegras.fatorDoNivel(compra.niveis, i, estoque);
            return (
              <div key={u} className="referencia-compra">
                <label className="marcar">
                  <input type="checkbox" checked={marcada} onChange={(e) => marcar(u, e.target.checked)} />
                  <span>
                    {ProdutoRegras.textoReferencia(compra.niveis, i, rasc.nome, rasc.aproximado)}
                    {fator != null && estoque ? (
                      <small>
                        {" "}
                        · 1 {u} = {fator.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} {estoque} no estoque
                      </small>
                    ) : null}
                  </span>
                </label>
                {marcada ? (
                  <label className="marcar">
                    <input
                      type="radio"
                      name="referencia-principal"
                      checked={rasc.compraPrincipal === u}
                      onChange={() => setR({ ...rasc, compraPrincipal: u })}
                    />
                    <span>Principal (o custo da embalagem de compra é desta)</span>
                  </label>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {aviso("compra") && niveis.length ? (
        <p className="aviso aviso-erro" role="alert">
          {aviso("compra")}
        </p>
      ) : rasc.liberadoCompra && !completa ? (
        <p className="texto-suave">
          Responda as perguntas acima: sem isso o produto liberado fica pendente em &quot;como se compra&quot;.
        </p>
      ) : null}
    </Secao>
  );
}
