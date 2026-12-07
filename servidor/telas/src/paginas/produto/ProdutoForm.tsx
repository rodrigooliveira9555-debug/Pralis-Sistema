import {
  AVISO_NOME_COM_NUMERO,
  CAMPOS_DA_FICHA,
  nomeTemNumero,
  ProdutoFiscal,
  ProdutoRegras,
  nomeDaOrdem,
  MAX_LOCAIS_VENDA,
  type ProdutoResposta,
} from "@cicluz/shared";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { EscolhaNaArvore, VariosNaArvore, type NoArvore } from "../../componentes/Arvore";
import { Campo, Interruptor } from "../../componentes/Campos";
import { reduzirFoto } from "../../componentes/foto";
import { Tela } from "../../moldura/Tela";
import { TELA_FICHA_TECNICA, voltaSegura } from "../../navegacao";
import { LerCodigo } from "./LerCodigo";
import {
  AREAS_VENDA,
  DICAS,
  ETAPAS,
  FISCAIS_NO_TOPO,
  MEDIDAS_BASE,
  UNIDADES_TRANSF,
  carregarOpcoes,
  classeDe,
  deProduto,
  descricaoDe,
  errosDe,
  fiscalAtual,
  locaisDeVendaLivres,
  margemDoGrupo,
  moeda,
  lerMoeda,
  nomeDoBem,
  paraGravar,
  precoCalculado,
  vazio,
  type Erro,
  type HistoricoNome,
  type Opcoes,
  type Rascunho,
} from "./modelo";
import { Promocoes, comAgendada } from "./Promocoes";

// MER - Produtos, cadastro do produto (tela nova em React; substitui o formulário de dist/compras/telas-produto-form.js).
// Seis etapas: geral, produção/transformação, específico (loja), promoção, fiscal e revisão. O fabricado abre aqui só para
// Loja, Promoção e Fiscal (a Etapa 1 é da Ficha) e o base não tem o que é de venda (Ficha do Produto, passo 6).

type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta" };

function Linha({ children }: { children: ReactNode }) {
  return <div className="campo-linha">{children}</div>;
}
function Secao({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) {
  return (
    <section className="bloco" aria-label={titulo}>
      <h2 className="secao-titulo">{titulo}</h2>
      {sub ? <p className="texto-suave">{sub}</p> : null}
      {children}
    </section>
  );
}
function Select(props: {
  id?: string;
  valor: string;
  opcoes: readonly (readonly [string, string])[] | readonly string[];
  vazio?: string;
  aoMudar: (v: string) => void;
  desabilitado?: boolean;
  extra?: Record<string, unknown>;
}) {
  const ops = props.opcoes.map((o) => (typeof o === "string" ? ([o, o] as const) : o));
  return (
    <select
      id={props.id}
      {...props.extra}
      value={props.valor}
      disabled={props.desabilitado}
      onChange={(e) => props.aoMudar(e.target.value)}
    >
      {props.vazio !== undefined ? <option value="">{props.vazio}</option> : null}
      {ops.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
}

export function ProdutoForm({ produtoId }: { produtoId: string | null }) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [op, setOp] = useState<Opcoes | null>(null);
  const [produto, setProduto] = useState<ProdutoResposta | null>(null);
  const [r, setR] = useState<Rascunho | null>(null);
  // ?etapa=N: a Ficha abre direto na etapa que continua (Loja, ou Fiscal no base), em vez do cadastro básico.
  const [etapa, setEtapa] = useState(() => {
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
  // O rascunho como veio do servidor: diferente dele = há alteração não salva (abrir a Ficha perderia).
  const [salvoR, setSalvoR] = useState("");
  const volta = voltaSegura(new URLSearchParams(window.location.search).get("volta"));

  useEffect(() => {
    let ativo = true;
    Promise.all([
      carregarOpcoes(),
      produtoId ? chamarApi<ProdutoResposta>(`/produtos/item/${encodeURIComponent(produtoId)}`) : null,
    ])
      .then(([opcoes, p]) => {
        if (!ativo) return;
        setOp(opcoes);
        setProduto(p);
        const rasc = p ? deProduto(p, opcoes) : vazio(opcoes);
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
  }, [produtoId]);

  const classe = classeDe(produto, r?.tipo ?? "revenda");
  const novo = !produto;
  const titulo = novo ? "Cadastro produto" : "Editar produto";

  const nosGrupo: NoArvore[] = useMemo(() => {
    if (!op) return [];
    // O cadastro de produtos não cria fabricado (nasce na Ficha): os grupos de fabricação não aparecem aqui. No fabricado, só o grupo dele.
    const grupos =
      classe.fabricado && produto
        ? op.grupos.filter((g) => g.id === produto.grupoId)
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
  }, [op, produto, classe.fabricado]);
  const nosLocais: NoArvore[] = useMemo(
    () => (op ? op.nos.map((n) => ({ id: n.id, rotulo: n.nome, caminho: n.caminho, nivel: n.nivel })) : []),
    [op],
  );

  if (carga.situacao !== "pronta" || !op || !r) {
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
  const comoSeCompra = ProdutoRegras.montarComoSeCompra({
    embalagem: rasc.embalagem,
    cDe: rasc.cDe,
    quantidadeCaixa: rasc.qtdEmbalagem,
    medidaCompra: rasc.medidaCompra,
    descricao,
    aproximado: rasc.aproximado,
  });
  const valorGrupo = rasc.grupoId ? rasc.grupoId + (rasc.subgrupoId ? "|" + rasc.subgrupoId : "") : "";
  const custoUnitario = (lerMoeda(rasc.custo) ?? 0) / (Number(rasc.qtdEmbalagem) || 1);
  const saldo = produto ? op.saldo(produto.id) : 0;
  const historico = produto
    ? [
        ...op.historicoAntigo(produto.id),
        ...((Array.isArray(produto.dados["historicoNomes"]) ? produto.dados["historicoNomes"] : []) as HistoricoNome[]),
      ].sort((a, b) => String(b.alteradoEm).localeCompare(String(a.alteradoEm)))
    : [];

  // Modo Ficha (documento do Rodrigo, seção 2 e 8.2): aberto pela Ficha do Produto, o cadastro mostra só as Etapas 2 a 4 dela (Dados
  // da loja, Promoção, Dados fiscais), na ordem dela, com os mesmos componentes. O base não é vendido: vai direto para a Etapa 4.
  const modoFicha = Boolean(
    produto && classe.fabricado && new URLSearchParams(window.location.search).get("ficha") === "1",
  );
  const visiveis = modoFicha ? (classe.vendido ? [2, 3, 4] : [4]) : ETAPAS.map((_, i) => i);
  const etapaAtual = visiveis.includes(etapa) ? etapa : (visiveis[0] ?? 0);
  const ROTULOS_FICHA: Record<number, string> = {
    2: "Etapa 2 · Dados da loja",
    3: "Etapa 3 · Promoção",
    4: "Etapa 4 · Dados fiscais",
  };
  const rotuloDe = (i: number) => (modoFicha ? (ROTULOS_FICHA[i] ?? "") : (ETAPAS[i] ?? ""));
  const posicao = visiveis.indexOf(etapaAtual);

  function ir(n: number) {
    if (!visiveis.includes(n)) return;
    setEtapa(Math.max(0, Math.min(ETAPAS.length - 1, n)));
    window.scrollTo({ top: 0 });
  }

  async function salvar(mesmoAssim = forcar) {
    setErroServidor("");
    setAviso("");
    const lista = errosDe(rasc, classe, novo, Boolean(produto?.grupoId));
    // E2.04: na Ficha, o produto final só segue com o preço de venda maior que zero.
    if (modoFicha && classe.vendido && !(preco > 0))
      lista.push({ mensagem: "Informe o preço de venda (maior que zero).", etapa: 2, campo: "pontual" });
    setErros(lista);
    const primeiro = lista[0];
    if (primeiro) {
      setErroServidor(primeiro.mensagem);
      ir(primeiro.etapa);
      return;
    }
    // Duplicidade na criação (S1): EAN igual ou nome igual, e os parecidos, com "cadastrar mesmo assim".
    if (novo && !mesmoAssim) {
      const dup = ProdutoRegras.checarDuplicidade(
        { nomeCatalogo: rasc.nome, codigoBarras: ean },
        op!.catalogo.map((x) => ({ ...x, nomeCatalogo: x.nome })),
      );
      if (dup.bloqueia || dup.parecidos.length) {
        setErroServidor("duplicidade");
        return;
      }
    }
    setSalvando(true);
    try {
      const corpo = paraGravar(op!, rasc, produto, classe);
      const salvo = produto
        ? await chamarApi<ProdutoResposta>(`/produtos/item/${encodeURIComponent(produto.id)}`, { metodo: "PUT", corpo })
        : await chamarApi<ProdutoResposta>("/produtos", { metodo: "POST", corpo });
      const ag = salvo.agenda;
      setProduto(salvo);
      const rs = deProduto(salvo, op!);
      const depois = { ...rs, promocoes: rs.promocoes.map(comAgendada) };
      setR(depois);
      setSalvoR(JSON.stringify(depois));
      setForcar(false);
      setAviso(
        (novo ? "Produto salvo com o código " + salvo.codigoInterno + "." : "Produto salvo.") +
          (ag?.total
            ? " " + ag.total + (ag.total === 1 ? " promoção na Agenda." : " compromissos de promoção na Agenda.")
            : "") +
          (ag?.falhas.length ? " A Agenda não aceitou: " + ag.falhas[0] : ""),
      );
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
  // O fabricado não é comprado (nasce na Ficha): "como se compra" só aparece se ele já estiver liberado para compra (dado antigo).
  const seCompra = !classe.fabricado || rasc.liberadoCompra;
  const geral = (
    <>
      <Secao titulo="Produto" sub="Identificação e apresentação no catálogo">
        <Interruptor
          rotulo="Situação do produto"
          ligado={classe.fabricado && produto ? produto.status === "ativo" : rasc.ativo}
          textos={["Ativo", "Inativo"]}
          desabilitado={classe.fabricado}
          aoMudar={(v) => setR({ ...rasc, ativo: v, liberadoCompra: v ? rasc.liberadoCompra : false })}
        />
        <small className="campo-dica">
          {classe.fabricado
            ? "No fabricado, a situação muda na Ficha do Produto."
            : "Produto inativo sai de uso nesta loja. Nada é apagado."}
        </small>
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
          {classe.fabricado ? (
            <small className="campo-dica">A foto do fabricado vem da Ficha do Produto.</small>
          ) : (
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
          )}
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
        <Linha>
          <Campo rotulo="Marca" dica={dica(DICAS.marca)}>
            {(p) => (
              <input
                {...p}
                maxLength={60}
                readOnly={classe.fabricado}
                value={rasc.marca}
                onChange={(e) => mudar("marca", e.target.value)}
              />
            )}
          </Campo>
          <Campo
            rotulo="Nome do produto *"
            dica={dica(DICAS.nome)}
            // G1.03 / RN03 (P-72 resposta 6): número no nome só avisa por enquanto; a trava liga quando todos estiverem corrigidos.
            aviso={avisoDe("nome") ?? (nomeTemNumero(rasc.nome) ? AVISO_NOME_COM_NUMERO : undefined)}
          >
            {(p) => (
              <input
                {...p}
                maxLength={200}
                readOnly={classe.fabricado}
                value={rasc.nome}
                onChange={(e) => mudar("nome", e.target.value)}
              />
            )}
          </Campo>
        </Linha>
        <Linha>
          <Campo rotulo="Gramatura" dica={dica(DICAS.gramatura)} aviso={avisoDe("gramatura")}>
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                value={rasc.gramatura}
                onChange={(e) => mudar("gramatura", e.target.value)}
              />
            )}
          </Campo>
          <Campo rotulo="Medida base *" dica={dica(DICAS.medida)} aviso={avisoDe("medida")}>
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
      {seCompra ? (
        <Secao titulo="Como se compra" sub="Embalagem e unidade de compra">
          <Linha>
            <Campo rotulo="Embalagem" dica={dica(DICAS.embalagem)}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={rasc.embalagem}
                  vazio="Selecione"
                  opcoes={op.unidades.concat(
                    rasc.embalagem && !op.unidades.includes(rasc.embalagem) ? [rasc.embalagem] : [],
                  )}
                  aoMudar={(v) => mudar("embalagem", v)}
                />
              )}
            </Campo>
            <Campo rotulo="C/ ou DE" dica={dica(DICAS.cDe)}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={rasc.cDe}
                  opcoes={["C/", "DE"]}
                  aoMudar={(v) => mudar("cDe", v === "C/" ? "C/" : "DE")}
                />
              )}
            </Campo>
            <Campo rotulo="Qt. embalagem" dica={dica(DICAS.qtd)} aviso={avisoDe("qtdEmbalagem")}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  min={1}
                  step={1}
                  value={rasc.qtdEmbalagem}
                  onChange={(e) => mudar("qtdEmbalagem", e.target.value)}
                />
              )}
            </Campo>
          </Linha>
          <Linha>
            <Campo rotulo="Medida de compra" dica={dica(DICAS.medidaCompra)}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={rasc.medidaCompra}
                  vazio="Selecione"
                  opcoes={op.unidades.concat(
                    rasc.medidaCompra && !op.unidades.includes(rasc.medidaCompra) ? [rasc.medidaCompra] : [],
                  )}
                  aoMudar={(v) => mudar("medidaCompra", v)}
                />
              )}
            </Campo>
            <Campo rotulo="Quantidade da embalagem" dica={dica(DICAS.aproximado)}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={rasc.aproximado ? "sim" : "nao"}
                  opcoes={[
                    ["nao", "Exato"],
                    ["sim", "Aproximado"],
                  ]}
                  aoMudar={(v) => mudar("aproximado", v === "sim")}
                />
              )}
            </Campo>
          </Linha>
          <Campo
            rotulo="Como se compra (automático)"
            aviso={
              rasc.liberadoCompra && (!rasc.embalagem || !rasc.medidaCompra)
                ? 'Sem embalagem e medida de compra, o produto liberado fica pendente em "como se compra".'
                : undefined
            }
            dica="As siglas vêm do cadastro de Unidades de medida (Compras)."
          >
            {(p) => <input {...p} readOnly value={comoSeCompra} placeholder="Preencha a embalagem para gerar" />}
          </Campo>
        </Secao>
      ) : null}
      <Secao titulo="Conversões de unidade">
        {rasc.conversoes.length ? null : <p className="texto-suave">Sem conversão cadastrada.</p>}
        {rasc.conversoes.map((c, i) => (
          <div key={i} className="campo-linha conversao">
            <Campo rotulo="Unidade">
              {(p) => (
                <Select
                  id={p.id}
                  valor={c.unidade}
                  vazio="Unidade"
                  opcoes={op.unidades.concat(c.unidade && !op.unidades.includes(c.unidade) ? [c.unidade] : [])}
                  aoMudar={(v) =>
                    mudar(
                      "conversoes",
                      rasc.conversoes.map((x, k) => (k === i ? { ...x, unidade: v } : x)),
                    )
                  }
                />
              )}
            </Campo>
            <Campo rotulo="Quantidade">
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  value={c.quantidade}
                  onChange={(e) =>
                    mudar(
                      "conversoes",
                      rasc.conversoes.map((x, k) => (k === i ? { ...x, quantidade: e.target.value } : x)),
                    )
                  }
                />
              )}
            </Campo>
            <Campo rotulo="Unidades individuais">
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  value={c.unidadesIndividuais}
                  onChange={(e) =>
                    mudar(
                      "conversoes",
                      rasc.conversoes.map((x, k) => (k === i ? { ...x, unidadesIndividuais: e.target.value } : x)),
                    )
                  }
                />
              )}
            </Campo>
            <button
              type="button"
              className="botao-icone botao-perigo"
              aria-label={"Remover conversão " + (i + 1)}
              onClick={() =>
                mudar(
                  "conversoes",
                  rasc.conversoes.filter((_, k) => k !== i),
                )
              }
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        ))}
        <button
          type="button"
          className="botao"
          onClick={() =>
            mudar("conversoes", [...rasc.conversoes, { unidade: "", quantidade: "1", unidadesIndividuais: "1" }])
          }
        >
          + Adicionar conversão
        </button>
      </Secao>
    </>
  );

  // E2.02: o grupo aparece na etapa de produção do cadastro e, no modo Ficha, na Etapa 2 (Dados da loja).
  const campoGrupo = (
    <Campo
      rotulo="Grupo de mercadorias *"
      aviso={avisoDe("grupo")}
      dica={
        classe.fabricado
          ? "O grupo de fabricação vem da Ficha (final ou base); aqui se escolhe só o subgrupo."
          : "Grupo ou subgrupo do cadastro MER - Grupos de Mercadorias. Quando o subgrupo tem regra própria, ela vale no lugar da do grupo. Produto fabricado nasce na Ficha do Produto."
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
              grupoId: classe.fabricado && produto ? (produto.grupoId ?? "") : g,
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
      <Secao titulo="Revenda ou transformação" sub="Classificação e operação do produto">
        <Campo rotulo="Tipo">
          {(p) => (
            <Select
              id={p.id}
              valor={rasc.tipo}
              desabilitado={classe.fabricado}
              opcoes={[
                ["revenda", "Revenda"],
                ["transformacao", "Transformação"],
              ]}
              aoMudar={(v) => mudar("tipo", v === "transformacao" ? "transformacao" : "revenda")}
            />
          )}
        </Campo>
        {campoGrupo}
      </Secao>
      <Secao titulo="Transformação" sub="Quantidade, unidade e receituário">
        {rasc.tipo === "transformacao" ? (
          <>
            <Linha>
              <Campo rotulo="Precisão" dica={dica(DICAS.precisao)}>
                {(p) => (
                  <Select
                    id={p.id}
                    valor={rasc.precisao}
                    opcoes={["EXATOS", "APROXIMADOS"]}
                    aoMudar={(v) => mudar("precisao", v)}
                  />
                )}
              </Campo>
              <Campo rotulo="Quantidade" dica={dica(DICAS.qtdTransf)}>
                {(p) => (
                  <input
                    {...p}
                    type="number"
                    min={0}
                    step="any"
                    value={rasc.qtdTransf}
                    onChange={(e) => mudar("qtdTransf", e.target.value)}
                  />
                )}
              </Campo>
              <Campo rotulo="Unidade" dica={dica(DICAS.unidTransf)}>
                {(p) => (
                  <Select
                    id={p.id}
                    valor={rasc.unidTransf}
                    vazio="Selecione"
                    opcoes={UNIDADES_TRANSF}
                    aoMudar={(v) => mudar("unidTransf", v)}
                  />
                )}
              </Campo>
            </Linha>
            <Linha>
              <Campo rotulo="Produto receituário" dica={dica(DICAS.receituario)}>
                {(p) => (
                  <input
                    {...p}
                    maxLength={120}
                    value={rasc.receituario}
                    onChange={(e) => mudar("receituario", e.target.value)}
                  />
                )}
              </Campo>
              <Campo rotulo="Ref. receituário" dica={dica(DICAS.refReceituario)}>
                {(p) => (
                  <input
                    {...p}
                    maxLength={60}
                    value={rasc.refReceituario}
                    onChange={(e) => mudar("refReceituario", e.target.value)}
                  />
                )}
              </Campo>
            </Linha>
            <Campo rotulo="Validação de quantidade (automática)">
              {(p) => (
                <input
                  {...p}
                  readOnly
                  value={ProdutoRegras.montarValidacaoQtd(descricao, rasc.precisao, rasc.qtdTransf, rasc.unidTransf)}
                />
              )}
            </Campo>
          </>
        ) : (
          <p className="texto-suave">
            Este produto está como Revenda. A transformação só é preenchida quando o Tipo, no quadro acima, é
            Transformação.
          </p>
        )}
      </Secao>
    </>
  );

  const nosLugares = nosLocais.filter((n) => n.nivel > 1);
  const nosAreas = nosLocais.filter((n) => n.nivel === 1);
  const areaId = op.nos.find((n) => n.nivel === 1 && n.nome === rasc.areaEstoque)?.id ?? "";
  const livres = locaisDeVendaLivres(op, rasc.locaisVendaIds);
  const notaFicha = classe.fabricado ? "Vem da Ficha do Produto." : undefined;
  const loja = (
    <Secao titulo="Desta loja" sub="Estoque, pontos de venda e preço">
      {modoFicha && produto ? (
        <>
          <Campo rotulo="Código interno">{(p) => <input {...p} readOnly value={produto.codigoInterno} />}</Campo>
          {campoGrupo}
        </>
      ) : null}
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
              !rasc.localId && rasc.setorEstoqueTexto ? rasc.setorEstoqueTexto + " (sem vínculo na árvore)" : undefined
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
          <Linha>
            <Campo rotulo="Setor de venda primário" dica={dica(DICAS.setor1)}>
              {(p) => (
                <input
                  {...p}
                  maxLength={120}
                  value={rasc.setorVenda1}
                  onChange={(e) => mudar("setorVenda1", e.target.value)}
                />
              )}
            </Campo>
            <Campo rotulo="Setor de venda secundário" dica={dica(DICAS.setor2)}>
              {(p) => (
                <input
                  {...p}
                  maxLength={120}
                  value={rasc.setorVenda2}
                  onChange={(e) => mudar("setorVenda2", e.target.value)}
                />
              )}
            </Campo>
          </Linha>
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
                      <input
                        {...p}
                        inputMode="decimal"
                        placeholder="Igual ao V. Venda"
                        value={v}
                        onChange={(e) => mudar("precosCanal", { ...rasc.precosCanal, [cn.id]: e.target.value })}
                      />
                    )}
                  </Campo>
                );
              })}
              <small className="campo-dica">
                Canais = subgrupos de VND - Grupos de Vendas. CMV % = custo ÷ preço do canal; margem = preço ÷ custo − 1
                (a mesma conta da margem do produto).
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
          ? "Promoção vale para produto de Revenda e para o fabricado final. Este produto está como Transformação (etapa 2)."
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

  const linhasRevisao: [string, [string, string][]][] = [
    [
      ETAPAS[0],
      [
        ["Situação do produto", rasc.ativo ? "Ativo" : "Inativo"],
        ["Foto", rasc.fotoUrl ? "Com foto" : "Sem foto"],
        ["Liberado para compra", rasc.liberadoCompra ? "Sim" : "Não"],
        ["Código de barras", rasc.codigoBarras],
        ["Marca", rasc.marca],
        ["Nome do produto", rasc.nome],
        ["Gramatura", rasc.gramatura],
        ["Medida base", rasc.medida],
        ["Vai para balança?", rasc.balanca ? "Sim" : "Não"],
        ...(rasc.balanca ? ([["Validade na balança (dias)", rasc.validadeBalanca]] as [string, string][]) : []),
        ["Descrição", descricao],
        ["Como se compra", comoSeCompra],
        [
          "Conversões",
          rasc.conversoes
            .filter((c) => c.unidade)
            .map((c) => c.unidade + " = " + c.unidadesIndividuais)
            .join(" · "),
        ],
      ],
    ],
    [
      ETAPAS[1],
      [
        ["Tipo", rasc.tipo === "transformacao" ? "Transformação" : "Revenda"],
        ["Grupo de mercadorias", nosGrupo.find((n) => n.id === valorGrupo)?.caminho.join(" › ") ?? ""],
        ...(rasc.tipo === "transformacao"
          ? ([
              [
                "Transformação",
                ProdutoRegras.montarValidacaoQtd(descricao, rasc.precisao, rasc.qtdTransf, rasc.unidTransf),
              ],
            ] as [string, string][])
          : []),
      ],
    ],
    [
      ETAPAS[2],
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
              ["Setores de venda", [rasc.setorVenda1, rasc.setorVenda2].filter(Boolean).join(" · ")],
              ["Custo", rasc.custo],
              ["Margem (%)", rasc.margem],
              ["V. Venda", moeda(preco)],
            ] as [string, string][])
          : ([["Custo", rasc.custo]] as [string, string][])),
      ],
    ],
    [
      ETAPAS[3],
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
      ETAPAS[4],
      [
        ["Estado do fiscal", ProdutoFiscal.ESTADOS[fiscal.resultado.estado] ?? ""],
        ["NCM", leitura("ncm")],
        ["CST PIS/COFINS", leitura("cstPisCofins")],
      ],
    ],
  ];
  const revisao = (
    <>
      {linhasRevisao.map(([t, linhas], k) => (
        <section key={t} className="bloco" aria-label={t}>
          <div className="promocao-topo">
            <h2 className="secao-titulo">
              {k + 1} · {t}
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

  const conteudo = [geral, producao, loja, promocao, fiscalEtapa, revisao][etapaAtual];
  const ultima = posicao === visiveis.length - 1;
  return (
    <Tela
      origem="mercadorias"
      titulo={modoFicha ? "Ficha do Produto" : titulo}
      subtitulo={
        produto
          ? (modoFicha ? produto.nome : "Código interno " + produto.codigoInterno) + " · " + rotuloDe(etapaAtual)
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
              aria-label={modoFicha ? rotuloDe(i) : "Etapa " + (i + 1) + ": " + rotuloDe(i)}
            >
              <span className="etapa-numero" aria-hidden="true">
                {modoFicha ? i : i + 1}
              </span>
              <span className="etapa-texto">{modoFicha ? rotuloDe(i).replace(/^Etapa \d · /, "") : rotuloDe(i)}</span>
            </button>
          </li>
        ))}
      </ol>
      {classe.fabricado && produto ? (
        <p className="aviso" role="note">
          {modoFicha
            ? "Etapa 1 (identidade e como se pede) feita. Depois da Etapa 4 vêm a Etapa 5 (processo produtivo, em MER - Fichas Técnicas) e a Etapa 6 (tabela nutricional). "
            : `Produto fabricado${produto.papelProducao === "base" ? " base (não é vendido)" : ""}: ${CAMPOS_DA_FICHA} vêm da Ficha do Produto. `}
          {JSON.stringify(rasc) !== salvoR ? (
            <span>Salve as alterações desta tela antes de abrir a Ficha (senão elas se perdem).</span>
          ) : (
            <a
              className="link"
              href={
                "/novo/fichas/" +
                encodeURIComponent(produto.id) +
                "?volta=" +
                encodeURIComponent(window.location.pathname + window.location.search)
              }
            >
              {modoFicha ? "Voltar à Etapa 1" : "Abrir a Ficha"}
            </a>
          )}
          {modoFicha ? (
            <>
              {" · "}
              <a className="link" href={TELA_FICHA_TECNICA}>
                Ir para as Etapas 5 e 6
              </a>
            </>
          ) : null}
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
