import {
  AVISO_NOME_SEM_MEDIDA,
  avisoDoPrazo,
  limparNomeDoProduto,
  nomeForaDaRegra,
  ProdutoFiscal,
  ProdutoRegras,
  nomeDaOrdem,
  MAX_LOCAIS_VENDA,
  rotuloDaSituacao,
  type FichaResposta,
  type NivelCascata,
  type ProdutoResposta,
} from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { EscolhaNaArvore, VariosNaArvore, type NoArvore } from "../../componentes/Arvore";
import { Campo, EscolhaUnica, EscolhaVarias, Interruptor, lerNumero } from "../../componentes/Campos";
import { ArredondamentoPreco } from "./ArredondamentoPreco";
import { ComoSeCompra, legendaCompra } from "./ComoSeCompra";
import { EtapaComoSePede, hojeIso, unidadeDoPedido } from "./ComoSePede";
import { EstoqueCascata } from "./EstoqueCascata";
import { Linha, Secao, Select } from "./Partes";
import { reduzirFoto } from "../../componentes/foto";
import { Tela } from "../../moldura/Tela";
import { voltaSegura } from "../../navegacao";
import { LerCodigo } from "./LerCodigo";
import { BlocoSaneante, useSaneante } from "./Saneante";
import { BlocoIngrediente, useIngrediente } from "./Ingrediente";
import {
  AREAS_VENDA,
  DICAS,
  ETAPA,
  ETAPAS,
  FISCAIS_NO_TOPO,
  MEDIDAS_BASE,
  carregarOpcoes,
  classeDe,
  grupoDoPapel,
  tipoDe,
  deProduto,
  descricaoDe,
  fatorPrincipal,
  nomeFinalDe,
  errosDe,
  fiscalAtual,
  locaisDeVendaLivres,
  margemDoGrupo,
  moeda,
  lerMoeda,
  nomeDoBem,
  paraGravar,
  precoCalculado,
  precoDaMargem,
  vazio,
  vazioFabricado,
  type Erro,
  type HistoricoNome,
  type Opcoes,
  type Rascunho,
} from "./modelo";
import { Promocoes, comAgendada } from "./Promocoes";

// MER - Produtos, cadastro do produto (tela nova em React; substitui o formulário de dist/compras/telas-produto-form.js).
// Etapas: básico, produção, Como se pede (só o fabricado), loja, promoção, fiscal e revisão. Desde o Bloco B da Ficha do Produto
// (10/12/2026) o fabricado NASCE aqui (B1), com nome, marca, foto, grupo e gramatura (B2) e o Como se pede (B3/B4); a Ficha só mostra.
// O base não tem o que é de venda.

type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta" };

/** Bloco D: os níveis do estoque em cascata do fabricado (o base é quem tem). Sem conseguir ler, a tela não abre (não grava por cima). */
const niveisDoBase = (p: ProdutoResposta | null): Promise<NivelCascata[]> =>
  p?.origem === "fabricado"
    ? chamarApi<NivelCascata[]>(`/estoque-cascata/produto/${encodeURIComponent(p.id)}`)
    : Promise.resolve([]);

/**
 * Demanda de 21/12/2026, entrega 2 (Rodrigo, G2 9:32–11:41): o mesmo cadastro abre numa janela por cima da Ficha e da Ficha Técnica, só na
 * etapa Como se pede, sem a moldura da tela; ao salvar (o produto inteiro, pela mesma rota), avisa quem abriu e a pessoa continua onde estava.
 */
export type ProdutoNaJanela = { aoSalvar: () => void; aoFechar: () => void };
export function ProdutoForm({ produtoId, naJanela }: { produtoId: string | null; naJanela?: ProdutoNaJanela }) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [op, setOp] = useState<Opcoes | null>(null);
  const [produto, setProduto] = useState<ProdutoResposta | null>(null);
  // O Como se pede gravado (fabricado): a etapa parte dele e a situação e o prazo da ficha vêm daqui.
  const [ficha, setFicha] = useState<FichaResposta | null>(null);
  const [r, setR] = useState<Rascunho | null>(null);
  // ?etapa=N: abre direto numa etapa (ex.: a Ficha abre o Como se pede).
  const [etapa, setEtapa] = useState(() => {
    if (naJanela) return ETAPA.pedido;
    const n = Number(new URLSearchParams(window.location.search).get("etapa"));
    return Number.isInteger(n) && n > 0 && n < ETAPAS.length ? n : 0;
  });
  const [erros, setErros] = useState<Erro[]>([]);
  const [erroServidor, setErroServidor] = useState("");
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [forcar, setForcar] = useState(false);
  const [ver27, setVer27] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [erroFoto, setErroFoto] = useState("");
  // P-96: a margem pontual digitada por canal (só da tela; o gravado é o preço do canal).
  const [margensCanal, setMargensCanal] = useState<Record<string, string>>({});
  // Produto novo: "?origem=fabricacao" (a Ficha manda para cá) já abre o de fabricação própria.
  const [origemNova, setOrigemNova] = useState<"terceiros" | "fabricacao" | null>(() =>
    new URLSearchParams(window.location.search).get("origem") === "fabricacao" ? "fabricacao" : null,
  );
  // O rascunho como veio do servidor: diferente dele = há alteração não salva (abrir a Ficha perderia).
  const [salvoR, setSalvoR] = useState("");
  const volta = voltaSegura(new URLSearchParams(window.location.search).get("volta"));

  useEffect(() => {
    let ativo = true;
    Promise.all([
      carregarOpcoes(),
      produtoId ? chamarApi<ProdutoResposta>(`/produtos/item/${encodeURIComponent(produtoId)}`) : null,
    ])
      .then(async ([opcoes, p]) => {
        const [f, niveis] = await Promise.all([
          p?.origem === "fabricado" ? chamarApi<FichaResposta>(`/fichas/item/${encodeURIComponent(p.id)}`) : null,
          niveisDoBase(p),
        ]);
        if (!ativo) return;
        setOp(opcoes);
        setProduto(p);
        setFicha(f);
        const rasc = p
          ? deProduto(p, opcoes, f, niveis)
          : origemNova === "fabricacao"
            ? vazioFabricado(opcoes)
            : vazio(opcoes);
        const inicial = { ...rasc, promocoes: rasc.promocoes.map(comAgendada) };
        setR(inicial);
        setSalvoR(JSON.stringify(inicial));
        setCarga({ situacao: "pronta" });
      })
      .catch(
        (e: unknown) =>
          ativo && setCarga({ situacao: "erro", mensagem: e instanceof Error ? e.message : "Erro ao carregar." }),
      );
    return () => {
      ativo = false;
    };
    // origemNova só vale para a primeira carga (o produto novo); trocar depois não recarrega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [produtoId]);

  const classe = classeDe(produto, r, r ? tipoDe(r, produto) : "revenda");
  const novo = !produto;
  const titulo = novo
    ? r && !r.comprado
      ? "Novo produto de fabricação própria"
      : "Cadastro produto"
    : "Editar produto";
  const papelR = r?.papel ?? null;

  const nosGrupo: NoArvore[] = useMemo(() => {
    if (!op) return [];
    // Comprado: os grupos que não são de fabricação. Fabricado: o grupo FAB. PRÓPRIA do papel (final ou base), para escolher o subgrupo.
    const doPapel = classe.fabricado ? grupoDoPapel(op, papelR) : undefined;
    const grupos = classe.fabricado
      ? op.grupos.filter((g) => g.id === doPapel?.id)
      : op.grupos.filter((g) => !g.papelProducao || g.id === produto?.grupoId);
    return grupos.flatMap((g) => [
      {
        id: g.id,
        rotulo: g.nome + (g.ativo ? "" : " (inativo)"),
        caminho: [g.nome],
        nivel: 1,
        desabilitado: classe.fabricado || undefined,
      },
      ...g.subgrupos.map((s) => ({
        id: g.id + "|" + s.id,
        rotulo: s.nome + (s.ativo ? "" : " (inativo)"),
        caminho: [g.nome, s.nome],
        nivel: 2,
      })),
    ]);
  }, [op, produto, classe.fabricado, papelR]);
  const nosLocais: NoArvore[] = useMemo(
    () => (op ? op.nos.map((n) => ({ id: n.id, rotulo: n.nome, caminho: n.caminho, nivel: n.nivel })) : []),
    [op],
  );
  const saneante = useSaneante(produto?.id ?? null);
  const ingrediente = useIngrediente(produto?.id ?? null);

  if (carga.situacao !== "pronta" || !op || !r) {
    if (naJanela)
      return carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      );
    return (
      <Tela origem="mercadorias" titulo={titulo}>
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
  // Call com o Rodrigo (04/12/2026): um cadastro só. O produto novo começa escolhendo de onde vem, como o cliente escolhe PF ou PJ;
  // o de fabricação própria segue aqui mesmo (Bloco B, B1: final ou base, o Como se pede), o de terceiros pelas perguntas de compra.
  if (novo && origemNova === null) {
    return (
      <Tela origem="mercadorias" titulo="Novo produto" subtitulo="De onde vem este produto?">
        <EscolhaUnica
          rotulo="Este produto é…"
          valor={origemNova}
          aoEscolher={(v) => {
            setR(v === "fabricacao" ? vazioFabricado(op) : vazio(op));
            setOrigemNova(v);
          }}
          opcoes={[
            // Chamada com o Rodrigo de 11/12/2026 (P-92): as duas frases dele.
            {
              valor: "terceiros",
              titulo: "Produto de terceiros",
              detalhe:
                "Compra e vende sem mudar a forma do produto (comprado pronto de um fornecedor). Ex.: Coca-Cola 2 L",
            },
            {
              valor: "fabricacao",
              titulo: "Produto de fabricação própria",
              detalhe: "Fabrica, criando a estrutura do produto (pão, bolo, salgado, massa, recheio). Ex.: pão de sal",
            },
          ]}
        />
      </Tela>
    );
  }
  const rasc = r;
  const mudar = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => {
    setR((x) => (x ? { ...x, [k]: v } : x));
    setAviso("");
  };
  const dica = (t: string) => (rasc.habilitarAjuda ? t : undefined);
  const avisoDe = (campo: string) => erros.find((e) => e.campo === campo)?.mensagem;
  const descricao = descricaoDe(rasc);
  const preco = classe.vendido
    ? precoCalculado(op, rasc)
    : produto?.precoVenda != null
      ? Number(produto.precoVenda)
      : 0;
  const mg = margemDoGrupo(op, rasc);
  const fiscal = fiscalAtual(op, rasc, (produto?.dados["fiscal"] ?? {}) as Record<string, unknown>);
  const ean = rasc.codigoBarras.replace(/\D/g, "");
  const outroComEan =
    ean.length >= 6 ? op.catalogo.find((x) => x.id !== produto?.id && String(x.codigoBarras ?? "") === ean) : undefined;
  const valorGrupo = rasc.grupoId ? rasc.grupoId + (rasc.subgrupoId ? "|" + rasc.subgrupoId : "") : "";
  const custoUnitario = (lerMoeda(rasc.custo) ?? 0) / (fatorPrincipal(rasc) || 1);
  const saldo = produto ? op.saldo(produto.id) : 0;
  const historico = produto
    ? [
        ...op.historicoAntigo(produto.id),
        ...((Array.isArray(produto.dados["historicoNomes"]) ? produto.dados["historicoNomes"] : []) as HistoricoNome[]),
      ].sort((a, b) => String(b.alteradoEm).localeCompare(String(a.alteradoEm)))
    : [];

  // A etapa "Como se pede" é só do fabricado (B3/B4). Um caminho só: o "modo Ficha" (Etapas 2 a 4 da Ficha abertas aqui) saiu no Bloco B.
  const visiveis = ETAPAS.map((_, i) => i).filter((i) => i !== ETAPA.pedido || classe.fabricado);
  const etapaAtual = visiveis.includes(etapa) ? etapa : (visiveis[0] ?? 0);
  const rotuloDe = (i: number) => ETAPAS[i] ?? "";
  const posicao = visiveis.indexOf(etapaAtual);
  const temRegra = Boolean(ficha?.comoSePede);

  function ir(n: number) {
    if (!visiveis.includes(n)) return;
    setEtapa(Math.max(0, Math.min(ETAPAS.length - 1, n)));
    window.scrollTo({ top: 0 });
  }

  async function salvar(mesmoAssim = forcar) {
    setErroServidor("");
    setAviso("");
    const lista = errosDe(rasc, classe, novo, Boolean(produto?.grupoId), op!, temRegra);
    setErros(lista);
    const primeiro = lista[0];
    if (primeiro) {
      // Na janela só há o Como se pede: o que falta em outra etapa é dito com o nome dela (corrige-se no cadastro do produto).
      if (naJanela && primeiro.etapa !== ETAPA.pedido) {
        setErroServidor(`No cadastro do produto, etapa ${rotuloDe(primeiro.etapa)}: ${primeiro.mensagem}`);
        return;
      }
      setErroServidor(primeiro.mensagem);
      ir(primeiro.etapa);
      return;
    }
    // Duplicidade na criação (S1): nome igual e os parecidos, com "cadastrar mesmo assim". O código de barras igual não tem "mesmo
    // assim" desde 21/12/2026 (P-72, resposta 6: a trava; o servidor também recusa).
    if (novo) {
      const dup = ProdutoRegras.checarDuplicidade(
        { nomeCatalogo: rasc.nome, codigoBarras: ean },
        op!.catalogo.map((x) => ({ ...x, nomeCatalogo: x.nome })),
      );
      if (dup.porBarras || (!mesmoAssim && (dup.bloqueia || dup.parecidos.length))) {
        setErroServidor("duplicidade");
        return;
      }
    }
    setSalvando(true);
    try {
      const corpo = paraGravar(op!, rasc, produto, classe, temRegra);
      const salvo = produto
        ? await chamarApi<ProdutoResposta>(`/produtos/item/${encodeURIComponent(produto.id)}`, { metodo: "PUT", corpo })
        : await chamarApi<ProdutoResposta>("/produtos", { metodo: "POST", corpo });
      const ag = salvo.agenda;
      setProduto(salvo);
      // O fabricado relê o Como se pede gravado (a situação da ficha pode ter mudado; as bases da lista também).
      const [f, niveis] = await Promise.all([
        salvo.origem === "fabricado" ? chamarApi<FichaResposta>(`/fichas/item/${encodeURIComponent(salvo.id)}`) : null,
        niveisDoBase(salvo),
      ]);
      setFicha(f);
      const rs = deProduto(salvo, op!, f, niveis);
      const depois = { ...rs, promocoes: rs.promocoes.map(comAgendada) };
      setR(depois);
      setSalvoR(JSON.stringify(depois));
      setForcar(false);
      // O saneante grava pela rota própria, depois do produto (só no produto já cadastrado).
      const avisoSaneante = novo ? "" : await saneante.gravar(salvo.id);
      // P-92: o ingrediente da ficha técnica grava pela rota do MER - Ingredientes, depois do produto.
      const avisoIngrediente = rasc.comprado && rasc.insumo ? await ingrediente.gravar(salvo.id) : "";
      if (avisoSaneante || avisoIngrediente) setErroServidor(avisoSaneante || avisoIngrediente);
      setAviso(
        (novo ? "Produto salvo com o código " + salvo.codigoInterno + "." : "Produto salvo.") +
          (ag?.total
            ? " " + ag.total + (ag.total === 1 ? " compromisso na Agenda." : " compromissos na Agenda.")
            : "") +
          (ag?.falhas.length ? " A Agenda não aceitou: " + ag.falhas[0] : ""),
      );
      if (naJanela && !avisoSaneante && !avisoIngrediente) naJanela.aoSalvar();
      if (novo)
        window.history.replaceState(
          null,
          "",
          "/novo/produtos/" + encodeURIComponent(salvo.id) + window.location.search,
        );
    } catch (e) {
      setErroServidor(e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível salvar no servidor.");
    } finally {
      setSalvando(false);
    }
  }

  const dup =
    erroServidor === "duplicidade"
      ? ProdutoRegras.checarDuplicidade(
          { nomeCatalogo: rasc.nome, codigoBarras: ean },
          op.catalogo.map((x) => ({ ...x, nomeCatalogo: x.nome })),
        )
      : null;

  /* ---------- Etapas ---------- */
  // O fabricado não é comprado: "como se compra" só aparece se ele já estiver liberado para compra (dado antigo).
  const seCompra = !classe.fabricado || rasc.liberadoCompra;
  /** B1: escolher final ou base escolhe o grupo de fabricação do papel (o subgrupo volta a ser escolhido). */
  const escolherPapel = (papel: "final" | "base", insumo = papel === "base") => {
    const g = grupoDoPapel(op, papel);
    setR({ ...rasc, papel, insumo, grupoId: g?.id ?? "", subgrupoId: g?.id === rasc.grupoId ? rasc.subgrupoId : "" });
    setAviso("");
  };
  /**
   * P-92 (chamada com o Rodrigo, 11/12/2026): os quatro caminhos. Terceiros: Venda / final e/ou Transformação / ingrediente.
   * Fabricação própria: Venda / final e/ou Transformação / base. "Pode ser os dois": o fabricado final que também é base fica com o papel
   * final (vendido, com o modelo de pedido) e marcado como insumo, e entra em outras fichas como base.
   */
  const marcadosDoCaminho = classe.fabricado
    ? [
        ...(rasc.papel === "final" ? ["final"] : []),
        ...(rasc.papel === "base" || (rasc.papel === "final" && rasc.insumo) ? ["base"] : []),
      ]
    : [...(rasc.vendido ? ["final"] : []), ...(rasc.insumo ? ["base"] : [])];
  const mudarCaminho = (v: string[]) => {
    const final = v.includes("final");
    const base = v.includes("base");
    if (classe.fabricado) {
      if (final) escolherPapel("final", base);
      else if (base) escolherPapel("base", true);
      else setR({ ...rasc, papel: null, insumo: false });
      return;
    }
    setR({ ...rasc, vendido: final, insumo: base });
    setAviso("");
  };
  const perguntaDoCaminho = (
    <EscolhaVarias
      rotulo="Para que é este produto? (pode marcar os dois)"
      marcados={marcadosDoCaminho}
      aviso={avisoDe("papel")}
      aoMudar={mudarCaminho}
      opcoes={
        classe.fabricado
          ? [
              {
                valor: "final",
                titulo: "Venda / final",
                detalhe: "Fabrica → vende (ex.: pão de sal, brigadeiro individual)",
              },
              {
                valor: "base",
                titulo: "Transformação / base",
                detalhe: "Fabrica → transforma: entra em outros produtos (ex.: massa de brigadeiro, polpa de abacaxi)",
              },
            ]
          : [
              { valor: "final", titulo: "Venda / final", detalhe: "Compra → vende (ex.: Coca-Cola 2 L)" },
              {
                valor: "base",
                titulo: "Transformação / ingrediente",
                detalhe: "Compra → transforma: entra na ficha técnica (ex.: farinha, abacaxi)",
              },
            ]
      }
    />
  );
  const geral = (
    <>
      <Secao titulo="Produto" sub="Identificação e apresentação no catálogo">
        <Interruptor
          rotulo="Situação do produto"
          ligado={rasc.ativo}
          textos={["Ativo", "Inativo"]}
          aoMudar={(v) => setR({ ...rasc, ativo: v, liberadoCompra: v ? rasc.liberadoCompra : false })}
        />
        <small className="campo-dica">Produto inativo sai de uso nesta loja. Nada é apagado.</small>
        {perguntaDoCaminho}
        {rasc.comprado ? (
          <Interruptor
            rotulo="Embalagem ou material de uso?"
            ligado={rasc.materialUso}
            aoMudar={(v) => mudar("materialUso", v)}
          />
        ) : null}
        <Interruptor
          rotulo="Habilitar ajuda"
          ligado={rasc.habilitarAjuda}
          aoMudar={(v) => mudar("habilitarAjuda", v)}
        />
        {seCompra ? (
          <>
            <Interruptor
              rotulo="Liberado para compra"
              ligado={rasc.liberadoCompra}
              aoMudar={(v) => mudar("liberadoCompra", v)}
            />
            <small className="campo-dica">Só produto liberado aparece no agendamento e na solicitação de compra.</small>
          </>
        ) : null}
        <div className="campo foto-linha">
          <span className="rotulo">Foto</span>
          {rasc.fotoUrl ? (
            <img className="foto-previa" src={rasc.fotoUrl} alt={"Foto de " + (rasc.nome || "produto")} />
          ) : (
            <small className="campo-dica">Sem foto.</small>
          )}
          <div className="botoes">
            <label className="botao">
              {rasc.fotoUrl ? "Trocar foto" : "Adicionar foto"}
              <input
                className="escondido"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const a = e.target.files?.[0];
                  if (!a) return;
                  setErroFoto("");
                  reduzirFoto(a).then(
                    (u) => mudar("fotoUrl", u),
                    (er: unknown) => setErroFoto(er instanceof Error ? er.message : "Não foi possível ler a foto."),
                  );
                }}
              />
            </label>
            {rasc.fotoUrl ? (
              <button type="button" className="botao" onClick={() => mudar("fotoUrl", null)}>
                Tirar foto
              </button>
            ) : null}
          </div>
          {erroFoto ? (
            <small className="campo-aviso" role="alert">
              {erroFoto}
            </small>
          ) : null}
        </div>
        <Campo
          rotulo="Código de barras"
          dica={
            dica(DICAS.codigoBarras) ??
            (novo ? "Sem EAN? Deixe vazio: ao salvar, o código interno gerado entra aqui." : undefined)
          }
          aviso={
            outroComEan
              ? "Já existe " +
                outroComEan.nome +
                " com este código de barras neste catálogo. Confira antes de cadastrar de novo."
              : produto?.barrasRepetido && ean === (produto.codigoBarras ?? "")
                ? "Este código de barras é igual ao de um produto inativo (o “!” da lista). Busque o código na lista com os inativos para achar qual."
                : undefined
          }
        >
          {(p) => (
            <div className="campo-com-botao">
              <input
                {...p}
                inputMode="numeric"
                maxLength={20}
                value={rasc.codigoBarras}
                onChange={(e) => mudar("codigoBarras", e.target.value.replace(/\D/g, ""))}
              />
              <button type="button" className="botao" onClick={() => setLendo(true)}>
                Ler pela câmera
              </button>
            </div>
          )}
        </Campo>
        {lendo ? (
          <LerCodigo
            aoLer={(v) => {
              mudar("codigoBarras", v.replace(/\D/g, ""));
              setLendo(false);
            }}
            aoFechar={() => setLendo(false)}
          />
        ) : null}
        {produto ? (
          <Campo rotulo="Código interno">{(p) => <input {...p} readOnly value={produto.codigoInterno} />}</Campo>
        ) : null}
      </Secao>
      {/* P-92: 1º o código de barras, 2º a embalagem de como se compra, depois a marca e o nome (o nome estruturado vai se montando). */}
      {seCompra ? <ComoSeCompra rasc={rasc} setR={setR} aviso={avisoDe} /> : null}
      {rasc.comprado && rasc.insumo ? (
        <BlocoIngrediente s={ingrediente} rasc={rasc} setR={setR} aviso={avisoDe} />
      ) : null}
      <Secao titulo="Marca e nome" sub="O nome final e a descrição se montam sozinhos">
        <Linha>
          <Campo rotulo="Marca" dica={dica(DICAS.marca)}>
            {(p) => <input {...p} maxLength={60} value={rasc.marca} onChange={(e) => mudar("marca", e.target.value)} />}
          </Campo>
          <Campo
            rotulo="Nome do produto *"
            dica={dica(DICAS.nome)}
            // G1.03 / RN03 (pedido do Zé de 08/12/2026): número e unidade de medida não entram no nome. O nome antigo fora da regra
            // mostra o aviso; ao mexer no nome, o que estiver fora sai.
            aviso={avisoDe("nome") ?? (nomeForaDaRegra(rasc.nome) ? AVISO_NOME_SEM_MEDIDA : undefined)}
          >
            {(p) => (
              <input
                {...p}
                maxLength={200}
                value={rasc.nome}
                onChange={(e) => mudar("nome", limparNomeDoProduto(e.target.value).nome)}
                onBlur={(e) => mudar("nome", limparNomeDoProduto(e.target.value, true).nome)}
              />
            )}
          </Campo>
        </Linha>
        {seCompra ? null : (
          <Linha>
            <Campo
              rotulo={classe.fabricado ? "Cada unidade pesa quanto? (opcional)" : "Gramatura"}
              dica={
                classe.fabricado
                  ? "Entra na descrição e no nome final (ex.: PÃO DE SAL 50 G). Vazio: sem peso na descrição."
                  : dica(DICAS.gramatura)
              }
              aviso={avisoDe("gramatura")}
            >
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  placeholder={classe.fabricado ? "Ex.: 50" : undefined}
                  value={rasc.gramatura}
                  onChange={(e) => mudar("gramatura", e.target.value)}
                />
              )}
            </Campo>
            <Campo
              rotulo={classe.fabricado ? "Em quê? *" : "Medida base *"}
              dica={dica(DICAS.medida)}
              aviso={avisoDe("medida")}
            >
              {(p) => (
                <Select
                  id={p.id}
                  valor={rasc.medida}
                  vazio="Selecione"
                  opcoes={MEDIDAS_BASE.filter((m) => op.unidades.includes(m) || m === rasc.medida)}
                  aoMudar={(v) => mudar("medida", v)}
                />
              )}
            </Campo>
          </Linha>
        )}
        <Linha>
          <Campo
            rotulo="Vai para balança? *"
            dica="Novos produtos começam em Não. Para produtos já existentes, confira o cadastro SIA; a medida KG não define este campo."
          >
            {(p) => (
              <Select
                id={p.id}
                valor={rasc.balanca ? "sim" : "nao"}
                opcoes={[
                  ["nao", "Não"],
                  ["sim", "Sim"],
                ]}
                aoMudar={(v) => mudar("balanca", v === "sim")}
              />
            )}
          </Campo>
          {rasc.balanca ? (
            <>
              <Campo rotulo="Tecla da balança" dica="Valor fixo 000 confirmado para a TNP.">
                {(p) => <input {...p} readOnly value="000" />}
              </Campo>
              <Campo
                rotulo="Validade na balança (dias) *"
                dica="Informe o número de dias definido para este produto."
                aviso={avisoDe("validadeBalanca")}
              >
                {(p) => (
                  <input
                    {...p}
                    type="number"
                    min={0}
                    max={999}
                    step={1}
                    value={rasc.validadeBalanca}
                    onChange={(e) => mudar("validadeBalanca", e.target.value)}
                  />
                )}
              </Campo>
            </>
          ) : null}
        </Linha>
        {rasc.comprado ? (
          <Linha>
            <Campo
              rotulo="Conteúdo da venda"
              dica="Como vem na embalagem de venda. Ex.: 360 (UN), 85 (G), 2 (LT). Vazio se for só o nome."
              aviso={avisoDe("vendaQtd")}
            >
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  value={rasc.vendaQtd}
                  onChange={(e) => mudar("vendaQtd", e.target.value.replace(/[^\d,]/g, ""))}
                />
              )}
            </Campo>
            <Campo rotulo="Em quê? *" aviso={avisoDe("vendaUnidade")}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={rasc.vendaUnidade}
                  vazio="Selecione"
                  opcoes={[
                    ...ProdutoRegras.UNIDADES_VENDA,
                    ...(rasc.vendaUnidade &&
                    !(ProdutoRegras.UNIDADES_VENDA as readonly string[]).includes(rasc.vendaUnidade)
                      ? [rasc.vendaUnidade]
                      : []),
                  ]}
                  aoMudar={(v) => mudar("vendaUnidade", v)}
                />
              )}
            </Campo>
          </Linha>
        ) : null}
        <Campo
          rotulo={rasc.comprado ? "Referência de venda (automática)" : "Nome final (automático)"}
          dica="Nome + conteúdo, sem a marca. Ex.: CX DE OVOS 360 UN."
        >
          {(p) => <input {...p} readOnly value={nomeFinalDe(rasc)} />}
        </Campo>
        <Campo rotulo="Descrição (automática)">{(p) => <input {...p} readOnly value={descricao} />}</Campo>
        {produto ? (
          <details className="historico">
            <summary>Histórico de nomes</summary>
            {historico.length ? (
              <ul className="lista">
                {historico.slice(0, 200).map((h, i) => (
                  <li key={i} className="item">
                    <span className="item-principal">
                      {h.nomeAnterior} → {h.nomeNovo}
                      <small>
                        {new Date(h.alteradoEm).toLocaleString("pt-BR")} · {h.alteradoPor || "Usuário removido"}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-suave">Nenhuma alteração de nome registrada.</p>
            )}
          </details>
        ) : null}
      </Secao>
    </>
  );

  // E2.02: o grupo aparece na etapa de produção do cadastro.
  const campoGrupo = (
    <Campo
      rotulo="Grupo de mercadorias *"
      aviso={avisoDe("grupo")}
      dica={
        classe.fabricado
          ? 'O grupo de fabricação vem de "Para que é este produto?" (Cadastro básico); aqui se escolhe só o subgrupo.'
          : "Grupo ou subgrupo do cadastro MER - Grupos de Mercadorias. Quando o subgrupo tem regra própria, ela vale no lugar da do grupo. Produto de fabricação própria é cadastrado como novo (Novo produto › Produto de fabricação própria)."
      }
    >
      {() => (
        <EscolhaNaArvore
          rotulo="Grupo de mercadorias"
          titulo="Grupo de mercadorias do produto"
          nos={nosGrupo}
          valor={valorGrupo}
          vazio="Selecione o grupo ou subgrupo"
          semNos="Nenhum grupo de mercadorias cadastrado em Saídas › Cadastros Geral › MER - Grupos de Mercadorias."
          aoEscolher={(v) => {
            const [g = "", s = ""] = v.split("|");
            const n = {
              ...rasc,
              grupoId: classe.fabricado ? (grupoDoPapel(op, rasc.papel)?.id ?? rasc.grupoId) : g,
              subgrupoId: s,
            };
            const m = margemDoGrupo(op, n);
            setR({ ...n, margem: m != null ? String(Math.round(m * 10000) / 100).replace(".", ",") : n.margem }); // S1: trocar o grupo copia a margem padrão
          }}
        />
      )}
    </Campo>
  );

  const producao = (
    <>
      <Secao titulo={classe.fabricado ? "O que é este produto?" : "Transferência"}>
        {classe.fabricado ? (
          <p className="texto-suave">
            {rasc.papel === "base"
              ? "Transformação / base: entra em outros produtos (Para que é este produto?, no Cadastro básico)."
              : rasc.insumo
                ? "Venda / final e também Transformação / base: é vendido e entra em outros produtos."
                : "Venda / final: produto vendido (Para que é este produto?, no Cadastro básico)."}
          </p>
        ) : null}
        <Interruptor
          rotulo="Transferível entre unidades?"
          ligado={rasc.transferivel}
          aoMudar={(v) => mudar("transferivel", v)}
        />
      </Secao>
      <Secao titulo="Grupo de mercadorias" sub="Define a regra fiscal e a margem padrão">
        {campoGrupo}
      </Secao>
      {seCompra ? <BlocoSaneante s={saneante} novo={novo} /> : null}
    </>
  );

  const nosLugares = nosLocais.filter((n) => n.nivel > 1);
  const nosAreas = nosLocais.filter((n) => n.nivel === 1);
  const areaId = op.nos.find((n) => n.nivel === 1 && n.nome === rasc.areaEstoque)?.id ?? "";
  const livres = locaisDeVendaLivres(op, rasc.locaisVendaIds);
  // B4: no fabricado, o estoque mínimo e o máximo são do "pede ao estoque" (etapa Como se pede): aqui só se leem.
  const notaFicha = classe.fabricado ? "No fabricado, vem do Como se pede (Pede ao estoque)." : undefined;
  const loja = (
    <Secao titulo="Desta loja" sub="Estoque, pontos de venda e preço">
      <>
        <Campo rotulo="Setor de estoque" dica={dica(DICAS.setorEstoque) ?? "Escolhido na árvore Área / Setor do S2."}>
          {() => (
            <EscolhaNaArvore
              rotulo="Setor de estoque"
              titulo="Setor de estoque do produto"
              nos={nosLocais}
              valor={rasc.localId}
              vazio="Selecione o setor"
              limpar
              textoDoValor={
                !rasc.localId && rasc.setorEstoqueTexto
                  ? rasc.setorEstoqueTexto + " (sem vínculo na árvore)"
                  : undefined
              }
              aoEscolher={(v) => setR({ ...rasc, localId: v, setorEstoqueTexto: v ? "" : rasc.setorEstoqueTexto })}
            />
          )}
        </Campo>
        <Campo rotulo="Área">
          {() => (
            <EscolhaNaArvore
              rotulo="Área"
              titulo="Área do produto"
              nos={nosAreas}
              valor={areaId}
              vazio="Selecione a área"
              limpar
              textoDoValor={!areaId && rasc.areaEstoque ? rasc.areaEstoque + " (sem vínculo na árvore)" : undefined}
              aoEscolher={(v) => mudar("areaEstoque", op.nos.find((n) => n.id === v)?.nome ?? "")}
            />
          )}
        </Campo>
        <Campo
          rotulo="Lugares do produto"
          dica="Setores e subsetores onde o produto está. É o mesmo vínculo do DES - Organograma Multifuncional."
        >
          {() => (
            <VariosNaArvore
              rotulo="Lugares do produto"
              titulo="Lugares do produto"
              nos={nosLugares}
              valores={rasc.lugarIds}
              aoMudar={(v) => mudar("lugarIds", v)}
            />
          )}
        </Campo>
        <Linha>
          <Campo rotulo="Estoque mín." dica={notaFicha ?? dica(DICAS.estoqueMin)} aviso={avisoDe("estoqueMin")}>
            {(p) => (
              <input
                {...p}
                type="number"
                min={0}
                step="any"
                readOnly={classe.fabricado}
                value={rasc.estoqueMin}
                onChange={(e) => mudar("estoqueMin", e.target.value)}
              />
            )}
          </Campo>
          <Campo rotulo="Estoque máx." dica={notaFicha ?? dica(DICAS.estoqueMax)} aviso={avisoDe("estoqueMax")}>
            {(p) => (
              <input
                {...p}
                type="number"
                min={0}
                step="any"
                readOnly={classe.fabricado}
                value={rasc.estoqueMax}
                onChange={(e) => mudar("estoqueMax", e.target.value)}
              />
            )}
          </Campo>
        </Linha>
      </>
      {classe.vendido ? (
        <>
          <div className="campo" role="group" aria-labelledby="rotulo-locais-venda">
            <span id="rotulo-locais-venda" className="rotulo">
              Locais de venda
            </span>
            {rasc.locaisVendaIds.length ? (
              <ol className="locais-venda">
                {rasc.locaisVendaIds.map((id, i) => (
                  <li key={id} className="locais-venda-item">
                    <span className="locais-venda-ordem">{nomeDaOrdem(i)}</span>
                    <span className="locais-venda-nome">{nomeDoBem(op, id)}</span>
                    {i > 0 ? (
                      <button
                        type="button"
                        className="botao"
                        onClick={() => {
                          const l = [...rasc.locaisVendaIds];
                          l.splice(i - 1, 0, l.splice(i, 1)[0]!);
                          mudar("locaisVendaIds", l);
                        }}
                      >
                        Subir
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="botao-icone botao-perigo"
                      aria-label={"Tirar " + nomeDoBem(op, id) + " dos locais de venda"}
                      onClick={() =>
                        mudar(
                          "locaisVendaIds",
                          rasc.locaisVendaIds.filter((x) => x !== id),
                        )
                      }
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
            <select
              aria-label="Adicionar local de venda"
              value=""
              disabled={!livres.length || rasc.locaisVendaIds.length >= MAX_LOCAIS_VENDA}
              onChange={(e) => e.target.value && mudar("locaisVendaIds", [...rasc.locaisVendaIds, e.target.value])}
            >
              <option value="">
                {livres.length ? "Adicionar balcão ou vitrine" : "Nenhum outro balcão ou vitrine no Patrimônio"}
              </option>
              {livres.map((b) => (
                <option key={b.id} value={b.id}>
                  {nomeDoBem(op, b.id)}
                </option>
              ))}
            </select>
            <small className="campo-dica">
              {(rasc.locaisVendaIds.length ? "O primeiro da lista é o local primário. " : "Sem local de venda. ") +
                "Vêm de RET - Patrimônios, grupo Vitrines / Balcões."}
              {!rasc.locaisVendaIds.length && produto && (produto.dados["localVenda1"] || produto.dados["localVenda2"])
                ? " Antes estava escrito: " +
                  [produto.dados["localVenda1"], produto.dados["localVenda2"]]
                    .filter(Boolean)
                    .map((t) => '"' + String(t) + '"')
                    .join(" e ") +
                  " (fica guardado)."
                : ""}
            </small>
          </div>
          {/* O setor de venda em texto livre saiu: os locais de venda acima são o único caminho (o texto antigo fica guardado). */}
          <Campo rotulo="Área da loja (Relatório Gerentes)">
            {(p) => (
              <Select
                id={p.id}
                valor={rasc.areaVenda}
                vazio="Sem área"
                opcoes={AREAS_VENDA}
                aoMudar={(v) => mudar("areaVenda", v)}
              />
            )}
          </Campo>
        </>
      ) : null}
      <Campo rotulo="Custo" dica="Custo da embalagem de compra.">
        {(p) => (
          <input
            {...p}
            inputMode="decimal"
            placeholder="R$ 0,00"
            value={rasc.custo}
            onChange={(e) => mudar("custo", e.target.value)}
          />
        )}
      </Campo>
      {classe.vendido ? (
        <>
          <Linha>
            <Campo
              rotulo="Margem (%)"
              aviso={avisoDe("margem")}
              dica={
                mg != null
                  ? "Padrão do grupo: " +
                    String(Math.round(mg * 10000) / 100).replace(".", ",") +
                    "% — vazio usa esse valor, 0 vende pelo custo."
                  : "Ex.: 70 = 70%. Vazio = sem margem própria."
              }
            >
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  value={rasc.margem}
                  onChange={(e) => mudar("margem", e.target.value)}
                />
              )}
            </Campo>
            <Campo rotulo="V. Venda pontual">
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  placeholder="R$ 0,00"
                  disabled={rasc.auto}
                  value={rasc.pontual}
                  onChange={(e) => mudar("pontual", e.target.value)}
                />
              )}
            </Campo>
          </Linha>
          <Interruptor rotulo="Calcular venda automático" ligado={rasc.auto} aoMudar={(v) => mudar("auto", v)} />
          <Campo rotulo="V. Venda (calculado)" dica="Recalculado ao salvar: prévia e valor gravado nunca divergem.">
            {(p) => <input {...p} readOnly value={moeda(preco)} />}
          </Campo>
          <ArredondamentoPreco
            valor={op.arredondamentoPreco}
            aoMudar={(passo) => setOp({ ...op, arredondamentoPreco: passo })}
          />
          {op.canais.length ? (
            <div className="campo canais" role="group" aria-labelledby="rotulo-canais">
              <span id="rotulo-canais" className="rotulo">
                Preço por canal de venda
              </span>
              {op.canais.map((cn) => {
                const v = rasc.precosCanal[cn.id] ?? "";
                const pc = (lerMoeda(v) ?? 0) > 0 ? lerMoeda(v)! : preco;
                const ind = ProdutoRegras.indicadoresDoCanal({ custoUnitario, preco: pc });
                return (
                  <Campo
                    key={cn.id}
                    rotulo={"Preço " + cn.nome}
                    aviso={avisoDe("canal-" + cn.id)}
                    dica={
                      ind.cmv == null
                        ? "Sem custo ou sem preço: CMV e margem aparecem quando os dois existirem."
                        : "CMV " +
                          (ind.cmv * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) +
                          "% · margem " +
                          ((ind.margem ?? 0) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) +
                          "%" +
                          ((lerMoeda(v) ?? 0) > 0 ? "" : " (pelo V. Venda)")
                    }
                  >
                    {(p) => (
                      <div className="preco-canal">
                        <input
                          {...p}
                          inputMode="decimal"
                          placeholder="Igual ao V. Venda"
                          value={v}
                          onChange={(e) => {
                            setMargensCanal((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== cn.id)));
                            mudar("precosCanal", { ...rasc.precosCanal, [cn.id]: e.target.value });
                          }}
                        />
                        <input
                          inputMode="decimal"
                          aria-label={"Margem pontual " + cn.nome + " (%)"}
                          placeholder="Margem %"
                          value={
                            margensCanal[cn.id] ??
                            ((lerMoeda(v) ?? 0) > 0 && ind.margem != null
                              ? String(Math.round(ind.margem * 1000) / 10).replace(".", ",")
                              : "")
                          }
                          onChange={(e) => {
                            const t = e.target.value.replace(/[^\d,]/g, "");
                            setMargensCanal({ ...margensCanal, [cn.id]: t });
                            const m = lerNumero(t);
                            const novo = m != null && t !== "" ? precoDaMargem(op, rasc, m) : 0;
                            mudar("precosCanal", {
                              ...rasc.precosCanal,
                              [cn.id]: novo > 0 ? novo.toFixed(2).replace(".", ",") : "",
                            });
                          }}
                        />
                      </div>
                    )}
                  </Campo>
                );
              })}
              <small className="campo-dica">
                Canais = subgrupos de VND - Grupos de Vendas. Digite o preço ou a margem pontual do canal (o preço sai
                do custo da unidade × (1 + margem), com o arredondamento da loja). CMV % = custo ÷ preço do canal;
                margem = preço ÷ custo − 1.
              </small>
            </div>
          ) : null}
        </>
      ) : (
        <p className="texto-suave">
          Produto base: não é vendido, por isso não tem preço de venda, local de venda nem promoção.
        </p>
      )}
      {produto ? (
        <Campo rotulo="Estoque atual" dica="Só o recebimento conferido altera o saldo.">
          {(p) => (
            <input
              {...p}
              readOnly
              value={saldo.toLocaleString("pt-BR") + " " + String(produto.dados["unidade"] ?? "")}
            />
          )}
        </Campo>
      ) : null}
    </Secao>
  );

  const promocao = classe.promocao ? (
    <Promocoes promocoes={rasc.promocoes} precoVenda={preco} aoMudar={(v) => mudar("promocoes", v)} />
  ) : (
    <Secao titulo="Promoção">
      <p className="texto-suave">
        {classe.vendido
          ? "Promoção vale para produto vendido na loja e para o fabricado final. Este produto está só como insumo (etapa 2)."
          : "O produto base não é vendido: não tem promoção."}
      </p>
    </Secao>
  );

  const fx = fiscal.fiscal;
  const leitura = (k: string) => (fx[k] == null || fx[k] === "" ? "—" : String(fx[k]));
  const fiscalEtapa = (
    <Secao titulo="Fiscal" sub="Classificação puxada pelo grupo de mercadorias">
      <p className={"aviso " + (fiscal.resultado.estado === "completo" ? "aviso-ok" : "")} role="status">
        {ProdutoFiscal.ESTADOS[fiscal.resultado.estado] ?? fiscal.resultado.estado}
        {fiscal.resultado.estado !== "completo" ? " · " + fiscal.resultado.motivo : ""}
      </p>
      {fiscal.resultado.classificacao ? (
        <p className="texto-suave">
          Regra automática: {fiscal.resultado.classificacao.tributacaoSimples} · CST{" "}
          {fiscal.resultado.classificacao.cstPisCofins} · Simples {fiscal.resultado.classificacao.aliquotaSimples}% ·
          ICMS RE {fiscal.resultado.classificacao.icmsRe}% · Base {fiscal.resultado.classificacao.baseFiscal} · Fonte:{" "}
          {fiscal.resultado.classificacao.origem === "produto"
            ? "produto"
            : fiscal.resultado.classificacao.origem === "plu_balanca"
              ? "PLU do código de balança"
              : "grupo " + fiscal.grupo}
        </p>
      ) : null}
      <Linha>
        <Campo rotulo="NCM (automático quando encontrado)" dica={dica(DICAS.ncm)}>
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              maxLength={8}
              readOnly={Boolean(fiscal.resultado.classificacao?.ncm)}
              value={fiscal.resultado.classificacao?.ncm ?? rasc.ncm}
              onChange={(e) => mudar("ncm", e.target.value)}
            />
          )}
        </Campo>
        <Campo rotulo="Código CEST" dica={dica(DICAS.cest)}>
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              maxLength={7}
              value={fiscal.resultado.classificacao?.ecf?.cest ?? rasc.cest}
              onChange={(e) => mudar("cest", e.target.value)}
            />
          )}
        </Campo>
        <Campo rotulo="Categoria" dica={dica(DICAS.categoria)}>
          {(p) => (
            <input
              {...p}
              maxLength={60}
              value={fiscal.resultado.classificacao?.ecf?.categoria ?? rasc.categoriaFiscal}
              onChange={(e) => mudar("categoriaFiscal", e.target.value)}
            />
          )}
        </Campo>
      </Linha>
      <Linha>
        <Campo rotulo="CST PIS/COFINS (automático)">
          {(p) => <input {...p} readOnly value={leitura("cstPisCofins")} />}
        </Campo>
        <Campo rotulo="CST reforma">{(p) => <input {...p} readOnly value={leitura("cstReforma")} />}</Campo>
        <Campo rotulo="cClassTrib">{(p) => <input {...p} readOnly value={leitura("cClassTrib")} />}</Campo>
      </Linha>
      <Linha>
        <Campo rotulo="IBS %">{(p) => <input {...p} readOnly value={leitura("aliquotaIbs")} />}</Campo>
        <Campo rotulo="CBS %">{(p) => <input {...p} readOnly value={leitura("aliquotaCbs")} />}</Campo>
      </Linha>
      <Interruptor rotulo="Ver os 27 campos fiscais" ligado={ver27} aoMudar={setVer27} />
      <small className="campo-dica">
        Os campos marcados como automático vêm da regra do grupo de mercadorias e não são digitados.
      </small>
      {ver27 ? (
        <div className="grade-fiscal">
          {ProdutoFiscal.CAMPOS_FISCAIS.filter(([k]) => !FISCAIS_NO_TOPO.includes(k)).map(([k, rot]) => {
            const manual = ProdutoFiscal.FISCAIS_MANUAIS.includes(k);
            return (
              <Campo key={k} rotulo={rot + (manual ? "" : " (automático)")}>
                {(p) =>
                  manual ? (
                    <input
                      {...p}
                      inputMode="decimal"
                      maxLength={12}
                      value={rasc.fiscaisManuais[k] ?? ""}
                      onChange={(e) => mudar("fiscaisManuais", { ...rasc.fiscaisManuais, [k]: e.target.value })}
                    />
                  ) : (
                    <input {...p} readOnly value={leitura(k)} />
                  )
                }
              </Campo>
            );
          })}
        </div>
      ) : null}
    </Secao>
  );

  // A revisão do Como se pede (fabricado): o que foi respondido, em frases curtas.
  const pedidoR = rasc.pedido;
  const eqPedido = op.ficha?.equipamentos.find((e) => e.id === pedidoR.equipamentoId);
  const nomeDoModelo = {
    estoque: "Pede ao estoque",
    direto: "Pede direto à produção",
    estoque_horario: "Estoque por horário",
  } as const;
  const linhasPedido: [string, string][] = [
    [
      "Como fica pronto",
      [
        pedidoR.processoIds
          .map((p) => op.ficha?.tiposProcesso.find((t) => t.id === p)?.nome ?? "")
          .filter(Boolean)
          .join(" → "),
        pedidoR.montagem ? "Só montagem" : eqPedido?.nome,
      ]
        .filter(Boolean)
        .join(" · "),
    ],
    [
      "Pedido mínimo e máximo",
      [
        pedidoR.minimo || (pedidoR.utensilioPadraoId ? pedidoR.utensilios[pedidoR.utensilioPadraoId] : ""),
        pedidoR.maximo,
      ]
        .filter(Boolean)
        .join(" a "),
    ],
    ...((rasc.papel === "final" ? [["Modelo de pedido", pedidoR.modelo ? nomeDoModelo[pedidoR.modelo] : ""]] : []) as [
      string,
      string,
    ][]),
    ["Situação da ficha", rasc.papel ? rotuloDaSituacao(produto?.situacaoFicha ?? "pendente") : ""],
    ["Prazo para completar a ficha", rasc.prazoFicha ? rasc.prazoFicha.split("-").reverse().join("/") : "Sem prazo"],
  ];
  const linhasRevisao: [number, [string, string][]][] = [
    [
      ETAPA.basico,
      [
        ["Situação do produto", rasc.ativo ? "Ativo" : "Inativo"],
        [
          "Para que é",
          marcadosDoCaminho
            .map((v) =>
              v === "final"
                ? "Venda / final"
                : classe.fabricado
                  ? "Transformação / base"
                  : "Transformação / ingrediente",
            )
            .join(" e "),
        ],
        ...((rasc.comprado ? [["Embalagem ou material de uso", rasc.materialUso ? "Sim" : "Não"]] : []) as [
          string,
          string,
        ][]),
        ["Foto", rasc.fotoUrl ? "Com foto" : "Sem foto"],
        ["Liberado para compra", rasc.liberadoCompra ? "Sim" : "Não"],
        ["Código de barras", rasc.codigoBarras],
        ["Marca", rasc.marca],
        ["Nome do produto", rasc.nome],
        ...((rasc.comprado
          ? [["Conteúdo da venda", [rasc.vendaQtd, rasc.vendaUnidade].filter(Boolean).join(" ")]]
          : [
              [classe.fabricado ? "Cada unidade pesa" : "Gramatura", rasc.gramatura],
              [classe.fabricado ? "Em quê" : "Medida base", rasc.medida],
            ]) as [string, string][]),
        ["Vai para balança?", rasc.balanca ? "Sim" : "Não"],
        ...(rasc.balanca ? ([["Validade na balança (dias)", rasc.validadeBalanca]] as [string, string][]) : []),
        [rasc.comprado ? "Referência de venda" : "Nome final", nomeFinalDe(rasc)],
        ["Descrição", descricao],
        ["Referências de compra", legendaCompra(rasc)],
      ],
    ],
    [
      ETAPA.producao,
      [
        ["Transferível", rasc.transferivel ? "Sim" : "Não"],
        ["Grupo de mercadorias", nosGrupo.find((n) => n.id === valorGrupo)?.caminho.join(" › ") ?? ""],
      ],
    ],
    ...((classe.fabricado ? [[ETAPA.pedido, linhasPedido]] : []) as [number, [string, string][]][]),
    [
      ETAPA.loja,
      [
        ["Setor de estoque", op.nos.find((n) => n.id === rasc.localId)?.caminho.join(" › ") ?? rasc.setorEstoqueTexto],
        ["Área", rasc.areaEstoque],
        [
          "Lugares do produto",
          rasc.lugarIds
            .map((id) => op.nos.find((n) => n.id === id)?.nome ?? "")
            .filter(Boolean)
            .join(" · "),
        ],
        ["Estoque mín.", rasc.estoqueMin],
        ["Estoque máx.", rasc.estoqueMax],
        ...(classe.vendido
          ? ([
              [
                "Locais de venda",
                rasc.locaisVendaIds.map((id, j) => nomeDaOrdem(j) + ": " + nomeDoBem(op, id)).join(" · ") ||
                  "Sem local de venda",
              ],
              ["Custo", rasc.custo],
              ["Margem (%)", rasc.margem],
              ["V. Venda", moeda(preco)],
            ] as [string, string][])
          : ([["Custo", rasc.custo]] as [string, string][])),
      ],
    ],
    [
      ETAPA.promocao,
      classe.promocao
        ? [
            ["Promoções", rasc.promocoes.length ? String(rasc.promocoes.length) : "Sem promoção"],
            ...rasc.promocoes.map((pr, j): [string, string] => [
              "Promoção " + (j + 1) + " · quando vale",
              pr.agendada
                ? ProdutoRegras.resumoRepeticaoPromocao(pr)
                : "Sem agendamento: vale todos os dias, o dia todo.",
            ]),
          ]
        : [["Promoções", "Não se aplica"]],
    ],
    [
      ETAPA.fiscal,
      [
        ["Estado do fiscal", ProdutoFiscal.ESTADOS[fiscal.resultado.estado] ?? ""],
        ["NCM", leitura("ncm")],
        ["CST PIS/COFINS", leitura("cstPisCofins")],
      ],
    ],
  ];
  const revisao = (
    <>
      {linhasRevisao.map(([k, linhas], n) => (
        <section key={k} className="bloco" aria-label={rotuloDe(k)}>
          <div className="promocao-topo">
            <h2 className="secao-titulo">
              {n + 1} · {rotuloDe(k)}
            </h2>
            <button type="button" className="botao" onClick={() => ir(k)}>
              Editar
            </button>
          </div>
          <dl className="revisao">
            {linhas.map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );

  // Bloco D: a unidade da cascata é a do pedido (com o Como se pede) ou a de estoque; o peso da unidade converte a capacidade do bem (D4).
  // (a de estoque manda: o último nível é o saldo do Compras; o servidor recusa a cascata se o Como se pede for em outra unidade).
  const estoqueUn = rasc.unidadeEstoque.toUpperCase();
  const unidadeCascata: "un" | "kg" =
    estoqueUn === "KG"
      ? "kg"
      : estoqueUn === "UN"
        ? "un"
        : temRegra
          ? unidadeDoPedido(rasc.pedido, op.ficha)
          : rasc.medida === "KG"
            ? "kg"
            : "un";
  const gramaturaNum = lerNumero(rasc.gramatura) ?? 0;
  const pesoUnidadeKg =
    gramaturaNum > 0 && rasc.medida === "KG"
      ? gramaturaNum
      : gramaturaNum > 0 && rasc.medida === "G"
        ? gramaturaNum / 1000
        : null;
  const pedido = (
    <EtapaComoSePede
      op={op.ficha}
      produtoId={produto?.id ?? null}
      papel={rasc.papel}
      r={rasc.pedido}
      mudar={(patch) => {
        setR((x) => (x ? { ...x, pedido: { ...x.pedido, ...patch } } : x));
        setAviso("");
      }}
      estoques={op.estoquesHorario}
      aoCriarEstoque={(e) => setOp({ ...op, estoquesHorario: [...op.estoquesHorario, e] })}
      setores={nosLocais}
      setorResponsavelId={rasc.setorResponsavelId}
      estoqueMin={rasc.estoqueMin}
      estoqueMax={rasc.estoqueMax}
      prazoFicha={rasc.prazoFicha}
      situacaoFicha={produto ? (ficha?.produto.situacaoFicha ?? produto.situacaoFicha) : "pendente"}
      mudarProduto={(patch) => {
        setR((x) => (x ? { ...x, ...patch } : x));
        setAviso("");
      }}
      aviso={(campo) => avisoDe("pedido." + campo)}
      temRegra={temRegra}
      cascata={
        rasc.papel === "base" ? (
          <EstoqueCascata
            niveis={rasc.cascata}
            mudar={(cascata) => mudar("cascata", cascata)}
            estoqueMin={rasc.estoqueMin}
            estoqueMax={rasc.estoqueMax}
            mudarProduto={(patch) => {
              setR((x) => (x ? { ...x, ...patch } : x));
              setAviso("");
            }}
            unidade={unidadeCascata}
            bens={op.bens}
            setores={nosLocais}
            porUtensilio={(id) =>
              rasc.pedido.unidadesUtensilio[id] === unidadeCascata && rasc.pedido.utensilios[id] != null
                ? lerNumero(rasc.pedido.utensilios[id] ?? "")
                : null
            }
            pesoUnidadeKg={pesoUnidadeKg}
            aviso={(campo) => avisoDe("pedido." + campo)}
          />
        ) : null
      }
    />
  );
  const conteudo = [geral, producao, pedido, loja, promocao, fiscalEtapa, revisao][etapaAtual];
  if (naJanela)
    return (
      <div className="produto-na-janela">
        {erroServidor ? (
          <p className="aviso aviso-erro" role="alert">
            {erroServidor}
          </p>
        ) : null}
        {pedido}
        <div className="botoes">
          <button type="button" className="botao" onClick={naJanela.aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao-cheio" disabled={salvando} onClick={() => void salvar()}>
            {salvando ? "Salvando…" : "Salvar o Como se pede"}
          </button>
        </div>
      </div>
    );
  const prazo = classe.fabricado && produto ? avisoDoPrazo(produto.prazoFicha, produto.situacaoFicha, hojeIso()) : null;
  const ultima = posicao === visiveis.length - 1;
  return (
    <Tela
      origem="mercadorias"
      titulo={titulo}
      subtitulo={
        produto
          ? "Código interno " + produto.codigoInterno + " · " + rotuloDe(etapaAtual)
          : "O código interno é gerado pelo servidor ao salvar."
      }
      acoes={
        <>
          {posicao > 0 ? (
            <button type="button" className="botao" onClick={() => ir(visiveis[posicao - 1] ?? etapaAtual)}>
              Voltar
            </button>
          ) : null}
          <a className="botao" href={volta}>
            Cancelar
          </a>
          {!novo || ultima ? (
            <button type="button" className="botao botao-cheio" disabled={salvando} onClick={() => void salvar()}>
              {salvando ? "Salvando…" : "Salvar"}
            </button>
          ) : null}
          {!ultima ? (
            <button type="button" className="botao botao-cheio" onClick={() => ir(visiveis[posicao + 1] ?? etapaAtual)}>
              Avançar
            </button>
          ) : null}
        </>
      }
    >
      <ol className="etapas" aria-label="Etapas do cadastro do produto">
        {visiveis.map((i) => (
          <li
            key={i}
            aria-current={i === etapaAtual ? "step" : undefined}
            className={i === etapaAtual ? "etapa etapa-atual" : i < etapaAtual ? "etapa etapa-feita" : "etapa"}
          >
            <button
              type="button"
              className="etapa-botao"
              onClick={() => ir(i)}
              aria-label={"Etapa " + (visiveis.indexOf(i) + 1) + ": " + rotuloDe(i)}
            >
              <span className="etapa-numero" aria-hidden="true">
                {visiveis.indexOf(i) + 1}
              </span>
              <span className="etapa-texto">{rotuloDe(i)}</span>
            </button>
          </li>
        ))}
      </ol>
      {classe.fabricado && produto ? (
        <p className={prazo?.vencido ? "aviso aviso-erro" : "aviso"} role="note">
          {`Produto de fabricação própria${produto.papelProducao === "base" ? " base (não é vendido)" : ""} · ${rotuloDaSituacao(ficha?.produto.situacaoFicha ?? produto.situacaoFicha)}${ficha?.comoSePede ? "" : " (falta o Como se pede)"}. `}
          {prazo?.texto ? prazo.texto + " " : ""}
          {JSON.stringify(rasc) !== salvoR ? (
            <span>Salve as alterações antes de abrir a Ficha (senão elas se perdem).</span>
          ) : (
            <>
              <a
                className="link"
                href={
                  "/novo/fichas/" +
                  encodeURIComponent(produto.id) +
                  "?volta=" +
                  encodeURIComponent(window.location.pathname + window.location.search)
                }
              >
                Ver a Ficha (e as fichas técnicas)
              </a>
            </>
          )}
        </p>
      ) : null}
      {produto && (produto.semGrupo || produto.semLocal) ? (
        <p className="aviso" role="note">
          Sem vínculo: falta{" "}
          {[
            produto.semGrupo && "grupo de mercadorias do S2",
            produto.semLocal && "setor na árvore de áreas e setores (Setor de estoque)",
          ]
            .filter(Boolean)
            .join(" e ")}
          . Escolha abaixo e salve.
        </p>
      ) : null}
      {aviso ? (
        <p className="aviso aviso-ok" role="status">
          {aviso}
        </p>
      ) : null}
      {dup ? (
        <div className="aviso" role="alert">
          <strong>{dup.bloqueia ? "Produto repetido?" : "Há produtos com nome parecido"}</strong>
          {dup.mensagens.map((m) => (
            <p key={m}>{m}</p>
          ))}
          {dup.parecidos.length ? (
            <>
              <p>Nomes parecidos:</p>
              <ul>
                {dup.parecidos.map((x) => (
                  <li key={String(x.produto.id)}>
                    {String(x.produto.nomeCatalogo)} · {x.semelhanca}% parecido
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {dup.porBarras ? (
            <p>
              <strong>O código de barras não se repete:</strong> troque o código de barras para cadastrar.
            </p>
          ) : (
            <button
              type="button"
              className="botao botao-cheio"
              onClick={() => {
                setForcar(true);
                setErroServidor("");
                void salvar(true);
              }}
            >
              Cadastrar mesmo assim
            </button>
          )}
        </div>
      ) : erroServidor ? (
        <p className="aviso aviso-erro" role="alert">
          {erroServidor}
        </p>
      ) : null}
      {conteudo}
    </Tela>
  );
}
