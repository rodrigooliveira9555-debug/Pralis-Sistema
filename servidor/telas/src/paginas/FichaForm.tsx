import {
  AVISO_FICHA_INCOMPLETA,
  AVISO_NOME_SEM_MEDIDA,
  limparNomeDoProduto,
  ciclosDoPedido,
  conferirQuantidade,
  fichaEtapa1Schema,
  horasDoPedido,
  MEDIDAS_INDIVIDUAIS,
  opcoesDeMinimo,
  textoCiclos,
  type FichaEtapa1,
  type EstoqueHorario,
  type FichaResposta,
  type MedidaIndividual,
  type ModeloPedido,
  type ModoEstoque,
  type OpcoesFicha,
  type UnidadeFicha,
} from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { EscolhaNaArvore, nosDaArvoreDeLocais, type NoArvore } from "../componentes/Arvore";
import { Campo, EscolhaUnica, escreverNumero, Interruptor, lerNumero } from "../componentes/Campos";
import { reduzirFoto } from "../componentes/foto";
import { Tela } from "../moldura/Tela";
import { irPara, LISTA_FABRICADOS, TELA_AGENDA_PRODUCAO, TELA_FICHA_TECNICA, TELA_PATRIMONIO } from "../navegacao";

// Ficha do Produto de Produção — Etapa 1 (documento do Rodrigo, seção 8.1, e respostas da P-72). Uma pergunta por bloco, na ordem:
// A Identidade · B Como fica pronto · C Quantidade do pedido · D Modelo de pedido e tempo (só o produto final).
// As regras são as do shared (as mesmas do servidor, que confere de novo ao salvar).

type Rascunho = {
  ativo: boolean;
  nome: string;
  marca: string;
  foto: string | null;
  papel: "final" | "base" | null;
  pesoQuantidade: string; // P-76: a quantidade individual (gramatura) do cadastro
  pesoMedida: MedidaIndividual | null; // null: ainda não escolhida (o produto novo fica com a medida do pedido, UN ou KG)
  setorResponsavelId: string | null; // P-76: o setor que responde pelo pedido
  processoId: string | null;
  montagem: boolean;
  equipamentoId: string | null;
  utensilios: Record<string, string>; // utensílios marcados → quanto cabe (texto do campo)
  unidadesUtensilio: Record<string, UnidadeFicha>; // E1.13: un ou kg de cada utensílio marcado
  capacidadeHora: string;
  baseDoEstoque: boolean | null;
  baseProdutoId: string | null;
  unidade: UnidadeFicha;
  utensilioPadraoId: string | null;
  minimo: string; // contínuo: digitado
  multiplo: boolean;
  maximo: string;
  modelo: ModeloPedido | null;
  modoEstoque: ModoEstoque | null;
  estoqueMin: string;
  estoqueMax: string;
  pedidoLoja: string; // P-76: de quanto em quanto a loja pede ao estoque (vazio = de 1 em 1)
  todoDia: boolean;
  janelaInicio: string;
  janelaFim: string;
  horarioLimite: string;
  // E1.32: estoques de horário marcados → quantidade fixa diária (EH.04) e horário limite (EH.05), como texto do campo.
  estoquesHorario: Record<string, { quantidadePadrao: string; horarioLimite: string }>;
};

const vazio = (marca: string): Rascunho => ({
  ativo: true,
  nome: "",
  marca,
  foto: null,
  papel: null,
  pesoQuantidade: "",
  pesoMedida: null,
  setorResponsavelId: null,
  processoId: null,
  montagem: false,
  equipamentoId: null,
  utensilios: {},
  unidadesUtensilio: {},
  capacidadeHora: "",
  baseDoEstoque: null,
  baseProdutoId: null,
  unidade: "un",
  utensilioPadraoId: null,
  minimo: "",
  multiplo: true,
  maximo: "",
  modelo: null,
  modoEstoque: null,
  estoqueMin: "",
  estoqueMax: "",
  pedidoLoja: "",
  todoDia: true,
  janelaInicio: "",
  janelaFim: "",
  horarioLimite: "",
  estoquesHorario: {},
});

function deFicha(f: FichaEtapa1): Rascunho {
  return {
    ativo: f.ativo,
    nome: f.nome,
    marca: f.marca ?? "",
    foto: f.foto,
    papel: f.papel,
    pesoQuantidade: f.pesoUnidade && f.pesoUnidade.quantidade > 0 ? escreverNumero(f.pesoUnidade.quantidade) : "",
    pesoMedida: f.pesoUnidade?.medida ?? null,
    setorResponsavelId: f.setorResponsavelId,
    processoId: f.processoId,
    montagem: f.montagem,
    equipamentoId: f.equipamentoId,
    utensilios: Object.fromEntries(f.utensilios.map((u) => [u.utensilioId, escreverNumero(u.quantidade)])),
    unidadesUtensilio: Object.fromEntries(f.utensilios.map((u) => [u.utensilioId, u.unidade])),
    capacidadeHora: escreverNumero(f.capacidadeHora),
    baseDoEstoque: f.baseDoEstoque,
    baseProdutoId: f.baseProdutoId,
    unidade: f.unidade,
    utensilioPadraoId: f.utensilioPadraoId,
    minimo: escreverNumero(f.minimo),
    multiplo: f.multiplo,
    maximo: escreverNumero(f.maximo),
    modelo: f.modelo,
    modoEstoque: f.modoEstoque,
    estoqueMin: escreverNumero(f.estoqueMin),
    estoqueMax: escreverNumero(f.estoqueMax),
    pedidoLoja: escreverNumero(f.pedidoLoja),
    todoDia: !f.janelaInicio,
    janelaInicio: f.janelaInicio ?? "",
    janelaFim: f.janelaFim ?? "",
    horarioLimite: f.horarioLimite ?? "",
    estoquesHorario: Object.fromEntries(
      f.estoquesHorario.map((e) => [
        e.estoqueId,
        { quantidadePadrao: escreverNumero(e.quantidadePadrao), horarioLimite: e.horarioLimite ?? "" },
      ]),
    ),
  };
}

/** O rascunho no formato do contrato (o que vai para o servidor e para a validação). */
/** Por ciclo, o pedido sai na unidade do utensílio do mínimo (E1.13 por utensílio); contínuo, batida e montado usam a unidade escolhida. */
function unidadeDoPedido(r: Rascunho, semUtensilio: boolean): UnidadeFicha {
  if (r.montagem || semUtensilio) return r.unidade;
  return (r.utensilioPadraoId && r.unidadesUtensilio?.[r.utensilioPadraoId]) || "un";
}

function paraFicha(r: Rascunho, op: OpcoesFicha | null): Record<string, unknown> {
  const eq = op?.equipamentos.find((e) => e.id === r.equipamentoId);
  const continuo = eq?.modo === "continuo";
  // Batida (masseira, fritadeira; P-76): como o contínuo, sem utensílio e com o mínimo digitado, mas sem capacidade por hora.
  const semUtensilio = continuo || eq?.modo === "batida";
  const utensilios =
    r.montagem || semUtensilio
      ? []
      : Object.entries(r.utensilios)
          // Utensílio que saiu do equipamento no Patrimônio (RI04) não vai: a tela avisa para revisar.
          .filter(([utensilioId]) => !eq || eq.utensilios.some((u) => u.id === utensilioId))
          .map(([utensilioId, q]) => ({
            utensilioId,
            quantidade: lerNumero(q) ?? 0,
            unidade: r.unidadesUtensilio?.[utensilioId] ?? "un",
          }));
  const padrao = utensilios.find((u) => u.utensilioId === r.utensilioPadraoId);
  const final = r.papel === "final";
  return {
    ativo: r.ativo,
    nome: r.nome,
    marca: r.marca.trim() || null,
    foto: r.foto,
    papel: r.papel,
    // Sem peso e sem medida: null (o servidor mantém a do produto, ou usa a do pedido no produto novo). Sem peso: quantidade 0.
    pesoUnidade:
      !r.pesoQuantidade.trim() && !r.pesoMedida
        ? null
        : { quantidade: lerNumero(r.pesoQuantidade) ?? 0, medida: r.pesoMedida ?? "UN" },
    setorResponsavelId: final ? r.setorResponsavelId : null,
    processoId: r.processoId,
    montagem: r.montagem,
    equipamentoId: r.montagem ? null : r.equipamentoId,
    utensilios,
    capacidadeHora: continuo ? lerNumero(r.capacidadeHora) : null,
    baseDoEstoque: r.montagem ? r.baseDoEstoque : null,
    baseProdutoId: r.montagem && r.baseDoEstoque === false ? r.baseProdutoId : null,
    unidade: unidadeDoPedido(r, semUtensilio),
    minimo: r.montagem ? null : semUtensilio ? lerNumero(r.minimo) : padrao ? padrao.quantidade : null,
    utensilioPadraoId: r.montagem || semUtensilio ? null : r.utensilioPadraoId,
    multiplo: r.multiplo,
    maximo: lerNumero(r.maximo),
    modelo: final ? r.modelo : null,
    modoEstoque: final && r.modelo === "estoque" ? r.modoEstoque : null,
    estoqueMin: final && r.modelo === "estoque" ? lerNumero(r.estoqueMin) : null,
    estoqueMax: final && r.modelo === "estoque" ? lerNumero(r.estoqueMax) : null,
    pedidoLoja: final && r.modelo === "estoque" ? lerNumero(r.pedidoLoja) : null,
    janelaInicio: final && r.modelo === "direto" && !r.todoDia ? r.janelaInicio || null : null,
    janelaFim: final && r.modelo === "direto" && !r.todoDia ? r.janelaFim || null : null,
    horarioLimite: final && r.modelo === "direto" ? r.horarioLimite || null : null,
    estoquesHorario:
      final && r.modelo === "estoque_horario"
        ? Object.entries(r.estoquesHorario).map(([estoqueId, e]) => ({
            estoqueId,
            quantidadePadrao: lerNumero(e.quantidadePadrao),
            horarioLimite: e.horarioLimite || null,
          }))
        : [],
  };
}

// Em que etapa cada campo é perguntado (para mostrar o aviso na etapa certa e não deixar avançar com erro).
const ETAPA_DO_CAMPO: Record<string, number> = {
  ativo: 0,
  nome: 0,
  marca: 0,
  foto: 0,
  papel: 0,
  pesoUnidade: 0,
  setorResponsavelId: 1,
  processoId: 0,
  montagem: 0,
  equipamentoId: 0,
  utensilios: 0,
  capacidadeHora: 0,
  baseDoEstoque: 0,
  baseProdutoId: 0,
  unidade: 0,
  minimo: 0,
  utensilioPadraoId: 0,
  multiplo: 0,
  maximo: 0,
  modelo: 1,
  modoEstoque: 1,
  estoqueMin: 1,
  estoqueMax: 1,
  pedidoLoja: 1,
  janelaInicio: 1,
  janelaFim: 1,
  horarioLimite: 1,
  estoquesHorario: 1,
};
// Call com o Rodrigo (04/12/2026): o básico, como se produz e como se pede "tudo junto" numa tela; o estoque é um bloco à parte.
const ETAPAS = ["Produto e como se pede", "Estoque e pedido"];

function errosDe(r: Rascunho, op: OpcoesFicha | null): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!r.papel) erros["papel"] = "Diga se o produto é final ou base";
  const v = fichaEtapa1Schema.safeParse(paraFicha(r, op));
  if (!v.success)
    for (const i of v.error.issues) {
      const k = String(i.path[0] ?? "nome");
      if (!erros[k]) erros[k] = i.message;
    }
  if ((lerNumero(r.pesoQuantidade) ?? 0) > 0 && !r.pesoMedida)
    erros["pesoUnidade"] = "Escolha em quê é o peso (G, KG, ML...)";
  // Utensílio marcado sem a quantidade (o contrato só vê o número).
  const eq = op?.equipamentos.find((e) => e.id === r.equipamentoId);
  for (const [id, q] of Object.entries(r.utensilios))
    if (!r.montagem && (!eq || eq.utensilios.some((u) => u.id === id)) && !((lerNumero(q) ?? 0) > 0))
      erros["utensilios"] = "Informe quanto cabe em cada utensílio marcado";
  return erros;
}

// RI01: sair para criar o que falta (estoque de horário, tipo de processo) ou abrir outra tela não perde o que foi digitado. O
// rascunho fica só nesta aba (sessionStorage), até salvar ou descartar; não é dado do sistema.
const chaveRascunho = (produtoId: string | null) => "cicluz-ficha-rascunho:" + (produtoId ?? "nova");
// O rascunho guarda sobre qual versão foi feito: se a ficha mudou no servidor depois, ele não volta (não passa por cima de outra pessoa).
type Versoes = { produto: number; regra: number | null } | null;
type RascunhoGuardado = { r: Rascunho; etapa: number; versoes: Versoes };
function lerRascunho(produtoId: string | null): RascunhoGuardado | null {
  try {
    const t = sessionStorage.getItem(chaveRascunho(produtoId));
    return t ? (JSON.parse(t) as RascunhoGuardado) : null;
  } catch {
    return null;
  }
}
function gravarRascunho(produtoId: string | null, valor: RascunhoGuardado | null) {
  try {
    if (valor) sessionStorage.setItem(chaveRascunho(produtoId), JSON.stringify(valor));
    else sessionStorage.removeItem(chaveRascunho(produtoId));
  } catch {
    // Aba sem armazenamento (modo privado): segue sem rascunho.
  }
}

type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta" };
type Salvo = {
  produtoId: string;
  codigoInterno: string;
  nome: string;
  papel: "final" | "base";
  situacao: "pendente" | "completa";
};

export function FichaForm({ produtoId }: { produtoId: string | null }) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [op, setOp] = useState<OpcoesFicha | null>(null);
  const [estoques, setEstoques] = useState<EstoqueHorario[]>([]);
  const [setores, setSetores] = useState<NoArvore[]>([]);
  const [r, setR] = useState<Rascunho>(vazio(""));
  const [versoes, setVersoes] = useState<{ produto: number; regra: number | null } | null>(null);
  const [etapa, setEtapa] = useState(0);
  const [mostrarErros, setMostrarErros] = useState(false);
  const [avisoNome, setAvisoNome] = useState("");
  const [erroServidor, setErroServidor] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState<Salvo | null>(null);
  const [inicial, setInicial] = useState<Rascunho | null>(null);
  const [recuperado, setRecuperado] = useState(false);
  const [descartado, setDescartado] = useState(false);

  // Guarda o rascunho enquanto difere do que está salvo; igual ao salvo, apaga.
  useEffect(() => {
    if (carga.situacao !== "pronta" || salvo || !inicial) return;
    gravarRascunho(produtoId, JSON.stringify(r) === JSON.stringify(inicial) ? null : { r, etapa, versoes });
  }, [r, etapa, versoes, carga.situacao, salvo, inicial, produtoId]);

  useEffect(() => {
    let ativo = true;
    Promise.all([
      chamarApi<OpcoesFicha>("/fichas/opcoes"),
      produtoId ? chamarApi<FichaResposta>(`/fichas/item/${encodeURIComponent(produtoId)}`) : null,
      chamarApi<EstoqueHorario[]>("/estoques-horario"),
      chamarApi<{ documentos: { chave: string; valor: string }[] }>("/documentos?chaves=cicluz-location-tree-v1").catch(
        () => ({ documentos: [] }),
      ),
    ])
      .then(([opcoes, ficha, eh, docs]) => {
        if (!ativo) return;
        setOp(opcoes);
        setEstoques(eh);
        setSetores(nosDosSetores(docs.documentos[0]?.valor));
        const doServidor = ficha ? deFicha(ficha.ficha) : vazio(opcoes.marcaPadrao);
        const agora: Versoes = ficha ? { produto: ficha.produto.versao, regra: ficha.versaoRegra } : null;
        setVersoes(agora);
        setInicial(doServidor);
        const rascunho = lerRascunho(produtoId);
        // Feito sobre outra versão (alguém salvou a ficha depois): não volta, para não apagar o que a outra pessoa gravou.
        const mesmaVersao = rascunho && JSON.stringify(rascunho.versoes ?? null) === JSON.stringify(agora);
        if (rascunho && !mesmaVersao) {
          gravarRascunho(produtoId, null);
          setDescartado(true);
        }
        if (rascunho && mesmaVersao && JSON.stringify(rascunho.r) !== JSON.stringify(doServidor)) {
          setR(rascunho.r);
          setEtapa(rascunho.etapa);
          setRecuperado(true);
        } else setR(doServidor);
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

  const mudar = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => setR((x) => ({ ...x, [k]: v }));
  const erros = useMemo(() => errosDe(r, op), [r, op]);
  const etapas = r.papel === "base" ? ETAPAS.slice(0, 1) : ETAPAS;
  const errosDaEtapa = (n: number) => Object.entries(erros).filter(([k]) => (ETAPA_DO_CAMPO[k] ?? 0) === n);
  const aviso = (k: string) => (mostrarErros && (ETAPA_DO_CAMPO[k] ?? 0) <= etapa ? erros[k] : undefined);
  // Avançar ou Salvar barrado: aviso no topo. Cada campo de ETAPA_DO_CAMPO mostra o próprio aviso; o erro sem campo na
  // tela vai escrito aqui, para o botão nunca parecer quebrado (bug de 04/12/2026, a foto do app travava calada).
  const barrados = mostrarErros ? errosDaEtapa(etapa) : [];
  const semCampo = [...new Set(barrados.filter(([k]) => !(k in ETAPA_DO_CAMPO)).map(([, m]) => m))];

  const eq = op?.equipamentos.find((e) => e.id === r.equipamentoId) ?? null;
  const continuo = eq?.modo === "continuo";
  const batida = eq?.modo === "batida";
  const semUtensilio = continuo || batida;

  function avancar() {
    setMostrarErros(true);
    if (errosDaEtapa(etapa).length) return;
    setMostrarErros(false);
    setEtapa((n) => Math.min(n + 1, etapas.length - 1));
  }

  async function salvar() {
    setMostrarErros(true);
    setErroServidor("");
    const primeira = Object.keys(erros)
      .map((k) => ETAPA_DO_CAMPO[k] ?? 0)
      .sort()[0];
    if (primeira !== undefined) {
      setEtapa(Math.min(primeira, etapas.length - 1));
      return;
    }
    setSalvando(true);
    try {
      const ficha = paraFicha(r, op);
      const resposta =
        produtoId && versoes
          ? await chamarApi<FichaResposta>(`/fichas/item/${encodeURIComponent(produtoId)}`, {
              metodo: "PUT",
              corpo: { ficha, versaoProduto: versoes.produto, versaoRegra: versoes.regra },
            })
          : await chamarApi<FichaResposta>("/fichas", { metodo: "POST", corpo: ficha });
      gravarRascunho(produtoId, null);
      setSalvo({
        produtoId: resposta.produto.id,
        codigoInterno: resposta.produto.codigoInterno,
        nome: resposta.produto.nome,
        papel: resposta.produto.papel,
        situacao: resposta.produto.situacaoFicha,
      });
      setVersoes({ produto: resposta.produto.versao, regra: resposta.versaoRegra });
    } catch (e) {
      // Outra pessoa salvou antes: o rascunho sai, para "fechar e abrir de novo" trazer a versão atual.
      if (e instanceof ErroApi && e.codigo === "FICHA_ALTERADA") gravarRascunho(produtoId, null);
      setErroServidor(e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  const titulo = produtoId ? "Ficha do Produto" : "Nova ficha";
  const voltarPara = { rota: LISTA_FABRICADOS, rotulo: "a lista dos fabricados" };
  if (carga.situacao !== "pronta" || !op) {
    return (
      <Tela origem="mercadorias" titulo={titulo} voltarPara={voltarPara}>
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

  if (salvo) {
    const etapasSeguintes = salvo.papel === "final" ? "Etapa 2 (Dados da loja)" : "Etapa 4 (Dados fiscais)";
    return (
      <Tela origem="mercadorias" titulo={titulo} subtitulo={salvo.nome} voltarPara={voltarPara}>
        <p className="aviso aviso-ok" role="status">
          Etapa 1 salva. {salvo.nome} (código {salvo.codigoInterno}) está no cadastro de produtos
          {salvo.situacao === "completa"
            ? " com a ficha completa: já pode ser pedido à produção."
            : " com a ficha pendente: só gera ordem de produção quando a ficha técnica (processo produtivo) estiver feita."}
        </p>
        <div className="botoes">
          <a
            className="botao botao-cheio"
            href={`/novo/produtos/${encodeURIComponent(salvo.produtoId)}?ficha=1&etapa=${salvo.papel === "final" ? 2 : 4}&volta=${encodeURIComponent(voltaDaFicha())}`}
          >
            Continuar: {etapasSeguintes}
          </a>
          <a className="botao" href={TELA_FICHA_TECNICA}>
            Etapas 5 e 6: processo produtivo e nutricional
          </a>
          <button type="button" className="botao" onClick={() => irPara(LISTA_FABRICADOS)}>
            Voltar à lista
          </button>
        </div>
      </Tela>
    );
  }

  const utensiliosMarcados = eq ? eq.utensilios.filter((u) => r.utensilios[u.id] != null) : [];
  const unidadeDe = (id: string): UnidadeFicha => r.unidadesUtensilio?.[id] ?? "un";
  // Cada opção de mínimo na unidade do próprio utensílio (ex.: "1 ASSADEIRA = 30 un", "1 CUBA = 25 kg").
  const opcoesMinimo = utensiliosMarcados.flatMap((u) =>
    opcoesDeMinimo(
      [{ utensilioId: u.id, nome: u.nome, quantidade: lerNumero(r.utensilios[u.id] ?? "") ?? 0 }],
      unidadeDe(u.id),
    ),
  );
  const unidadePedido = unidadeDoPedido(r, semUtensilio);
  const padrao = utensiliosMarcados.find((u) => u.id === r.utensilioPadraoId);
  const qPadrao = padrao ? lerNumero(r.utensilios[padrao.id] ?? "") : null;
  const maximo = lerNumero(r.maximo);
  const minimoAtual = r.montagem ? null : semUtensilio ? lerNumero(r.minimo) : qPadrao;
  const ciclosMax =
    maximo && qPadrao && padrao?.porCiclo ? textoCiclos(ciclosDoPedido(maximo, qPadrao, padrao.porCiclo)) : "";
  const horasMax = maximo && continuo ? horasDoPedido(maximo, lerNumero(r.capacidadeHora) ?? 0) : null;
  // Batida: só informa quantas batidas o máximo dá (a massa sai exata, somada das fichas; P-76).
  const batidasMax = maximo && batida && eq?.porBatida ? Math.ceil(maximo / eq.porBatida.maximo - 1e-9) : null;
  const avisoMaximo =
    maximo != null ? conferirQuantidade(maximo, { minimo: minimoAtual, multiplo: r.multiplo, maximo: null }) : "";
  const equipamentosDoProcesso = op.equipamentos.filter((e) => r.processoId && e.processoIds.includes(r.processoId));
  const prontos = equipamentosDoProcesso.filter((e) => !e.faltas.length);
  const pendentes = equipamentosDoProcesso.filter((e) => e.faltas.length);
  const base = op.bases.find((b) => b.id === r.baseProdutoId);
  // RI04: o que a ficha usa e não está mais no Patrimônio (inativado, ficou pendente ou o utensílio saiu do equipamento).
  const revisar: string[] = [];
  if (!r.montagem && r.processoId && !op.tiposProcesso.some((t) => t.id === r.processoId))
    revisar.push("o processo escolhido foi inativado");
  if (!r.montagem && r.equipamentoId && !eq) revisar.push("o equipamento escolhido foi inativado ou excluído");
  if (eq?.faltas.length) revisar.push(`o equipamento ${eq.nome} ficou pendente (falta ${eq.faltas.join(", ")})`);
  const sairam = eq ? Object.keys(r.utensilios).filter((id) => !eq.utensilios.some((u) => u.id === id)).length : 0;
  if (sairam)
    revisar.push(sairam === 1 ? "um utensílio saiu do equipamento" : `${sairam} utensílios saíram do equipamento`);

  return (
    <Tela
      origem="mercadorias"
      titulo={titulo}
      subtitulo={`Etapa 1 de 6 · ${etapas[etapa]}`}
      voltarPara={voltarPara}
      acoes={
        <>
          {etapa > 0 ? (
            <button
              type="button"
              className="botao"
              onClick={() => {
                setMostrarErros(false);
                setEtapa(etapa - 1);
              }}
            >
              Voltar
            </button>
          ) : null}
          {etapa < etapas.length - 1 ? (
            <button type="button" className="botao botao-cheio" onClick={avancar}>
              Avançar
            </button>
          ) : (
            <button type="button" className="botao botao-cheio" onClick={() => void salvar()} disabled={salvando}>
              {salvando ? "Salvando…" : "Salvar"}
            </button>
          )}
        </>
      }
    >
      <ol className="etapas" aria-label="Etapas da ficha">
        {etapas.map((t, i) => (
          <li
            key={t}
            aria-current={i === etapa ? "step" : undefined}
            className={i === etapa ? "etapa etapa-atual" : i < etapa ? "etapa etapa-feita" : "etapa"}
          >
            <span className="etapa-numero" aria-hidden="true">
              {String.fromCharCode(65 + i)}
            </span>
            <span className="etapa-texto">{t}</span>
          </li>
        ))}
      </ol>
      {erroServidor ? (
        <p className="aviso aviso-erro" role="alert">
          {erroServidor}
        </p>
      ) : null}
      {descartado ? (
        <p className="aviso" role="status">
          A ficha foi alterada por outra pessoa depois do que você tinha digitado: ficou a versão salva, e o rascunho
          saiu.
        </p>
      ) : null}
      {recuperado ? (
        <p className="aviso" role="status">
          Voltamos com o que você tinha digitado e ainda não salvou.{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              if (inicial) setR(inicial);
              setEtapa(0);
              setRecuperado(false);
              gravarRascunho(produtoId, null);
            }}
          >
            Descartar e voltar ao que está salvo
          </button>
        </p>
      ) : null}
      {revisar.length ? (
        <p className="aviso aviso-erro" role="alert">
          O Patrimônio mudou depois que esta ficha foi salva: {revisar.join("; ")}. Revise a etapa Como fica pronto.
        </p>
      ) : null}
      {barrados.length ? (
        <p className="aviso aviso-erro" role="alert">
          Para seguir, corrija o que está marcado nesta etapa.{semCampo.length ? " " + semCampo.join("; ") + "." : ""}
        </p>
      ) : null}

      {etapa === 0 ? (
        <div className="bloco">
          <p className="secao-titulo">Cadastro básico</p>
          <Interruptor rotulo="Este produto está ativo?" ligado={r.ativo} aoMudar={(v) => mudar("ativo", v)} />
          <Campo
            rotulo="Qual o nome do produto?"
            aviso={avisoNome || aviso("nome")}
            dica="Só o nome, sem peso nem unidade: o peso (ex.: 50 g) vai na quantidade do cadastro do produto e entra na descrição."
          >
            {(p) => (
              <input
                {...p}
                value={r.nome}
                maxLength={200}
                autoComplete="off"
                placeholder="Ex.: Pão de sal"
                // RN03: o número sai na hora; a unidade de medida (kg, quilo, ml, litro...) sai quando a palavra termina.
                onChange={(e) => {
                  const { nome, tirou } = limparNomeDoProduto(e.target.value);
                  setAvisoNome(tirou ? AVISO_NOME_SEM_MEDIDA : "");
                  mudar("nome", nome);
                }}
                onBlur={(e) => {
                  const { nome, tirou } = limparNomeDoProduto(e.target.value, true);
                  if (tirou) setAvisoNome(AVISO_NOME_SEM_MEDIDA);
                  mudar("nome", nome);
                }}
              />
            )}
          </Campo>
          <Campo rotulo="Marca" aviso={aviso("marca")} dica="Vem com a marca da empresa; pode mudar.">
            {(p) => (
              <input
                {...p}
                value={r.marca}
                maxLength={120}
                autoComplete="off"
                onChange={(e) => mudar("marca", e.target.value)}
              />
            )}
          </Campo>
          <FotoDoProduto foto={r.foto} aviso={aviso("foto")} aoMudar={(f) => mudar("foto", f)} />
          <EscolhaUnica
            rotulo="Esse produto é final ou base?"
            valor={r.papel}
            aviso={aviso("papel")}
            aoEscolher={(v) =>
              setR((x) => ({ ...x, papel: v, ...(v === "base" ? { modelo: null, modoEstoque: null } : {}) }))
            }
            opcoes={[
              {
                valor: "final",
                titulo: "Produto final",
                detalhe: "Vendido na loja (ex.: pão de sal, brigadeiro individual)",
              },
              {
                valor: "base",
                titulo: "Produto base",
                detalhe: "Entra em outros produtos e nunca é vendido (ex.: massa de brigadeiro)",
              },
            ]}
          />
          <div className="campo-linha">
            <Campo
              rotulo="Cada unidade pesa quanto? (opcional)"
              aviso={aviso("pesoUnidade")}
              dica="É a quantidade do cadastro do produto: entra na descrição e no nome final (ex.: PÃO DE SAL 50 G). Vazio: sem peso na descrição."
            >
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  value={r.pesoQuantidade}
                  placeholder="Ex.: 50"
                  onChange={(e) => mudar("pesoQuantidade", e.target.value)}
                />
              )}
            </Campo>
            <Campo rotulo="Em quê? (peso da unidade)">
              {(p) => (
                <select
                  {...p}
                  value={r.pesoMedida ?? ""}
                  onChange={(e) => mudar("pesoMedida", (e.target.value || null) as MedidaIndividual | null)}
                >
                  {r.pesoMedida ? null : <option value="">Escolha</option>}
                  {MEDIDAS_INDIVIDUAIS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          </div>
        </div>
      ) : null}

      {etapa === 0 ? (
        <div className="bloco">
          <p className="secao-titulo">Como se produz</p>
          {op.tiposProcesso.length === 0 ? (
            <p className="aviso" role="alert">
              Nenhum tipo de processo cadastrado.{" "}
              <a className="link" href={`/novo/tipos-processo?volta=${encodeURIComponent(aqui())}`}>
                Cadastrar tipos de processo
              </a>
            </p>
          ) : null}
          <EscolhaUnica
            rotulo="Como este produto fica pronto?"
            valor={r.montagem ? "__montagem" : r.processoId}
            aviso={aviso("processoId")}
            aoEscolher={(v) =>
              setR((x) =>
                v === "__montagem"
                  ? {
                      ...x,
                      montagem: true,
                      processoId: null,
                      equipamentoId: null,
                      utensilios: {},
                      utensilioPadraoId: null,
                    }
                  : {
                      ...x,
                      montagem: false,
                      processoId: v,
                      equipamentoId: null,
                      utensilios: {},
                      utensilioPadraoId: null,
                      baseDoEstoque: null,
                      baseProdutoId: null,
                    },
              )
            }
            opcoes={[
              ...op.tiposProcesso.map((t) => ({ valor: t.id, titulo: t.nome })),
              {
                valor: "__montagem",
                titulo: "Só montagem",
                detalhe: "Sem equipamento: junta bases já prontas (ex.: torta confeitada)",
              },
            ]}
          />

          {!r.montagem && r.processoId ? (
            prontos.length === 0 ? (
              <p className="aviso aviso-erro" role="alert">
                Cadastre o equipamento no Patrimônio
                {pendentes.length
                  ? ` (pendente: ${pendentes.map((e) => `${e.nome} — falta ${e.faltas.join(", ")}`).join("; ")})`
                  : ""}
                .{" "}
                <a className="link" href={TELA_PATRIMONIO}>
                  Abrir o Patrimônio
                </a>{" "}
                (o que você digitou aqui fica guardado).
              </p>
            ) : (
              <>
                <EscolhaUnica
                  rotulo="Qual é o equipamento principal?"
                  valor={r.equipamentoId}
                  aviso={aviso("equipamentoId")}
                  aoEscolher={(v) => setR((x) => ({ ...x, equipamentoId: v, utensilios: {}, utensilioPadraoId: null }))}
                  opcoes={prontos.map((e) => ({
                    valor: e.id,
                    titulo: e.nome,
                    detalhe:
                      e.modo === "continuo"
                        ? "Contínuo (produz por hora)"
                        : e.modo === "batida"
                          ? `Por batida, sem utensílio${e.porBatida ? ` (até ${escreverNumero(e.porBatida.maximo)} ${e.porBatida.unidade.toLowerCase()} por batida)` : ""}`
                          : `${e.utensilios.length} utensílio(s)`,
                  }))}
                />
                <p className="texto-suave">
                  O principal define o mínimo e os ciclos. Os outros equipamentos entram na Etapa 5, em cada etapa do
                  processo.
                </p>
                {pendentes.length ? (
                  <p className="texto-suave">
                    Pendentes no Patrimônio (não aparecem aqui):{" "}
                    {pendentes.map((e) => `${e.nome} — falta ${e.faltas.join(", ")}`).join("; ")}.
                  </p>
                ) : null}
              </>
            )
          ) : null}

          {eq && !semUtensilio ? (
            <div className="escolha" role="group" aria-labelledby="ficha-utensilios-rotulo">
              <span id="ficha-utensilios-rotulo" className="rotulo">
                Quais utensílios este produto usa no {eq.nome}? E quanto cabe em cada um?
              </span>
              {eq.utensilios.length === 0 ? (
                <p className="aviso" role="alert">
                  Este equipamento não tem utensílios no Patrimônio.
                </p>
              ) : null}
              {eq.utensilios.map((u) => {
                const marcado = r.utensilios[u.id] != null;
                return (
                  <div key={u.id} className="linha-utensilio">
                    <label className="marcar">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() =>
                          setR((x) => {
                            const prox = { ...x.utensilios };
                            if (marcado) delete prox[u.id];
                            else prox[u.id] = "";
                            return {
                              ...x,
                              utensilios: prox,
                              utensilioPadraoId: marcado && x.utensilioPadraoId === u.id ? null : x.utensilioPadraoId,
                            };
                          })
                        }
                      />
                      <span>
                        {u.nome}
                        {u.porCiclo ? ` · ${escreverNumero(u.porCiclo)} por ciclo` : ""}
                      </span>
                    </label>
                    {marcado ? (
                      <div className="campo-linha">
                        <Campo rotulo={`Quanto cabe em 1 ${u.nome} (${unidadeDe(u.id)})`}>
                          {(p) => (
                            <input
                              {...p}
                              inputMode="decimal"
                              value={r.utensilios[u.id] ?? ""}
                              placeholder="Ex.: 30"
                              onChange={(e) =>
                                setR((x) => ({ ...x, utensilios: { ...x.utensilios, [u.id]: e.target.value } }))
                              }
                            />
                          )}
                        </Campo>
                        <Campo rotulo={`Em quê? (${u.nome})`}>
                          {(p) => (
                            <select
                              {...p}
                              value={unidadeDe(u.id)}
                              onChange={(e) =>
                                setR((x) => ({
                                  ...x,
                                  unidadesUtensilio: {
                                    ...x.unidadesUtensilio,
                                    [u.id]: e.target.value === "kg" ? "kg" : "un",
                                  },
                                }))
                              }
                            >
                              <option value="un">Unidade</option>
                              <option value="kg">Quilo</option>
                            </select>
                          )}
                        </Campo>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {aviso("utensilios") ? (
                <small className="campo-aviso" role="alert">
                  {aviso("utensilios")}
                </small>
              ) : null}
            </div>
          ) : null}

          {eq && semUtensilio ? (
            <EscolhaUnica
              rotulo="Unidade"
              valor={r.unidade}
              aoEscolher={(v) => mudar("unidade", v)}
              opcoes={[
                { valor: "un", titulo: "Unidade" },
                { valor: "kg", titulo: "Quilo" },
              ]}
            />
          ) : null}
          {eq && batida ? (
            <p className="texto-suave">
              {eq.nome} não usa utensílio
              {eq.porBatida
                ? `: cabe até ${escreverNumero(eq.porBatida.maximo)} ${eq.porBatida.unidade.toLowerCase()} por batida`
                : ""}
              . Informe o pedido mínimo abaixo.
            </p>
          ) : null}
          {eq && continuo ? (
            <>
              <Campo rotulo={`Capacidade por hora (${r.unidade})`} aviso={aviso("capacidadeHora")}>
                {(p) => (
                  <input
                    {...p}
                    inputMode="decimal"
                    value={r.capacidadeHora}
                    onChange={(e) => mudar("capacidadeHora", e.target.value)}
                  />
                )}
              </Campo>
            </>
          ) : null}

          {r.montagem ? (
            <>
              <EscolhaUnica
                rotulo="A base que usa equipamento vem de onde?"
                valor={r.baseDoEstoque == null ? null : r.baseDoEstoque ? "estoque" : "hora"}
                aviso={aviso("baseDoEstoque")}
                aoEscolher={(v) =>
                  setR((x) => ({
                    ...x,
                    baseDoEstoque: v === "estoque",
                    baseProdutoId: v === "estoque" ? null : x.baseProdutoId,
                  }))
                }
                opcoes={[
                  { valor: "estoque", titulo: "Do estoque", detalhe: "O produto é pedido de 1 em 1" },
                  {
                    valor: "hora",
                    titulo: "Feita na hora",
                    detalhe: "O pedido segue o ciclo da base (ex.: 5 massas na assadeira)",
                  },
                ]}
              />
              {r.baseDoEstoque === false ? (
                op.bases.length === 0 ? (
                  <p className="aviso" role="alert">
                    Nenhum produto base com a Etapa 1 ainda. Faça primeiro a ficha da base.
                  </p>
                ) : (
                  <EscolhaUnica
                    rotulo="Qual base é feita na hora?"
                    valor={r.baseProdutoId}
                    aviso={aviso("baseProdutoId")}
                    aoEscolher={(v) => mudar("baseProdutoId", v)}
                    opcoes={op.bases.map((b) => ({
                      valor: b.id,
                      titulo: b.nome,
                      detalhe: b.minimo
                        ? `Mínimo ${escreverNumero(b.minimo)} ${b.unidade}${b.multiplo ? ", em múltiplos" : ""}`
                        : "Sem mínimo",
                    }))}
                  />
                )
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {etapa === 0 ? (
        <div className="bloco">
          <p className="secao-titulo">Como se pede</p>
          {r.montagem ? (
            <p className="texto-suave">
              {r.baseDoEstoque
                ? "Base do estoque: o pedido sai de 1 em 1."
                : base
                  ? `Herda da base ${base.nome}: mínimo ${escreverNumero(base.minimo)} ${base.unidade}${base.multiplo ? ", em múltiplos" : ""}.`
                  : "Escolha a base acima, em Como se produz."}
            </p>
          ) : semUtensilio ? (
            <Campo rotulo={`Qual é o pedido mínimo? (${r.unidade})`} aviso={aviso("minimo")}>
              {(p) => (
                <input {...p} inputMode="decimal" value={r.minimo} onChange={(e) => mudar("minimo", e.target.value)} />
              )}
            </Campo>
          ) : (
            <EscolhaUnica
              rotulo="Qual é o pedido mínimo?"
              valor={r.utensilioPadraoId}
              aviso={aviso("minimo") || aviso("utensilioPadraoId")}
              aoEscolher={(v) => mudar("utensilioPadraoId", v)}
              opcoes={opcoesMinimo.map((o) => ({ valor: o.utensilioId, titulo: o.rotulo }))}
            />
          )}
          {!r.montagem ? (
            <Interruptor
              rotulo="O pedido sai em múltiplos do mínimo?"
              ligado={r.multiplo}
              aoMudar={(v) => mudar("multiplo", v)}
            />
          ) : null}
          <Campo
            rotulo={`Qual é o pedido máximo? (${unidadePedido})`}
            aviso={aviso("maximo") || avisoMaximo || undefined}
            dica={
              ciclosMax
                ? `${ciclosMax} É só referência: a produção junta produtos na mesma fornada.`
                : horasMax
                  ? `Isso equivale a ${escreverNumero(Math.round(horasMax * 100) / 100)} hora(s) no equipamento.`
                  : batidasMax
                    ? `Isso dá ${batidasMax} batida(s) no ${eq?.nome}. É só referência: a massa sai exata, somada das fichas.`
                    : "Pode passar de um ciclo."
            }
          >
            {(p) => (
              <input {...p} inputMode="decimal" value={r.maximo} onChange={(e) => mudar("maximo", e.target.value)} />
            )}
          </Campo>
        </div>
      ) : null}

      {etapa === 1 && r.papel === "final" ? (
        <div className="bloco">
          <Campo
            rotulo="Qual setor responde pelo pedido?"
            aviso={aviso("setorResponsavelId")}
            dica="No semiautomático, o responsável deste setor dá o aval; no manual, é quem pede. É o mesmo setor responsável do cadastro do produto."
          >
            {() => (
              <EscolhaNaArvore
                rotulo="Setor responsável"
                titulo="Setor que responde pelo pedido"
                nos={setores}
                valor={r.setorResponsavelId ?? ""}
                vazio="Sem setor"
                limpar
                aoEscolher={(v) => mudar("setorResponsavelId", v || null)}
              />
            )}
          </Campo>
          <EscolhaUnica
            rotulo="Como a loja recebe este produto?"
            valor={r.modelo}
            aviso={aviso("modelo")}
            aoEscolher={(v) => setR((x) => ({ ...x, modelo: v, modoEstoque: v === "estoque" ? x.modoEstoque : null }))}
            opcoes={[
              { valor: "estoque", titulo: "Pede ao estoque", detalhe: "O estoque repõe quando baixa do mínimo" },
              { valor: "direto", titulo: "Pede direto à produção", detalhe: "A produção abastece a loja" },
              {
                valor: "estoque_horario",
                titulo: "Estoque por horário",
                detalhe: "A loja puxa aos poucos de um estoque com janela (ex.: Pães 1, 6h–9h)",
              },
            ]}
          />
          {r.modelo === "estoque" ? (
            <>
              <EscolhaUnica
                rotulo="Como sai o pedido ao estoque?"
                valor={r.modoEstoque}
                aviso={aviso("modoEstoque")}
                aoEscolher={(v) => mudar("modoEstoque", v)}
                opcoes={[
                  { valor: "automatico", titulo: "Automático", detalhe: "Abaixo do mínimo, a ordem sai sozinha" },
                  {
                    valor: "semiautomatico",
                    titulo: "Semiautomático",
                    detalhe: "A ordem é gerada e espera o aval do responsável do setor",
                  },
                  { valor: "manual", titulo: "Manual", detalhe: "Alguém pede" },
                ]}
              />
              <div className="campo-linha">
                <Campo rotulo={`Estoque mínimo (${unidadePedido})`} aviso={aviso("estoqueMin")}>
                  {(p) => (
                    <input
                      {...p}
                      inputMode="decimal"
                      value={r.estoqueMin}
                      onChange={(e) => mudar("estoqueMin", e.target.value)}
                    />
                  )}
                </Campo>
                <Campo rotulo={`Estoque máximo (${unidadePedido})`} aviso={aviso("estoqueMax")}>
                  {(p) => (
                    <input
                      {...p}
                      inputMode="decimal"
                      value={r.estoqueMax}
                      onChange={(e) => mudar("estoqueMax", e.target.value)}
                    />
                  )}
                </Campo>
              </div>
              <Campo
                rotulo={`De quanto em quanto a loja pede ao estoque? (${unidadePedido})`}
                aviso={aviso("pedidoLoja")}
                dica={`Vazio: de 1 em 1. O estoque pede à produção pelo pedido mínimo acima${minimoAtual ? ` (${escreverNumero(minimoAtual)} ${unidadePedido})` : ""}.`}
              >
                {(p) => (
                  <input
                    {...p}
                    inputMode="decimal"
                    placeholder="1"
                    value={r.pedidoLoja}
                    onChange={(e) => mudar("pedidoLoja", e.target.value)}
                  />
                )}
              </Campo>
            </>
          ) : null}
          {r.modelo === "estoque_horario" ? (
            <div className="campo" role="group" aria-labelledby="rotulo-estoques-horario">
              <span id="rotulo-estoques-horario" className="rotulo">
                Quais estoques de horário atendem este produto?
              </span>
              {estoques.filter((e) => e.ativo || r.estoquesHorario[e.id]).length ? (
                estoques
                  .filter((e) => e.ativo || r.estoquesHorario[e.id])
                  .map((e) => {
                    const marcado = r.estoquesHorario[e.id];
                    return (
                      <div key={e.id} className="linha-utensilio">
                        <label className="marcar">
                          <input
                            type="checkbox"
                            checked={Boolean(marcado)}
                            onChange={(ev) =>
                              setR((x) => {
                                const lista = { ...x.estoquesHorario };
                                if (ev.target.checked) lista[e.id] = { quantidadePadrao: "", horarioLimite: "" };
                                else delete lista[e.id];
                                return { ...x, estoquesHorario: lista };
                              })
                            }
                          />
                          <span>
                            {e.nome} · {e.janelaInicio}–{e.janelaFim} ·{" "}
                            {e.forma === "automatico" ? "automático (pedido fixo diário)" : "manual (o gerente pede)"}
                          </span>
                        </label>
                        {marcado ? (
                          <div className="campo-linha">
                            <Campo
                              rotulo={`Quantidade fixa diária em ${e.nome}`}
                              dica={
                                e.forma === "automatico"
                                  ? "Obrigatória no estoque automático (pedido fixo diário). Respeita o mínimo e os múltiplos."
                                  : "Opcional no estoque manual."
                              }
                            >
                              {(p) => (
                                <input
                                  {...p}
                                  inputMode="decimal"
                                  value={marcado.quantidadePadrao}
                                  onChange={(ev) =>
                                    setR((x) => ({
                                      ...x,
                                      estoquesHorario: {
                                        ...x.estoquesHorario,
                                        [e.id]: { ...marcado, quantidadePadrao: ev.target.value },
                                      },
                                    }))
                                  }
                                />
                              )}
                            </Campo>
                            <Campo rotulo={`Horário limite do pedido em ${e.nome}`} dica={AVISO_FICHA_INCOMPLETA + "."}>
                              {(p) => (
                                <input
                                  {...p}
                                  type="time"
                                  value={marcado.horarioLimite}
                                  onChange={(ev) =>
                                    setR((x) => ({
                                      ...x,
                                      estoquesHorario: {
                                        ...x.estoquesHorario,
                                        [e.id]: { ...marcado, horarioLimite: ev.target.value },
                                      },
                                    }))
                                  }
                                />
                              )}
                            </Campo>
                          </div>
                        ) : null}
                      </div>
                    );
                  })
              ) : (
                <p className="texto-suave">Nenhum estoque de horário cadastrado ainda.</p>
              )}
              <NovoHorario
                aoCriar={(e) => {
                  setEstoques((lista) => [...lista, e]);
                  setR((x) => ({
                    ...x,
                    estoquesHorario: { ...x.estoquesHorario, [e.id]: { quantidadePadrao: "", horarioLimite: "" } },
                  }));
                }}
              />
              {aviso("estoquesHorario") ? (
                <small className="campo-aviso" role="alert">
                  {aviso("estoquesHorario")}
                </small>
              ) : null}
            </div>
          ) : null}
          {r.modelo === "direto" ? (
            <>
              <p className="texto-suave">
                O pedido que se repete (todo dia, toda semana) é agendado em{" "}
                <a className="link" href={TELA_AGENDA_PRODUCAO}>
                  MER - Agenda de Produção
                </a>
                : na hora marcada ele vira pedido e tarefa na Agenda de quem pede.
              </p>
              <Interruptor
                rotulo="Atende da abertura ao fechamento da loja?"
                ligado={r.todoDia}
                aoMudar={(v) => mudar("todoDia", v)}
              />
              {!r.todoDia ? (
                <div className="campo-linha">
                  <Campo rotulo="Janela: início" aviso={aviso("janelaInicio")}>
                    {(p) => (
                      <input
                        {...p}
                        inputMode="numeric"
                        placeholder="HH:MM"
                        maxLength={5}
                        value={r.janelaInicio}
                        onChange={(e) => mudar("janelaInicio", hhmm(e.target.value))}
                      />
                    )}
                  </Campo>
                  <Campo rotulo="Janela: fim" aviso={aviso("janelaFim")}>
                    {(p) => (
                      <input
                        {...p}
                        inputMode="numeric"
                        placeholder="HH:MM"
                        maxLength={5}
                        value={r.janelaFim}
                        onChange={(e) => mudar("janelaFim", hhmm(e.target.value))}
                      />
                    )}
                  </Campo>
                </div>
              ) : null}
              <Campo
                rotulo="Horário limite do pedido"
                aviso={aviso("horarioLimite")}
                dica={AVISO_FICHA_INCOMPLETA + "."}
              >
                {(p) => (
                  <input
                    {...p}
                    inputMode="numeric"
                    placeholder="HH:MM"
                    maxLength={5}
                    value={r.horarioLimite}
                    onChange={(e) => mudar("horarioLimite", hhmm(e.target.value))}
                  />
                )}
              </Campo>
            </>
          ) : null}
        </div>
      ) : null}
    </Tela>
  );
}

/** Para onde o cadastro volta depois do "Continuar": a lista dos fabricados, levando junto a volta ao site (se veio do site). */
function voltaDaFicha(): string {
  const volta = new URLSearchParams(window.location.search).get("volta");
  return (
    "/novo/" + LISTA_FABRICADOS + (volta && !volta.startsWith("/novo/") ? "&volta=" + encodeURIComponent(volta) : "")
  );
}
/** Esta tela, para a outra tela nova voltar a ela (o rascunho fica guardado na aba). */
const aqui = () => window.location.pathname + window.location.search;

/**
 * Call com o Rodrigo (04/12/2026): no estoque por horário, os horários são cadastrados ali mesmo, com um "+". Grava no mesmo cadastro
 * de MER - Estoques de Horário (a mesma rota) e já marca o horário novo para este produto.
 */
function NovoHorario({ aoCriar }: { aoCriar: (e: EstoqueHorario) => void }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [forma, setForma] = useState<"manual" | "automatico">("manual");
  const [sobra, setSobra] = useState<"proximo" | "reaproveitamento" | "perda">("proximo");
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState(false);
  if (!aberto)
    return (
      <button type="button" className="botao" onClick={() => setAberto(true)}>
        + Novo horário
      </button>
    );
  async function criar() {
    setErro("");
    setGravando(true);
    try {
      const e = await chamarApi<EstoqueHorario>("/estoques-horario", {
        metodo: "POST",
        corpo: { nome: nome.trim(), janelaInicio: inicio, janelaFim: fim, forma, regraSobra: sobra, ativo: true },
      });
      aoCriar(e);
      setAberto(false);
      setNome("");
      setInicio("");
      setFim("");
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não foi possível criar o horário.");
    } finally {
      setGravando(false);
    }
  }
  return (
    <div className="bloco" role="group" aria-label="Novo horário">
      <Campo rotulo="Nome do estoque" dica='Ex.: "Pães 6", "Salgados manhã"'>
        {(p) => <input {...p} value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} />}
      </Campo>
      <div className="campo-linha">
        <Campo rotulo="Atende das">
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              placeholder="HH:MM"
              maxLength={5}
              value={inicio}
              onChange={(e) => setInicio(hhmm(e.target.value))}
            />
          )}
        </Campo>
        <Campo rotulo="Até as">
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              placeholder="HH:MM"
              maxLength={5}
              value={fim}
              onChange={(e) => setFim(hhmm(e.target.value))}
            />
          )}
        </Campo>
      </div>
      <EscolhaUnica
        rotulo="Como é feito o pedido à produção?"
        valor={forma}
        aoEscolher={(v) => setForma(v)}
        opcoes={[
          { valor: "manual", titulo: "Manual", detalhe: "O gerente pede" },
          { valor: "automatico", titulo: "Automático", detalhe: "Pedido fixo diário" },
        ]}
      />
      <EscolhaUnica
        rotulo="O que fazer com a sobra no fim da janela?"
        valor={sobra}
        aoEscolher={(v) => setSobra(v)}
        opcoes={[
          { valor: "proximo", titulo: "Passa para o próximo estoque" },
          { valor: "reaproveitamento", titulo: "Reaproveitamento" },
          { valor: "perda", titulo: "Perda" },
        ]}
      />
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      <div className="botoes">
        <button type="button" className="botao botao-cheio" disabled={gravando} onClick={() => void criar()}>
          {gravando ? "Criando…" : "Criar horário"}
        </button>
        <button type="button" className="botao" onClick={() => setAberto(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

/** A árvore de áreas e setores, para a escolha do setor responsável. */
function nosDosSetores(valor: string | undefined): NoArvore[] {
  try {
    return nosDaArvoreDeLocais(valor ? JSON.parse(valor) : null);
  } catch {
    return [];
  }
}

/** Máscara HH:MM enquanto digita (só números; os dois pontos entram sozinhos). */
function hhmm(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d;
}

function FotoDoProduto({
  foto,
  aviso,
  aoMudar,
}: {
  foto: string | null;
  aviso: string | undefined;
  aoMudar: (f: string | null) => void;
}) {
  const [erroArquivo, setErro] = useState("");
  const erro = erroArquivo || aviso;
  return (
    <div className="campo">
      <span className="rotulo">Foto do produto (opcional)</span>
      <div className="foto-linha">
        {foto ? <img className="foto-previa" src={foto} alt="Foto do produto" /> : null}
        <label className="botao">
          {foto ? "Trocar foto" : "Escolher foto"}
          <input
            className="escondido"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              e.target.value = "";
              if (!arquivo) return;
              setErro("");
              reduzirFoto(arquivo)
                .then(aoMudar)
                .catch((x: unknown) => setErro(x instanceof Error ? x.message : "Foto inválida."));
            }}
          />
        </label>
        {foto ? (
          <button type="button" className="botao" onClick={() => aoMudar(null)}>
            Remover
          </button>
        ) : null}
      </div>
      {erro ? (
        <small className="campo-aviso" role="alert">
          {erro}
        </small>
      ) : null}
    </div>
  );
}
