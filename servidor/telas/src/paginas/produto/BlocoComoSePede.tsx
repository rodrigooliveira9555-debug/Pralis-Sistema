import { type ComoSePede, type FichaResposta, type OpcoesFicha, type ProdutoResposta } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { Janela } from "../../componentes/Arvore";
import { escreverNumero } from "../../componentes/Campos";
import { ProdutoForm } from "./ProdutoForm";
import { Secao } from "./Partes";

// Demanda de 21/12/2026, entrega 2 (Rodrigo, G2 5:00–12:58): o Como se pede aparece onde a ficha é montada (Ficha do Produto e Ficha
// Técnica), com as mesmas linhas, e o Editar abre o próprio cadastro do produto numa janela, só na etapa Como se pede. Ao salvar, a janela
// fecha e o bloco se atualiza: a pessoa continua onde estava (antes, o Editar levava para o cadastro e ela "nem se situa onde está").

type Dados = { ficha: FichaResposta; produto: ProdutoResposta; op: OpcoesFicha | null; setor: string };
const num = (v: unknown) => escreverNumero(Number(v));
const MODELO = {
  estoque: "Pede ao estoque",
  direto: "Pede direto à produção",
  estoque_horario: "Estoque por horário",
} as const;
const MODO = { automatico: "automático", semiautomatico: "semiautomático", manual: "manual" } as const;
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

export function BlocoComoSePede(props: {
  produtoId: string;
  titulo: string;
  sub?: string;
  /** O que a tela que abre já carregou (a ficha e o produto): o bloco não busca de novo (menos consultas ao abrir). */
  inicial?: { ficha: FichaResposta; produto: ProdutoResposta } | null;
  /** Depois de salvar na janela, o Como se pede novo (a tela que abriu atualiza o que depende dele: a situação, as etapas…). */
  aoMudar?: (c: ComoSePede | null) => void;
}) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [aberta, setAberta] = useState(false);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    const id = encodeURIComponent(props.produtoId);
    // Na primeira carga, a ficha e o produto vêm da tela (se ela tiver); depois de salvar, relê os dois.
    const inicial = versao === 0 ? props.inicial : null;
    Promise.all([
      inicial ? inicial.ficha : chamarApi<FichaResposta>(`/fichas/item/${id}`),
      inicial ? inicial.produto : chamarApi<ProdutoResposta>(`/produtos/item/${id}`),
      chamarApi<OpcoesFicha>("/fichas/opcoes").catch(() => null),
      chamarApi<{ documentos: { chave: string; valor: string }[] }>("/documentos?chaves=cicluz-location-tree-v1").catch(
        () => ({ documentos: [] }),
      ),
    ])
      .then(([ficha, produto, op, docs]) => {
        if (!ativo) return;
        const setor = produto.setorResponsavelId ? nomeDoNo(docs.documentos[0]?.valor, produto.setorResponsavelId) : "";
        setDados({ ficha, produto, op, setor });
        if (versao > 0) props.aoMudar?.(ficha.comoSePede);
      })
      .catch((e: unknown) => ativo && setErro(e instanceof Error ? e.message : "Erro ao carregar o Como se pede."));
    return () => {
      ativo = false;
    };
    // aoMudar só depois de salvar (versao > 0); trocar a função não recarrega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.produtoId, versao]);

  const c = dados?.ficha.comoSePede ?? null;
  return (
    <Secao titulo={props.titulo} {...(props.sub ? { sub: props.sub } : {})}>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : !dados ? (
        <p className="texto-suave" role="status">
          Carregando o Como se pede…
        </p>
      ) : !c ? (
        <p className="aviso" role="note">
          Falta o Como se pede: sem ele o produto não pode ser pedido à produção.
        </p>
      ) : (
        <Resumo c={c} dados={dados} />
      )}
      <div className="botoes">
        <button type="button" className="botao" disabled={!dados} onClick={() => setAberta(true)}>
          {c ? "Editar o Como se pede" : "Preencher o Como se pede"}
        </button>
      </div>
      {aberta ? (
        <Janela titulo="Como se pede" aberta={aberta} aoFechar={() => setAberta(false)}>
          <ProdutoForm
            produtoId={props.produtoId}
            naJanela={{
              aoFechar: () => setAberta(false),
              aoSalvar: () => {
                setAberta(false);
                setVersao((v) => v + 1);
              },
            }}
          />
        </Janela>
      ) : null}
    </Secao>
  );
}

function Resumo({ c, dados }: { c: ComoSePede; dados: Dados }) {
  const { produto: p, op, setor } = dados;
  const d = p.dados;
  const eq = op?.equipamentos.find((e) => e.id === c.equipamentoId);
  // Os processos do produto (vários; Zé, 11/12/2026), na ordem da produção.
  const processo = (c.processoIds?.length ? c.processoIds : c.processoId ? [c.processoId] : [])
    .map((x) => op?.tiposProcesso.find((t) => t.id === x)?.nome ?? "")
    .filter(Boolean)
    .join(" → ");
  const base = c.baseProdutoId ? op?.bases.find((b) => b.id === c.baseProdutoId) : undefined;
  const utensilio = (id: string) =>
    eq?.utensilios.find((u) => u.id === id)?.nome ?? "utensílio que saiu do equipamento";
  return (
    <dl className="revisao">
      <Linha
        rotulo="Como fica pronto"
        valor={[processo, c.montagem ? "Só montagem" : eq?.nome].filter(Boolean).join(" · ")}
      />
      {c.montagem ? (
        <Linha
          rotulo="A base"
          valor={c.baseDoEstoque ? "Vem do estoque (pedido de 1 em 1)" : `Feita na hora: ${base?.nome ?? "base"}`}
        />
      ) : null}
      {c.utensilios.length ? (
        <Linha
          rotulo="Utensílios"
          valor={c.utensilios.map((u) => `${utensilio(u.utensilioId)}: ${num(u.quantidade)} ${u.unidade}`).join(" · ")}
        />
      ) : null}
      {c.capacidadeHora != null ? (
        <Linha rotulo="Capacidade por hora" valor={`${num(c.capacidadeHora)} ${c.unidade}`} />
      ) : null}
      <Linha
        rotulo="Pedido mínimo"
        valor={
          c.minimo != null ? `${num(c.minimo)} ${c.unidade}${c.multiplo ? ", em múltiplos" : ""}` : "Herda da base"
        }
      />
      <Linha rotulo="Pedido máximo" valor={c.maximo != null ? `${num(c.maximo)} ${c.unidade}` : "Sem máximo"} />
      {p.papelProducao === "final" ? (
        <>
          <Linha rotulo="Setor responsável" valor={setor || "Sem setor"} />
          <Linha
            rotulo="Modelo de pedido"
            valor={c.modelo ? MODELO[c.modelo] + (c.modoEstoque ? ` (${MODO[c.modoEstoque]})` : "") : ""}
          />
          {c.modelo === "estoque" ? (
            <Linha
              rotulo="Estoque mínimo e máximo"
              valor={[d["estoqueMin"], d["estoqueMax"]].map((v) => (v == null || v === "" ? "—" : num(v))).join(" a ")}
            />
          ) : null}
          {c.modelo === "estoque" ? (
            // P-92: o 2º bloco, como a loja pede ao estoque.
            <Linha
              rotulo="A loja pede ao estoque"
              valor={
                `de ${num(c.pedidoLoja ?? 1)} em ${num(c.pedidoLoja ?? 1)}` +
                (c.diasLoja?.length ? ` · ${c.diasLoja.map((x) => DIAS[x]).join(", ")}` : "") +
                (c.horarioLoja ? ` às ${c.horarioLoja}` : "")
              }
            />
          ) : null}
          {c.modelo === "estoque_horario" ? (
            <Linha rotulo="Estoques de horário" valor={String(c.estoquesHorario.length)} />
          ) : null}
        </>
      ) : (
        // D1 (11/12/2026): a base trabalha com estoque ou é produzida direto.
        <Linha
          rotulo="Estoque da base"
          valor={
            c.modelo === "estoque"
              ? "Trabalha com estoque: a produção repõe quando baixa do mínimo (ou pela cascata, se tiver)"
              : c.modelo === "direto"
                ? "Produzida direto: sai junto do pedido dos produtos que a usam"
                : "Ainda sem resposta: vale como antes"
          }
        />
      )}
    </dl>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt>{rotulo}</dt>
      <dd>{valor || "—"}</dd>
    </div>
  );
}

/** O nome do setor na árvore de áreas e setores (cicluz-location-tree-v1). */
function nomeDoNo(valor: string | undefined, id: string): string {
  type No = { id?: unknown; name?: unknown; children?: unknown };
  try {
    const raiz = valor ? (JSON.parse(valor) as unknown) : null;
    const pilha: No[] = [
      ...(Array.isArray(raiz) ? raiz : (((raiz as { tree?: unknown } | null)?.tree as No[] | undefined) ?? [])),
    ];
    while (pilha.length) {
      const n = pilha.pop()!;
      if (n.id === id) return String(n.name ?? "");
      if (Array.isArray(n.children)) pilha.push(...(n.children as No[]));
    }
  } catch {
    // árvore ilegível: sem o nome
  }
  return "";
}
