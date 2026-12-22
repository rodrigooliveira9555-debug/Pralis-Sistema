/*
 * Etapas do ciclo do produto (DP bloco 14a, 09/12/2026). Lugar pedido pelo Marco (09/12: "Aprovo, na Estrutura"): na janela de editar
 * área, setor ou subsetor do DES - Área / Setor (a Estrutura), a linha "Etapas do ciclo do produto" abre esta janela. Fonte: conversa de 03/12 (§16–18,
 * Fase 8) — quadro único das 11 etapas, marcado uma vez por setor; as atividades das fichas nascem dele.
 * Mostra as 11 etapas (marca quem edita pessoas) e as atividades sugeridas com os produtos e bens do lugar e dos lugares abaixo dele.
 * SÓ SUGERE: nada entra sozinho em ficha nenhuma. Grava no servidor (GET/PUT /api/dp/setor-etapas/:localId), à parte do cadastro do lugar.
 * Regras e textos: dist/dp/setor-etapas-regras.js (gerado de servidor/shared/src/dp/setor-etapas.ts).
 * Arquivo do site: dist/dp/setor-etapas.js (window.CicluzSetorEtapas), gerado daqui por servidor/scripts/gerar-pecas-dp.mjs.
 */
import type { MatrizEtapasResposta, SetorEtapasResposta } from "@cicluz/shared/dp/setor-etapas.ts";
import type { CorpoDaApi, JanelaPontes, Resposta } from "./globais-pontes.ts";

const w = window as JanelaPontes;
const R = () => w.CicluzSetorEtapasRegras;
const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/setor-etapas" + caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: CorpoDaApi | null = null;
    try {
      j = (await r.json()) as CorpoDaApi | null;
    } catch {
      /* sem corpo */
    }
    if (r.ok) return { ok: true, data: (j && j.data) as T };
    return {
      ok: false,
      status: r.status,
      codigo: (j && j.code) || "",
      erro: (j && j.title) || "O servidor recusou. Tente de novo.",
    };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
  }
}

// Resumo da linha na janela do lugar: "3 de 11 marcadas".
let matriz: MatrizEtapasResposta | null = null;
async function resumo(localId: string) {
  if (!matriz) {
    const r = await pedir<MatrizEtapasResposta>("GET", "");
    if (!r.ok) return r.status === 403 ? "Sem acesso" : "";
    matriz = r.data;
  }
  const n = (matriz.setores.find((s) => s.localId === localId)?.etapas || []).length;
  return n
    ? n + " de " + (R() as NonNullable<ReturnType<typeof R>>).TOTAL_ETAPAS + (n === 1 ? " marcada" : " marcadas")
    : "Nenhuma marcada";
}

// o: { localId, nome, aoGravar(textoDoResumo) }
async function abrir(o: { localId: string; nome?: string; aoGravar?: (resumo: string) => void }) {
  const U = w.CicluzComprasUI,
    K = R();
  if (!U || !K) {
    alert("A tela não carregou por completo. Recarregue a página.");
    return;
  }
  const r = await pedir<SetorEtapasResposta>("GET", "/" + encodeURIComponent(o.localId));
  if (!r.ok) {
    U.avisar(
      r.status === 403
        ? "Você não tem acesso às etapas do setor."
        : r.codigo === "DP_SETOR_NAO_ENCONTRADO"
          ? "Salve o lugar na Estrutura antes de marcar as etapas."
          : r.erro,
    );
    return;
  }
  const dados = r.data,
    el = U.el;
  const marcadas = new Set(dados.etapas);
  U.dialogo({
    titulo: "Etapas do ciclo do produto",
    subtitulo: dados.nome,
    classe: "compras-form-padrao setor-etapas",
    cor: "var(--section-accent,#ef4444)",
    corTexto: "var(--section-text,#9c1c1c)",
    montar: (form) => {
      const lista = el("div", "setor-etapas-lista");
      K.ETAPAS.forEach((e) => {
        const l = U.interruptor(e.numero + ". " + e.rotulo, marcadas.has(e.numero), e.ajuda);
        l.input.disabled = !dados.podeEditar;
        l.input.onchange = () => {
          if (l.input.checked) marcadas.add(e.numero);
          else marcadas.delete(e.numero);
          pintar();
        };
        lista.append(l);
      });
      const sugeridas = el("ul", "setor-etapas-sugeridas");
      sugeridas.setAttribute("aria-live", "polite");
      const titulo = el("h3", "setor-etapas-titulo", "Atividades sugeridas para as fichas dos cargos deste lugar");
      function pintar() {
        const itens = K!.atividadesSugeridas([...marcadas], dados.produtos);
        sugeridas.replaceChildren(
          ...(itens.length
            ? itens.map((a) => {
                const li = el("li", null, a.texto);
                li.append(el("small", "profiles-note", " · " + (K!.ETAPAS[a.etapa - 1] as { rotulo: string }).rotulo));
                return li;
              })
            : [el("li", "profiles-note", "Marque as etapas que este lugar executa.")]),
        );
      }
      pintar();
      const avisos = [
        U.nota(
          "Só sugere: nada entra sozinho nas fichas, porque nem todo cargo do lugar faz todas as etapas. Grava à parte do cadastro do lugar.",
        ),
      ];
      if (!dados.podeEditar) avisos.push(U.nota("Você só consulta: marcar as etapas é de quem edita pessoas."));
      if (!dados.produtos.transformar.length && !dados.produtos.venda.length) {
        avisos.push(
          U.nota(
            "Nenhum produto de fabricação própria tem a cozinha neste lugar e nenhum bem de venda daqui tem produtos ligados: as sugestões usam as frases gerais.",
          ),
        );
      }
      form.append(lista, titulo, sugeridas, ...avisos);
    },
    salvar: dados.podeEditar
      ? async () => {
          const g = await pedir("PUT", "/" + encodeURIComponent(o.localId), {
            etapas: [...marcadas].sort((a, b) => a - b),
          });
          if (!g.ok) return g.status === 403 ? "Marcar as etapas do setor é de quem edita pessoas." : g.erro;
          matriz = null;
          U.avisar("Etapas do ciclo do produto salvas: " + dados.nome + ".");
          o.aoGravar?.(await resumo(o.localId));
          return undefined;
        }
      : undefined,
  });
}

const etapas = { abrir, resumo };
(window as Window & { CicluzSetorEtapas?: typeof etapas }).CicluzSetorEtapas = etapas;
