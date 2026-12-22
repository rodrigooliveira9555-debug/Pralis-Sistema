/*
 * Parâmetros do DP, cada um na tela onde vale (15/12/2026, fala do Rodrigo + decisão do Marco: a tela "DES - Parâmetros do DP" saiu do
 * menu). Antes (04/12) era uma tela só, com os 13 valores; agora é um bloco que cada tela encaixa com os seus grupos:
 *   Tipos de Ocorrência → aviso + reincidência · Ponto → ponto · Tipos de Uniforme → uniforme · Exames → exames · Período de Teste → experiencia.
 * Lê e grava no servidor (GET/POST /api/dp/parametros, DELETE /api/dp/parametros/:chave/:data); nada fica no aparelho. Cada parâmetro é
 * uma linha; tocar abre a janela no padrão linha por linha: o histórico primeiro e, para quem edita (dp_parametros_editar), a Nova
 * vigência embaixo (Cancelar · Salvar). Regras e textos: dist/dp/parametros-regras.js (gerado de servidor/shared/src/dp/parametros-definicoes.ts).
 *
 * Uso: CicluzParametrosDp.montar(caixa, ['ponto']) registra a caixa e desenha com o que já foi lido; CicluzParametrosDp.atualizar() lê o
 * servidor e redesenha todas as caixas na página. A tela chama os dois ao abrir. Sem acesso (403), a caixa fica vazia e escondida.
 * Arquivo do site: dist/dp/parametros-dp.js (window.CicluzParametrosDp), gerado daqui por servidor/scripts/gerar-pecas-dp.mjs.
 */
import type { ChaveParametroDp, DefinicaoParametroDp } from "@cicluz/shared/dp/parametros-definicoes.ts";
import type { ParametroDpResposta, ParametrosDpResposta } from "@cicluz/shared/dp/parametros.ts";
import type { CampoDataDoSite, CorpoDaApi, JanelaPontes, Resposta } from "./globais-pontes.ts";

const w = window as JanelaPontes;
const U = () => w.CicluzComprasUI as NonNullable<JanelaPontes["CicluzComprasUI"]>;
const R = () => w.CicluzParametrosDpRegras as NonNullable<JanelaPontes["CicluzParametrosDpRegras"]>;
const el = (tag: string, cls?: string | null, texto?: string) => U().el(tag, cls, texto);
const cores = () => ({ cor: U().corOrigem("despesas", "#ef4444"), corTexto: "#a11c1c" });
const ICONE =
  '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>';
const SEM_CONEXAO = "Não foi possível falar com o servidor. Confira a internet e tente de novo.";

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/parametros" + caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: CorpoDaApi | null = null;
    try {
      j = (await r.json()) as CorpoDaApi | null;
    } catch {
      /* resposta sem corpo */
    }
    if (r.ok) return { ok: true, data: (j && j.data) as T };
    return { ok: false, status: r.status, codigo: (j && j.code) || "", erro: (j && j.title) || SEM_CONEXAO };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: "Sem conexão com o servidor. Nada foi gravado." };
  }
}
const mensagem = (r: Resposta<unknown>) =>
  r.codigo === "DP_PARAMETRO_DATA_REPETIDA" ? "Já existe uma mudança nesta data. Escolha outra data." : r.erro;

/** As caixas encaixadas nas telas (caixa → grupos) e a última leitura do servidor, comum a todas. */
const caixas = new Map<HTMLElement, string[]>();
let dados: ParametrosDpResposta | null = null;
let falha: Resposta<ParametrosDpResposta> | null = null;
let lendo: Promise<boolean> | null = null;
/** A última leitura, onde o código só chega depois de ter lido (as janelas e as linhas só existem com os dados). */
const D = () => dados as ParametrosDpResposta;

function valorDe(item: ParametroDpResposta) {
  const def = R().definicaoParametroDp(item.chave);
  const atual =
    R().comUnidade(item.atual.valor, def.unidade) +
    (item.atual.vigenteDesde ? " · desde " + R().dataBr(item.atual.vigenteDesde) : " · padrão (" + def.fonte + ")");
  return item.proxima
    ? atual +
        " · muda para " +
        R().comUnidade(item.proxima.valor, def.unidade) +
        " em " +
        R().dataBr(item.proxima.vigenteDesde)
    : atual;
}

function secaoDoGrupo(grupo: string, titulo: string) {
  const itens = D().parametros.filter((p) => R().definicaoParametroDp(p.chave).grupo === grupo);
  if (!itens.length) return null;
  const sec = U().secao(
    "Parâmetros: " + titulo,
    undefined,
    U().pontaDaLista(itens.length, itens.length + (itens.length === 1 ? " parâmetro" : " parâmetros")),
  );
  sec.classList.add("parametros-dp-secao");
  sec.dataset["grupo"] = grupo;
  const onde = R().ONDE_VALE_GRUPO && (R().ONDE_VALE_GRUPO as Record<string, string | undefined>)[grupo];
  sec.append(
    el(
      "p",
      "profiles-note parametro-dp-onde",
      (onde ? onde + " " : "") +
        "Cada valor vale a partir de uma data: mudar cria uma vigência nova e não altera o que já passou." +
        (D().podeEditar ? "" : ' Você só consulta: para mudar, peça a permissão "Editar parâmetros do DP".'),
    ),
  );
  const linhas = el("div", "compras-lista");
  itens.forEach((item) => {
    const def = R().definicaoParametroDp(item.chave);
    const estado = item.proxima
      ? "Mudança agendada"
      : def.contador
        ? "Validar com o contador"
        : R().pedeConfirmacao(item.chave, item.atual.vigenteDesde)
          ? "A confirmar"
          : undefined;
    const linha = U().linhaLista({
      icone: ICONE,
      titulo: def.rotulo,
      detalhe: valorDe(item),
      estado,
      aoClicar: () => abrirJanela(item.chave),
    });
    linha.setAttribute(
      "aria-label",
      (D().podeEditar ? "Mudar " : "Histórico de ") + def.rotulo + ": " + valorDe(item) + (estado ? ". " + estado : ""),
    );
    const selo = linha.querySelector(".account-list-state");
    if (selo) selo.classList.add("compras-alerta-texto");
    linhas.append(linha);
  });
  sec.append(linhas);
  return sec;
}

function desenharCaixa(caixa: HTMLElement, grupos: string[]) {
  if (!U() || !R()) return;
  caixa.classList.add("parametros-dp-caixa");
  if (falha && falha.status === 403) {
    caixa.replaceChildren();
    caixa.hidden = true;
    return;
  }
  caixa.hidden = false;
  if (falha) {
    const aviso = el("p", "people-alert", "Parâmetros do DP: " + falha.erro);
    aviso.setAttribute("role", "alert");
    caixa.replaceChildren(aviso, U().botao("Tentar de novo", atualizar, "btn ghost"));
    return;
  }
  if (!dados) {
    if (!lendo) {
      caixa.replaceChildren();
      return;
    }
    const espera = U().nota("Carregando os parâmetros…");
    espera.setAttribute("role", "status");
    caixa.replaceChildren(espera);
    return;
  }
  const partes = R()
    .GRUPOS_PARAMETRO_DP.filter(([g]) => grupos.includes(g))
    .map(([g, t]) => secaoDoGrupo(g, t))
    .filter((p): p is HTMLElement => Boolean(p));
  caixa.replaceChildren(...partes);
}

function desenharTudo() {
  for (const [caixa, grupos] of caixas) {
    if (!caixa.isConnected) {
      caixas.delete(caixa);
      continue;
    }
    desenharCaixa(caixa, grupos);
  }
}

function montar(caixa: HTMLElement, grupos: string[]) {
  if (!caixa || !Array.isArray(grupos)) return;
  caixas.set(caixa, grupos.slice());
  desenharCaixa(caixa, grupos);
}

function atualizar() {
  if (lendo) return lendo;
  lendo = (async () => {
    desenharTudo();
    const r = await pedir<ParametrosDpResposta>("GET", "");
    if (r.ok) {
      dados = r.data;
      falha = null;
    } else {
      dados = null;
      falha = r;
    }
    lendo = null;
    desenharTudo();
    return r.ok;
  })();
  return lendo;
}

/** Avisa as telas que um parâmetro mudou (o Ponto, os Exames e o Período de Teste releem o que dependem dele). */
function mudou(chave: ChaveParametroDp) {
  desenharTudo();
  window.dispatchEvent(
    new CustomEvent("cicluz-parametros-dp", { detail: { chave, grupo: R().definicaoParametroDp(chave).grupo } }),
  );
}

function historico(item: ParametroDpResposta, def: DefinicaoParametroDp, aoMudar: () => void) {
  const { linha, quadro, secao } = (w.CicluzTransferencias as NonNullable<JanelaPontes["CicluzTransferencias"]>).pecas;
  const linhas = item.historico.map((v) => {
    const agendada = v.vigenteDesde > D().hoje;
    const texto = el("span", "parametro-dp-vigencia");
    const situacao = el(
      "small",
      agendada ? "compras-alerta-texto" : null,
      R().situacaoVigencia(v.vigenteDesde, D().hoje, item.atual.vigenteDesde),
    );
    texto.append(
      el("b", null, R().comUnidade(v.valor, def.unidade)),
      situacao,
      el(
        "small",
        null,
        (v.motivo || "Sem motivo") + " · " + v.criadoPor + " em " + R().dataBr(v.criadoEm.slice(0, 10)),
      ),
    );
    const controles: HTMLElement[] = [texto];
    if (D().podeEditar && agendada) {
      controles.push(
        U().botao(
          "Cancelar mudança",
          () =>
            U().confirmar(
              "Cancelar mudança",
              "A mudança para " +
                R().comUnidade(v.valor, def.unidade) +
                " em " +
                R().dataBr(v.vigenteDesde) +
                " será cancelada. O valor de hoje continua valendo.",
              "Sim, cancelar",
              async () => {
                const r = await pedir<ParametrosDpResposta>(
                  "DELETE",
                  "/" + encodeURIComponent(item.chave) + "/" + v.vigenteDesde,
                );
                if (!r.ok) return mensagem(r);
                dados = r.data;
                mudou(item.chave);
                aoMudar();
                U().avisar("Mudança cancelada.");
                return undefined;
              },
              cores(),
            ),
          "btn ghost parametro-dp-cancelar",
        ),
      );
    }
    const l = linha(agendada ? "Agendada" : "Vigência", ...controles);
    l.dataset["iconeDe"] = "Vigência";
    return l;
  });
  const padrao = el("span", "parametro-dp-vigencia");
  padrao.append(
    el("b", null, R().comUnidade(def.padrao, def.unidade)),
    el("small", null, item.atual.vigenteDesde ? "padrão antes da primeira mudança" : "padrão, valendo hoje"),
    el("small", null, def.fonte),
  );
  const lp = linha("Padrão", padrao);
  lp.dataset["iconeDe"] = "Vigência";
  linhas.push(lp);
  return secao("Histórico", quadro(...linhas));
}

/** Os campos da Nova vigência (só para quem edita: quem só consulta não tem o Salvar). */
type Campos = { valor: HTMLInputElement; desde: CampoDataDoSite; motivo: HTMLInputElement };

function abrirJanela(chave: ChaveParametroDp) {
  const item = dados && dados.parametros.find((p) => p.chave === chave);
  if (!item) return;
  const def = R().definicaoParametroDp(chave);
  let fechar: (() => void) | null = null;
  U().dialogo({
    titulo: def.rotulo,
    ...cores(),
    classe: "compras-form-padrao transferencia-tela parametro-dp-janela",
    rotuloSalvar: "Salvar",
    montar: (form, dlg): Campos => {
      const { linha, linhaDe, quadro, secao, abreAoTocarNaLinha } = (
        w.CicluzTransferencias as NonNullable<JanelaPontes["CicluzTransferencias"]>
      ).pecas;
      fechar = () => dlg.close();
      const repetido = dlg.querySelector(".compras-dialog-sub");
      if (repetido) repetido.remove(); // o caminho já está no cabeçalho
      const corpo = el("div", "transferencia-corpo");
      corpo.append(
        U().nota(
          def.ajuda +
            " Fonte: " +
            def.fonte +
            "." +
            (def.contador ? " Confirmar o percentual com o contador antes de descontar." : ""),
        ),
        historico(item, def, () => fechar && fechar()),
      );
      if (!D().podeEditar) {
        form.append(corpo);
        return {} as Campos;
      }
      // A roleta de números do site (a mesma das Vagas previstas e dos Dias da transferência), presa aos limites do parâmetro.
      const roleta = U().roletaNumero({
        rotulo: "Valor (" + def.unidade + ")",
        titulo: def.rotulo,
        min: def.minimo,
        max: def.maximo,
        valor: String(item.atual.valor),
      });
      const linhaValor = linhaDe("Valor (" + def.unidade + ") *", roleta.input);
      linhaValor.append(roleta.painel);
      abreAoTocarNaLinha(linhaValor, roleta.input, roleta.painel);
      linhaValor.dataset["iconeDe"] = "Número";
      const desde = U().campoData({ rotulo: "A partir de *", valor: D().hoje });
      const motivo = U().entrada("text", "", {
        maxLength: 300,
        placeholder: "Ex.: acordo coletivo de 2027",
        autocomplete: "off",
      });
      motivo.dataset["textoLivre"] = "1"; // frase livre: o site não põe maiúscula em cada palavra
      const linhaData = abreAoTocarNaLinha(
        linha("A partir de *", desde.caixa, desde.painel),
        desde.input,
        desde.painel,
      );
      linhaData.dataset["iconeDe"] = "Data";
      corpo.append(
        secao("Nova vigência", quadro(linhaValor, linhaData, linhaDe("Motivo *", motivo))),
        U().nota(
          "De " +
            def.minimo +
            " a " +
            def.maximo +
            " " +
            def.unidade +
            ". A data é hoje ou depois: o passado não muda.",
        ),
      );
      form.append(corpo);
      return { valor: roleta.input, desde, motivo };
    },
    salvar: D().podeEditar
      ? async (c) => {
          const numero = Number(c.valor.value);
          if (c.valor.value.trim() === "" || !Number.isInteger(numero) || numero < def.minimo || numero > def.maximo)
            return "Use um número inteiro de " + def.minimo + " a " + def.maximo + ".";
          if (c.desde.input.value && !c.desde.valor()) return "Confira a data: use DD/MM/AA.";
          const desde = c.desde.valor();
          if (!desde || desde < D().hoje) return "A nova vigência começa hoje ou depois: o passado não muda.";
          if (c.motivo.value.trim().length < 3) return "Diga o motivo da mudança.";
          const r = await pedir<ParametrosDpResposta>("POST", "", {
            chave: item.chave,
            valor: numero,
            vigenteDesde: desde,
            motivo: c.motivo.value.trim(),
          });
          if (!r.ok) return mensagem(r);
          dados = r.data;
          mudou(item.chave);
          U().avisar(def.rotulo + ": nova vigência gravada.");
          return undefined;
        }
      : undefined,
  });
}

const parametros = { montar, atualizar };
(window as Window & { CicluzParametrosDp?: typeof parametros }).CicluzParametrosDp = parametros;
