import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import type { TelaDoSite } from "../../../site/globais.ts";
import { janela } from "../site.ts";
import { Cabecalho } from "./Cabecalho.tsx";
import { NOTA_TOPO } from "./dados.ts";
import {
  colunas,
  hidratarColunas,
  novoEstado,
  quemSegueAgora,
  registro,
  type Bloco,
  type Registros,
} from "./estado.ts";
import { H, lerMenu } from "./leitura.ts";
import { CorpoDaVersao } from "./Linhas.tsx";
import type { Controle } from "./Pecas.tsx";

// Configurações → Permissões → Acesso por Tela (ESBOÇO, pedido do Washington, 19 e 23/11/2026; DP/Acessos, 22/12/2026: em React, no lugar
// de dist/acessos/telas.js e dist/acessos/telas-dados.js). O menu inteiro, uma linha por tela; para cada escolha (área de DES - Área /
// Setor, cargo dentro dela ou colaborador) uma COLUNA de sete interruptores mais o "!" das ações especiais. A lista de telas é lida do
// próprio menu (window.CicluzMenu): módulo novo no menu aparece aqui com tudo DESLIGADO. A configuração fica no aparelho
// (cicluz-acessos-telas-v1, pelo base/acessos/hierarquia.ts) e vai ao servidor quando o Pessoas com Acesso grava uma conta ligada a um colaborador.
// Ilha React dentro do site: a moldura é a de base/acessos/modulo.ts (criarTela), lida na hora de abrir.

export function montarAcessoPorTela() {
  let tela: TelaDoSite | null = null;
  let raiz: Root | null = null;
  const estado = novoEstado();
  const registros: Registros = new Map();
  let modoDesenhado = "telas";

  function abrir() {
    const A = janela().CicluzAcessos;
    if (!A) return;
    if (!tela) {
      tela = A.criarTela({ id: "acessos-telas-view", titulo: "Acesso por Tela", tela: "telas" });
      tela.view.classList.add("acessos-telas");
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    estado.modo = "telas";
    if (!estado.hidratado) {
      estado.hidratado = true;
      hidratarColunas(estado);
    }
    desenhar();
  }

  const abrirAcoes = (b: Bloco) => {
    estado.modo = "acoes";
    estado.foco = b.id;
    estado.focar = "voltar";
    desenhar();
  };

  // O toque num interruptor não redesenha a matriz inteira (como a antiga): só a linha tocada e os resumos do cabeçalho. A matriz inteira
  // (memo pela versão) só se refaz em desenhar(): abrir e fechar menus e colunas, trocar a escolha, trocar de visão.
  let versao = 0;
  let ultimo: { ctl: Controle; sem: { name: string }[] } | null = null;
  const pintar = () => {
    const { ctl, sem } = ultimo!;
    flushSync(() =>
      raiz!.render(
        <>
          <p className="profiles-note">{NOTA_TOPO}</p>
          {sem.length ? (
            <p className="people-alert" role="status">
              {sem.length +
                (sem.length === 1
                  ? " colaborador ativo está sem permissão e não consegue usar o sistema: "
                  : " colaboradores ativos estão sem permissão e não conseguem usar o sistema: ") +
                sem
                  .slice(0, 6)
                  .map((x) => x.name)
                  .join(", ") +
                (sem.length > 6 ? "…" : "") +
                ". Ligue o cargo ou a área deles a uma configuração aqui embaixo."}
            </p>
          ) : null}
          <div
            className={"acessos-matriz" + (estado.modo === "acoes" ? " acessos-matriz-acoes" : "")}
            role="region"
            aria-label="Acessos por tela: o nome das telas fica à esquerda, uma coluna de interruptores para cada escolha"
            tabIndex={0}
          >
            <Cabecalho ctl={ctl} />
            <CorpoDaVersao ctl={ctl} versao={versao} />
          </div>
        </>,
      ),
    );
  };
  const atualizarResumos = () => {
    if (ultimo) pintar();
  };

  function desenhar(irAoFim?: boolean) {
    if (!tela || !raiz) return;
    const corpo = tela.body;
    if (estado.modo === "acoes" && !estado.blocos.some((b) => b.id === estado.foco && b.alvo)) estado.modo = "telas";
    const menu = lerMenu();
    const regs = colunas(estado).map((b) => registro(estado, registros, menu, b.alvo));
    const ctl: Controle = {
      estado,
      registros,
      menu,
      regs,
      seguem: quemSegueAgora(estado, registros),
      desenhar,
      abrirAcoes,
      atualizarResumos,
    };
    // Colaboradores ativos que hoje não têm permissão nenhuma (não conseguem usar o sistema): o aviso fica no alto.
    const sem = estado.modo === "telas" ? (H()?.semAcesso?.() ?? []) : [];
    versao += 1;
    ultimo = { ctl, sem };
    pintar();
    // A matriz fica; ao trocar de visão volta ao começo, e a coluna que acabou de abrir fica à vista.
    const mat = corpo.querySelector<HTMLElement>(".acessos-matriz");
    const trocou = modoDesenhado !== estado.modo;
    modoDesenhado = estado.modo;
    if (trocou) {
      corpo.scrollTop = 0;
      if (mat) {
        mat.scrollTop = 0;
        mat.scrollLeft = 0;
      }
    }
    if (mat && irAoFim === true) mat.scrollLeft = mat.scrollWidth;
    // Depois de trocar de visão, o foco vai para o botão que leva de volta (ou para o "!" de onde se saiu).
    if (estado.focar) {
      const ponto =
        estado.focar === "voltar"
          ? corpo.querySelector<HTMLElement>('[aria-label="Voltar às telas"]')
          : corpo.querySelector<HTMLElement>('[data-esp="' + estado.focar.slice(4) + '"]');
      estado.focar = "";
      ponto?.focus();
    }
  }

  janela().CicluzAcessosTelas = { abrir };
}
