import { ACAO_GERAL, iconeLigado, rotuloDaAcaoDeTela } from "@cicluz/shared/agenda/acoes-de-tela.ts";
import { dataCurta } from "@cicluz/shared/agenda/exibicao.ts";
import { isoData } from "@cicluz/shared/agenda/regras.ts";
import * as D from "./dados.ts";
import { ligarEscalas } from "./escalas.ts";
import { ligarInatividade } from "./inatividade.ts";
import { novoDaTela } from "./porta.ts";
import { FECHAR, publicar, site } from "./site.ts";

// Agenda — o que ela faz dentro do site (P-46, áudios do Rodrigo de 23/11/2026; era dist/agenda/rotina.js). As telas da Agenda são React
// (servidor/telas/src/paginas/agenda). Aqui:
// - o ícone roxo de agendar (barra de baixo, em toda tela): cria um compromisso ligado à tela aberta; a tarefa leva de volta a ela;
// - Período de Teste registrado → "Integração de <nome>" para quem cadastra colaboradores;
// - o aviso "Hoje nesta tela" e a ação geral "Salvar algo nesta tela" (P-53);
// - as escalas (escalas.ts) e a saída por tempo parado (inatividade.ts).

const { A } = D;
const TELA_PERIODO_TESTE = {
  endereco: "#/gestao-de-pessoas/processos/trial",
  titulo: "DES - Período de Teste",
};
const SUBTAREFAS_INTEGRACAO = ["Conferir documentos", "Entregar uniforme", "Treinamento/integração"];

/* ---------- Ícone roxo de agendar ---------- */
/** Endereço e nome da tela aberta agora (base/enderecos guarda o caminho dos cliques). */
function telaAtual() {
  const R = site().CicluzRotas;
  const rota = R ? R.atual() : [];
  if (!R || !rota.length || rota[0] === "agenda") return null;
  const texto = (id: string) => document.getElementById(id)?.textContent;
  const nome = texto("title") || texto("crumb") || "";
  return { endereco: R.montarEndereco(rota), titulo: nome.trim().slice(0, 120) || "Tela do sistema" };
}

function agendarDaTela() {
  const { avisar } = site().CicluzComprasUI;
  const t = telaAtual();
  if (!t) return avisar("Abra uma tela do sistema para agendar uma tarefa ligada a ela.");
  if (A.situacao === "fora-expediente") return avisar(A.motivoBloqueio);
  if (A.situacao === "nao-transferida") return avisar("A Agenda ainda está indo para o servidor.");
  if (A.situacao !== "servidor") return avisar("A Agenda precisa do servidor: entre com seu usuário e tente de novo.");
  void novoDaTela(t.endereco, t.titulo);
}

/** Período de Teste registrado: "Integração de <nome>" para quem cadastra colaboradores. Ligação pelo id. */
function integracaoDoColaborador(c: { colaboradorId: string; nome?: string; inicio?: string }) {
  if (!c.colaboradorId) return;
  void D.tarefaDeTela({
    vinculoRef: "pessoas:integracao:" + c.colaboradorId,
    vinculoTela: TELA_PERIODO_TESTE.endereco,
    vinculoTitulo: TELA_PERIODO_TESTE.titulo,
    titulo: "Integração de " + String(c.nome || "colaborador novo").slice(0, 180),
    data: c.inicio || "",
    notas: "Colaborador novo começando o Período de Teste. Marque cada passo quando for feito.",
    paraQuemTem: "pessoas_editar",
    subtarefas: SUBTAREFAS_INTEGRACAO,
  });
}

/* ---------- Telas em que o ícone aparece: o administrador decide (Configurações da Agenda) ---------- */
/** Só as exceções ficam no servidor; o padrão é shared/agenda/acoes-de-tela.ts. */
let excecoesIcone: Record<string, boolean> = {};
function aplicarIcone() {
  const t = telaAtual();
  document.body.classList.toggle("agendar-desligado", Boolean(t && !iconeLigado(t.endereco, excecoesIcone)));
}
async function carregarTelasIcone() {
  const r = await D.telasIcone();
  if (r.dados) excecoesIcone = r.dados.telas || {};
  aplicarIcone();
}

/** Todas as telas do menu (origem, seção e cartão), com o endereço que base/enderecos grava. Lida pelo gerar-telas-do-site.mjs. */
function telasDoMenu() {
  const R = site().CicluzRotas;
  const menu = site().CicluzMenu;
  if (!R || !menu) return [];
  const cartoes = (indice: number, secao: string) => {
    try {
      return menu.cards(indice, secao, "tree");
    } catch {
      return [];
    }
  };
  return menu.sections.flatMap(([nome, secoes], indice) =>
    secoes.flatMap((secao) =>
      cartoes(indice, secao).flatMap((c) =>
        Array.isArray(c) && c[2]
          ? [
              {
                endereco: R.montarEndereco([R.slugMenu(nome), R.slug(secao), R.slug(c[2])]),
                titulo: c[0],
                menu: nome,
                secao,
              },
            ]
          : [],
      ),
    ),
  );
}

/* ---------- "Hoje nesta tela" (P-53): tarefas de hoje ligadas à tela aberta, com "Feito" e o progresso ---------- */
type Atividade = D.Item["subtarefas"][number];
/** As atividades abertas deste compromisso de que a pessoa é o executor (sem executor gravado, o gestor). */
const minhasAtividades = (i: D.Item) =>
  i.subtarefas.filter((s) => !s.concluida && (s.executorId || i.criadoPor) === A.usuarioAtual());
const chaveDoAviso = (i: D.Item) => i.id + "|" + (i.data || "");
const avisoFechado = new Set<string>();
let aviso: HTMLElement | null = null;

function tarefasDaTela(endereco: string) {
  if (A.situacao !== "servidor") return [];
  const hoje = isoData(new Date());
  return A.visiveis().filter(
    (i) =>
      !i.concluida &&
      i.vinculoTela === endereco &&
      (!i.data || i.data <= hoje) &&
      (i.acesso.concluir || minhasAtividades(i).length) &&
      !avisoFechado.has(chaveDoAviso(i)),
  );
}

/** Nome do grupo ("g" ou "g|s") de MER - Grupos de Mercadorias, como no Compras. */
function nomeDoGrupo(valor: string) {
  const [gid, sid] = valor.split("|");
  const g = site()
    .CicluzComprasDados?.gruposMercadoria?.()
    .find((x) => x.id === gid);
  if (!g) return "grupo removido";
  const s = sid ? g.subgrupos?.find((x) => x.id === sid) : null;
  return s ? g.nome + " › " + s.nome : g.nome;
}
/** "Inativar produto · Confeitaria 1 de 3" — a ação da atividade, com o grupo quando há, e o progresso. */
const progresso = (a: Atividade["acoes"][number]) =>
  rotuloDaAcaoDeTela(a.acao) +
  (a.grupo ? " · " + nomeDoGrupo(a.grupo) : "") +
  " " +
  (a.feitas || 0) +
  " de " +
  a.quantidade;

function linhaDoAviso(i: D.Item) {
  const { el, botao, avisar } = site().CicluzComprasUI;
  const linha = el("div", "agenda-aviso-linha");
  const texto = el("span", "agenda-aviso-texto");
  texto.append(el("b", null, i.titulo));
  const acoes = minhasAtividades(i).flatMap((s) => (s.acoes || []).map(progresso));
  if (acoes.length) texto.append(el("small", null, acoes.join(" · ") + " · conclui sozinha ao chegar"));
  else if (i.data && i.data < isoData(new Date()))
    texto.append(el("small", null, "Atrasada desde " + dataCurta(i.data)));
  linha.append(texto);
  if (!i.acesso.concluir) return linha;
  const concluir = async () => {
    feito.disabled = true;
    const r = await A.concluir(i.id, true, i.data);
    if (r.erro) {
      feito.disabled = false;
      return avisar(r.erro);
    }
    avisar("Tarefa concluída na Agenda.");
    pintarAviso();
  };
  const feito = botao("Feito", () => void concluir(), "btn agenda-aviso-feito");
  linha.append(feito);
  return linha;
}

function pintarAviso() {
  const { el, botao, svg } = site().CicluzComprasUI;
  const t = telaAtual();
  const itens = t ? tarefasDaTela(t.endereco) : [];
  if (!itens.length) {
    if (aviso) aviso.hidden = true;
    return;
  }
  if (!aviso) {
    aviso = el("aside", "agenda-aviso-tela");
    aviso.setAttribute("role", "status");
    aviso.setAttribute("aria-label", "Tarefas da Agenda nesta tela");
    document.body.append(aviso);
  }
  const quadroDoAviso = aviso;
  quadroDoAviso.hidden = false;
  const cab = el("div", "agenda-aviso-cab");
  const fechar = botao(
    "",
    () => {
      itens.forEach((i) => avisoFechado.add(chaveDoAviso(i)));
      quadroDoAviso.hidden = true;
    },
    "agenda-aviso-fechar",
  );
  fechar.innerHTML = svg(FECHAR);
  fechar.setAttribute("aria-label", "Fechar o aviso");
  cab.append(el("b", null, "Hoje nesta tela"), fechar);
  const quadro = el("div", "agenda-aviso-quadro");
  quadro.append(...itens.slice(0, 3).map(linhaDoAviso));
  if (itens.length > 3) quadro.append(el("p", "agenda-aviso-mais", "+ " + (itens.length - 3) + " na Agenda"));
  quadroDoAviso.replaceChildren(cab, quadro);
}

/* ---------- Ação geral "Salvar algo nesta tela" (P-53; Zé, 26/11/2026) ---------- */
// A pessoa tocou nesta tela depois de abri-la e, em até 3 s, algo foi salvo (o cicluz-sync avisa com "cicluz-dado-salvo"). O que é salvo
// junto (em 1,5 s) conta uma vez. Só pergunta ao servidor quando há tarefa aberta esperando essa ação nesta tela. As ações com nome de cada
// tela são contadas pelas telas em React e pelo servidor.
let gestoEm = 0;
let telaAbertaEm = Date.now();
let contando = false;

/** O servidor soma e conclui a atividade que chegou na quantidade; o progresso já aparece no aviso, sem esperar a próxima leitura. */
async function contarAcaoGeral(tela: string) {
  if (!A.conectado() || A.situacao !== "servidor") return;
  const tarefas = (await D.contarAcao(ACAO_GERAL, tela)).dados?.tarefas;
  if (!tarefas?.length) return;
  const atividade = (t: D.TarefaContada) => D.item(t.id)?.subtarefas.find((s) => s.id === t.atividadeId);
  tarefas.forEach((t) => {
    const a = atividade(t)?.acoes?.find((x) => x.id === t.acaoId);
    if (a) a.feitas = t.feitas;
  });
  pintarAviso();
  const concluidas = [
    ...new Map(tarefas.filter((t) => t.concluiu).map((t) => [t.id + "|" + t.atividadeId, t])).values(),
  ];
  const [primeira] = concluidas;
  if (primeira)
    site().CicluzComprasUI.avisar(
      concluidas.length === 1
        ? "Atividade da Agenda concluída: " + (atividade(primeira)?.titulo ?? "") + "."
        : concluidas.length + " atividades da Agenda concluídas.",
    );
  await A.atualizar(true);
  pintarAviso();
}

function algoSalvo() {
  const t = telaAtual();
  if (!t || contando || gestoEm <= telaAbertaEm || Date.now() - gestoEm > 3000) return;
  const espera = A.dados.itens.some(
    (i) =>
      i.vinculoTela === t.endereco &&
      !i.concluida &&
      minhasAtividades(i).some((s) => s.acoes?.some((a) => a.acao === ACAO_GERAL)),
  );
  if (!espera) return;
  contando = true;
  setTimeout(() => {
    contando = false;
    contarAcaoGeral(t.endereco).catch(() => undefined);
  }, 1500);
}

function aoTrocarDeTela() {
  telaAbertaEm = Date.now();
  aplicarIcone();
  pintarAviso();
}

export function ligarRotina() {
  publicar("CicluzAgendaRotina", { agendarDaTela, integracaoDoColaborador, telasDoMenu });
  const tocou = () => {
    gestoEm = Date.now();
  };
  window.addEventListener("pointerdown", tocou, { passive: true, capture: true });
  window.addEventListener("keydown", tocou, { passive: true, capture: true });
  document.addEventListener("cicluz-dado-salvo", algoSalvo);
  window.addEventListener("hashchange", () => setTimeout(aoTrocarDeTela, 0));
  window.addEventListener("popstate", () => setTimeout(aoTrocarDeTela, 0));
  document.addEventListener("cicluz-rota-mudou", aoTrocarDeTela);
  document.addEventListener("cicluz-agenda-mudou", pintarAviso);
  const iniciar = async () => {
    if (!A.conectado()) return;
    await ligarInatividade();
    ligarEscalas();
    void carregarTelasIcone();
    pintarAviso();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => void iniciar());
  else setTimeout(() => void iniciar(), 0);
}
