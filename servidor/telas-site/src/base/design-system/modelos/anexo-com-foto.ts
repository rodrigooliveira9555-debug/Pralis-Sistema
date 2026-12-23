import { U, el, type LinhaComChave, type PadraoDoFormulario } from "../site.ts";
import { T } from "./pecas.ts";

/** Linha de campo de um anexo; guarda o check de conferência (nasce uma vez por linha). */
export type LinhaConferivel = HTMLElement & { _conferir?: HTMLButtonElement };
export type AnexoComFoto = {
  no: HTMLElement;
  previa: HTMLElement;
  aberto: boolean;
  arquivo: { url: string; nome: string } | null;
  campos: () => LinhaConferivel[];
  conferidos: Set<HTMLElement>;
  chave: LinhaComChave;
};

/** A linha "Anexar …" com a câmera, a seta de expandir e a chave C/conf · S/conf. aoTirar: depois de uma foto; pintar e pintarChecks: redesenham o bloco. */
export function anexoComFoto(
  P: PadraoDoFormulario,
  rotulo: string,
  { aoTirar, pintar, pintarChecks }: { aoTirar: () => void; pintar: () => void; pintarChecks: () => void },
): AnexoComFoto {
  const entradaFoto = el("input");
  entradaFoto.type = "file";
  entradaFoto.accept = "image/*";
  entradaFoto.setAttribute("capture", "environment");
  entradaFoto.hidden = true;
  const l = P.linhaDeAcao(rotulo, T()!.pecas.ICONE.foto, rotulo + ": tirar foto", () => entradaFoto.click());
  // O expandir no desenho do "Selecione ⌄" das escolhas (Rodrigo, 15/12/2026): o texto e a setinha, sem o redondo.
  const seta = el("button", "lancamento-anexo-seta");
  seta.type = "button";
  const setaTexto = el("span", null, "Expandir");
  seta.append(setaTexto);
  seta.insertAdjacentHTML("beforeend", U.svg('<path d="m6 9 6 6 6-6"/>'));
  l.botao.before(seta);
  l.no.append(entradaFoto);
  const previa = el("div", "lancamento-anexo-previa");
  // Conferência (Rodrigo, 16/12/2026): a chave C/conf · S/conf (como C/lacre · S/lacre) marca ou desmarca o check de todos os campos de baixo;
  // cada campo tem o seu check redondo de 24, e com todos marcados a chave fica em C/conf sozinha.
  const conf: LinhaComChave = U.quadroSituacao(rotulo.replace("\u200B", "") + ": conferência", false, {
    textos: ["C/conf", "S/conf"],
    aoMudar: (v) => {
      peca.conferidos.clear();
      if (v) peca.campos().forEach((c) => peca.conferidos.add(c));
      pintarChecks();
    },
  });
  const peca: AnexoComFoto = {
    no: l.no,
    previa,
    aberto: false,
    arquivo: null,
    campos: () => [],
    conferidos: new Set(),
    chave: conf,
  };
  // A chave não se liga à mão (Rodrigo, 16/12/2026): ela só vira C/conf quando todos os campos de baixo estão conferidos; até lá fica pendente.
  const botaoConf = conf.querySelector<HTMLButtonElement>("[role=switch]")!;
  botaoConf.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    U.avisar("Confira os campos um por um: a chave fica em C/conf quando todos estiverem conferidos.");
  };
  botaoConf.setAttribute("aria-readonly", "true");
  const chaveConf = conf.querySelector(".account-status-row")!;
  chaveConf.classList.add("lancamento-conf");
  l.botao.after(chaveConf); // ordem (Rodrigo, 16/12/2026, opção 2): Expandir, a foto, a chave
  const desenhar = () => {
    seta.classList.toggle("aberto", peca.aberto);
    seta.setAttribute("aria-expanded", String(peca.aberto));
    seta.title = peca.aberto ? "Recolher" : "Expandir";
    setaTexto.textContent = seta.title;
    seta.setAttribute("aria-label", rotulo + ": " + seta.title.toLowerCase());
    previa.replaceChildren();
    if (peca.arquivo) {
      const img = el("img");
      img.src = peca.arquivo.url;
      img.alt = "";
      previa.append(img, el("span", "lancamento-anexo-nome", peca.arquivo.nome));
    }
  };
  seta.onclick = (e) => {
    e.stopPropagation();
    peca.aberto = !peca.aberto;
    desenhar();
    pintar();
  };
  entradaFoto.onchange = () => {
    const f = entradaFoto.files?.[0];
    if (!f) return;
    if (peca.arquivo) URL.revokeObjectURL(peca.arquivo.url);
    peca.arquivo = { url: URL.createObjectURL(f), nome: f.name || "foto" };
    peca.aberto = true;
    entradaFoto.value = "";
    desenhar();
    aoTirar();
    pintar();
  };
  desenhar();
  return peca;
}
