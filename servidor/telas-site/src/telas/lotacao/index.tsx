import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { QuadroTela, type EstadoQuadro } from "./QuadroTela.tsx";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Monta o DES - Quadro de Lotação (antes dist/dp/quadro-lotacao.js) e publica window.showQuadroLotacao. A tela usa a moldura das
// telas do Compras (CicluzComprasUI.criarTela), criada na primeira abertura como a antiga; o React desenha o corpo. Cada carga
// refaz o corpo inteiro (key), como o replaceChildren da antiga.

const GRUPO = "Relatórios";
const SEM_CONEXAO = "Não foi possível falar com o servidor. Confira a internet e tente de novo.";

type Lido = { ok: true; data: unknown } | { ok: false; status: number; erro: string };

/** GET /api/dp/<caminho> com as mensagens da tela antiga (o título do erro do servidor, ou a falta de conexão). */
async function ler(caminho: string): Promise<Lido> {
  try {
    const r = await fetch("/api/dp/" + caminho, { credentials: "same-origin" });
    let j: { data?: unknown; title?: string } | null = null;
    try {
      j = await r.json();
    } catch {
      /* resposta sem corpo */
    }
    return r.ok ? { ok: true, data: j?.data } : { ok: false, status: r.status, erro: j?.title || SEM_CONEXAO };
  } catch {
    return { ok: false, status: 0, erro: SEM_CONEXAO };
  }
}

export function montarLotacao() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  let tela: { body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;
  let carga = 0;
  const desenhar = (estado: EstadoQuadro) =>
    flushSync(() => raiz!.render(<QuadroTela key={++carga} estado={estado} tentar={() => void carregar()} />));

  async function carregar() {
    desenhar({ tipo: "carregando" });
    const [postos, pessoas] = await Promise.all([ler("postos"), ler("colaboradores")]);
    if (postos.ok && pessoas.ok)
      return desenhar({ tipo: "pronto", postos: postos.data, pessoas: pessoas.data } as EstadoQuadro);
    const falha = (!postos.ok ? postos : pessoas) as Extract<Lido, { ok: false }>;
    desenhar({ tipo: "falha", semAcesso: falha.status === 403, erro: falha.erro });
  }

  site().showQuadroLotacao = () => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "quadro-lotacao",
        titulo: "DES - Quadro de Lotação",
        caminho: "Gestão de Pessoas / " + GRUPO + " / DES - Quadro de Lotação",
        icone: "cadastro",
        voltar: () => pecas.menuBack(MENU_PESSOAS, GRUPO)(),
        cor: U.corOrigem("despesas", "#ef4444"),
        corTexto: "#a11c1c",
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    void carregar();
  };
}
