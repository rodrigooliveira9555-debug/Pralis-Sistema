import {
  FichaTecnica as FT,
  type BemResposta,
  type ComponenteFicha,
  type EtapaFicha,
  type FichaResposta,
  type FichasTecnicasResposta,
  type ItemEstrutura,
  type LocaisProducaoResposta,
  type ProdutoResposta,
  type ResumoPatrimonio,
  QuemExecuta,
  serveDeBase,
  Taco,
} from "@cicluz/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icone } from "../componentes/Icone";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica, EscolhaVarias, Interruptor, escreverNumero, lerNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { irPara } from "../navegacao";
import { Secao, Select } from "./produto/Partes";

// Ficha Técnica (Bloco C do plano docs/ficha-produto/estrutura-e-processos.md, C2, 11/12/2026; tabelas da 0072). Mora na Ficha do Produto:
// /novo/fichas/<produto>/tecnica/<ficha | nova>. Ordem do PDF (seção 3): o produto (do cadastro, só leitura) → a estrutura (o que o produto
// é feito de) → as etapas (o que se faz com ele, com o bloco da seção 5) → o rendimento, só no final → o resumo. A pergunta do estoque da
// base e o estoque em cascata são do Bloco D; o custo e o preço, da parte C3. As regras são as do shared (FichaTecnica), as mesmas do
// servidor, que confere de novo ao salvar.

type Dados = {
  r: FichasTecnicasResposta;
  produto: ProdutoResposta;
  produtos: ProdutoResposta[];
  bens: BemResposta[];
  processos: ResumoPatrimonio["tiposProcesso"];
  locais: LocaisProducaoResposta["locais"];
  /** O Como se pede do produto (o modelo de pedido e, na base, se trabalha com estoque: D1). null = ainda não tem. */
  comoSePede: FichaResposta["comoSePede"] | null;
};
type Rascunho = FT.FichaTecnicaEntrada & { id: string | null; versao: number };
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };

const PRODUTO_MONTADO = "__montado";
const mensagemDe = (e: unknown) =>
  e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.";
let contador = 0;
const novoId = (prefixo: string) => `${prefixo}-novo-${Date.now().toString(36)}-${(contador++).toString(36)}`;
const minutos = (m: number) => `${escreverNumero(Math.round(m * 10) / 10)} min`;

/** Campo de número que aceita vírgula e guarda o texto enquanto a pessoa digita (vazio = null). */
function CampoNumero(props: {
  rotulo: string;
  valor: number | null;
  aoMudar: (v: number | null) => void;
  dica?: string;
  desabilitado?: boolean;
}) {
  const [texto, setTexto] = useState(escreverNumero(props.valor));
  useEffect(() => {
    if (lerNumero(texto) !== props.valor) setTexto(escreverNumero(props.valor));
    // Só quando o valor muda por fora (ex.: preenchido pelo ciclo do equipamento).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.valor]);
  return (
    <Campo rotulo={props.rotulo} dica={props.dica}>
      {(p) => (
        <input
          {...p}
          inputMode="decimal"
          autoComplete="off"
          value={texto}
          disabled={props.desabilitado}
          onChange={(e) => {
            setTexto(e.target.value);
            props.aoMudar(lerNumero(e.target.value));
          }}
        />
      )}
    </Campo>
  );
}

export function FichaTecnicaForm({ produtoId, fichaId }: { produtoId: string; fichaId: string | null }) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [f, setF] = useState<Rascunho | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let ativo = true;
    Promise.all([
      chamarApi<FichasTecnicasResposta>("/producao/fichas-tecnicas"),
      chamarApi<{ produtos: ProdutoResposta[] }>("/produtos/resumo"),
      chamarApi<ResumoPatrimonio>("/patrimonio/resumo"),
      chamarApi<LocaisProducaoResposta>("/producao/locais").catch(
        () => ({ locais: [] }) as unknown as LocaisProducaoResposta,
      ),
      // O Como se pede do produto: os processos (vários; a ficha nova começa com uma etapa para cada um) e o estoque (passo 2, D1).
      chamarApi<FichaResposta>(`/fichas/item/${encodeURIComponent(produtoId)}`).catch(() => null),
    ])
      .then(([r, p, pat, loc, fp]) => {
        if (!ativo) return;
        const produto = p.produtos.find((x) => x.id === produtoId);
        if (!produto) throw new Error("Produto não encontrado.");
        const existente = fichaId ? r.fichas.find((x) => x.id === fichaId) : null;
        if (fichaId && !existente) throw new Error("Ficha técnica não encontrada.");
        setF(
          existente
            ? { ...existente }
            : vazia(
                produtoId,
                !r.fichas.some((x) => x.produtoId === produtoId && x.ativa),
                fp?.comoSePede?.processoIds ?? [],
              ),
        );
        setCarga({
          situacao: "pronta",
          d: {
            r,
            produto,
            produtos: p.produtos,
            bens: pat.bens,
            processos: pat.tiposProcesso,
            locais: loc.locais,
            comoSePede: fp?.comoSePede ?? null,
          },
        });
      })
      .catch((e: unknown) => ativo && setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
    return () => {
      ativo = false;
    };
  }, [produtoId, fichaId]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const produtoDaFicha = useMemo(() => {
    const m = new Map((d?.produtos ?? []).map((p) => [p.id, p]));
    return (id: string): (FT.ProdutoDaFicha & FT.ProdutoParaConverter) | null => {
      const p = m.get(id);
      if (!p) return null;
      const dd = p.dados ?? {};
      const tr = dd["transformacao"] as { quantidade?: unknown; unidade?: unknown } | null | undefined;
      return {
        transformacao:
          tr && Number(tr.quantidade) > 0
            ? { quantidade: Number(tr.quantidade), unidade: String(tr.unidade ?? "") }
            : null,
        id: p.id,
        nome: p.descricao || p.nome,
        base: serveDeBase(p),
        unidade: typeof dd["unidade"] === "string" ? dd["unidade"] : null,
        quantidadeIndividual: Number(dd["quantidadeIndividual"]) > 0 ? Number(dd["quantidadeIndividual"]) : null,
        unidadeIndividual: typeof dd["unidadeIndividual"] === "string" ? dd["unidadeIndividual"] : null,
        pesoUnidadeG: Number(dd["pesoUnidadeG"]) > 0 ? Number(dd["pesoUnidadeG"]) : null,
        densidade: Number(dd["densidade"]) > 0 ? Number(dd["densidade"]) : null,
      };
    };
  }, [d]);

  // P-97, entrega 1: a linha com nome comum aparece pelo nome dele (o da TACO); a do produto base, pelo produto.
  const nomeDaLinha = useMemo(() => {
    const nomes = new Map((d?.r.ingredientes ?? []).map((i) => [i.id, i.nome]));
    return (x: ItemEstrutura) =>
      (x.ingredienteId ? nomes.get(x.ingredienteId) : null) ?? produtoDaFicha(x.produtoId)?.nome ?? "item";
  }, [d, produtoDaFicha]);

  // P-97, entrega 5: as contas da ficha salva (o resumo no alto e o custo de cada etapa e de cada ingrediente).
  const [contas, setContas] = useState<FT.ContasDaFicha | null>(null);
  const [erroContas, setErroContas] = useState<string | null>(null);
  const idSalvo = f?.id ?? null;
  const versaoSalva = f?.versao ?? 0;
  useEffect(() => {
    if (!idSalvo) return;
    let ativo = true;
    chamarApi<FT.ContasDaFicha>(`/producao/fichas-tecnicas/${encodeURIComponent(idSalvo)}/contas`)
      .then((r) => ativo && setContas(r))
      .catch((e: unknown) => ativo && setErroContas(mensagemDe(e)));
    return () => {
      ativo = false;
    };
  }, [idSalvo, versaoSalva]);

  const voltar = () => irPara("fichas/" + encodeURIComponent(produtoId));
  const titulo = fichaId ? "Ficha técnica" : "Nova ficha técnica";
  if (!d || !f) {
    return (
      <Tela
        padrao
        origem="mercadorias"
        titulo={titulo}
        voltarPara={{ rota: "fichas/" + encodeURIComponent(produtoId), rotulo: "a Ficha do Produto" }}
      >
        {carga.situacao === "erro" ? (
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
        ) : (
          <p className="texto-suave" role="status">
            Carregando…
          </p>
        )}
      </Tela>
    );
  }

  // As automáticas aparecem enquanto a pessoa monta a estrutura (o servidor faz o mesmo ao salvar).
  const etapas = FT.sincronizarAutomaticas(f.etapas, f.estrutura, produtoDaFicha, (tipo) => "auto-" + tipo);
  const mudar = (parte: Partial<Rascunho>) => setF((x) => (x ? { ...x, ...parte } : x));
  const mudarEtapas = (lista: EtapaFicha[]) => mudar({ etapas: lista });
  const podeEditar = d.r.podeEditar;
  const nomeProduto = d.produto.descricao || d.produto.nome;
  const componentes = d.r.componentes;
  const bruto = FT.pesoBruto(f.estrutura, produtoDaFicha);
  const perda = FT.perdaDeCoccao(bruto.kg, f.pesoFinalKg);

  async function salvar() {
    if (!f) return;
    setOcupado(true);
    setAviso(null);
    const corpo: FT.FichaTecnicaEntrada = {
      produtoId: f.produtoId,
      nome: f.nome,
      padrao: f.padrao,
      ativa: f.ativa,
      rende: f.rende,
      producaoDe: f.producaoDe,
      producaoAte: f.producaoAte,
      pesoFinalKg: f.pesoFinalKg,
      pesoUnitarioG: f.pesoUnitarioG,
      porcaoG: f.porcaoG,
      estrutura: f.estrutura,
      // Os bens marcados no 5S que saíram das etapas não vão (o servidor recusaria).
      etapas: etapas.map((x) => {
        const daFicha = new Set(etapas.flatMap((y) => y.bens.map((b) => b.bemId)));
        return { ...x, apoio: x.apoio.map((a) => ({ ...a, bemIds: a.bemIds.filter((id) => daFicha.has(id)) })) };
      }),
    };
    try {
      if (f.id)
        await chamarApi(`/producao/fichas-tecnicas/${encodeURIComponent(f.id)}`, {
          metodo: "PUT",
          corpo: { ...corpo, versao: f.versao },
        });
      else await chamarApi("/producao/fichas-tecnicas", { metodo: "POST", corpo });
      voltar();
    } catch (e) {
      setAviso(mensagemDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela
      padrao
      origem="mercadorias"
      titulo={titulo}
      subtitulo={nomeProduto}
      voltarPara={{ rota: "fichas/" + encodeURIComponent(produtoId), rotulo: "a Ficha do Produto" }}
    >
      {!podeEditar ? (
        <p className="aviso" role="note">
          Você pode ver, mas não mudar a ficha técnica.
        </p>
      ) : null}

      <ResumoDaFicha
        salva={Boolean(f.id)}
        contas={contas}
        erro={erroContas}
        etapas={etapas}
        nomeDaEtapa={(e) =>
          e.automatica === "pre_pesagem"
            ? "Pré-pesagem"
            : e.automatica === "separar_bases"
              ? "Separar as bases"
              : (d.processos.find((p) => p.id === e.processoId)?.nome ?? e.processoAntigo ?? "Etapa")
        }
        ingredientes={f.estrutura.length}
      />

      <Secao
        titulo="1. Produto"
        sub="Nome, como se pede e modelo de pedido vêm do cadastro do produto (a ficha não repete)."
      >
        <dl className="revisao">
          <div>
            <dt>Produto</dt>
            <dd>{nomeProduto}</dd>
          </div>
          <div>
            <dt>Final ou base</dt>
            <dd>{d.produto.papelProducao === "base" ? "Produto base (entra em outros produtos)" : "Produto final"}</dd>
          </div>
        </dl>
        <Campo
          rotulo="Nome da ficha"
          dica='Ex.: "Do zero", "Com kit". Um produto pode ter mais de uma; a padrão é a dos pedidos.'
        >
          {(p) => (
            <input
              {...p}
              value={f.nome}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => mudar({ nome: e.target.value })}
            />
          )}
        </Campo>
        <Interruptor
          rotulo="Ficha padrão deste produto"
          ligado={f.padrao}
          aoMudar={(v) => mudar({ padrao: v, ativa: v ? true : f.ativa })}
        />
        {f.id ? (
          <Interruptor
            rotulo="Situação"
            ligado={f.ativa}
            textos={["Ativa", "Inativa"]}
            aoMudar={(v) => mudar({ ativa: v, padrao: v ? f.padrao : false })}
          />
        ) : null}
      </Secao>

      <Estoque produto={d.produto} comoSePede={d.comoSePede} />

      <Estrutura
        f={f}
        componentes={componentes}
        produtos={d.produtos}
        ingredientes={d.r.ingredientes}
        marcas={d.r.marcas}
        produto={produtoDaFicha}
        aoMudar={(estrutura) => mudar({ estrutura })}
      />

      <Secao
        titulo="4. Etapas"
        sub="Pré-pesagem e separar as bases entram sozinhas (das linhas da estrutura); as outras você adiciona uma a uma."
      >
        {etapas.map((e, i) => (
          <EtapaEditor
            key={e.id}
            numero={i + 1}
            etapa={e}
            total={etapas.length}
            f={f}
            d={d}
            componentes={componentes}
            nomeDaLinha={nomeDaLinha}
            contas={contas}
            abertaNoInicio={!f.id || !d.r.fichas.find((x) => x.id === f.id)?.etapas.some((y) => y.id === e.id)}
            aoMudar={(nova) => mudarEtapas(etapas.map((x) => (x.id === e.id ? nova : x)))}
            aoMover={(delta) => {
              const lista = [...etapas];
              const j = i + delta;
              if (j < 0 || j >= lista.length || lista[j]!.automatica) return;
              [lista[i], lista[j]] = [lista[j]!, lista[i]!];
              mudarEtapas(lista);
            }}
            aoRemover={() => mudarEtapas(etapas.filter((x) => x.id !== e.id))}
          />
        ))}
        <div className="botoes">
          <button
            type="button"
            className="botao"
            onClick={() => mudarEtapas([...etapas, { ...FT.etapaVazia(novoId("eta")) }])}
          >
            Adicionar etapa
          </button>
          {/* P-97, entrega 3: o 5S final da produção higieniza todos os utensílios que a ficha usa (na última etapa). */}
          <button
            type="button"
            className="botao"
            disabled={!etapas.length}
            onClick={() => {
              const ultima = etapas[etapas.length - 1]!;
              const utensilios = [
                ...new Set(etapas.flatMap((x) => x.bens.filter((b) => b.papel === "utensilio").map((b) => b.bemId))),
              ];
              const final: FT.TarefaApoio = {
                id: novoId("apo"),
                senso: "higiene",
                tipo: "5S final: higienizar os utensílios usados",
                escopo: "utensilio",
                tempoMin: 0,
                tempoModo: "fixo",
                bemIds: utensilios,
              };
              mudarEtapas(etapas.map((x) => (x.id === ultima.id ? { ...x, apoio: [...x.apoio, final] } : x)));
            }}
          >
            5S final (higienizar os utensílios usados)
          </button>
        </div>
      </Secao>

      <Secao titulo="5. Rendimento" sub="Só no final, depois da estrutura e das etapas.">
        <CampoNumero
          rotulo="Quantas unidades de pedido a ficha rende"
          valor={f.rende || null}
          aoMudar={(v) => mudar({ rende: v ?? 0 })}
          dica="A estrutura acima é para esta quantidade; o pedido maior ou menor escala."
        />
        <dl className="revisao">
          <div>
            <dt>Peso bruto (soma da estrutura, sem a embalagem)</dt>
            <dd>
              {escreverNumero(bruto.kg)} kg{bruto.faltam.length ? ` · não pesa: ${bruto.faltam.join(", ")}` : ""}
            </dd>
          </div>
        </dl>
        <CampoNumero
          rotulo="Peso final / drenado, já frio (kg)"
          valor={f.pesoFinalKg}
          aoMudar={(v) => mudar({ pesoFinalKg: v })}
        />
        {perda ? (
          <p className="texto-suave" role="status">
            Perda de cocção: {escreverNumero(perda.kg)} kg ({escreverNumero(Math.round(perda.pct * 1000) / 10)}%).
          </p>
        ) : null}
        <CampoNumero
          rotulo="Peso por unidade, cru (g)"
          valor={f.pesoUnitarioG}
          aoMudar={(v) => mudar({ pesoUnitarioG: v })}
        />
        <CampoNumero
          rotulo="Porção da tabela nutricional (g)"
          valor={f.porcaoG}
          aoMudar={(v) => mudar({ porcaoG: v })}
        />
        <CampoNumero
          rotulo="Produção de (quantidade mínima)"
          valor={f.producaoDe}
          aoMudar={(v) => mudar({ producaoDe: v })}
        />
        <CampoNumero
          rotulo="Produção até (quantidade máxima)"
          valor={f.producaoAte}
          aoMudar={(v) => mudar({ producaoAte: v })}
        />
      </Secao>

      {aviso ? (
        <p className="aviso aviso-erro" role="alert">
          {aviso}
        </p>
      ) : null}
      <div className="botoes">
        {podeEditar ? (
          <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
            Salvar ficha técnica
          </button>
        ) : null}
        <button type="button" className="botao" onClick={voltar}>
          Cancelar
        </button>
      </div>
    </Tela>
  );
}

/**
 * A ficha nova: as etapas começam pelos processos do Como se pede, na ordem (a pré-pesagem e o separar as bases são automáticos: a regra
 * os põe quando há insumo ou base na estrutura, e por isso não entram duas vezes).
 */
function vazia(produtoId: string, primeira: boolean, processoIds: string[] = []): Rascunho {
  const automaticos: string[] = Object.values(FT.PROCESSO_DA_AUTOMATICA);
  return {
    id: null,
    versao: 0,
    produtoId,
    nome: "Do zero",
    padrao: primeira,
    ativa: true,
    rende: 0,
    producaoDe: null,
    producaoAte: null,
    pesoFinalKg: null,
    pesoUnitarioG: null,
    porcaoG: null,
    estrutura: [],
    etapas: processoIds
      .filter((p) => !automaticos.includes(p))
      .map((p) => ({ ...FT.etapaVazia(novoId("eta")), processoId: p })),
  };
}

/* ---------- 3. Estrutura ---------- */
function Estrutura(props: {
  f: Rascunho;
  componentes: ComponenteFicha[];
  produtos: ProdutoResposta[];
  ingredientes: FichasTecnicasResposta["ingredientes"];
  marcas: FichasTecnicasResposta["marcas"];
  /** O produto como as contas o veem (unidade, conteúdo de cada unidade, transformação). */
  produto: (id: string) => FT.ProdutoParaConverter | null;
  aoMudar: (e: ItemEstrutura[]) => void;
}) {
  const { f, componentes } = props;
  const ativos = componentes.filter((c) => c.ativo || f.estrutura.some((x) => x.componenteId === c.id));
  const produtoPorId = new Map(props.produtos.map((p) => [p.id, p]));
  const nomeProduto = (id: string) => {
    const p = produtoPorId.get(id);
    return p ? p.descricao || p.nome : "produto";
  };
  // P-97, entrega 1: o insumo comprado entra pelo NOME COMUM (o da TACO) e a marca sai da compra recente mais barata. O produto base
  // (massa, recheio…) entra pelo próprio produto. A embalagem, que não é alimento, também pode entrar pelo produto.
  const naoBase = new Set(props.ingredientes.filter((i) => i.ativo).flatMap((i) => i.produtoIds));
  const VALOR_ING = "ing:";
  const opcoesItem = (x: ItemEstrutura) => {
    const soBase = FT.COMPONENTES_SO_BASE.includes(x.componenteId);
    const embalagem = x.componenteId === FT.COMPONENTE_EMBALAGEM;
    const comuns = soBase
      ? []
      : props.ingredientes
          .filter((i) => (i.ativo && i.produtoIds.length > 0) || i.id === x.ingredienteId)
          .map((i) => [VALOR_ING + i.id, i.nome] as const);
    const produtos = props.produtos
      .filter((p) => p.id !== f.produtoId && (p.status === "ativo" || (!x.ingredienteId && p.id === x.produtoId)))
      .filter((p) =>
        serveDeBase(p)
          ? true
          : !soBase && ((embalagem && !naoBase.has(p.id)) || (!x.ingredienteId && p.id === x.produtoId)),
      )
      .map((p) => [p.id, (p.descricao || p.nome) + (serveDeBase(p) ? " (base)" : " (marca, sem nome comum)")] as const);
    return [...comuns, ...produtos].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  };
  // Demanda de 21/12, entrega 1 (Zé: "fixa, sem escolher"): ao escolher o item, a linha toma a unidade do estoque no cadastro dele.
  const escolher = (x: ItemEstrutura, v: string) => {
    if (!v.startsWith(VALOR_ING))
      return mudarLinha(x.id, {
        produtoId: v,
        ingredienteId: null,
        unidade: FT.unidadeParaLinha(x.unidade, props.produto(v)),
      });
    const id = v.slice(VALOR_ING.length);
    const ing = props.ingredientes.find((i) => i.id === id);
    const marca = props.marcas[id]?.produtoId ?? ing?.produtoIds[0] ?? "";
    mudarLinha(x.id, {
      ingredienteId: id,
      produtoId: marca,
      unidade: FT.unidadeParaLinha(x.unidade, props.produto(marca)),
    });
  };
  const marcaDe = FT.marcaDaLinha(props.marcas);
  /** De onde vem a marca e o custo da linha (o servidor escolhe de novo ao calcular). */
  const sobreAMarca = (x: ItemEstrutura): string => {
    if (!x.ingredienteId) {
      const p = produtoPorId.get(x.produtoId);
      return p && !serveDeBase(p) && x.componenteId !== FT.COMPONENTE_EMBALAGEM
        ? "Esta marca ainda não tem nome comum: ligue-a a um alimento em MER - Ingredientes."
        : "";
    }
    const m = props.marcas[x.ingredienteId];
    const marca = marcaDe(x) ?? x.produtoId;
    if (!m || m.origem === "sem_custo") return `Marca: ${nomeProduto(marca)} · sem custo (nem compra, nem cadastro).`;
    if (m.produtoId !== marca) return `Marca: ${nomeProduto(marca)} · custo do cadastro (sem compra recebida).`;
    const preco =
      m.precoBase != null
        ? ` · ${m.precoBase.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/${(m.unidadeBase ?? "").toLowerCase()}`
        : "";
    const data = m.compraEm ? new Date(m.compraEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
    const origem =
      m.origem === "compra_recente"
        ? `compra mais barata dos últimos ${m.janelaDias} dias (${data})`
        : m.origem === "compra_antiga"
          ? `compra mais recente (${data}); nenhuma nos últimos ${m.janelaDias} dias`
          : "custo do cadastro (sem compra recebida)";
    return `Marca: ${nomeProduto(marca)}${preco} · ${origem}.`;
  };
  const mudarLinha = (id: string, parte: Partial<ItemEstrutura>) =>
    props.aoMudar(f.estrutura.map((x) => (x.id === id ? { ...x, ...parte } : x)));
  return (
    <Secao
      titulo="3. Estrutura"
      sub="O que o produto é feito de: todo produto tem ingrediente; massa, recheio e cobertura são produtos base com ficha própria. A embalagem entra no custo e não na nutrição; decoração é etapa."
    >
      {f.estrutura.map((x, i) => (
        <div key={x.id} className="bloco" aria-label={`Linha ${i + 1} da estrutura`}>
          <Campo rotulo={`Linha ${i + 1}: componente`}>
            {(p) => (
              <Select
                id={p.id}
                valor={x.componenteId}
                opcoes={ativos.map((c) => [c.id, c.nome] as const)}
                aoMudar={(v) => mudarLinha(x.id, { componenteId: v })}
              />
            )}
          </Campo>
          <Campo rotulo="Item (nome comum do insumo ou produto base)" dica={sobreAMarca(x) || undefined}>
            {(p) => (
              <Select
                id={p.id}
                valor={x.ingredienteId ? VALOR_ING + x.ingredienteId : x.produtoId}
                vazio="Escolha"
                opcoes={opcoesItem(x)}
                aoMudar={(v) => escolher(x, v)}
              />
            )}
          </Campo>
          <CampoNumero
            rotulo="Quantidade"
            valor={x.quantidade || null}
            aoMudar={(v) => mudarLinha(x.id, { quantidade: v ?? 0 })}
          />
          {(() => {
            // Demanda de 21/12, entrega 1 (Zé, 21/12: "fixa, sem escolher"): a unidade é a do estoque no cadastro do produto, só para
            // ler. A linha salva antes com outra unidade mostra o aviso e passa para a do cadastro com a quantidade convertida (a mesma conta
            // do custo); sem conversão, a pessoa digita a quantidade de novo. Cadastro sem unidade: escolhe, até completar o cadastro.
            const p = x.produtoId ? props.produto(x.produtoId) : null;
            const doCadastro = FT.unidadeDoCadastro(p);
            if (!doCadastro)
              return (
                <Campo
                  rotulo="Unidade"
                  dica={
                    x.produtoId
                      ? "O cadastro deste produto não tem unidade: escolha aqui até completar o cadastro."
                      : undefined
                  }
                >
                  {(q) => (
                    <Select
                      id={q.id}
                      valor={x.unidade}
                      opcoes={[...FT.UNIDADES_DA_LINHA]}
                      aoMudar={(v) => mudarLinha(x.id, { unidade: v })}
                    />
                  )}
                </Campo>
              );
            const diferente = String(x.unidade || "").toUpperCase() !== doCadastro;
            const convertida = diferente ? FT.naUnidadeDoCadastro(x, p) : null;
            return (
              <>
                <Campo
                  rotulo="Unidade"
                  dica={diferente ? undefined : "Vem do cadastro do produto (a unidade do estoque)."}
                  aviso={
                    diferente
                      ? `Esta linha foi salva em ${x.unidade}; o cadastro do produto é em ${doCadastro}.`
                      : undefined
                  }
                >
                  {(q) => <input {...q} readOnly value={diferente ? x.unidade : doCadastro} />}
                </Campo>
                {diferente ? (
                  <div className="botoes">
                    <button
                      type="button"
                      className="botao"
                      onClick={() => mudarLinha(x.id, convertida ?? { unidade: doCadastro, quantidade: 0 })}
                    >
                      {convertida
                        ? `Passar para ${doCadastro} (${escreverNumero(convertida.quantidade)} ${doCadastro})`
                        : `Passar para ${doCadastro} e digitar a quantidade de novo`}
                    </button>
                  </div>
                ) : null}
              </>
            );
          })()}
          {/* P-96 (coluna "Corte" da planilha do Rodrigo): como o ingrediente entra. */}
          <Campo rotulo="Corte (opcional)" dica="Como entra: peneirada, pomada, gema para pincelar, em cubos…">
            {(p) => (
              <input
                {...p}
                maxLength={60}
                value={x.corte ?? ""}
                onChange={(e) => mudarLinha(x.id, { corte: e.target.value || null })}
              />
            )}
          </Campo>
          <div className="botoes">
            <button
              type="button"
              className="botao"
              aria-label={`Tirar a linha ${i + 1} da estrutura`}
              onClick={() => props.aoMudar(f.estrutura.filter((y) => y.id !== x.id))}
            >
              Tirar
            </button>
          </div>
        </div>
      ))}
      <div className="botoes">
        <button
          type="button"
          className="botao"
          onClick={() =>
            props.aoMudar([
              ...f.estrutura,
              {
                id: novoId("est"),
                componenteId: FT.COMPONENTE_INGREDIENTE,
                produtoId: "",
                quantidade: 0,
                unidade: "KG",
              },
            ])
          }
        >
          Adicionar à estrutura
        </button>
      </div>
    </Secao>
  );
}

/* ---------- 4. Etapa (bloco da seção 5 do PDF) ---------- */
function EtapaEditor(props: {
  numero: number;
  total: number;
  etapa: EtapaFicha;
  f: Rascunho;
  d: Dados;
  componentes: ComponenteFicha[];
  nomeDaLinha: (x: ItemEstrutura) => string;
  /** P-97, entrega 5: as contas da ficha salva (custo da etapa e de cada ingrediente); null = ainda não salva. */
  contas: FT.ContasDaFicha | null;
  /** A etapa já começa aberta (ficha nova ou etapa nova); a ficha salva abre fechada. */
  abertaNoInicio: boolean;
  aoMudar: (e: EtapaFicha) => void;
  aoMover: (delta: number) => void;
  aoRemover: () => void;
}) {
  const { etapa: e, d, f } = props;
  const mudar = (parte: Partial<EtapaFicha>) => props.aoMudar({ ...e, ...parte });
  const processo = d.processos.find((p) => p.id === e.processoId);
  const nomeEtapa =
    e.automatica === "pre_pesagem"
      ? "Pré-pesagem (automática)"
      : e.automatica === "separar_bases"
        ? "Separar as bases (automática)"
        : (processo?.nome ?? (e.processoAntigo ? `${e.processoAntigo} (lista antiga)` : "Etapa nova"));
  // O processo filtra os equipamentos (PDF 4.1); o que já estava na etapa continua à vista.
  const marcadosEq = e.bens.filter((b) => b.papel === "equipamento").map((b) => b.bemId);
  const equipamentos = d.bens.filter(
    (b) =>
      (b.situacao === "ativo" && e.processoId && b.processoIds.includes(e.processoId)) || marcadosEq.includes(b.id),
  );
  // Utensílios ligados aos equipamentos escolhidos (no Patrimônio).
  const idsUtensilios = new Set(d.bens.filter((b) => marcadosEq.includes(b.id)).flatMap((b) => b.utensilioIds));
  const marcadosUt = e.bens.filter((b) => b.papel === "utensilio").map((b) => b.bemId);
  for (const u of marcadosUt) idsUtensilios.add(u);
  const utensilios = d.bens.filter((b) => idsUtensilios.has(b.id));
  const nomeBem = (id: string) => d.bens.find((b) => b.id === id)?.nome ?? "bem";
  const trocarBens = (papel: "equipamento" | "utensilio", ids: string[]) => {
    const outros = e.bens.filter((b) => b.papel !== papel);
    const principalAntes = e.bens.find((b) => b.principal)?.bemId;
    // P-97, entrega 4: o bem que continua marcado guarda o tempo e o acompanhamento dele.
    const lista: EtapaFicha["bens"] = [
      ...outros,
      ...ids.map((bemId) => e.bens.find((b) => b.bemId === bemId) ?? { bemId, papel, principal: false }),
    ];
    // O principal (o da capacidade) é o de antes, se ainda está; senão, o primeiro equipamento.
    const principal = lista.some((b) => b.bemId === principalAntes)
      ? principalAntes
      : (lista.find((b) => b.papel === "equipamento")?.bemId ?? lista[0]?.bemId);
    const bens = lista.map((b) => ({ ...b, principal: b.bemId === principal }));
    // Sem capacidade e tempo ainda: vêm do ciclo do principal (a pessoa ajusta para este produto; plano, A4).
    const bem = d.bens.find((b) => b.id === principal);
    const ciclo = Array.isArray(bem?.dados["ciclos"])
      ? (
          bem!.dados["ciclos"] as {
            unidade?: string;
            minimo?: number | null;
            maximo?: number | null;
            tempoMin?: number | null;
          }[]
        )[0]
      : undefined;
    const preencher: Partial<EtapaFicha> = {};
    if (ciclo && e.capacidadeMax == null && e.capacidadeMin == null) {
      const u = ciclo.unidade === "G" ? "KG" : ciclo.unidade === "ML" ? "LT" : ciclo.unidade;
      if (u && (FT.UNIDADES_CAPACIDADE as readonly string[]).includes(u)) {
        const fator = ciclo.unidade === "G" || ciclo.unidade === "ML" ? 0.001 : 1;
        Object.assign(preencher, {
          capacidadeUnidade: u as EtapaFicha["capacidadeUnidade"],
          capacidadeMin: ciclo.minimo != null ? ciclo.minimo * fator : null,
          capacidadeMax: ciclo.maximo != null ? ciclo.maximo * fator : null,
        });
      }
    }
    // P-97, entrega 4: o tempo do ciclo vai para o próprio equipamento principal (por ciclo, com acompanhamento), se ele ainda não tem tempo.
    const comTempo = bens.map((b) =>
      b.bemId === principal && b.tempoMin == null && ciclo && Number(ciclo.tempoMin) > 0
        ? {
            ...b,
            tempoMin: Number(ciclo.tempoMin),
            tempoModo: "por_ciclo" as const,
            acompanhamento: "com" as const,
            minutosPresos: null,
          }
        : b,
    );
    mudar({ bens: comTempo, ...preencher });
  };

  // P-97, entrega 5: o custo e os tempos da etapa (da ficha salva) e o de cada ingrediente, para o cabeçalho e o x.2.
  const daEtapa = props.contas?.custo.etapas.find((x) => x.etapaId === e.id) ?? null;
  const valorDoItem = (id: string) => props.contas?.custo.itens.find((x) => x.itemId === id)?.valor ?? null;
  const totalItens = props.contas?.custo.ingredientes ?? 0;
  const detalheDoItem = (x: ItemEstrutura) => {
    const v = valorDoItem(x.id);
    return `${escreverNumero(x.quantidade)} ${x.unidade}${v != null ? ` · ${moeda(v)}${totalItens > 0 ? ` (${escreverNumero(Math.round((v / totalItens) * 1000) / 10)}%)` : ""}` : ""}`;
  };
  const [aberta, setAberta] = useState(props.abertaNoInicio);
  const bloco = useRef<HTMLDetailsElement>(null);
  // Rodrigo (áudio 5, 0:47): ao abrir, a etapa sobe para a pessoa montar com 3/4 da tela livres embaixo.
  const abrir = (v: boolean) => {
    setAberta(v);
    if (v)
      requestAnimationFrame(() => {
        const el = bloco.current;
        if (el)
          window.scrollTo({
            top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.25,
            behavior: "smooth",
          });
      });
  };
  const porCiclo = FT.bensComTempo(e).length ? FT.usosDaEtapa(e, 1, 1).producaoMin : e.tempoMin;
  return (
    <details
      ref={bloco}
      className="bloco etapa-ficha"
      aria-label={`Etapa ${props.numero}: ${nomeEtapa}`}
      open={aberta}
      onToggle={(x) => {
        const v = (x.currentTarget as HTMLDetailsElement).open;
        if (v !== aberta) abrir(v);
      }}
    >
      <summary className="etapa-ficha-cabecalho">
        <span className="etapa-ficha-numero">{props.numero}</span>
        <span className="etapa-ficha-nome">{nomeEtapa}</span>
        <span className="etapa-ficha-chips">
          <span className="chip">
            <Icone nome="lista" /> {e.itens.length} {e.itens.length === 1 ? "ingrediente" : "ingredientes"}
          </span>
          <span className="chip">
            <Icone nome="ferramenta" /> {e.bens.length} {e.bens.length === 1 ? "equipamento" : "equipamentos"}
          </span>
          <span className="chip">
            <Icone nome="relogio" /> {minutos(porCiclo)} por ciclo
          </span>
          {e.apoio.length ? (
            <span className="chip">
              <Icone nome="vassoura" /> 5S
            </span>
          ) : null}
          {daEtapa ? (
            <span className="chip">
              <Icone nome="moeda" /> {moeda(daEtapa.total)}
            </span>
          ) : null}
        </span>
      </summary>
      <div className="etapa-ficha-corpo">
        {/* x.1: o 5S é a primeira coisa de cada etapa (entrega 3). */}
        <Cinco5S
          numero={props.numero}
          etapa={e}
          bensDaFicha={f.etapas.flatMap((x) => x.bens)}
          nomeBem={nomeBem}
          aoMudar={(apoio) => mudar({ apoio })}
        />
        {e.automatica ? (
          <p className="texto-suave">
            O processo e os itens são da regra; aqui você ajusta o 5S, o tempo, o acompanhamento e o nível.
          </p>
        ) : (
          <>
            <Campo rotulo="Processo">
              {(p) => (
                <Select
                  id={p.id}
                  valor={e.processoId ?? ""}
                  vazio={e.processoAntigo ? `${e.processoAntigo} (lista antiga)` : "Escolha"}
                  opcoes={d.processos
                    .filter((x) => x.ativo || x.id === e.processoId)
                    .map((x) => [x.id, x.nome + (x.ativo ? "" : " (inativo)")] as const)}
                  aoMudar={(v) => mudar({ processoId: v || null, processoAntigo: v ? null : e.processoAntigo })}
                />
              )}
            </Campo>
            <Campo rotulo="Componente que a etapa trabalha">
              {(p) => (
                <Select
                  id={p.id}
                  valor={e.alvoComponenteId ?? PRODUTO_MONTADO}
                  opcoes={[
                    ...props.componentes
                      .filter((c) => c.ativo || c.id === e.alvoComponenteId)
                      .map((c) => [c.id, c.nome] as const),
                    [PRODUTO_MONTADO, "Produto montado (o produto inteiro)"] as const,
                  ]}
                  aoMudar={(v) => mudar({ alvoComponenteId: v === PRODUTO_MONTADO ? null : v })}
                />
              )}
            </Campo>
          </>
        )}
        {/* x.2: os ingredientes da etapa, com a quantidade e o custo de cada um (Zé, 15/12/2026). */}
        <div className="campo" role="group" aria-label={`${props.numero}.2 Ingredientes da etapa`}>
          <span className="rotulo">
            <Icone nome="lista" /> {props.numero}.2 · Ingredientes da etapa
          </span>
          {e.automatica ? (
            e.itens.length ? (
              <ul className="lista-simples">
                {e.itens
                  .map((id) => f.estrutura.find((y) => y.id === id))
                  .filter((y): y is ItemEstrutura => Boolean(y))
                  .map((y) => (
                    <li key={y.id}>
                      {props.nomeDaLinha(y)} · {detalheDoItem(y)}
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="texto-suave">Nenhum ingrediente nesta etapa.</p>
            )
          ) : (
            <EscolhaVarias
              rotulo="Ingredientes desta etapa"
              opcoes={f.estrutura
                .filter((x) => x.produtoId)
                .map((x) => ({ valor: x.id, titulo: props.nomeDaLinha(x), detalhe: detalheDoItem(x) }))}
              marcados={e.itens}
              aoMudar={(itens) => mudar({ itens })}
              vazio="Monte a estrutura primeiro."
            />
          )}
        </div>
        {/* x.3: equipamentos e utensílios, cada um com o tempo e o acompanhamento dele (entrega 4). */}
        <div className="campo" role="group" aria-label={`${props.numero}.3 Equipamentos e utensílios`}>
          <span className="rotulo">
            <Icone nome="ferramenta" /> {props.numero}.3 · Equipamentos e utensílios
          </span>
          {!e.automatica ? (
            <>
              <EscolhaVarias
                rotulo="Equipamentos (os que fazem o processo, no Patrimônio)"
                opcoes={equipamentos.map((b) => ({
                  valor: b.id,
                  titulo: b.nome,
                  ...(b.situacao !== "ativo" ? { detalhe: "inativo" } : {}),
                }))}
                marcados={marcadosEq}
                aoMudar={(ids) => trocarBens("equipamento", ids)}
                vazio={
                  e.processoId
                    ? "Nenhum equipamento faz este processo (Patrimônio › Quais processos este equipamento faz?)."
                    : "Escolha o processo."
                }
              />
              <EscolhaVarias
                rotulo="Utensílios (ligados aos equipamentos)"
                opcoes={utensilios.map((b) => ({ valor: b.id, titulo: b.nome }))}
                marcados={marcadosUt}
                aoMudar={(ids) => trocarBens("utensilio", ids)}
                vazio="Os equipamentos escolhidos não têm utensílio ligado."
              />
              {e.bens.length > 1 ? (
                <Campo rotulo="Principal (o da capacidade)">
                  {(p) => (
                    <Select
                      id={p.id}
                      valor={e.bens.find((b) => b.principal)?.bemId ?? ""}
                      opcoes={e.bens.map((b) => [b.bemId, nomeBem(b.bemId)] as const)}
                      aoMudar={(v) => mudar({ bens: e.bens.map((b) => ({ ...b, principal: b.bemId === v })) })}
                    />
                  )}
                </Campo>
              ) : null}
            </>
          ) : null}
          {e.bens.length ? (
            <TempoDosBens numero={props.numero} bens={e.bens} nomeBem={nomeBem} aoMudar={(bens) => mudar({ bens })} />
          ) : null}
          {!FT.bensComTempo(e).length ? (
            <>
              <CampoMinutos
                rotulo={e.bens.length ? "Tempo de um ciclo (min)" : "Tempo da etapa, sem equipamento (min)"}
                valor={e.tempoMin}
                aoMudar={(v) => mudar({ tempoMin: v ?? 0 })}
              />
              <ModoDoTempo
                rotulo="O tempo da etapa é"
                valor={e.tempoModo}
                aoEscolher={(m) => mudar({ tempoModo: m })}
              />
              <EscolhaUnica
                rotulo="Acompanhamento"
                opcoes={FT.ACOMPANHAMENTOS_ETAPA.map((a) => ({ valor: a, titulo: FT.NOMES_ACOMPANHAMENTO[a] }))}
                valor={e.acompanhamento}
                aoEscolher={(a) =>
                  mudar({ acompanhamento: a, minutosPresos: a === "parcial" ? e.minutosPresos : null })
                }
              />
              {e.acompanhamento === "parcial" ? (
                <CampoMinutos
                  rotulo="Minutos em que a pessoa fica presa (por ciclo)"
                  valor={e.minutosPresos}
                  aoMudar={(v) => mudar({ minutosPresos: v })}
                />
              ) : null}
            </>
          ) : null}
          {/* Demanda de 21/12, entrega 3 (desenho, bloco 1.4): o "de X até Y" do ciclo fica junto do tempo, quando algum tempo da etapa
              é por ciclo (o do equipamento, o da etapa ou o do 5S). Sem nenhum por ciclo, a capacidade não muda a conta e não aparece. */}
          {!e.automatica && FT.temTempoPorCiclo(e) ? (
            <div className="campo" role="group" aria-label={`Ciclo da etapa ${props.numero}`}>
              <span className="rotulo">Por ciclo: de quanto até quanto cabe em um ciclo</span>
              <CampoNumero
                rotulo="Capacidade mínima por ciclo"
                valor={e.capacidadeMin}
                aoMudar={(v) => mudar({ capacidadeMin: v })}
              />
              <CampoNumero
                rotulo="Capacidade máxima por ciclo"
                valor={e.capacidadeMax}
                aoMudar={(v) => mudar({ capacidadeMax: v })}
                dica="Vem do ciclo do equipamento; ajuste para este produto. Os ciclos são a quantidade pedida ÷ a máxima, para cima."
              />
              <Campo rotulo="Capacidade em">
                {(p) => (
                  <Select
                    id={p.id}
                    valor={e.capacidadeUnidade ?? ""}
                    vazio="Sem capacidade"
                    opcoes={
                      [
                        ["KG", "kg"],
                        ["LT", "litro"],
                        ["UN", "unidade"],
                        ["UTS", "utensílio"],
                      ] as const
                    }
                    aoMudar={(v) => mudar({ capacidadeUnidade: (v || null) as EtapaFicha["capacidadeUnidade"] })}
                  />
                )}
              </Campo>
            </div>
          ) : null}
        </div>
        {!e.automatica ? (
          <>
            <Interruptor
              rotulo="Equipamento principal da ficha (gargalo)"
              ligado={e.gargalo}
              aoMudar={(v) => mudar({ gargalo: v })}
            />
            <Campo rotulo="Onde é feita">
              {(p) => (
                <Select
                  id={p.id}
                  valor={e.localId ?? ""}
                  vazio="Sem local"
                  opcoes={d.locais.map((l) => [l.id, l.nome] as const)}
                  aoMudar={(v) => mudar({ localId: v || null })}
                />
              )}
            </Campo>
            <Campo rotulo="Instrução para quem executa">
              {(p) => (
                <input
                  {...p}
                  value={e.instrucao}
                  maxLength={500}
                  autoComplete="off"
                  data-texto-livre=""
                  onChange={(x) => mudar({ instrucao: x.target.value })}
                />
              )}
            </Campo>
            <CampoNumero
              rotulo="Vale a partir de (quantidade)"
              valor={e.faixaDe}
              aoMudar={(v) => mudar({ faixaDe: v })}
            />
            <CampoNumero rotulo="Vale até (quantidade)" valor={e.faixaAte} aoMudar={(v) => mudar({ faixaAte: v })} />
          </>
        ) : null}
        <Campo
          rotulo="Nível profissional mínimo"
          dica="A mão de obra custa o maior salário entre os cargos com este nível."
        >
          {(p) => (
            <Select
              id={p.id}
              valor={e.nivelMinimo ?? ""}
              vazio="Sem nível"
              opcoes={FT.NIVEIS_ETAPA.map((n) => [n, FT.NOMES_NIVEL[n]] as const)}
              aoMudar={(v) => mudar({ nivelMinimo: (v || null) as EtapaFicha["nivelMinimo"] })}
            />
          )}
        </Campo>
        <QuemPodeFazer ligados={d.r.cargosPorProduto[f.produtoId] ?? []} nivelMinimo={e.nivelMinimo} />
        <div className="botoes">
          {!e.automatica ? (
            <>
              <button type="button" className="botao" disabled={props.numero === 1} onClick={() => props.aoMover(-1)}>
                Subir
              </button>
              <button
                type="button"
                className="botao"
                disabled={props.numero === props.total}
                onClick={() => props.aoMover(1)}
              >
                Descer
              </button>
              <button type="button" className="botao" onClick={props.aoRemover}>
                Tirar etapa
              </button>
            </>
          ) : null}
        </div>
      </div>
    </details>
  );
}
/**
 * Bloco E2: quem pode fazer a etapa = os cargos ligados ao produto (posto do DP no setor responsável ou nos lugares dele) com nível igual
 * ou maior que o mínimo. Só mostra; o cronograma escolhe a pessoa entre eles.
 */
function QuemPodeFazer({
  ligados,
  nivelMinimo,
}: {
  ligados: QuemExecuta.CargoParaEtapa[];
  nivelMinimo: EtapaFicha["nivelMinimo"];
}) {
  if (!ligados.length)
    return (
      <p className="aviso aviso-alerta" role="note">
        Quem pode fazer: nenhum cargo ligado a este produto. Ligue um posto ao setor do produto no organograma.
      </p>
    );
  const r = QuemExecuta.quemPodeExecutar(ligados, nivelMinimo);
  const comNivel = (c: QuemExecuta.CargoParaEtapa) =>
    c.nivel ? `${c.nome} (${QuemExecuta.NOMES_NIVEL_PROFISSIONAL[c.nivel].toLocaleLowerCase("pt-BR")})` : c.nome;
  return (
    <p className={r.aptos.length ? "aviso" : "aviso aviso-alerta"} role="note">
      {r.aptos.length
        ? `Quem pode fazer: ${r.aptos.map(comNivel).join(", ")}.`
        : "Quem pode fazer: nenhum cargo ligado a este produto tem esse nível."}
      {r.semNivel.length ? ` Sem nível no cadastro de cargos: ${r.semNivel.map((c) => c.nome).join(", ")}.` : ""}
    </p>
  );
}

/**
 * Demanda de 21/12, entrega 3 (desenho do Rodrigo, bloco 1.4): o modo do tempo em três botões lado a lado, os mesmos no equipamento e na
 * etapa: fixo (independente da quantidade), por unidade (vezes a quantidade pedida) e por ciclo (vezes os ciclos, de X até Y).
 */
function ModoDoTempo(props: { rotulo: string; valor: FT.ModoTempo; aoEscolher: (m: FT.ModoTempo) => void }) {
  return (
    <EscolhaUnica
      rotulo={props.rotulo}
      opcoes={FT.MODOS_TEMPO.map((m) => ({
        valor: m,
        titulo: FT.NOMES_MODO_TEMPO[m].titulo,
        detalhe: FT.NOMES_MODO_TEMPO[m].detalhe,
      }))}
      valor={props.valor}
      aoEscolher={(m) => props.aoEscolher(m as FT.ModoTempo)}
    />
  );
}
/**
 * P-97, entrega 4: o tempo e o acompanhamento de cada equipamento e utensílio da etapa (cada um num bloco). Com tempo: o modo (ModoDoTempo);
 * acompanhamento com, sem ou parcial (em % ou em minutos, um preenche o outro); "junto com o anterior" = roda ao mesmo tempo (a etapa conta
 * o maior). Sem tempo em nenhum bem, vale o tempo da própria etapa.
 */
function TempoDosBens(props: {
  numero: number;
  bens: EtapaFicha["bens"];
  nomeBem: (id: string) => string;
  aoMudar: (b: EtapaFicha["bens"]) => void;
}) {
  const mudar = (bemId: string, parte: Partial<FT.BemDaEtapa>) =>
    props.aoMudar(props.bens.map((b) => (b.bemId === bemId ? { ...b, ...parte } : b)));
  return (
    <div className="campo" role="group" aria-label={`Tempo dos equipamentos da etapa ${props.numero}`}>
      <span className="rotulo">Tempo de cada equipamento e utensílio</span>
      {props.bens.map((b, i) => {
        const comTempo = b.tempoMin != null && b.acompanhamento != null;
        const tempo = Number(b.tempoMin) || 0;
        const pct = tempo > 0 && b.minutosPresos != null ? Math.round((b.minutosPresos / tempo) * 100) : 50;
        return (
          <div key={b.bemId} className="bloco" aria-label={`${props.nomeBem(b.bemId)} na etapa ${props.numero}`}>
            <Interruptor
              rotulo={`${props.nomeBem(b.bemId)}: tem tempo próprio`}
              ligado={comTempo}
              aoMudar={(v) =>
                mudar(
                  b.bemId,
                  v
                    ? { tempoMin: 0, tempoModo: "por_ciclo", acompanhamento: "com", minutosPresos: null }
                    : {
                        tempoMin: null,
                        tempoModo: null,
                        acompanhamento: null,
                        minutosPresos: null,
                        juntoAnterior: false,
                      },
                )
              }
            />
            {comTempo ? (
              <>
                <CampoMinutos
                  rotulo="Tempo do equipamento (min)"
                  valor={b.tempoMin ?? null}
                  aoMudar={(v) =>
                    mudar(b.bemId, {
                      tempoMin: v ?? 0,
                      minutosPresos: b.minutosPresos != null ? Math.min(b.minutosPresos, v ?? 0) : null,
                    })
                  }
                />
                <ModoDoTempo
                  rotulo="O tempo do equipamento é"
                  valor={b.tempoModo ?? "por_ciclo"}
                  aoEscolher={(m) => mudar(b.bemId, { tempoModo: m })}
                />
                <EscolhaUnica
                  rotulo="Acompanhamento do equipamento"
                  opcoes={[
                    { valor: "com", titulo: "Com acompanhamento" },
                    { valor: "sem", titulo: "Sem acompanhamento" },
                    { valor: "parcial", titulo: "Parcial" },
                  ]}
                  valor={b.acompanhamento ?? "com"}
                  aoEscolher={(a) =>
                    mudar(b.bemId, {
                      acompanhamento: a as FT.AcompanhamentoEtapa,
                      minutosPresos: a === "parcial" ? (b.minutosPresos ?? Math.round(tempo * 0.5 * 10) / 10) : null,
                    })
                  }
                />
                {b.acompanhamento === "parcial" ? (
                  <>
                    <Campo rotulo={`Parte do tempo em que a pessoa fica presa: ${pct}%`}>
                      {(p) => (
                        <input
                          {...p}
                          type="range"
                          min={5}
                          max={100}
                          step={5}
                          value={pct}
                          onChange={(x) =>
                            mudar(b.bemId, {
                              minutosPresos: Math.round(((tempo * Number(x.target.value)) / 100) * 10) / 10,
                            })
                          }
                        />
                      )}
                    </Campo>
                    <CampoMinutos
                      rotulo="Minutos em que a pessoa fica presa"
                      valor={b.minutosPresos ?? null}
                      aoMudar={(v) => mudar(b.bemId, { minutosPresos: v })}
                    />
                  </>
                ) : null}
                {i > 0 ? (
                  <Interruptor
                    rotulo="Roda junto com o anterior (conta o maior tempo)"
                    ligado={Boolean(b.juntoAnterior)}
                    aoMudar={(v) => mudar(b.bemId, { juntoAnterior: v })}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
/**
 * P-97, entrega 3: o 5S da etapa (UOHPD), a primeira coisa de cada etapa. Cada linha: o senso, onde (ambiente, equipamentos, utensílios ou
 * ingredientes), quais bens (sem marcar = todos os da etapa), o tempo fixo ou por ciclo (vezes os ciclos da etapa; o ambiente é fixo) e uma
 * descrição opcional. Entra no tempo da pessoa.
 */
function Cinco5S(props: {
  numero: number;
  etapa: EtapaFicha;
  bensDaFicha: EtapaFicha["bens"];
  nomeBem: (id: string) => string;
  aoMudar: (a: EtapaFicha["apoio"]) => void;
}) {
  const lista = props.etapa.apoio;
  const mudar = (id: string, parte: Partial<FT.TarefaApoio>) =>
    props.aoMudar(lista.map((a) => (a.id === id ? { ...a, ...parte } : a)));
  const novo = (): FT.TarefaApoio => ({
    id: novoId("apo"),
    senso: "organizacao",
    tipo: null,
    escopo: "ambiente",
    tempoMin: 0,
    tempoModo: "fixo",
    bemIds: [],
  });
  return (
    <div className="campo" role="group" aria-label={`${props.numero}.1 5S da etapa`}>
      <span className="rotulo">
        {props.numero}.1 · 5S da etapa (utilização, organização, higiene, padronização, disciplina)
      </span>
      {!lista.length ? <p className="texto-suave">Nenhum 5S nesta etapa.</p> : null}
      {lista.map((a, i) => {
        // Os bens que o 5S pode marcar: os desta etapa e, no 5S final, os das outras etapas.
        const bens = [
          ...new Map(props.bensDaFicha.filter((b) => b.papel === a.escopo).map((b) => [b.bemId, b])).values(),
        ];
        return (
          <div key={a.id} className="bloco" aria-label={`5S ${i + 1} da etapa ${props.numero}`}>
            <EscolhaUnica
              rotulo={`5S ${i + 1}: senso`}
              opcoes={FT.SENSOS_5S.map((s) => ({ valor: s, titulo: FT.NOMES_SENSO[s] }))}
              valor={a.senso}
              aoEscolher={(s) => mudar(a.id, { senso: s })}
            />
            <EscolhaUnica
              rotulo="Onde"
              opcoes={FT.ESCOPOS_APOIO.map((s) => ({ valor: s, titulo: FT.NOMES_ESCOPO_5S[s] }))}
              valor={a.escopo}
              aoEscolher={(s) =>
                mudar(a.id, { escopo: s, bemIds: [], tempoModo: s === "ambiente" ? "fixo" : a.tempoModo })
              }
            />
            {a.escopo === "equipamento" || a.escopo === "utensilio" ? (
              <EscolhaVarias
                rotulo={
                  a.escopo === "equipamento"
                    ? "Quais equipamentos (sem marcar = todos)"
                    : "Quais utensílios (sem marcar = todos)"
                }
                opcoes={bens.map((b) => ({ valor: b.bemId, titulo: props.nomeBem(b.bemId) }))}
                marcados={a.bemIds}
                aoMudar={(ids) => mudar(a.id, { bemIds: ids })}
                vazio={
                  a.escopo === "equipamento" ? "Escolha os equipamentos da etapa." : "Escolha os utensílios da etapa."
                }
              />
            ) : null}
            <CampoMinutos
              rotulo="Tempo do 5S (min)"
              valor={a.tempoMin}
              aoMudar={(v) => mudar(a.id, { tempoMin: v ?? 0 })}
              dica={
                a.tempoModo === "por_ciclo"
                  ? "Por ciclo: vezes os ciclos da etapa (cresce com o pedido)."
                  : "Fixo: o mesmo tempo para qualquer pedido."
              }
            />
            {a.escopo !== "ambiente" ? (
              <EscolhaUnica
                rotulo="O tempo é"
                opcoes={[
                  { valor: "fixo", titulo: "Fixo" },
                  { valor: "por_ciclo", titulo: "Por ciclo da etapa" },
                ]}
                valor={a.tempoModo}
                aoEscolher={(m) => mudar(a.id, { tempoModo: m as FT.ModoTempo5S })}
              />
            ) : null}
            <Campo rotulo="O que fazer (opcional)">
              {(p) => (
                <input
                  {...p}
                  maxLength={80}
                  autoComplete="off"
                  placeholder="Ex.: lavar as assadeiras"
                  value={a.tipo ?? ""}
                  onChange={(x) => mudar(a.id, { tipo: x.target.value || null })}
                />
              )}
            </Campo>
            <div className="botoes">
              <button
                type="button"
                className="botao"
                aria-label={`Tirar o 5S ${i + 1} da etapa ${props.numero}`}
                onClick={() => props.aoMudar(lista.filter((x) => x.id !== a.id))}
              >
                Tirar
              </button>
            </div>
          </div>
        );
      })}
      <div className="botoes">
        <button type="button" className="botao" onClick={() => props.aoMudar([...lista, novo()])}>
          Adicionar 5S
        </button>
      </div>
    </div>
  );
}
/* ---------- P-97, entrega 5: o resumo no alto da ficha (custo, tempo e nutrição), que abre por etapa ---------- */
const moeda = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function ResumoDaFicha(props: {
  salva: boolean;
  contas: FT.ContasDaFicha | null;
  erro: string | null;
  etapas: EtapaFicha[];
  nomeDaEtapa: (e: EtapaFicha) => string;
  ingredientes: number;
}) {
  const c = props.contas;
  const nutrientes = (valores: Record<string, number> | null) =>
    valores
      ? Taco.RESUMO.filter(([k]) => typeof valores[k] === "number")
          .map(([k, nome, u]) => `${nome} ${escreverNumero(valores[k])} ${u}`)
          .join(" · ")
      : "—";
  return (
    <Secao
      titulo="Resumo da ficha"
      sub="Custo, tempo e nutrição para o que a ficha rende (da ficha salva: salve para recalcular)."
    >
      <div className="resumo-ficha-chips" aria-label="Resumo da ficha">
        <span className="chip">
          <Icone nome="etapas" /> {props.etapas.length} {props.etapas.length === 1 ? "etapa" : "etapas"}
        </span>
        <span className="chip">
          <Icone nome="lista" /> {props.ingredientes} {props.ingredientes === 1 ? "ingrediente" : "ingredientes"}
        </span>
        {c ? (
          <>
            <span className="chip">
              <Icone nome="moeda" /> {moeda(c.custo.total)} · {moeda(c.custo.unitario)} a unidade
            </span>
            <span className="chip">
              <Icone nome="relogio" /> {minutos(c.tempos.producaoMin)} · pessoa {minutos(c.tempos.pessoaMin)}
            </span>
          </>
        ) : null}
      </div>
      {!props.salva ? (
        <p className="texto-suave" role="note">
          Salve a ficha para ver o custo, os tempos e a nutrição.
        </p>
      ) : props.erro ? (
        <p className="aviso aviso-erro" role="alert">
          {props.erro}
        </p>
      ) : !c ? (
        <p className="texto-suave" role="status">
          Calculando…
        </p>
      ) : (
        <>
          {c.avisos.map((a) => (
            <p key={a} className="aviso" role="note">
              {a}
            </p>
          ))}
          <dl className="revisao" aria-label="Contas da ficha">
            <div>
              <dt>Custo para {escreverNumero(c.quantidade)} unidades</dt>
              <dd>
                {moeda(c.custo.total)} (ingredientes {moeda(c.custo.ingredientes)} · mão de obra{" "}
                {moeda(c.custo.maoDeObra)} · energia {moeda(c.custo.energia)})
              </dd>
            </div>
            <div>
              <dt>Custo por unidade · por quilo</dt>
              <dd>
                {moeda(c.custo.unitario)} · {c.custoQuilo != null ? moeda(c.custoQuilo) : "sem o peso da unidade"}
              </dd>
            </div>
            <div>
              <dt>Valor de venda sugerido (unidade · quilo)</dt>
              <dd>
                {c.valorVenda != null
                  ? `${moeda(c.valorVenda)} · ${c.valorVendaQuilo != null ? moeda(c.valorVendaQuilo) : "sem o peso da unidade"}`
                  : "Sem margem no produto nem no grupo"}
              </dd>
            </div>
            <div>
              <dt>Tempo para o que rende (por acompanhamento)</dt>
              <dd>
                produção {minutos(c.tempos.producaoMin)} (com {minutos(c.tempos.porAcompanhamento.com)} · parcial{" "}
                {minutos(c.tempos.porAcompanhamento.parcial)} · sem {minutos(c.tempos.porAcompanhamento.sem)}) · pessoa{" "}
                {minutos(c.tempos.pessoaMin)} (5S {minutos(c.tempos.apoioMin)})
              </dd>
            </div>
            <div>
              <dt>Nutrição por 100 g (consulta, não é rótulo oficial)</dt>
              <dd>{nutrientes(c.nutricao.por100g)}</dd>
            </div>
            {c.nutricao.porPorcao ? (
              <div>
                <dt>Por porção de {escreverNumero(c.nutricao.porcaoG)} g</dt>
                <dd>{nutrientes(c.nutricao.porPorcao)}</dd>
              </div>
            ) : null}
          </dl>
          <details className="resumo-ficha-etapas">
            <summary>Ver o custo de cada etapa</summary>
            <div className="tabela-rolagem">
              <table className="tabela" aria-label="Custo de cada etapa">
                <thead>
                  <tr>
                    <th scope="col">Etapa</th>
                    <th scope="col" className="numero">
                      Ciclos
                    </th>
                    <th scope="col" className="numero">
                      Produção
                    </th>
                    <th scope="col" className="numero">
                      Pessoa (5S)
                    </th>
                    <th scope="col" className="numero">
                      Ingredientes
                    </th>
                    <th scope="col" className="numero">
                      Mão de obra
                    </th>
                    <th scope="col" className="numero">
                      Energia
                    </th>
                    <th scope="col" className="numero">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.custo.etapas.map((x) => {
                    const i = props.etapas.findIndex((e) => e.id === x.etapaId);
                    const e = props.etapas[i];
                    return (
                      <tr key={x.etapaId}>
                        <td>{e ? `${i + 1}. ${props.nomeDaEtapa(e)}` : "Etapa"}</td>
                        <td className="numero">{x.ciclos}</td>
                        <td className="numero">{minutos(x.producaoMin)}</td>
                        <td className="numero">
                          {minutos(x.pessoaMin)} ({minutos(x.apoioMin)})
                        </td>
                        <td className="numero">{moeda(x.ingredientes)}</td>
                        <td className="numero">{moeda(x.maoDeObra)}</td>
                        <td className="numero">{moeda(x.energia)}</td>
                        <td className="numero">{moeda(x.total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
          {c.custo.faltas.length || c.nutricao.faltas.length ? (
            <p className="texto-suave" role="note">
              Conta parcial: falta {[...c.custo.faltas, ...c.nutricao.faltas.map((x) => "nutrição de " + x)].join(", ")}
              .
            </p>
          ) : null}
        </>
      )}
    </Secao>
  );
}

/**
 * P-97, entrega 5: tempo com máscara: aceita minutos (90) ou horas e minutos (1:30 ou 1h30) e mostra o total em horas. Demanda de 21/12,
 * entrega 3 (pergunta 9, Zé): os segundos entram com três partes, hora:minuto:segundo (0:05:15 = 5 min 15 s).
 */
export function lerMinutos(texto: string): number | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, "");
  const hms = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(t);
  if (hms) return Number(hms[1]) * 60 + Number(hms[2]) + Number(hms[3]) / 60;
  const hm = /^(\d+)(?::|h)(\d{1,2})?(?:min|m)?$/.exec(t);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] ?? 0);
  return lerNumero(t.replace(/(min|m)$/, ""));
}
/** O tempo para o campo: minutos inteiros como antes ("90"); com segundos, hora:minuto:segundo ("0:05:15"). */
export function escreverMinutos(v: number | null): string {
  if (v == null) return "";
  const s = Math.round(v * 60);
  if (s % 60 === 0) return escreverNumero(s / 60);
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}`;
}
const emHoras = (m: number) => {
  const s = Math.round(m * 60);
  const h = Math.floor(s / 3600);
  const min = Math.floor((s % 3600) / 60);
  return `${h} h${min ? ` ${min} min` : ""}${s % 60 ? ` ${s % 60} s` : ""}`;
};
function CampoMinutos(props: {
  rotulo: string;
  valor: number | null;
  aoMudar: (v: number | null) => void;
  dica?: string;
}) {
  const [texto, setTexto] = useState(escreverMinutos(props.valor));
  useEffect(() => {
    // Só quando o valor muda por fora (o servidor guarda 4 casas: compara no segundo). Texto pela metade ("0:05:") fica: a pessoa está
    // digitando.
    const lido = lerMinutos(texto);
    if (lido == null && texto.trim() !== "") return;
    if (
      lido == null || props.valor == null
        ? lido !== props.valor
        : Math.round(lido * 60) !== Math.round(props.valor * 60)
    )
      setTexto(escreverMinutos(props.valor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.valor]);
  const v = props.valor ?? 0;
  const dica = [
    props.dica,
    v >= 60 ? `= ${emHoras(v)}` : "",
    "Dá para digitar 1:30 (1 h 30 min) ou 0:05:15 (5 min 15 s).",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Campo rotulo={props.rotulo} dica={dica}>
      {(p) => (
        <span className="campo-com-icone">
          <Icone nome="relogio" />
          <input
            {...p}
            inputMode="numeric"
            autoComplete="off"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              props.aoMudar(lerMinutos(e.target.value));
            }}
          />
        </span>
      )}
    </Campo>
  );
}
/**
 * 2. Estoque (PDF 3 e 6.1; D1, 11/12/2026): na base, "trabalha com estoque ou é produzida direto?"; no final, o modelo de pedido. A resposta
 * é do produto (o Como se pede, junto da cascata) e vale para todas as fichas dele: aqui a ficha só mostra e leva ao cadastro para mudar.
 */
function Estoque({ produto, comoSePede }: { produto: ProdutoResposta; comoSePede: Dados["comoSePede"] }) {
  const base = produto.papelProducao === "base";
  const modelo = comoSePede?.modelo ?? null;
  const editar = `/novo/produtos/${encodeURIComponent(produto.id)}?etapa=2&volta=${encodeURIComponent(window.location.pathname + window.location.search)}`;
  const texto = !comoSePede
    ? "Falta o Como se pede do produto."
    : base
      ? modelo === "estoque"
        ? "Trabalha com estoque: a produção repõe quando baixa do mínimo (ou pela cascata, se tiver)."
        : modelo === "direto"
          ? "Produzida direto: sai junto do pedido dos produtos que a usam."
          : "Ainda sem resposta: vale como antes (com estoque em cascata, trabalha com estoque; sem, sai junto do pedido dos produtos que a usam)."
      : modelo === "estoque"
        ? "A loja pede ao estoque, que repõe quando baixa do mínimo."
        : modelo === "estoque_horario"
          ? "Estoque por horário."
          : "A loja pede direto à produção.";
  return (
    <Secao
      titulo="2. Estoque"
      sub={base ? "Esta base trabalha com estoque ou é produzida direto?" : "Como a loja recebe este produto"}
    >
      <p className={comoSePede ? "texto-suave" : "aviso"} role="status">
        {texto}
      </p>
      <div className="botoes">
        <a className="botao" href={editar}>
          {comoSePede ? "Mudar no cadastro (Como se pede)" : "Preencher o Como se pede"}
        </a>
      </div>
    </Secao>
  );
}
