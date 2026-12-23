import type { Produto } from "../../base/compras/tipos.ts";
import { vincularHorario } from "../horarios/dados.ts";
import { ICONE_BEM, ICONE_PESSOA, ICONE_PRODUTO } from "./arvore.ts";
import {
  bensAtivos,
  gravarLugaresDoProduto,
  horarioAtualDe,
  lugaresDoProduto,
  pessoasDoPosto,
  produtosAtivos,
  type Leitura,
} from "./dados.ts";
import { abrirBlocos, redesenhar, selecionar } from "./estado.ts";
import {
  confirmar,
  cores,
  NAO_SALVOU,
  nomeDoCargo,
  nomeDoProduto,
  patrimonio,
  pessoasDoSite,
  ui,
  type Bem,
  type Colaborador,
  type Lugar,
  type Posto,
} from "./site.ts";

// Ligar e tirar pessoa, patrimônio e produto. Cada vínculo é gravado no cadastro dele: a pessoa e o bem ficam num lugar só, o produto em vários.

const porNome = (a: string, b: string) => a.localeCompare(b, "pt-BR");
/** Faz na hora, mostrando o erro; ou pergunta antes, quando algo muda de lugar. */
function fazer(acao: () => string | null, pergunta?: { titulo: string; texto: string; rotulo: string }) {
  if (pergunta) return confirmar(pergunta.titulo, pergunta.texto, pergunta.rotulo, acao);
  const erro = acao();
  if (erro) ui().avisar(erro);
}

/* ---------- Pessoa no cargo: o posto da pessoa grava no servidor (DP bloco 04a) ---------- */
export function vincularPessoa(l: Lugar, posto: Posto, d: Leitura) {
  const cargo = nomeDoCargo(posto.cargoId);
  const ja = new Set(pessoasDoPosto(posto, d.pessoas).map((p) => p.id));
  const ondeEsta = (p: Colaborador) => {
    const lugar = (p.orgUnitIds ?? [])
      .flatMap((id) => d.porId.get(id)?.nome ?? [])
      .join(", ");
    return [p.jobKey ? nomeDoCargo(p.jobKey) : "Sem cargo", lugar].filter(Boolean).join(" · ");
  };
  const gravar = async (p: Colaborador) => {
    const erro = await pessoasDoSite().vincularPosto(p.id, posto.id);
    if (erro) return ui().avisar(erro);
    const falta =
      posto.horarioId && horarioAtualDe(p.id) !== posto.horarioId && !vincularHorario(p.id, posto.horarioId);
    abrirBlocos("p:" + posto.id);
    ui().avisar(
      p.name +
        " em " +
        cargo +
        " (" +
        l.nome +
        ")." +
        (falta ? " O horário não foi gravado: ligue em DES - Lançamento de Horário / Escala." : ""),
    );
    redesenhar();
  };
  ui().seletorArvore({
    titulo: "Vincular pessoa em " + cargo + " (" + l.nome + ")",
    cores: cores(),
    rotuloBusca: "Buscar colaborador",
    iconeFolha: ui().svg(ICONE_PESSOA),
    vazio: "Nenhum colaborador ativo no cadastro.",
    unico: true,
    nos: () =>
      d.pessoas
        .filter((p) => !ja.has(p.id))
        .sort((a, b) => porNome(a.name, b.name))
        .map((p) => ({ id: p.id, nome: p.name, ativo: true, folha: true, semEstado: true, conta: ondeEsta(p) })),
    marcados: new Set(),
    aoConfirmar: (ids) => {
      const p = d.pessoas.find((x) => ids.has(x.id));
      if (!p) return;
      const muda =
        (p.orgUnitIds ?? []).some((id) => id !== l.id) ||
        (p.jobKey && String(p.jobKey) !== String(posto.cargoId));
      const acao = () => {
        void gravar(p);
        return null;
      };
      fazer(
        acao,
        muda
          ? {
              titulo: "Trocar " + p.name + " de lugar?",
              texto:
                "Hoje: " +
                ondeEsta(p) +
                ". Passa a: " +
                cargo +
                " · " +
                l.nome +
                (posto.horarioId ? ", com o horário do cargo a partir de hoje" : "") +
                ". Uma pessoa fica num lugar só.",
              rotulo: "Trocar",
            }
          : undefined,
      );
    },
  });
}
export function tirarPessoa(l: Lugar, p: Colaborador) {
  const gravar = async () => {
    const erro = await pessoasDoSite().vincularPosto(p.id, null);
    if (erro) return ui().avisar(erro);
    selecionar("l:" + l.id);
    ui().avisar(p.name + " saiu de " + l.nome + ".");
    redesenhar();
  };
  confirmar(
    "Tirar " + p.name + " de " + l.nome + "?",
    "Ela sai do posto a partir de hoje; o histórico de postos e de horários continua.",
    "Tirar",
    () => {
      void gravar();
      return null;
    },
  );
}

/* ---------- Patrimônio: o bem tem um lugar só (o localId dele) ---------- */
/** Põe os bens no lugar ("" = sem lugar). */
const mudarLugarDosBens = (ids: ReadonlySet<string>, localId: string) =>
  patrimonio().transacao((d) => {
    for (const b of d.bens)
      if (ids.has(b.id)) Object.assign(b, { localId, atualizadoEm: new Date().toISOString() });
  });
export function vincularBens(l: Lugar, d: Leitura) {
  const lista = bensAtivos().filter((b) => b.localId !== l.id);
  const lugarDe = (b: Bem) => (b.localId ? d.porId.get(b.localId)?.nome : undefined);
  ui().seletorArvore({
    titulo: "Vincular patrimônio em " + l.nome,
    cores: cores(),
    rotuloBusca: "Buscar bem",
    iconeFolha: ui().svg(ICONE_BEM),
    vazio: "Nenhum bem ativo fora deste lugar em RET - Patrimônios.",
    nos: () =>
      [...lista]
        .sort((a, b) => porNome(a.nome ?? "", b.nome ?? ""))
        .map((b) => {
          const hoje = lugarDe(b);
          return {
            id: b.id,
            nome: b.nome || "Bem",
            ativo: true,
            folha: true,
            semEstado: true,
            conta: hoje ? "Hoje em " + hoje : "Sem lugar",
          };
        }),
    marcados: new Set(),
    aoConfirmar: (ids) => {
      const escolhidos = lista.filter((b) => ids.has(b.id));
      if (!escolhidos.length) return;
      const movidos = escolhidos.filter((b) => b.localId);
      fazer(
        () => {
          if (!mudarLugarDosBens(ids, l.id)) return NAO_SALVOU;
          abrirBlocos("l:" + l.id, "g:" + l.id + ":patrimonio");
          ui().avisar(escolhidos.length + (escolhidos.length === 1 ? " bem em " : " bens em ") + l.nome + ".");
          redesenhar();
          return null;
        },
        movidos.length
          ? {
              titulo: "Mudar o lugar de " + movidos.length + (movidos.length === 1 ? " bem?" : " bens?"),
              texto:
                "O bem tem um lugar só: " +
                movidos.map((b) => (b.nome || "Bem") + " sai de " + (lugarDe(b) ?? "onde estava")).join("; ") +
                ".",
              rotulo: "Mudar",
            }
          : undefined,
      );
    },
  });
}
export function tirarBem(l: Lugar, b: Bem) {
  confirmar(
    "Tirar " + (b.nome || "o bem") + " de " + l.nome + "?",
    "O bem fica sem lugar até ser ligado a outro.",
    "Tirar",
    () => {
      if (!mudarLugarDosBens(new Set([b.id]), "")) return NAO_SALVOU;
      selecionar("g:" + l.id + ":patrimonio");
      ui().avisar((b.nome || "Bem") + " saiu de " + l.nome + ".");
      redesenhar();
      return null;
    },
  );
}

/* ---------- Produtos: vários lugares (os lugarIds do próprio produto, no cadastro de Produtos) ---------- */
const motivo = (e: unknown) => (e instanceof Error && e.message) || "erro";
export function vincularProdutos(l: Lugar, d: Leitura) {
  const lista = produtosAtivos()
    .map((p) => ({ p, lugares: lugaresDoProduto(p) }))
    .filter((x) => !x.lugares.includes(l.id));
  const gravar = async (escolhidos: typeof lista) => {
    const r = await Promise.allSettled(
      escolhidos.map((x) => gravarLugaresDoProduto(x.p, [...x.lugares, l.id])),
    );
    const ok = r.filter((x) => x.status === "fulfilled").length;
    const erro = r.find((x) => x.status === "rejected");
    abrirBlocos("l:" + l.id, "g:" + l.id + ":produtos");
    ui().avisar(
      (ok ? ok + (ok === 1 ? " produto em " : " produtos em ") + l.nome + "." : "") +
        (erro ? " Não gravou: " + motivo(erro.reason) : ""),
    );
    redesenhar();
  };
  ui().seletorArvore({
    titulo: "Vincular produto em " + l.nome,
    cores: cores(),
    rotuloBusca: "Buscar produto",
    iconeFolha: ui().svg(ICONE_PRODUTO),
    vazio: "Nenhum produto ativo fora deste lugar.",
    nos: () =>
      [...lista]
        .sort((a, b) => porNome(nomeDoProduto(a.p), nomeDoProduto(b.p)))
        .map(({ p, lugares }) => ({
          id: p.id,
          nome: nomeDoProduto(p),
          ativo: true,
          folha: true,
          semEstado: true,
          conta: lugares.length ? lugares.flatMap((id) => d.porId.get(id)?.nome ?? []).join(", ") : "Sem lugar",
        })),
    marcados: new Set(),
    aoConfirmar: (ids) => {
      const escolhidos = lista.filter((x) => ids.has(x.p.id));
      if (escolhidos.length) void gravar(escolhidos);
    },
  });
}
export function tirarProduto(l: Lugar, p: Produto) {
  const gravar = async () => {
    try {
      await gravarLugaresDoProduto(
        p,
        lugaresDoProduto(p).filter((id) => id !== l.id),
      );
    } catch (e) {
      return ui().avisar("Não gravou: " + motivo(e));
    }
    selecionar("g:" + l.id + ":produtos");
    ui().avisar(nomeDoProduto(p) + " saiu de " + l.nome + ".");
    redesenhar();
  };
  confirmar(
    "Tirar " + nomeDoProduto(p) + " de " + l.nome + "?",
    "O produto continua nos outros lugares dele.",
    "Tirar",
    () => {
      void gravar();
      return null;
    },
  );
}
