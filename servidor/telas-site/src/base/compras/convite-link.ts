// Enviar Link de Cadastro (18/11/2026): o botão "Enviar" comum com os campos do link — a escolha do modelo quando há mais de um (em VND -
// Clientes: PF ou PJ), Copiar link e Visualizar formulário. Era dist/compras/convite-link.js; migração para TypeScript, 23/12/2026.
// SIMULAÇÃO PARA TESTE DO FLUXO (pedido de 18/11/2026): ainda não existe servidor que receba cadastros de quem abre o link (P-30 em
// PROJECT_BRAIN/11). O link é um endereço desta mesma página com ?cadastro-teste=<modelo>; ao abri-lo NESTE navegador (sessão já aberta)
// aparece só o formulário do modelo, e o cadastro enviado fica salvo aqui como "Recebido" e inativo, à espera de conferência. Quando o
// servidor existir, só gerarLink() e quem trata o parâmetro mudam.
import { site } from "./site.ts";
import { ui } from "./ui-do-site.ts";

type Abridor = { pronto(): boolean; abrir(id: string): void };
type Modelo = { id: string; titulo: string };
const PARAM = "cadastro-teste";
const AVISO =
  'Link de teste (simulação): só funciona neste navegador, porque ainda não há servidor. O cadastro enviado por ele fica salvo aqui como "Recebido", inativo, aguardando conferência.';

/** Único ponto para trocar pelo convite real quando o servidor existir: recebe o id do modelo e devolve { url }. */
function gerarLink(modelo: string) {
  const u = new URL(location.href);
  u.search = "";
  u.hash = "";
  u.searchParams.set(PARAM, modelo);
  return { url: u.href, simulado: true };
}
/** Modelo pedido no endereço atual (ou ''). */
const modeloDoEndereco = () => new URLSearchParams(location.search).get(PARAM) || "";
/** Sai do modo "só o formulário": volta a mostrar o sistema e limpa o endereço. */
function sairModoExterno() {
  document.body.classList.remove("cadastro-teste");
  try {
    const u = new URL(location.href);
    u.searchParams.delete(PARAM);
    history.replaceState(null, "", u.pathname + u.search + u.hash);
  } catch {
    /* sem histórico */
  }
}
/** Janela de confirmação depois do envio pelo link (só diz que recebeu depois de gravar de verdade neste navegador). */
function confirmarRecebimento(corpo: { cor?: string; corTexto?: string } = {}) {
  const U = ui();
  const { el } = U;
  U.dialogo({
    titulo: "Cadastro recebido",
    ...corpo,
    aoFechar: sairModoExterno,
    montar: (form) => {
      form.append(
        el("p", null, "Recebemos o seu cadastro. Ele será conferido antes de ser ativado."),
        el("small", "profiles-note", 'Simulação: o cadastro ficou salvo só neste navegador, como "Recebido".'),
      );
    },
  });
}
/** Abre só o formulário do modelo do endereço, quando o sistema terminar de carregar. abridores: { id: () => abre o formulário }. */
function iniciarPeloEndereco(abridores: Record<string, Abridor>) {
  const U = ui();
  const { el } = U;
  const id = modeloDoEndereco();
  if (!id) return;
  const abre = abridores[id];
  if (!abre) {
    // modelo que não existe: não abre formulário nenhum
    const aviso = () =>
      U.dialogo({
        titulo: "Link inválido",
        aoFechar: sairModoExterno,
        montar: (form) => {
          form.append(el("p", null, "Este link de cadastro não é válido. Peça um novo link a quem enviou."));
        },
      });
    if (document.readyState === "complete") aviso();
    else window.addEventListener("load", () => setTimeout(aviso, 600), { once: true });
    return;
  }
  document.body.classList.add("cadastro-teste");
  let tentativas = 0;
  if (document.readyState !== "complete") {
    window.addEventListener("load", () => setTimeout(() => iniciarPeloEndereco(abridores), 600), { once: true });
    return;
  }
  const tenta = () => {
    if (abre.pronto()) {
      abre.abrir(id);
      return;
    }
    if (++tentativas < 80) setTimeout(tenta, 250);
    else sairModoExterno();
  };
  tenta();
}

const ASSUNTO = "Link para o seu cadastro";
/** Endereço que abre o canal com a mensagem e o link já escritos (quem envia escolhe o contato no próprio aplicativo). */
function enderecoDoCanal(canal: string, url: string, mensagem: string) {
  const texto = encodeURIComponent(mensagem + "\n" + url);
  if (canal === "whatsapp") return "https://wa.me/?text=" + texto;
  if (canal === "email") return "mailto:?subject=" + encodeURIComponent(ASSUNTO) + "&body=" + texto;
  return "sms:?&body=" + texto;
}
/**
 * Botão do cabeçalho da lista (ao lado do botão de cadastro). modelos: [{ id, titulo }]; rotuloModelo: nome do campo de
 * escolha quando há mais de um modelo (ex.: "Tipo de cliente"); visualizar(id) abre a prévia do formulário.
 */
function botaoEnviar({
  modelos,
  rotuloModelo = "Modelo do cadastro",
  visualizar,
  emFolhas = false,
}: {
  modelos: Modelo[];
  rotuloModelo?: string;
  visualizar(id: string): void;
  emFolhas?: boolean;
}) {
  const U = ui();
  const { el, botao, seletor } = U;
  const aviso = el("p", "profiles-note");
  aviso.setAttribute("role", "status");
  const escolha =
    modelos.length > 1
      ? seletor(
          modelos.map((m) => [m.id, m.titulo] as const),
          modelos[0]!.id,
        )
      : null;
  const modelo = () => (escolha ? escolha.value : modelos[0]!.id);
  if (escolha)
    escolha.addEventListener("change", () => {
      aviso.textContent = "";
    });
  // Prazo de resposta e Mensagem (18/11/2026, Rodrigo): o mesmo prazo do Enviar de Fornecedores; a mensagem vem escrita e pode ser
  // ajustada antes de enviar. O que vai para o canal é a mensagem, o prazo por extenso e o link.
  const prazo = U.prazoResposta();
  const mensagem = U.mensagemEnvio();
  const textoDoEnvio = () => [mensagem.texto(), prazo.frase()].filter(Boolean).join("\n");
  async function copiar() {
    const { url } = gerarLink(modelo());
    try {
      await navigator.clipboard.writeText(url);
      aviso.textContent = "Link copiado.";
    } catch {
      aviso.textContent = "Não foi possível copiar sozinho. Use um dos canais ao lado.";
    }
  }
  const acoes = el("div", "compras-enviar-acoes");
  acoes.append(
    botao("Copiar link", copiar, "btn secondary"),
    botao("Visualizar formulário", () => visualizar(modelo()), "btn secondary"),
  );
  return U.botaoEnviar({
    dica: "Enviar link de cadastro",
    campos: [...(escolha ? [U.campoEmBarra(rotuloModelo, escolha)] : []), ...prazo.campos, ...mensagem.campos],
    depois: [acoes, aviso, el("small", "profiles-note", AVISO)], // emFolhas: o Enviar abre em duas folhas (ui.js, enviarEmFolhas)
    emFolhas,
    aoCanal: (canal) => {
      const url = gerarLink(modelo()).url;
      const audio = mensagem.audio();
      if (!audio) {
        U.abrirFora(enderecoDoCanal(canal, url, textoDoEnvio()));
        aviso.textContent = "Link gerado.";
        return;
      }
      // Com áudio (Rodrigo, 13/12/2026): tela de compartilhar do aparelho com o texto e o link; no computador, baixa o áudio e abre o canal.
      U.compartilharComAudio(textoDoEnvio() + "\n" + url, audio, () =>
        U.abrirFora(enderecoDoCanal(canal, url, textoDoEnvio())),
      ).then((r) => {
        if (r === "baixado") aviso.textContent = "Link gerado. O áudio foi baixado: anexe-o na conversa.";
        else
          aviso.textContent =
            r === "compartilhado"
              ? "Link e áudio compartilhados."
              : r === "cancelado"
                ? "Compartilhamento cancelado."
                : "Toque em Enviar de novo para compartilhar com o áudio.";
      });
    },
  });
}

type Clientes = { abrirExterno?(modelo: unknown): void; MODELOS_LINK: { id: string; modelo: unknown }[] };
const clientes = () => site()["CicluzComprasClientes"] as Clientes | undefined;
const simples = () => site()["CicluzSimpleForm"] as { edit(id: null): void } | undefined;
const pessoas = () => site()["CicluzPeople"] as { novoCompleto?(): void } | undefined;
/**
 * Link de teste (?cadastro-teste=<modelo>): abre só o formulário do modelo, depois que o sistema terminou de carregar. O de patrimônio é a
 * tela nova (/novo/patrimonios/link), e o link antigo leva para lá.
 */
const ABRIDORES: Record<string, Abridor> = {
  patrimonio: { pronto: () => true, abrir: () => location.replace("/novo/patrimonios/link") },
  // Colaboradores (18/11/2026): o Enviar das listas de Cadastro Simples e de Cadastro Completo abre o formulário correspondente.
  "colaborador-simples": {
    pronto: () => Boolean(simples()),
    abrir: () => {
      simples()!.edit(null);
      document.dispatchEvent(new Event("cicluz-close-menu"));
    },
  },
  "colaborador-completo": { pronto: () => Boolean(pessoas()?.novoCompleto), abrir: () => pessoas()!.novoCompleto!() },
};
for (const id of ["pf-simples", "pf-completo", "pj-simples", "pj-completo"])
  ABRIDORES[id] = {
    pronto: () => Boolean(clientes()?.abrirExterno),
    abrir: () => {
      const C = clientes()!;
      C.abrirExterno!(C.MODELOS_LINK.find((m) => m.id === id)!.modelo);
    },
  };

export function ligarConviteLink() {
  site()["CicluzConviteLink"] = { botao: botaoEnviar, sairModoExterno, confirmarRecebimento };
  iniciarPeloEndereco(ABRIDORES);
}
