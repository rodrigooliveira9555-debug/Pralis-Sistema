import { useCallback, useEffect, useState } from "react";
import { ProdutoRegras, type Ingrediente, type IngredientesResposta } from "@cicluz/shared";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo } from "../../componentes/Campos";
import { Linha, Secao, Select } from "./Partes";
import { compraDe, gramasDoConteudo, type Rascunho } from "./modelo";

// P-92 (chamada com o Rodrigo, 11/12/2026): o produto comprado que é Transformação / ingrediente diz, no próprio cadastro, qual é o
// ingrediente da ficha técnica (o nome comum, ligado à Tabela TACO), quanto pesa cada unidade (ovo = 50 g) e, em KG ou LT, o peso drenado.
// A ligação produto → ingrediente é a mesma do MER - Ingredientes (tabela producao_ingrediente_produtos): grava depois do produto, pela
// rota do ingrediente, como o saneante. Um dado só, visto das duas telas.

const TELA_INGREDIENTES = "/novo/ingredientes";

export type IngredienteDoProduto = ReturnType<typeof useIngrediente>;

export function useIngrediente(produtoId: string | null) {
  const [lido, setLido] = useState<IngredientesResposta | null>(null);
  const [escolhido, setEscolhido] = useState<string>("");
  const [erro, setErro] = useState("");
  const atualDe = (d: IngredientesResposta | null, id: string | null) =>
    id ? (d?.ingredientes.find((i) => i.produtoIds.includes(id))?.id ?? "") : "";

  useEffect(() => {
    let vivo = true;
    chamarApi<IngredientesResposta>("/producao/ingredientes")
      .then((d) => {
        if (!vivo) return;
        setLido(d);
        setEscolhido(atualDe(d, produtoId));
        setErro("");
      })
      .catch((e: unknown) => vivo && setErro(e instanceof Error ? e.message : "Não foi possível ler os ingredientes."));
    return () => {
      vivo = false;
    };
  }, [produtoId]);

  const atual = atualDe(lido, produtoId);
  const mudou = Boolean(lido) && escolhido !== atual;

  /** Grava depois do produto: tira do ingrediente de antes e põe no escolhido. Devolve o aviso para a tela (vazio se deu certo). */
  const gravar = useCallback(
    async (id: string): Promise<string> => {
      if (!lido) return "";
      const antes = lido.ingredientes.find((i) => i.produtoIds.includes(id));
      if ((antes?.id ?? "") === escolhido) return "";
      const corpo = (i: Ingrediente, produtoIds: string[]) => ({
        nome: i.nome,
        tacoCodigo: i.tacoCodigo,
        ativo: i.ativo,
        produtoIds,
        produtoPrincipalId:
          i.produtoPrincipalId && produtoIds.includes(i.produtoPrincipalId)
            ? i.produtoPrincipalId
            : (produtoIds[0] ?? null),
        versao: i.versao,
      });
      try {
        if (antes)
          await chamarApi(`/producao/ingredientes/${encodeURIComponent(antes.id)}`, {
            metodo: "PUT",
            corpo: corpo(
              antes,
              antes.produtoIds.filter((x) => x !== id),
            ),
          });
        const novo = lido.ingredientes.find((i) => i.id === escolhido);
        if (novo)
          await chamarApi(`/producao/ingredientes/${encodeURIComponent(novo.id)}`, {
            metodo: "PUT",
            corpo: corpo(novo, [...novo.produtoIds.filter((x) => x !== id), id]),
          });
        const d = await chamarApi<IngredientesResposta>("/producao/ingredientes");
        setLido(d);
        setEscolhido(atualDe(d, id));
        return "";
      } catch (e) {
        const d = await chamarApi<IngredientesResposta>("/producao/ingredientes").catch(() => null);
        if (d) setLido(d);
        if (e instanceof ErroApi && e.status === 409)
          return "O produto foi salvo, mas o ingrediente foi alterado por outra pessoa antes. Escolha de novo e salve.";
        return (
          "O produto foi salvo, mas o ingrediente não: " +
          (e instanceof ErroApi || e instanceof Error ? e.message : "tente de novo.")
        );
      }
    },
    [lido, escolhido],
  );

  return { lido, escolhido, erro, mudou, gravar, escolher: setEscolhido };
}

export function BlocoIngrediente({
  s,
  rasc,
  setR,
  aviso,
}: {
  s: IngredienteDoProduto;
  rasc: Rascunho;
  setR: (r: Rascunho) => void;
  aviso: (campo: string) => string | undefined;
}) {
  const estoque = rasc.unidadeEstoque || ProdutoRegras.unidadeDeEstoqueDaCompra(compraDe(rasc).niveis);
  // P-96: o drenado vale para o conteúdo em peso ou volume (lata de 200 G), guardado em KG, LT ou por unidade; o peso da unidade, para
  // o que é contado sem peso no conteúdo (ovo).
  const conteudoG = gramasDoConteudo(rasc);
  const conteudoUn = ProdutoRegras.camposAntigosDaCompra(
    compraDe(rasc),
    rasc.unidadeEstoque || undefined,
  ).unidadeIndividual;
  const drenadoEm = estoque === "LT" || /^(ML|LT)$/i.test(String(conteudoUn ?? "")) ? "ML" : "G";
  const ativos = (s.lido?.ingredientes ?? []).filter((i) => i.ativo || i.id === s.escolhido);
  return (
    <Secao titulo="Ingrediente da ficha técnica" sub="O nome comum, ligado à Tabela TACO">
      {s.erro ? (
        <p className="aviso aviso-erro">{s.erro}</p>
      ) : !s.lido ? (
        <p className="texto-suave" role="status">
          Lendo os ingredientes…
        </p>
      ) : (
        <Campo
          rotulo="Qual é o ingrediente? (nome comum)"
          dica={
            s.lido.podeEditar
              ? "Ex.: o produto CX DE OVOS YANA é o ingrediente Ovo. Não achou? Cadastre em MER - Ingredientes (com o código da TACO) e volte."
              : "Só quem edita o MER - Ingredientes muda esta ligação."
          }
        >
          {(p) => (
            <Select
              id={p.id}
              valor={s.escolhido}
              vazio="Sem ingrediente ligado"
              desabilitado={!s.lido?.podeEditar}
              opcoes={ativos
                .map(
                  (i) =>
                    [i.id, i.nome + (i.tacoCodigo ? ` (TACO ${i.tacoCodigo})` : " (sem TACO)")] as [string, string],
                )
                .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))}
              aoMudar={s.escolher}
            />
          )}
        </Campo>
      )}
      {s.lido ? (
        <a className="link" href={TELA_INGREDIENTES}>
          Abrir MER - Ingredientes
        </a>
      ) : null}
      <Linha>
        {(estoque === "UN" || !estoque) && conteudoG == null ? (
          <Campo
            rotulo="Quanto pesa cada unidade? (g)"
            dica="Ex.: o ovo tem 50 g. Entra no peso e na tabela nutricional da ficha técnica."
            aviso={aviso("pesoUnidade")}
          >
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                value={rasc.pesoUnidade}
                onChange={(e) => setR({ ...rasc, pesoUnidade: e.target.value.replace(/[^\d,]/g, "") })}
              />
            )}
          </Campo>
        ) : null}
        {conteudoG != null || estoque === "KG" || estoque === "LT" ? (
          <Campo
            rotulo={`Peso drenado de cada embalagem (${drenadoEm})`}
            dica="O que se aproveita, sem a embalagem e sem o líquido (lata de milho, ervilha, tomate seco). Vazio se não tem líquido."
            aviso={aviso("pesoDrenado")}
          >
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                value={rasc.pesoDrenado}
                onChange={(e) => setR({ ...rasc, pesoDrenado: e.target.value.replace(/[^\d,]/g, "") })}
              />
            )}
          </Campo>
        ) : null}
        {drenadoEm === "ML" ? (
          // P-96: o que vai em litro na ficha precisa do peso para a tabela nutricional.
          <Campo
            rotulo="Densidade (g por ml)"
            dica="Para a tabela nutricional pesar o que vai em litro. Óleo 0,92; leite 1,03; mel 1,4. Vazio = 1 (como a água)."
            aviso={aviso("densidade")}
          >
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                placeholder="1"
                value={rasc.densidade}
                onChange={(e) => setR({ ...rasc, densidade: e.target.value.replace(/[^\d,]/g, "") })}
              />
            )}
          </Campo>
        ) : null}
      </Linha>
    </Secao>
  );
}
