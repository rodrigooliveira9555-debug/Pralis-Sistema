import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { site, type TelaDoSite } from "../../site/globais.ts";
import { Cadastro, type Controle } from "./Cadastro.tsx";
import { cartoesDasFaixas } from "./Cartoes.tsx";
import { compactDoSite, gravar, itensEmMemoria, ler, leituraFalhou, novoId, releitura } from "./dados.ts";
import { htmlIdentidade } from "./icones.ts";
import { Lista } from "./Lista.tsx";
import type { PonteHorario } from "./ponte.ts";
import {
  converterV1,
  cruzamento,
  limparNome,
  montarHorarioPorCodigo,
  textoDaFaixa,
  textoDosDias,
  validarCadastro,
  type Horario,
} from "./regras.ts";
import { COR_TEXTO, corDoMenu, nomeDeEntradas, voltarAosCadastros } from "./site.ts";

// VND - Horário de Funcionamento (Entradas › Vendas › Cadastros Geral; P-92, 12/12/2026). Antes: dist/compras/horario-funcionamento.js,
// removido nesta migração. Cada horário tem nome, identificador (sigla de até 3 caracteres ou ícone) e uma lista de faixas (dias e as
// horas de abrir e fechar). Horário não é excluído: desativar o tira de uso e mantém o cadastro.
// Dados só neste aparelho (dados.ts): lidos ao carregar o bundle, como a antiga ao carregar o script (a v1 é convertida aqui, uma vez).
// Publica window.CicluzHorarioFuncionamento (ponte.ts) logo ao carregar: as telas em JavaScript só a chamam depois (ao abrir uma janela,
// no DOMContentLoaded). A tela nasce na primeira abertura, na moldura de dist/compras/ui.js (criarTela), com o corpo em React.

const TITULO = "VND - Horário de Funcionamento";

export function montarHorarioFuncionamento() {
  ler();
  let tela: TelaDoSite | null = null;
  let raiz: Root | null = null;
  let busca = "";
  let geracao = 0;

  const acoes = { novo: () => editar(null), editar: (h: Horario) => editar(h), alternar };

  function abrir() {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "vnd-horario-funcionamento",
        titulo: TITULO,
        caminho: nomeDeEntradas() + " / Cadastros Geral / " + TITULO,
        icone: "cadastro",
        voltar: voltarAosCadastros,
        cor: corDoMenu(),
        corTexto: COR_TEXTO,
      });
      U.atalho?.(tela, "Novo horário", "M12 5v14M5 12h14", () => editar(null), { criar: true });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    desenhar();
  }

  /** Desenha a lista de novo (como o render() da antiga: a seção inteira é refeita) com a caixa da busca na frente. */
  function desenhar() {
    const U = site().CicluzComprasUI;
    if (!tela || !raiz || !U) return;
    const t = tela;
    const caixa = U.buscaRodape?.(t, "Buscar horário", (valor) => {
      busca = valor;
      if (t.view.classList.contains("show")) desenhar();
    });
    geracao += 1;
    flushSync(() =>
      raiz!.render(
        <Lista key={geracao} itens={itensEmMemoria()} busca={busca} erroLeitura={leituraFalhou()} acoes={acoes} />,
      ),
    );
    if (caixa && t.body.firstChild !== caixa) t.body.prepend(caixa);
  }

  function alternar(h: Horario) {
    const U = site().CicluzComprasUI;
    const novo = !h.ativo;
    if (
      !gravar((d) => {
        d.itens.find((x) => x.id === h.id)!.ativo = novo;
      })
    )
      return U?.avisar?.("Não foi possível salvar neste aparelho. Nada foi alterado.");
    U?.avisar?.(h.nome + (novo ? " ativado." : " desativado."));
    desenhar();
  }

  // aoSalvar(item): quem abriu o cadastro de outra tela ("cria e volta", ex.: o subgrupo de VND - Grupos de Vendas) recebe o horário salvo.
  function editar(h: Horario | null, aoSalvar?: (item: Horario | undefined) => void) {
    const U = site().CicluzComprasUI;
    if (!U) return;
    const controle: { atual: Controle | null } = { atual: null };
    let raizDaJanela: Root | null = null;
    U.dialogo({
      titulo: h ? "Editar horário" : "Novo horário de funcionamento",
      cor: corDoMenu(),
      corTexto: COR_TEXTO,
      montar: (form) => {
        raizDaJanela = createRoot(form);
        flushSync(() => raizDaJanela!.render(<Cadastro h={h} controle={controle} />));
        return null;
      },
      salvar: () => {
        const c = controle.atual!;
        const vivas = c.faixas();
        const identidade = c.identidade();
        const valores = vivas.map((x) => x.valor());
        const r = validarCadastro(
          { nome: c.nome().value, identidade, faixas: valores },
          itensEmMemoria(),
          h ? h.id : null,
        );
        if (r) {
          const foco = r.foco;
          if (foco?.campo === "nome") c.nome().focus();
          else if (foco?.campo === "sigla") c.sigla()?.focus();
          else if (foco?.campo === "abre") vivas[foco.faixa]!.abre.focus();
          else if (foco?.campo === "fecha") vivas[foco.faixa]!.fecha.focus();
          return r.erro;
        }
        const item = {
          id: h ? h.id : novoId(),
          nome: limparNome(c.nome().value),
          identidade,
          faixas: vivas.map((x, i) => ({ id: x.id, ...valores[i]! })),
          ativo: c.ativo(),
        };
        const ok = gravar((d) => {
          const i = d.itens.findIndex((x) => x.id === item.id);
          if (i >= 0) d.itens[i] = { ...d.itens[i]!, ...item };
          else d.itens.push({ ...item, criadoEm: new Date().toISOString() });
        });
        if (!ok) return "Não foi possível salvar neste aparelho. Nada foi alterado.";
        U.avisar?.("Horário " + (h ? "atualizado." : "cadastrado."));
        desenhar();
        if (aoSalvar) aoSalvar(itensEmMemoria().find((x) => x.id === item.id));
        return null;
      },
      // A janela saiu da página: a raiz dela também.
      aoFechar: () => raizDaJanela?.unmount(),
    });
  }

  function criarHorario(p: Parameters<PonteHorario["criarHorario"]>[0]): ReturnType<PonteHorario["criarHorario"]> {
    releitura();
    if (p.id) {
      const ja = itensEmMemoria().find((x) => x.id === p.id);
      if (ja) return { ok: true, item: ja, jaExistia: true };
    }
    const r = montarHorarioPorCodigo(p, itensEmMemoria(), { novoId, compact: compactDoSite() });
    if (!r.ok) return r;
    const item = r.item;
    const ok = gravar((d) => {
      d.itens.push({ ...item, criadoEm: new Date().toISOString() });
    });
    return ok ? { ok: true, item, jaExistia: false } : { ok: false, erro: "Não foi possível salvar neste aparelho." };
  }

  function nomearFaixasSemNome(prefixo: string, nomeDe: Parameters<PonteHorario["nomearFaixasSemNome"]>[1]) {
    releitura();
    const doPrefixo = (x: Horario) => String(x.id).startsWith(prefixo);
    const alvo = itensEmMemoria().filter(doPrefixo);
    const falta = alvo.some((x) => x.faixas.some((f) => !f.nome));
    if (falta)
      gravar((d) => {
        d.itens.filter(doPrefixo).forEach((x) =>
          x.faixas.forEach((f) => {
            if (!f.nome) f.nome = nomeDe(f);
          }),
        );
      });
    return alvo.length;
  }

  const ponte: PonteHorario = {
    criarHorario,
    cartoesDasFaixas,
    nomearFaixasSemNome,
    abrir,
    textoDosDias,
    textoDaFaixa,
    cruzamento,
    converterV1: (v1) =>
      converterV1(v1 as Parameters<typeof converterV1>[0], {
        agora: new Date().toISOString(),
        novoId,
        compact: compactDoSite(),
      }),
    itens: () => {
      releitura();
      return itensEmMemoria().slice();
    },
    novo: (aoSalvar) => editar(null, aoSalvar),
    selo: htmlIdentidade,
  };
  site().CicluzHorarioFuncionamento = ponte;
}
