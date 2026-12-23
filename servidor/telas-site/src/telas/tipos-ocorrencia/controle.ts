import { createRef } from "react";
import { flushSync } from "react-dom";
import type { CicluzUniformUI } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import { categoriaPorId as documentoPorId } from "../documentos/categorias.ts";
import { TIPOS } from "../ocorrencias/regras.ts";
import * as C from "./catalogo.ts";
import * as F from "./formulario-regras.ts";
import { categoriaPorId, criarCategoria, criarSubcategoria } from "./listaDoDp.ts";
import { carregar, criarCargaInicial, type Transferencia } from "./transferencia.ts";

// O estado das duas raízes React de DES - Tipos de Ocorrência (o corpo e o <form>, que o site leva para a janela de edição). Os nomes novos
// e a orientação não são controlados (o site mexe nos campos de texto): o controle lê o valor pelas refs.

type Aviso = { ok: string; erro: string };
const SEM_AVISO: Aviso = { ok: "", erro: "" };
export type EstadoDaTela = {
  /** false até a primeira abertura: o painel do alto só se desenha com a tela aberta. */
  aberta: boolean;
  /** Sobe a cada leitura ou gravação: a lista e a escada se refazem. */
  versao: number;
  aviso: Aviso;
  /** O retorno da última ação, com Visualizar e Editar do cadastro (id). */
  retorno: { vez: number; texto: string; id?: string };
  escada: boolean;
  /** Sobe a cada abertura do cadastro: os campos nascem de novo, com os valores do cadastro aberto. */
  abertura: number;
  campos: F.Campos;
  /** A categoria e a subcategoria do cadastro aberto: continuam na lista mesmo inativas. */
  propria: { cat: string; sub: string };
  orientacao: string;
  erro: string;
  salvando: boolean;
};
export type Controle = ReturnType<typeof criarControle>;

const contar = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);
/** O que foi e o que não foi ao servidor; o original inteiro fica na cópia de segurança deste navegador. */
function avisoDaTransferencia(t: Transferencia | null): Aviso {
  if (!t) return SEM_AVISO;
  if (t.erro !== undefined) return { ok: "", erro: t.erro };
  const ok =
    "Tipos de ocorrência que estavam neste navegador foram transferidos ao servidor: " +
    t.recebidos +
    "." +
    (t.jaExistiam ? " " + contar(t.jaExistiam, "já estava lá.", "já estavam lá.") : "") +
    " As regras antigas por categoria e os dias permitidos deram lugar à escada por reincidência: confira o grupo e o nível de cada cadastro.";
  const fora: string[] = [];
  if (t.semGrupo)
    fora.push(
      contar(
        t.semGrupo,
        "sem grupo conhecido (categoria criada pela empresa)",
        "sem grupo conhecido (categorias criadas pela empresa)",
      ),
    );
  if (t.recusados)
    fora.push(
      contar(
        t.recusados,
        "recusado pelo servidor (já existe cadastro ativo igual ou dado inválido)",
        "recusados pelo servidor (já existe cadastro ativo igual ou dado inválido)",
      ),
    );
  const erro = fora.length
    ? "Cadastros deste navegador que não entraram no servidor: " +
      fora.join("; ") +
      ". O original ficou guardado neste navegador como cópia de segurança: cadastre de novo pela tela o que faltar, escolhendo o grupo."
    : "";
  return { ok, erro };
}

export function criarControle(U: CicluzUniformUI, form: HTMLFormElement, visivel: () => boolean) {
  let editando: string | null = null;
  /** A versão do cadastro ao abrir: depois de um conflito, só abrindo de novo se grava por cima. */
  let versaoAberta: number | null = null;
  const loja = criarLoja<EstadoDaTela>({
    aberta: false,
    versao: 0,
    aviso: SEM_AVISO,
    retorno: { vez: 0, texto: "" },
    escada: false,
    abertura: 0,
    campos: F.VAZIO,
    propria: { cat: "", sub: "" },
    orientacao: "",
    erro: "",
    salvando: false,
  });
  const mudar = (parcial: Partial<EstadoDaTela>) => flushSync(() => loja.mudar(parcial));
  const textos = {
    categoria: createRef<HTMLInputElement>(),
    subcategoria: createRef<HTMLInputElement>(),
    orientacao: createRef<HTMLInputElement>(),
  };
  const digitado = (c: keyof typeof textos) => textos[c].current?.value ?? "";
  /** Os nomes novos já digitados: trocar de categoria e voltar não os perde. */
  const nomesNovos = { categoria: "", subcategoria: "" };
  const botaoDaEscada = createRef<HTMLButtonElement>();

  const repintar = () => mudar({ versao: loja.ler().versao + 1 });
  const dizer = (texto: string, id?: string) =>
    mudar({ retorno: { vez: loja.ler().retorno.vez + 1, texto, ...(id ? { id } : {}) } });

  function fechar() {
    U.closeEditor(form);
    editando = null;
    form.hidden = true;
    mudar({ erro: "" });
  }
  function podeEditar() {
    if (C.estado()?.podeEditar) return true;
    dizer("Cadastrar e alterar tipos de ocorrência é de quem tem a permissão de editar pessoas.");
    return false;
  }
  function editar(c?: C.Linha) {
    if (!podeEditar()) return;
    editando = c?.id ?? null;
    versaoAberta = c?.versao ?? null;
    nomesNovos.categoria = nomesNovos.subcategoria = "";
    const cat = categoriaPorId(c?.catId);
    const campos: F.Campos = !c
      ? F.VAZIO
      : {
          tipo: TIPOS.some(([t]) => t === c.type) ? c.type : "",
          grupo: c.grupo,
          nivel: F.nivelQueVale(c.grupo, c.nivel),
          cat: cat ? cat.id : "",
          sub: cat?.subs.some((s) => s.id === c.subId) ? c.subId : "",
          doc: c.docCatId === "none" || documentoPorId(c.docCatId) ? c.docCatId : "",
          ativo: c.active,
          needsDP: c.config.needsDP,
          needsLegal: c.config.needsLegal,
        };
    const propria = { cat: campos.cat, sub: campos.sub };
    mudar({ abertura: loja.ler().abertura + 1, campos, propria, orientacao: c?.config.guidance ?? "", erro: "" });
    form.hidden = false;
    U.openEditor(form, c ? "Editar cadastro: " + C.nomeDaLinha(c) : "Novo cadastro", fechar);
  }
  /** Outro aparelho gravou antes: relê para a próxima abertura trazer a versão de agora. */
  async function relerSeMudou(f: C.Falha) {
    if (!f.conflito) return;
    await C.ler();
    repintar();
  }

  async function salvar(e: Event) {
    e.preventDefault();
    const { campos: f, salvando, orientacao, abertura } = loja.ler();
    if (salvando) return;
    const erro = F.pendencia(f, digitado("categoria"), digitado("subcategoria"));
    if (erro || !f.grupo) return mudar({ erro: erro ?? "" });
    const catId = f.cat === F.NOVA ? criarCategoria(digitado("categoria")) : f.cat;
    if (!catId) return mudar({ erro: "Não foi possível cadastrar a categoria." });
    const subId = f.sub === F.NOVA ? criarSubcategoria(catId, digitado("subcategoria")) : f.sub;
    const cat = categoriaPorId(catId);
    const sub = cat?.subs.find((s) => s.id === subId);
    if (!cat || !sub) return mudar({ erro: "Não foi possível cadastrar a subcategoria." });
    const repetido = C.doTipo(f.tipo).some((c) => c.id !== editando && c.catId === catId && c.subId === sub.id);
    if (f.ativo && repetido)
      return mudar({
        erro: "Já existe um cadastro ativo de " + f.tipo + " para esta categoria e subcategoria. Edite o existente.",
      });
    mudar({ salvando: true, erro: "" });
    const cadastro: C.Cadastro = {
      type: f.tipo,
      grupo: f.grupo,
      nivel: f.nivel || null,
      catId,
      name: cat.name,
      subId: sub.id,
      subcategory: sub.name,
      docCatId: f.doc,
      active: f.ativo,
      needsDP: f.needsDP,
      needsLegal: f.needsLegal,
      guidance: F.orientacaoParaGravar(digitado("orientacao"), orientacao),
    };
    const era = editando;
    let r: C.Gravado;
    try {
      r = await C.gravar(era, cadastro, versaoAberta);
    } finally {
      mudar({ salvando: false });
    }
    // Quem cancelou durante a gravação pode ter aberto outro cadastro: a resposta não mexe nele.
    const aberta = !form.hidden && loja.ler().abertura === abertura;
    if (r.erro !== undefined) {
      if (aberta) mudar({ erro: r.erro });
      else dizer(r.erro);
      return relerSeMudou(r);
    }
    if (aberta) fechar();
    repintar();
    const nome = C.nomeDaLinha({ name: cat.name, subcategory: sub.name });
    dizer((era ? "Cadastro atualizado: " : "Cadastro salvo: ") + f.tipo + " · " + nome + ".", r.id);
  }

  return {
    loja,
    textos,
    nomesNovos,
    botaoDaEscada,
    editar,
    fechar,
    salvar,
    repintar,
    dizer,
    podeEditar,
    campo: (parcial: Partial<F.Campos>) => mudar({ campos: { ...loja.ler().campos, ...parcial } }),
    escolherTipo(tipo: string) {
      const f = { ...loja.ler().campos, tipo };
      mudar({ campos: F.comGrupoSugerido(f, categoriaPorId(f.cat)?.name ?? "") });
    },
    escolherCategoria(cat: string) {
      const f = { ...loja.ler().campos, cat, sub: cat === F.NOVA ? F.NOVA : "" };
      mudar({ campos: F.comGrupoSugerido(f, categoriaPorId(cat)?.name ?? "") });
    },
    escolherGrupo(grupo: F.Campos["grupo"]) {
      const f = loja.ler().campos;
      mudar({ campos: { ...f, grupo, nivel: F.nivelQueVale(grupo, f.nivel) } });
    },
    /** Ativa ou desativa (não há exclusão: o histórico depende do cadastro). Devolve o erro, ou null. */
    async alternar(c: C.Linha): Promise<string | null> {
      const { needsDP, needsLegal, guidance } = c.config;
      const r = await C.gravar(c.id, { ...c, needsDP, needsLegal, guidance, active: !c.active }, c.versao);
      if (r.erro !== undefined) {
        await relerSeMudou(r);
        return r.erro;
      }
      repintar();
      dizer((c.active ? "Desativado: " : "Ativado: ") + C.nomeDaLinha(c) + ".", r.id);
      return null;
    },
    async cargaInicial(): Promise<string | null> {
      const r = await criarCargaInicial();
      if (r.erro !== undefined) return r.erro;
      const ok = "Carga inicial criada: " + contar(r.recebidos, "cadastro", "cadastros");
      const aviso = { ok: ok + ". Defina o grupo e o nível de cada um.", erro: "" };
      mudar({ aviso, versao: loja.ler().versao + 1 });
      return null;
    },
    abrirEscada() {
      mudar({ escada: true });
      const botao = botaoDaEscada.current;
      const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
      botao?.parentElement?.scrollIntoView({ block: "start", behavior: semMovimento ? "auto" : "smooth" });
      botao?.focus({ preventScroll: true });
    },
    /** Ao abrir (e quando um parâmetro muda): lê o servidor e transfere o que estiver neste navegador (uma vez, só o administrador). */
    async ler() {
      const lendo = carregar();
      mudar({ aberta: true, aviso: SEM_AVISO, versao: loja.ler().versao + 1 });
      const r = await lendo;
      if (!visivel()) return;
      const aviso = r.erro === undefined ? avisoDaTransferencia(r.transferencia) : { ok: "", erro: r.erro };
      mudar({ aviso, versao: loja.ler().versao + 1 });
    },
  };
}
