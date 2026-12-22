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
  PatrimonioDominio,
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
import { BlocoComoSePede } from "./produto/BlocoComoSePede";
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
  /** A ficha do produto como veio (o bloco do Como se pede usa sem buscar de novo). */
  fichaDoProduto: FichaResposta | null;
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

/** De onde vem a unidade da linha (dica do campo): "Comprado em UN de 1 KG: a receita usa KG." ou "Vem do cadastro do produto." */
function origemDaUnidade(p: FT.ProdutoParaConverter | null | undefined, unidade: string): string {
  const est = String(p?.unidade ?? "").toUpperCase();
  if (est === "UN" && unidade !== "UN") {
    const qi = Number(p?.quantidadeIndividual),
      ui = String(p?.unidadeIndividual ?? "").toUpperCase();
    return qi > 0 && ui
      ? `Comprado em UN de ${escreverNumero(qi)} ${ui}: a receita usa ${unidade}.`
      : `A receita usa ${unidade}.`;
  }
  return "Vem do cadastro do produto.";
}

export function FichaTecnicaForm({ produtoId, fichaId }: { produtoId: string; fichaId: string | null }) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [f, setF] = useState<Rascunho | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // P-99, pergunta 1: o que o botão "Ajustar a receita" fez (de quanto para quanto e as linhas que o arredondamento mudou).
  const [ajuste, setAjuste] = useState<{ de: number; para: number; arredondadas: string[] } | null>(null);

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
                // P-99, pergunta 1: a ficha nova já rende o pedido mínimo do Como se pede.
                r.rendimentos[produtoId]?.quantidade ?? 0,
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
            fichaDoProduto: fp,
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
  const rendimento = d.r.rendimentos[produtoId] ?? null;

  /** O Como se pede mudou na janela: o mínimo novo vem do servidor. A ficha nova ainda sem estrutura já rende ele; a outra mostra o aviso. */
  async function relerRendimento() {
    try {
      const { rendimentos } = await chamarApi<FichasTecnicasResposta>("/producao/fichas-tecnicas");
      setCarga((x) => (x.situacao === "pronta" ? { ...x, d: { ...x.d, r: { ...x.d.r, rendimentos } } } : x));
      const novo = rendimentos[produtoId]?.quantidade;
      if (novo) setF((x) => (x && !x.id && (!(x.rende > 0) || !x.estrutura.length) ? { ...x, rende: novo } : x));
    } catch (e) {
      setAviso(mensagemDe(e));
    }
  }
  function ajustarReceita() {
    if (!f || !rendimento) return;
    const { ficha, arredondadas } = FT.ajustarRendimento(f, rendimento.quantidade);
    setAjuste({ de: f.rende, para: rendimento.quantidade, arredondadas });
    setF(ficha);
  }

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
      // Os ingredientes marcados que saíram da estrutura não vão (o servidor recusaria).
      etapas: etapas.map((x) => {
        const linhas = new Set(f.estrutura.map((y) => y.id));
        return {
          ...x,
          subetapas: x.subetapas.map((s) => ({
            ...s,
            itens: s.itens.filter((i) => !i.estruturaId || linhas.has(i.estruturaId)),
          })),
        };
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

      {/* Demanda de 21/12, entrega 2 (Rodrigo: "a receita tem que ser baseada na forma que se pede"): o Como se pede inteiro aqui, e o
          Editar abre o cadastro numa janela; a ficha que está sendo montada fica como está. */}
      <BlocoComoSePede
        produtoId={produtoId}
        inicial={d.fichaDoProduto ? { ficha: d.fichaDoProduto, produto: d.produto } : null}
        titulo="2. Como se pede"
        sub="Como o produto fica pronto e como é pedido. Vem do cadastro do produto (a ficha não repete)."
        aoMudar={(comoSePede) => {
          setCarga((x) => (x.situacao === "pronta" ? { ...x, d: { ...x.d, comoSePede } } : x));
          void relerRendimento();
        }}
      />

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
          {/* Demanda de 21/12 (G3 2:28): a higienização entra na etapa em que acontece; no fim da produção, os bens que a ficha usou. */}
          <button
            type="button"
            className="botao"
            disabled={!etapas.length}
            onClick={() => {
              const ultima = etapas[etapas.length - 1]!;
              const usados = [...new Set(etapas.flatMap((x) => FT.bensDaEtapa(x).map((b) => b.bemId)))];
              const final: FT.Subetapa = {
                ...FT.subetapaVazia(novoId("sub"), "patrimonio"),
                tarefas: ["higienizar"],
                observacao: "Higienizar os bens usados na produção",
                itens: usados.map((bemId) => ({ ...FT.itemVazio(), bemId })),
              };
              mudarEtapas(
                etapas.map((x) =>
                  x.id === ultima.id ? { ...x, subetapas: FT.naOrdemDoDesenho([...x.subetapas, final]) } : x,
                ),
              );
            }}
          >
            Higienizar no fim (os bens usados)
          </button>
        </div>
      </Secao>

      <Secao titulo="5. Rendimento" sub="Só no final, depois da estrutura e das etapas.">
        <RendimentoDaFicha
          rende={f.rende}
          rendimento={rendimento}
          podeEditar={podeEditar}
          aoMudar={(rende) => mudar({ rende })}
          aoAjustar={ajustarReceita}
        />
        {ajuste && rendimento && FT.mesmoRendimento(f.rende, ajuste.para) ? (
          <p className="aviso" role="status">
            Receita ajustada de {escreverNumero(ajuste.de)} para {escreverNumero(ajuste.para)}: as quantidades da
            estrutura e o peso final. Confira e salve.
            {ajuste.arredondadas.length
              ? ` Quantidade muito pequena, arredondada: ${f.estrutura
                  .filter((x) => ajuste.arredondadas.includes(x.id))
                  .map(nomeDaLinha)
                  .join(", ")}.`
              : ""}
          </p>
        ) : null}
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
function vazia(produtoId: string, primeira: boolean, processoIds: string[] = [], rende = 0): Rascunho {
  const automaticos: string[] = Object.values(FT.PROCESSO_DA_AUTOMATICA);
  return {
    id: null,
    versao: 0,
    produtoId,
    nome: "Do zero",
    padrao: primeira,
    ativa: true,
    rende,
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

/* ---------- 5. Rendimento ---------- */
/**
 * P-99, pergunta 1 (Zé, 22/12/2026): o rendimento é o pedido mínimo do Como se pede, só para ler. A ficha salva com outro não muda sozinha: o
 * aviso e o botão que passa a receita para o mínimo. Produto sem mínimo: a pessoa digita.
 */
function RendimentoDaFicha(props: {
  rende: number;
  rendimento: FT.RendimentoDoPedido | null;
  podeEditar: boolean;
  aoMudar: (rende: number) => void;
  aoAjustar: () => void;
}) {
  const { rende, rendimento: r } = props;
  const rotulo = "Quantas unidades de pedido a ficha rende";
  if (!r)
    return (
      <CampoNumero
        rotulo={rotulo}
        valor={rende || null}
        aoMudar={(v) => props.aoMudar(v ?? 0)}
        dica="A estrutura acima é para esta quantidade; o pedido maior ou menor escala."
      />
    );
  const minimo = `${escreverNumero(r.quantidade)} ${r.unidade}`;
  const diferente = !FT.mesmoRendimento(rende, r.quantidade);
  return (
    <>
      <Campo
        rotulo={rotulo}
        dica={`Vem do pedido mínimo do Como se pede (${minimo}). A estrutura acima é para esta quantidade.`}
        aviso={
          diferente
            ? `A receita está para ${escreverNumero(rende)}, mas o pedido mínimo do Como se pede é ${minimo}.`
            : undefined
        }
      >
        {(p) => <input {...p} readOnly value={escreverNumero(rende)} />}
      </Campo>
      {diferente && props.podeEditar ? (
        <>
          <p className="texto-suave">
            Ajustar muda as quantidades da estrutura e o peso final na mesma proporção. Os tempos e as sub-etapas ficam
            iguais. Nada é gravado antes de salvar.
          </p>
          <div className="botoes">
            <button type="button" className="botao" onClick={props.aoAjustar}>
              Ajustar a receita para {minimo}
            </button>
          </div>
        </>
      ) : null}
    </>
  );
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
            // Demanda de 21/12, entrega 1 (Zé, 21/12: "fixa, sem escolher"; corrigida em 22/12): a unidade é a da receita, só para ler:
            // KG ou LT do que vem dentro da embalagem (sal em pacote de 1 KG = KG), UN só sem conteúdo no cadastro (o ovo). A linha salva
            // antes com outra unidade mostra o aviso e passa para a da receita com a quantidade convertida (a mesma conta do custo); sem
            // conversão, a pessoa digita a quantidade de novo. Cadastro sem unidade: escolhe, até completar o cadastro.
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
            // Fermento em pacote sem o peso no cadastro (22/12): o certo é completar o cadastro, não trocar 0,1 KG por UN.
            const faltaConteudo = diferente && !convertida && doCadastro === "UN";
            return (
              <>
                <Campo
                  rotulo="Unidade"
                  dica={diferente ? undefined : origemDaUnidade(p, doCadastro)}
                  aviso={
                    faltaConteudo
                      ? `O cadastro deste produto não diz quanto vem em cada unidade, e o custo desta linha não entra na conta. Preencha a Gramatura no cadastro do produto e a linha continua em ${x.unidade}.`
                      : diferente
                        ? `Esta linha foi salva em ${x.unidade}; a receita deste produto é em ${doCadastro}.`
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
                        : faltaConteudo
                          ? "Contar por UN e redigitar"
                          : `Passar para ${doCadastro} e redigitar`}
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

/* ---------- 4. Etapa: o processo e as sub-etapas (demanda de 21/12, entrega 4: desenho do Rodrigo, folha 1) ---------- */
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
  const { etapa: e, d } = props;
  const mudar = (parte: Partial<EtapaFicha>) => props.aoMudar({ ...e, ...parte });
  const processo = d.processos.find((p) => p.id === e.processoId);
  const nomeEtapa =
    e.automatica === "pre_pesagem"
      ? "Pré-pesagem (automática)"
      : e.automatica === "separar_bases"
        ? "Separar as bases (automática)"
        : (processo?.nome ?? (e.processoAntigo ? `${e.processoAntigo} (lista antiga)` : "Etapa nova"));
  const nomeBem = (id: string) => d.bens.find((b) => b.id === id)?.nome ?? "bem";
  const bens = FT.bensDaEtapa(e);
  const ingredientes = FT.itensDaEtapa(e);

  // P-97, entrega 5: o custo e os tempos da etapa (da ficha salva) e o de cada ingrediente.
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
  const porCiclo = FT.usosDaEtapa(e, 1, 1).producaoMin;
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
            <Icone nome="lista" /> {ingredientes.length} {ingredientes.length === 1 ? "ingrediente" : "ingredientes"}
          </span>
          <span className="chip">
            <Icone nome="ferramenta" /> {bens.length} {bens.length === 1 ? "item do Patrimônio" : "itens do Patrimônio"}
          </span>
          <span className="chip">
            <Icone nome="relogio" /> {minutos(porCiclo)} por ciclo
          </span>
          {daEtapa ? (
            <span className="chip">
              <Icone nome="moeda" /> {moeda(daEtapa.total)}
            </span>
          ) : null}
        </span>
      </summary>
      <div className="etapa-ficha-corpo">
        {e.automatica ? (
          <p className="texto-suave">
            O processo e os ingredientes são da regra; aqui você monta as outras sub-etapas (Patrimônio, Embalagem e
            Material de limpeza).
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
        <SubetapasDaEtapa
          numero={props.numero}
          etapa={e}
          f={props.f}
          d={d}
          nomeDaLinha={props.nomeDaLinha}
          detalheDoItem={detalheDoItem}
          aoMudar={props.aoMudar}
        />
        {bens.length > 1 ? (
          <Campo rotulo={`Etapa ${props.numero}: equipamento principal (o da capacidade)`}>
            {(p) => (
              <Select
                id={p.id}
                valor={bens.find((b) => b.principal)?.bemId ?? ""}
                vazio="Nenhum"
                opcoes={bens.map((b) => [b.bemId, nomeBem(b.bemId)] as const)}
                aoMudar={(v) => mudar({ subetapas: comPrincipal(e.subetapas, v || null) })}
              />
            )}
          </Campo>
        ) : null}
        {/* Demanda de 21/12, entrega 3 (desenho, bloco 1.4): o "de X até Y" do ciclo aparece quando algum tempo da etapa é por ciclo. */}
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
/** O equipamento principal (o da capacidade) da etapa é este bem: só a 1ª vez que ele aparece fica marcada; os outros deixam de ser. */
function comPrincipal(subetapas: FT.Subetapa[], bemId: string | null): FT.Subetapa[] {
  let marcado = false;
  return subetapas.map((s) => ({
    ...s,
    itens: s.itens.map((i) => {
      const principal = Boolean(bemId) && i.bemId === bemId && !marcado;
      if (principal) marcado = true;
      return { ...i, principal };
    }),
  }));
}

/**
 * Demanda de 21/12, entrega 4: as sub-etapas da etapa (desenho do Rodrigo, folha 1). Entram pelo "+" (pergunta 5, Zé), na ordem do
 * desenho: 1 Patrimônio, 2 Embalagem, 3 Material de limpeza, 4 Ingredientes. Na etapa automática, os ingredientes são da regra.
 */
function SubetapasDaEtapa(props: {
  numero: number;
  etapa: EtapaFicha;
  f: Rascunho;
  d: Dados;
  nomeDaLinha: (x: ItemEstrutura) => string;
  detalheDoItem: (x: ItemEstrutura) => string;
  aoMudar: (e: EtapaFicha) => void;
}) {
  const { etapa: e } = props;
  const lista = FT.naOrdemDoDesenho(e.subetapas);
  const trocar = (s: FT.Subetapa, parteDaEtapa: Partial<EtapaFicha> = {}) =>
    props.aoMudar({ ...e, ...parteDaEtapa, subetapas: lista.map((x) => (x.id === s.id ? s : x)) });
  const adicionar = (tipo: FT.TipoSubetapa) =>
    props.aoMudar({ ...e, subetapas: FT.naOrdemDoDesenho([...lista, FT.subetapaVazia(novoId("sub"), tipo)]) });
  return (
    <div className="campo" role="group" aria-label={`Sub-etapas da etapa ${props.numero}`}>
      <span className="rotulo">
        <Icone nome="lista" /> Sub-etapas
      </span>
      {!lista.length ? (
        <p className="texto-suave">
          Nenhuma sub-etapa ainda. Adicione pelo &quot;+&quot;: o Patrimônio (equipamentos, utensílios, mobiliário), a
          Embalagem, o Material de limpeza e os Ingredientes, cada um com o nível, a tarefa e o tempo.
        </p>
      ) : null}
      {lista.map((s, i) => (
        <CartaoSubetapa
          key={s.id}
          numero={`${props.numero}.${i + 1}`}
          indice={i}
          s={s}
          etapa={e}
          f={props.f}
          d={props.d}
          nomeDaLinha={props.nomeDaLinha}
          detalheDoItem={props.detalheDoItem}
          aoMudar={trocar}
          aoTirar={() => props.aoMudar({ ...e, subetapas: lista.filter((x) => x.id !== s.id) })}
        />
      ))}
      <div className="botoes" role="group" aria-label={`Adicionar sub-etapa na etapa ${props.numero}`}>
        {FT.TIPOS_SUBETAPA.filter((t) => !(e.automatica && t === "ingredientes")).map((t) => (
          <button
            key={t}
            type="button"
            className="botao"
            aria-label={`Adicionar ${FT.NOMES_TIPO_SUBETAPA[t]} na etapa ${props.numero}`}
            onClick={() => adicionar(t)}
          >
            + {FT.NOMES_TIPO_SUBETAPA[t]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Uma sub-etapa, com os blocos da folha 1 na ordem: nível (1.1), itens (1.2), tarefa (1.3), tempo (1.4), acompanhamento (1.5) e observação. */
function CartaoSubetapa(props: {
  numero: string;
  indice: number;
  s: FT.Subetapa;
  etapa: EtapaFicha;
  f: Rascunho;
  d: Dados;
  nomeDaLinha: (x: ItemEstrutura) => string;
  detalheDoItem: (x: ItemEstrutura) => string;
  aoMudar: (s: FT.Subetapa, parteDaEtapa?: Partial<EtapaFicha>) => void;
  aoTirar: () => void;
}) {
  const { s, d, numero } = props;
  const mudar = (parte: Partial<FT.Subetapa>) => props.aoMudar({ ...s, ...parte });
  const tempo = s.tempoMin;
  const pct = tempo > 0 && s.minutosPresos != null ? Math.round((s.minutosPresos / tempo) * 100) : 50;
  const nomeTipo = FT.NOMES_TIPO_SUBETAPA[s.tipo];
  return (
    <div className="bloco subetapa" role="group" aria-label={`Sub-etapa ${numero}: ${nomeTipo}`}>
      <strong>
        {numero} · {nomeTipo}
      </strong>
      <EscolhaUnica
        rotulo={`${numero} · Nível profissional`}
        opcoes={FT.NIVEIS_ETAPA.map((n) => ({ valor: n, titulo: FT.NOMES_NIVEL[n] }))}
        valor={s.nivel}
        aoEscolher={(n) => mudar({ nivel: n })}
      />
      {s.nivel ? <QuemPodeFazer ligados={d.r.cargosPorProduto[props.f.produtoId] ?? []} nivelMinimo={s.nivel} /> : null}
      <ItensDaSubetapa
        numero={numero}
        s={s}
        etapa={props.etapa}
        f={props.f}
        d={d}
        nomeDaLinha={props.nomeDaLinha}
        detalheDoItem={props.detalheDoItem}
        aoMudar={props.aoMudar}
      />
      <EscolhaVarias
        rotulo={`${numero} · Tarefa`}
        opcoes={FT.TAREFAS_SUBETAPA.map((t) => ({ valor: t, titulo: FT.NOMES_TAREFA[t] }))}
        marcados={s.tarefas}
        aoMudar={(v) => mudar({ tarefas: FT.TAREFAS_SUBETAPA.filter((t) => v.includes(t)) })}
      />
      <CampoMinutos
        rotulo={`${numero} · Tempo`}
        valor={s.tempoMin}
        aoMudar={(v) =>
          mudar({ tempoMin: v ?? 0, minutosPresos: s.minutosPresos != null ? Math.min(s.minutosPresos, v ?? 0) : null })
        }
      />
      <ModoDoTempo
        rotulo={`${numero} · ${s.tipo === "embalagem" || s.tipo === "limpeza" ? "O tempo e a quantidade são" : "O tempo é"}`}
        valor={s.tempoModo}
        aoEscolher={(m) => mudar({ tempoModo: m })}
      />
      <EscolhaUnica
        rotulo={`${numero} · Acompanhamento`}
        opcoes={[
          { valor: "parcial", titulo: "Parcial", detalhe: "A pessoa fica parte do tempo (%)" },
          { valor: "com", titulo: "Total", detalhe: "A pessoa fica o tempo todo" },
          { valor: "sem", titulo: "Sem acompanhamento", detalhe: "O equipamento trabalha sozinho" },
        ]}
        valor={s.acompanhamento}
        aoEscolher={(a) =>
          mudar({
            acompanhamento: a as FT.AcompanhamentoEtapa,
            minutosPresos: a === "parcial" ? (s.minutosPresos ?? Math.round(tempo * 0.5 * 10) / 10) : null,
          })
        }
      />
      {s.acompanhamento === "parcial" ? (
        <>
          <Campo rotulo={`${numero} · Parte do tempo em que a pessoa fica presa: ${pct}%`}>
            {(p) => (
              <input
                {...p}
                type="range"
                min={5}
                max={100}
                step={5}
                value={pct}
                onChange={(x) =>
                  mudar({ minutosPresos: Math.round(((tempo * Number(x.target.value)) / 100) * 10) / 10 })
                }
              />
            )}
          </Campo>
          <CampoMinutos
            rotulo={`${numero} · Minutos em que a pessoa fica presa`}
            valor={s.minutosPresos}
            aoMudar={(v) => mudar({ minutosPresos: v })}
          />
        </>
      ) : null}
      {props.indice > 0 ? (
        <Interruptor
          rotulo={`${numero} · Roda junto com a anterior (conta o maior tempo)`}
          ligado={s.juntoAnterior}
          aoMudar={(v) => mudar({ juntoAnterior: v })}
        />
      ) : null}
      <Campo
        rotulo={`${numero} · Observação (opcional)`}
        dica="O passo a passo é montado pelo sistema; aqui, só o que faltar."
      >
        {(p) => (
          <input
            {...p}
            maxLength={500}
            autoComplete="off"
            data-texto-livre=""
            value={s.observacao ?? ""}
            onChange={(x) => mudar({ observacao: x.target.value || null })}
          />
        )}
      </Campo>
      {/* Demanda de 21/12, entrega 5 (desenho, bloco 1.6): o passo a passo escrito pelo sistema, das escolhas acima. O Mapa mostra o mesmo
          texto a quem executa, com o tempo do pedido. */}
      <div className="campo" role="group" aria-label={`${numero} · Descrição`}>
        <span className="rotulo">{numero} · Descrição (o passo a passo, montado pelo sistema)</span>
        <p className="passo-a-passo">{passoDaSubetapa(props.etapa, s, d, props.nomeDaLinha, props.f)}</p>
      </div>
      <div className="botoes">
        <button type="button" className="botao" aria-label={`Tirar a sub-etapa ${numero}`} onClick={props.aoTirar}>
          Tirar
        </button>
      </div>
    </div>
  );
}

/** O passo a passo da sub-etapa na tela, com os nomes do Patrimônio, dos produtos e das linhas da estrutura (a regra é a do shared). */
function passoDaSubetapa(
  e: EtapaFicha,
  s: FT.Subetapa,
  d: Dados,
  nomeDaLinha: (x: ItemEstrutura) => string,
  f: Rascunho,
): string {
  const nomeDoProcesso = (id: string) => d.processos.find((p) => p.id === id)?.nome ?? "produção";
  return FT.passoAPasso(FT.nomeDaEtapaNoPasso(e, nomeDoProcesso), s, {
    bem: (id) => d.bens.find((b) => b.id === id)?.nome ?? "bem",
    produto: (id) => {
      const p = d.produtos.find((x) => x.id === id);
      return p ? p.descricao || p.nome : "produto";
    },
    linha: (id) => {
      const x = f.estrutura.find((y) => y.id === id);
      return x ? nomeDaLinha(x) : "ingrediente";
    },
  });
}

/** Os itens (1.2, a lista do * no desenho): bens do Patrimônio, produtos de embalagem ou de limpeza, ou as linhas da estrutura. */
function ItensDaSubetapa(props: {
  numero: string;
  s: FT.Subetapa;
  etapa: EtapaFicha;
  f: Rascunho;
  d: Dados;
  nomeDaLinha: (x: ItemEstrutura) => string;
  detalheDoItem: (x: ItemEstrutura) => string;
  aoMudar: (s: FT.Subetapa, parteDaEtapa?: Partial<EtapaFicha>) => void;
}) {
  const { s, d, numero, etapa: e } = props;
  if (s.tipo === "ingredientes") {
    const marcados = s.itens.map((i) => i.estruturaId).filter((x): x is string => Boolean(x));
    if (e.automatica)
      return marcados.length ? (
        <ul className="lista-simples" aria-label={`${numero} · Ingredientes`}>
          {marcados
            .map((id) => props.f.estrutura.find((y) => y.id === id))
            .filter((y): y is ItemEstrutura => Boolean(y))
            .map((y) => (
              <li key={y.id}>
                {props.nomeDaLinha(y)} · {props.detalheDoItem(y)}
              </li>
            ))}
        </ul>
      ) : (
        <p className="texto-suave">Nenhum ingrediente nesta etapa.</p>
      );
    return (
      <EscolhaVarias
        rotulo={`${numero} · Ingredientes`}
        opcoes={props.f.estrutura
          .filter((x) => x.produtoId)
          .map((x) => ({ valor: x.id, titulo: props.nomeDaLinha(x), detalhe: props.detalheDoItem(x) }))}
        marcados={marcados}
        aoMudar={(ids) =>
          props.aoMudar({ ...s, itens: ids.map((estruturaId) => ({ ...FT.itemVazio(), estruturaId })) })
        }
        vazio="Monte a estrutura primeiro."
      />
    );
  }
  if (s.tipo === "patrimonio") return <BensDaSubetapa {...props} />;
  // P-99, pergunta 2: a embalagem que já é linha da estrutura (e entra numa etapa) conta só lá.
  const dono = FT.donosDaEstrutura(props.f.etapas);
  const linhas = props.f.estrutura.filter((x) => dono.has(x.id));
  return (
    <ProdutosDaSubetapa
      numero={numero}
      s={s}
      produtos={d.produtos}
      naEstrutura={(id) =>
        FT.embalagemNaEstrutura(linhas, id, (ing, p) =>
          Boolean(d.r.ingredientes.find((i) => i.id === ing)?.produtoIds.includes(p)),
        )
      }
      aoMudar={(x) => props.aoMudar(x)}
    />
  );
}

/**
 * Os itens do Patrimônio, por categoria (máquinas e equipamentos, utensílios, mobiliário…). Na sub-etapa sem tarefa (o trabalho da etapa,
 * como o forno assando), os equipamentos que fazem o processo da etapa vêm marcados com "faz este processo". O 1º equipamento com ciclo
 * preenche a capacidade da etapa e o tempo da sub-etapa (a pessoa ajusta para este produto).
 */
function BensDaSubetapa(props: {
  numero: string;
  s: FT.Subetapa;
  etapa: EtapaFicha;
  d: Dados;
  aoMudar: (s: FT.Subetapa, parteDaEtapa?: Partial<EtapaFicha>) => void;
}) {
  const { s, d, numero, etapa: e } = props;
  const marcados = s.itens.map((i) => i.bemId).filter((x): x is string => Boolean(x));
  const visiveis = d.bens.filter((b) => b.situacao === "ativo" || marcados.includes(b.id));
  const nomesCategoria = new Map(PatrimonioDominio.CATEGORIAS_TODAS.map(([v, n]) => [v, n]));
  const grupos = new Map<string, BemResposta[]>();
  for (const b of visiveis) {
    const g = (b.categoria && nomesCategoria.get(b.categoria)) || "Sem categoria";
    grupos.set(g, [...(grupos.get(g) ?? []), b]);
  }
  const fazProcesso = (b: BemResposta) => Boolean(e.processoId && b.processoIds.includes(e.processoId));
  const trocar = (grupo: BemResposta[], ids: string[]) => {
    const doGrupo = new Set(grupo.map((b) => b.id));
    const fora = s.itens.filter((i) => !i.bemId || !doGrupo.has(i.bemId));
    const novos = ids.map((bemId) => s.itens.find((i) => i.bemId === bemId) ?? { ...FT.itemVazio(), bemId });
    const itens = [...fora, ...novos];
    const parte: Partial<EtapaFicha> = {};
    let sub: FT.Subetapa = { ...s, itens };
    // O 1º equipamento que faz o processo, numa etapa ainda sem principal, vira o principal e traz o ciclo dele.
    const semPrincipal = !FT.bensDaEtapa(e).some((b) => b.principal);
    const novo = ids.find((id) => !marcados.includes(id));
    const bem = novo ? d.bens.find((b) => b.id === novo) : undefined;
    if (bem && semPrincipal && fazProcesso(bem) && !s.tarefas.length) {
      sub = { ...sub, itens: itens.map((i) => ({ ...i, principal: i.bemId === bem.id })) };
      const ciclo = Array.isArray(bem.dados["ciclos"])
        ? (
            bem.dados["ciclos"] as {
              unidade?: string;
              minimo?: number | null;
              maximo?: number | null;
              tempoMin?: number | null;
            }[]
          )[0]
        : undefined;
      if (ciclo && e.capacidadeMax == null && e.capacidadeMin == null) {
        const u = ciclo.unidade === "G" ? "KG" : ciclo.unidade === "ML" ? "LT" : ciclo.unidade;
        if (u && (FT.UNIDADES_CAPACIDADE as readonly string[]).includes(u)) {
          const fator = ciclo.unidade === "G" || ciclo.unidade === "ML" ? 0.001 : 1;
          Object.assign(parte, {
            capacidadeUnidade: u as EtapaFicha["capacidadeUnidade"],
            capacidadeMin: ciclo.minimo != null ? ciclo.minimo * fator : null,
            capacidadeMax: ciclo.maximo != null ? ciclo.maximo * fator : null,
          });
        }
      }
      if (ciclo && Number(ciclo.tempoMin) > 0 && !(s.tempoMin > 0))
        sub = { ...sub, tempoMin: Number(ciclo.tempoMin), tempoModo: "por_ciclo" };
    }
    props.aoMudar(sub, parte);
  };
  if (!grupos.size) return <p className="texto-suave">Nenhum bem cadastrado no Patrimônio.</p>;
  // O grupo com o equipamento que faz o processo da etapa vem primeiro; os outros, pelo nome.
  const emOrdem = [...grupos].sort(
    ([a, la], [b, lb]) => Number(lb.some(fazProcesso)) - Number(la.some(fazProcesso)) || a.localeCompare(b, "pt-BR"),
  );
  return (
    <>
      {emOrdem.map(([nome, lista]) => (
        <EscolhaVarias
          key={nome}
          rotulo={`${numero} · ${nome}`}
          opcoes={[...lista]
            .sort((a, b) => Number(fazProcesso(b)) - Number(fazProcesso(a)) || a.nome.localeCompare(b.nome, "pt-BR"))
            .map((b) => ({
              valor: b.id,
              titulo: b.nome,
              ...(fazProcesso(b)
                ? { detalhe: "faz este processo" }
                : b.situacao !== "ativo"
                  ? { detalhe: "inativo" }
                  : {}),
            }))}
          marcados={marcados.filter((id) => lista.some((b) => b.id === id))}
          aoMudar={(ids) => trocar(lista, ids)}
        />
      ))}
    </>
  );
}

/** Quantas vezes a quantidade do item conta (o modo do tempo da sub-etapa: P-99, pergunta 2). */
const VEZES_DO_MATERIAL: Record<FT.ModoTempo, string> = {
  fixo: "Fixo: conta uma vez, em qualquer quantidade pedida.",
  por_unidade: "Por unidade: multiplica pela quantidade pedida.",
  por_ciclo: "Por ciclo: multiplica pelos ciclos da etapa.",
};
/**
 * Embalagem e Material de limpeza: os produtos do cadastro (comprados), pela busca, cada um com a quantidade e a unidade. Entram no custo
 * (P-99, pergunta 2; Zé, 22/12/2026) e não na nutrição nem no peso.
 */
function ProdutosDaSubetapa(props: {
  numero: string;
  s: FT.Subetapa;
  produtos: ProdutoResposta[];
  /** Já é linha da estrutura como Embalagem: conta só lá. */
  naEstrutura: (produtoId: string) => boolean;
  aoMudar: (s: FT.Subetapa) => void;
}) {
  const { s, numero } = props;
  const [busca, setBusca] = useState("");
  const marcados = s.itens.map((i) => i.produtoId).filter((x): x is string => Boolean(x));
  const nome = (p: ProdutoResposta) => p.descricao || p.nome;
  const termo = semAcento(busca.trim());
  const achados = termo
    ? props.produtos
        .filter(
          (p) =>
            p.status === "ativo" &&
            p.origem === "comprado" &&
            !marcados.includes(p.id) &&
            semAcento(nome(p)).includes(termo),
        )
        .slice(0, 8)
    : [];
  const paraConverter = (id: string): FT.ProdutoParaConverter => {
    const dd = props.produtos.find((x) => x.id === id)?.dados ?? {};
    const texto = (k: string) => (typeof dd[k] === "string" ? dd[k] : null);
    const qi = Number(dd["quantidadeIndividual"]);
    return {
      unidade: texto("unidade"),
      quantidadeIndividual: qi > 0 ? qi : null,
      unidadeIndividual: texto("unidadeIndividual"),
    };
  };
  const adicionar = (id: string) => {
    const unidade = FT.unidadePadraoDoMaterial(s.tipo, paraConverter(id));
    props.aoMudar({ ...s, itens: [...s.itens, { ...FT.itemVazio(), produtoId: id, unidade }] });
    setBusca("");
  };
  const mudarItem = (id: string, parte: Partial<FT.ItemSubetapa>) =>
    props.aoMudar({ ...s, itens: s.itens.map((i) => (i.produtoId === id ? { ...i, ...parte } : i)) });
  return (
    <div
      className="campo"
      role="group"
      aria-label={`${numero} · ${s.tipo === "embalagem" ? "Embalagens" : "Material de limpeza"}`}
    >
      {marcados.length ? (
        <ul className="lista-simples">
          {marcados.map((id) => {
            const p = props.produtos.find((x) => x.id === id);
            const item = s.itens.find((i) => i.produtoId === id)!;
            const conv = paraConverter(id);
            const unidade = item.unidade ?? FT.unidadePadraoDoMaterial(s.tipo, conv);
            const unidades = [...new Set([unidade, ...FT.unidadesDoMaterial(conv)])];
            return (
              <li key={id} aria-label={`${numero} · ${p ? nome(p) : "produto"}`}>
                <strong>{p ? nome(p) : "produto"}</strong>
                {props.naEstrutura(id) ? (
                  <p className="aviso" role="note">
                    Já está na estrutura como Embalagem: o custo conta só lá.
                  </p>
                ) : (
                  <>
                    <CampoNumero
                      rotulo="Quantidade"
                      valor={item.quantidade}
                      aoMudar={(quantidade) => mudarItem(id, { quantidade, unidade })}
                      dica={
                        item.quantidade == null
                          ? "Sem a quantidade, o custo deste item fica faltando."
                          : VEZES_DO_MATERIAL[s.tempoModo]
                      }
                    />
                    <Campo rotulo="Unidade">
                      {(q) =>
                        unidades.length > 1 ? (
                          <Select
                            id={q.id}
                            valor={unidade}
                            opcoes={unidades}
                            aoMudar={(v) => mudarItem(id, { unidade: v })}
                          />
                        ) : (
                          <input {...q} readOnly value={unidade} />
                        )
                      }
                    </Campo>
                  </>
                )}
                <button
                  type="button"
                  className="botao"
                  aria-label={`Tirar ${p ? nome(p) : "produto"} da sub-etapa ${numero}`}
                  onClick={() => props.aoMudar({ ...s, itens: s.itens.filter((i) => i.produtoId !== id) })}
                >
                  Tirar
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Campo rotulo={`${numero} · Buscar ${s.tipo === "embalagem" ? "embalagem" : "material de limpeza"}`}>
        {(p) => <input {...p} value={busca} autoComplete="off" onChange={(x) => setBusca(x.target.value)} />}
      </Campo>
      {achados.length ? (
        <div className="botoes">
          {achados.map((p) => (
            <button key={p.id} type="button" className="botao" onClick={() => adicionar(p.id)}>
              + {nome(p)}
            </button>
          ))}
        </div>
      ) : termo ? (
        <p className="texto-suave">Nenhum produto comprado com esse nome.</p>
      ) : null}
    </div>
  );
}
const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
/**
 * Bloco E2: quem pode fazer a etapa = os cargos ligados ao produto (posto do DP no setor responsável ou nos lugares dele) com nível igual
 * ou maior que o mínimo. Só mostra; o cronograma escolhe a pessoa entre eles.
 */
function QuemPodeFazer({
  ligados,
  nivelMinimo,
}: {
  ligados: QuemExecuta.CargoParaEtapa[];
  nivelMinimo: FT.NivelEtapa | null;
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
                {moeda(c.custo.maoDeObra)} · energia {moeda(c.custo.energia)} · embalagem e limpeza{" "}
                {moeda(c.custo.materiais)})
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
                {minutos(c.tempos.pessoaMin)} (tarefas {minutos(c.tempos.apoioMin)})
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
                      Pessoa (tarefas)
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
                      Embalagem e limpeza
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
                        <td className="numero">{moeda(x.materiais)}</td>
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
