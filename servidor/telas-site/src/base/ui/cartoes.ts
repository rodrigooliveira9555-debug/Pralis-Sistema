// Quadro de situação e a escolha por cartões. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { ICONES, el, svg } from "./basico.ts";
import { novoIconeDoCampo } from "./icones-do-campo.ts";

/**
 * Quadro "Situação do(a) <coisa>" (regra do Rodrigo, 15/11/2026): o ativo/inativo de todo cadastro é este quadro
 * com interruptor e o texto Ativo/Inativo ao lado, na cor do menu de origem. É o mesmo interruptor dos cadastros
 * financeiros (.account-status / .account-status-switch de Grupos, Bandeiras e Contas), não uma caixa de marcar.
 * Devolve o quadro; quadro.ativo lê (e escreve) o estado. feminino troca o texto para Ativa/Inativa.
 */
export function quadroSituacao(
  titulo: string,
  ativo: unknown,
  {
    dica = "",
    feminino = false,
    aoMudar,
    textos,
  }: {
    dica?: string;
    feminino?: boolean;
    aoMudar?(sim: boolean): void;
    textos?: [ligado: string, desligado: string];
  } = {},
) {
  const quadro = el("div", "account-status compras-situacao-quadro") as HTMLElement as HTMLElement & { ativo: boolean };
  const linha = el("div", "account-status-row");
  const chave = el("button", "account-status-switch");
  chave.type = "button";
  chave.setAttribute("role", "switch");
  chave.setAttribute("aria-label", titulo);
  chave.append(el("span"));
  const texto = el("span", "account-status-text");
  let ligado = Boolean(ativo);
  const pintar = () => {
    chave.setAttribute("aria-checked", String(ligado));
    // textos: [ligado, desligado] para perguntas de sim ou não (ex.: "Tem contrato?" → Sim / Não).
    texto.textContent = textos
      ? textos[ligado ? 0 : 1]
      : ligado
        ? feminino
          ? "Ativa"
          : "Ativo"
        : feminino
          ? "Inativa"
          : "Inativo";
  };
  chave.onclick = () => {
    ligado = !ligado;
    pintar();
    if (aoMudar) aoMudar(ligado);
  };
  pintar();
  linha.append(chave, texto);
  // O ícone da linha já nasce no título (a linha pode entrar no quadro depois que a tela passou iconarLinhas).
  const nome = el("span", null, titulo);
  nome.prepend(novoIconeDoCampo(titulo));
  quadro.append(nome, linha);
  if (dica) quadro.append(el("small", "profiles-note", dica));
  Object.defineProperty(quadro, "ativo", {
    get: () => ligado,
    set: (v) => {
      ligado = Boolean(v);
      pintar();
    },
  });
  return quadro;
}
/**
 * Seleção por cartões (desenho escolhido pelo Rodrigo, 15/11/2026): para escolha de poucas opções com ícone, no
 * lugar de caixinhas de marcar. Cada cartão é um botão inteiro (aria-pressed): ícone no quadrado de cantos
 * arredondados, título e uma linha de detalhe, e um círculo de marcação à direita (cheio, com o "certo", quando
 * marcado: a cor não é a única indicação). A cor é a de cada opção, não a da tela.
 * opcoes: [{ id, titulo, detalhe, icone | html, cor, marcado }]; multiplo: pode marcar mais de uma (botões com
 * aria-pressed). Escolha única (multiplo: false): grupo de rádio (role=radiogroup, cartões role=radio com
 * aria-checked); marcar um desmarca os outros e tocar no marcado não desmarca.
 * Devolve o grupo; grupo.marcados() lista os ids marcados.
 */
// desmarcavel (Rodrigo, 15/12/2026): na escolha única, tocar de novo no cartão marcado desmarca (Tipo do documento: Produto ou Serviço).
export function cartoesEscolha({
  rotulo,
  opcoes,
  multiplo = true,
  aoMudar,
  desmarcavel = false,
}: {
  rotulo?: string;
  opcoes: {
    id: string;
    titulo: string;
    detalhe?: string;
    icone?: string;
    html?: string;
    cor?: string;
    marcado?: boolean;
  }[];
  multiplo?: boolean;
  aoMudar?(ids: string[]): void;
  desmarcavel?: boolean;
}) {
  const grupo = el("div", "compras-cartoes");
  grupo.setAttribute("role", multiplo ? "group" : "radiogroup");
  if (rotulo) grupo.setAttribute("aria-label", rotulo);
  const estado = multiplo ? "aria-pressed" : "aria-checked";
  const itens = opcoes.map((o) => {
    const b = el("button", "compras-cartao-escolha");
    b.type = "button";
    if (o.cor) b.style.setProperty("--cartao-cor", o.cor);
    const i = el("span", "compras-linha-icone");
    i.setAttribute("aria-hidden", "true");
    i.innerHTML = o.html || svg(ICONES[o.icone!] || o.icone);
    const texto = el("span", "compras-cartao-texto");
    texto.append(el("strong", null, o.titulo));
    if (o.detalhe) texto.append(el("small", null, o.detalhe));
    const marca = el("span", "compras-cartao-marca");
    marca.setAttribute("aria-hidden", "true");
    marca.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
    b.append(i, texto, marca);
    if (!multiplo) b.setAttribute("role", "radio");
    b.setAttribute(estado, String(Boolean(o.marcado)));
    b.onclick = () => {
      const ligar = multiplo || desmarcavel ? b.getAttribute(estado) !== "true" : true;
      if (!multiplo) itens.forEach((x) => x.b.setAttribute(estado, "false"));
      b.setAttribute(estado, String(ligar));
      if (aoMudar) aoMudar(marcados());
    };
    // Rádio pelo teclado: as setas passam de um cartão para o outro e já marcam.
    if (!multiplo)
      b.onkeydown = (e) => {
        const passo = ["ArrowRight", "ArrowDown"].includes(e.key)
          ? 1
          : ["ArrowLeft", "ArrowUp"].includes(e.key)
            ? -1
            : 0;
        if (!passo) return;
        e.preventDefault();
        const alvo = itens[(itens.findIndex((x) => x.b === b) + passo + itens.length) % itens.length]!.b;
        alvo.focus();
        alvo.click();
      };
    grupo.append(b);
    return { id: o.id, b };
  });
  const marcados = () => itens.filter((x) => x.b.getAttribute(estado) === "true").map((x) => x.id);
  /** Marca por código (só escolha única), sem disparar aoMudar: serve para a tela desfazer ou refletir uma troca. */
  const definir = (id: string) => itens.forEach((x) => x.b.setAttribute(estado, String(x.id === id)));
  return Object.assign(grupo, { marcados, definir });
}
