// O Identificador (Rodrigo, 20/12 e 24/12/2026): a peça única. Era dist/compras/identificador.js; migração para TypeScript, 25/12/2026, mesmo
// desenho e mesmo comportamento. Nasceu no Modelo de Lançamento (Design System) e é a mesma nos cadastros dos Grupos (Tipos de Venda,
// Bandeiras, Operadoras, Computadores e os grupos e subgrupos de todas as origens), na Área / Setor e nos Tipos de Uniforme: a linha com o
// selo, o nome e o Configurar; aberto, o Tipo (Ícone ou 3 caracteres), a Cor (só onde comCor), o Ícone (o escolhido, a faixa dos mais
// usados) e o Personalizar ícone (a folha com Ícones mais usados, Ícones diversos e Ícones novos, a busca na internet). Usa as peças do
// site (window.CicluzComprasUI) e o padrão do formulário (padrao.ts); index.ts a pendura em CicluzComprasUI.identificador.
import { padrao as P } from "./padrao.ts";

/** As peças de tela do site (base/ui), lidas na hora do uso. */
type UIdoSite = typeof import("../../ui/index.ts").UI;
type Icone = { id: string | number; label: string; path?: string; html?: string };
type IconeDaTela = Icone & { id: string; original: string | number };
type ValorDoIdentificador = { modo: string; icone: string | number; letras: string; cor: string };
type Site = {
  CicluzComprasUI: UIdoSite;
  CicluzBakeryIcons?: Icone[];
  CicluzIdentity?: { compact(texto: string): string };
  CicluzIconLibrary?: {
    uso?(b: HTMLElement): [number, number];
    buscar?(q: string): Promise<{ label: string; path: string }[]>;
    adicionar?(path: string, label?: string): { id: string | number; label: string; path: string } | null;
  };
};
const site = () => window as unknown as Site;
// Os ícones do menu: "const" do script do dist/index.html (nome global, fora do window).
declare const icons: { settings?: string } | undefined;

export type OpcoesDoIdentificador = {
  icones?: Icone[];
  valor?: Partial<ValorDoIdentificador>;
  /** a linha Cor e o Personalizar cor (padrão: sim) */
  comCor?: boolean;
  /** o Tipo, Ícone ou 3 caracteres (padrão: sim); não, onde o cadastro não tem as 3 letras (só o ícone) */
  comTipo?: boolean;
  /** o nome se digita na primeira linha (padrão: sim); sem ele a linha só mostra o nome (definirNome) */
  nomeNaLinha?: boolean;
  rotuloNome?: string;
  /** a regra das 3 letras */
  compactar?: (texto: string) => string;
  /** o "Adicionar" dos Ícones novos grava na biblioteca do sistema (CicluzIconLibrary.adicionar) */
  gravar?: boolean;
  aberto?: boolean;
  /** o nó onde desenhar (o React dos Grupos) */
  caixa?: HTMLElement;
  aoMudar?: (valor: ValorDoIdentificador) => void;
  repintar?: () => void;
};
export type PecaDoIdentificador = HTMLElement & {
  ler(): ValorDoIdentificador;
  definirNome(texto: string, mostrado?: string): void;
  validar(): boolean;
};

const desenhoDoIcone = (ic: Icone) => (ic.html ? ic.html : '<svg viewBox="0 0 24 24">' + (ic.path || "") + "</svg>");

/* Identificador: ícone e cor (Rodrigo, 20/12/2026). No quadro, a linha com o selo já como foi configurado (ícone ou letras, na cor), o nome e, na ponta, o
   botão "Configurar" (a pílula do "+ Adicionar", com a engrenagem). O Configurar EXPANDE ali mesmo, dentro do quadro (Rodrigo, 20/12/2026; supera a folha
   do mesmo dia): o Tipo (Ícone ou 3 caracteres, a primeira escolha, que decide o resto), a Cor (o código e a grade do sistema na própria tela, com o + para
   Hexadecimal e RGB) e, por último, os ícones (os seis primeiros e "Mais ícones") ou o campo das letras. Cada escolha muda o selo na hora; tocar de novo
   no Configurar recolhe. No modelo nada é gravado. */
export function identificador(opcoes: OpcoesDoIdentificador = {}): PecaDoIdentificador {
  const U = site().CicluzComprasUI;
  const { el } = U;
  const DESENHO_CONFIGURAR = (typeof icons !== "undefined" && icons.settings) || '<circle cx="12" cy="12" r="3"/>'; // a engrenagem do sistema (icons.settings)
  const repintar = opcoes.repintar;
  const comCor = opcoes.comCor !== false;
  const comTipo = opcoes.comTipo !== false;
  const nomeNaLinha = opcoes.nomeNaLinha !== false;
  const rotuloNome = opcoes.rotuloNome || "Nome do item";
  const chaveDe = (v: unknown) => String(v); // os ids podem ser números (Grupos) ou textos: a tela compara pelo texto e devolve o original
  const icones: IconeDaTela[] = (opcoes.icones || site().CicluzBakeryIcons || []).map((ic) => ({
    ...ic,
    original: ic.id,
    id: chaveDe(ic.id),
  }));
  const v0 = opcoes.valor || {};
  const id = {
    modo: v0.modo === "text" ? "text" : "icon",
    cor: v0.cor || "#7c3aed",
    icone:
      v0.icone !== undefined && v0.icone !== null && v0.icone !== ""
        ? chaveDe(v0.icone)
        : icones.length
          ? icones[0]!.id
          : "",
    letras: v0.letras || "",
  };
  let aberto = !!opcoes.aberto;
  let nomeMostrado = ""; // o nome como a tela o escreve (ex.: com o prefixo do grupo pai)
  const alternar = () => {
    aberto = !aberto;
    pintar();
  };
  const linha = P.linhaAdicionar(rotuloNome, "Configurar", alternar, () => {});
  linha.classList.add("account-previa");
  const seta = linha.querySelector<HTMLButtonElement>(".lancamento-anexo-seta")!;
  seta.hidden = false;
  seta.onclick = (e) => {
    e.stopPropagation();
    alternar();
  };
  linha._aoTocar = alternar; // Expandir / Recolher, como nas listas: a setinha, o nome e o Configurar abrem e recolhem
  // O nome é um campo de digitar no lugar do rótulo, no padrão dos campos (Rodrigo, 20/12/2026): vazio, só "Nome do
  // item"; com o cursor ou preenchido, o nome sobe pequeno (10) e o que se digita fica embaixo (14), alinhado à esquerda. Tocar nele não abre o Configurar.
  const nome = el("input", "identificador-nome");
  nome.type = "text";
  nome.autocomplete = "off";
  nome.dataset["textoLivre"] = "1";
  nome.placeholder = rotuloNome;
  nome.setAttribute("aria-label", rotuloNome);
  const nomeLegenda = el("span", "identificador-nome-legenda", rotuloNome);
  nomeLegenda.setAttribute("aria-hidden", "true");
  (["click", "pointerdown"] as const).forEach((ev) => nome.addEventListener(ev, (e) => e.stopPropagation()));
  // Sem nomeNaLinha o nome vem de outro campo (ex.: "Nome do grupo" em Dados do grupo): a linha só o mostra.
  if (nomeNaLinha) {
    const r = linha.querySelector(":scope > .compras-rotulo")!;
    r.classList.add("identificador-nome-caixa");
    r.replaceChildren(nomeLegenda, nome);
    const marcar = () => r.classList.toggle("tem-valor", nome.value.trim() !== "");
    nome.addEventListener("input", marcar);
    marcar();
  }
  linha.botao.setAttribute("aria-label", "Configurar o identificador");
  linha.botao.querySelector("svg")!.innerHTML = DESENHO_CONFIGURAR;
  const selo = el("span", "location-icon location-initials compras-campo-icone account-previa-icone");
  selo.setAttribute("aria-hidden", "true");
  linha.querySelectorAll(":scope > .compras-campo-icone").forEach((x) => x.remove());
  linha.prepend(selo);
  const tipo = P.barra(
    "Tipo",
    [
      ["icon", "Ícone"],
      ["text", "3 caracteres"],
    ],
    id.modo,
    (v) => {
      if (!v) {
        tipo.value = id.modo;
        return;
      }
      id.modo = v;
      U.avisoNoCampo(tipo.no, "");
      pintar();
    },
    undefined,
    true,
  );
  // O Tipo no modelo da Data (Rodrigo, 20/12/2026): o nome em cima com o valor no lugar do DD/MM/AA e a pílula embaixo; o ícone é a etiqueta (a dos Tipos de Venda).
  tipo.no.classList.add("data-com-pilula");
  {
    const ic = el("span", "compras-campo-icone");
    ic.setAttribute("aria-hidden", "true");
    ic.innerHTML = U.svg(U.iconeDoCampo("Tipo de venda"));
    tipo.no.querySelectorAll(":scope > .compras-campo-icone").forEach((x) => x.remove());
    tipo.no.prepend(ic);
  } // o Tipo sempre tem um escolhido
  const cor = comCor ? U.campoCor({ valor: id.cor, rotulo: "Cor", comCodigo: true, naTela: true }) : null;
  if (cor)
    cor.botao.addEventListener("change", () => {
      id.cor = cor.botao.value;
      pintar();
    });
  const linhaCor = cor ? P.linha("Cor", cor.caixa, ...(cor.faixa ? [cor.faixa] : [])) : null; // o nome e o código em cima, a faixa das mais usadas embaixo
  if (linhaCor) linhaCor.classList.add("compras-campo-barra");
  // Personalizar (Rodrigo, 20/12/2026; supera o quadro aberto na tela): uma linha de campo com o Configurar, que abre a folha "Personalizar cor" (a grade, a mistura,
  // a matiz, o Hex e o RGB), como a da data e a da hora; a bolinha de cima também abre. Sem o + na faixa.
  const personalizar = (rotulo: string, aoTocar: () => void) => {
    const l = P.linhaAdicionar(rotulo, "Configurar", aoTocar, () => {});
    l.querySelectorAll(".lancamento-anexo-seta").forEach((x) => x.remove()); // o nome inteiro na linha: Personalizar cor, Personalizar ícone (Rodrigo, 20/12/2026)
    l.botao.setAttribute("aria-label", rotulo);
    l.botao.querySelector("svg")!.innerHTML = DESENHO_CONFIGURAR;
    const ic = l.querySelector(".compras-campo-icone");
    if (ic)
      ic.innerHTML = U.svg(
        '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
      ); // os controles de ajuste
    return l;
  };
  let abrirCor: ((sim: boolean) => void) | null = null;
  const linhaPers = cor ? personalizar("Personalizar cor", () => abrirCor?.(true)) : null;
  if (cor && linhaPers) {
    linhaPers.append(cor.painel);
    abrirCor = cor.ligarPersonalizar!(linhaPers.botao);
  }
  // Os 3 caracteres na própria linha do Tipo, como a data (Rodrigo, 20/12/2026; supera o selo editável do mesmo dia): escolhendo "3 caracteres" na pílula, a
  // linha de cima mostra as letras para digitar à mão (no lugar do DD/MM/AA da data); o selo da primeira linha só mostra o resultado.
  const letras = el("input", "identificador-letras");
  letras.type = "text";
  letras.autocomplete = "off";
  letras.placeholder = "ABC";
  letras.setAttribute("aria-label", "Caracteres do identificador (até 3)");
  letras.dataset["textoLivre"] = "1";
  tipo.no.querySelector(":scope > .compras-rotulo")!.after(letras);
  // Os 3 caracteres vêm sugeridos pelo nome da primeira linha (Rodrigo, 20/12/2026), na regra da sigla do sistema (CicluzIdentity.compact, a mesma da Área e
  // Setor e do Organograma: as 3 primeiras letras do nome, sem espaços). Seguem o nome enquanto ninguém digita nos Caracteres; apagar volta à sugestão.
  const sugestao = () => {
    const v = nome.value.replace(/\s+/g, "");
    if (opcoes.compactar) return opcoes.compactar(nome.value);
    const identidade = site().CicluzIdentity;
    return (identidade ? identidade.compact(v) : Array.from(v).slice(0, 3).join("")).toLocaleUpperCase("pt-BR");
  };
  let letrasDigitadas = !!v0.letras; // letras já gravadas não seguem o nome
  const seguirNome = () => {
    if (letrasDigitadas) return;
    letras.value = sugestao();
    id.letras = letras.value;
  };
  letras.addEventListener("input", () => {
    // até 3: o que passar é cortado e a própria linha avisa (Rodrigo, 20/12/2026)
    const partes = Array.from(letras.value.toLocaleUpperCase("pt-BR"));
    const passou = partes.length > 3;
    letras.value = partes.slice(0, 3).join("");
    U.avisoNoCampo(tipo.no, passou ? "Máximo de 3 caracteres." : "");
    letrasDigitadas = letras.value.trim() !== "";
    if (!letrasDigitadas) seguirNome();
    else id.letras = letras.value.trim();
    pintar();
  });
  nome.addEventListener("input", () => {
    seguirNome();
    pintar();
  });
  // Ícone (Rodrigo, 20/12/2026), igual à Cor: na linha, o nome e o escolhido em 36; embaixo, a faixa quadrada de 24 que rola com os mais usados (a contagem
  // do sistema, CicluzIconLibrary.uso) e o "+" na ponta. O + abre todos os ícones (com a lupa que o sistema põe em toda grade) e o "Buscar na internet"
  // (a Biblioteca de ícones do sistema).
  const botaoIcone = (ic: IconeDaTela | (Icone & { id: string })) => {
    const b = el("button", "account-icon-dot");
    b.type = "button";
    b.innerHTML = desenhoDoIcone(ic);
    b.title = ic.label;
    b.setAttribute("aria-label", ic.label);
    b.dataset["id"] = ic.id;
    b.onclick = () => {
      id.icone = ic.id;
      pintar();
    };
    return b;
  };
  const nomeIcone = el("span");
  const iconeTopo = el("span", "identificador-icone-escolhido");
  iconeTopo.setAttribute("aria-hidden", "true");
  const escolhidoIcone = el("span", "lancamento-linha-valor identificador-escolhido");
  escolhidoIcone.append(nomeIcone, iconeTopo);
  const faixaIcone = el("div", "compras-faixa-rolagem faixa-quadrada identificador-faixa-icones");
  faixaIcone.setAttribute("aria-label", "Ícones mais usados");
  const setasIcone = U.faixaComSetas(faixaIcone);
  const todos = el("div", "account-icon-options");
  todos.dataset["searchReady"] = "1"; // a grade de todos, sem a lupa que o sistema põe nas grades (Rodrigo, 20/12/2026: a busca é a da internet, embaixo)
  icones.forEach((ic) => todos.append(botaoIcone(ic)));
  // Ícones mais usados na folha, como as cores (Rodrigo, 20/12/2026): numa linha que rola, com a setinha no fim; a setinha faz sair a lixeira de 36, a lixeira
  // põe o ✕ em cada um (tocar tira) e vira ✓. No modelo, os tirados ficam só na memória (nada é gravado).
  const usadosIcone = el("div", "compras-cor-usadas-grade identificador-usados");
  const setasUsadosIcone = U.faixaComSetas(usadosIcone); // as setinhas nas pontas, como a faixa da tela (Rodrigo, 21/12/2026)
  const ocultosIcone = new Set<string>();
  let gavetaAberta = false;
  let excluindo = false;
  const setaUsados = el("button", "compras-cor-usadas-seta");
  setaUsados.type = "button";
  setaUsados.innerHTML = U.svg('<path d="m15 6-6 6 6 6"/>');
  const lixeira = el("button", "compras-cor-acao compras-cor-editar");
  lixeira.type = "button";
  lixeira.innerHTML = U.svg("");
  const gavetaUsados = el("div", "compras-cor-usadas-gaveta");
  gavetaUsados.append(lixeira);
  const linhaUsados = el("div", "compras-cor-usadas-linha");
  linhaUsados.append(usadosIcone, gavetaUsados, setaUsados);
  const restaurarIcones = el("button", "compras-cor-restaurar");
  restaurarIcones.type = "button";
  restaurarIcones.append(el("span", null, "Restaurar os ícones de fábrica"));
  restaurarIcones.insertAdjacentHTML("beforeend", U.svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'));
  setaUsados.onclick = () => {
    gavetaAberta = !gavetaAberta;
    if (!gavetaAberta) excluindo = false;
    pintarFaixaIcone();
    pintar();
  };
  lixeira.onclick = () => {
    excluindo = !excluindo;
    pintarFaixaIcone();
    pintar();
  };
  restaurarIcones.onclick = () => {
    ocultosIcone.clear();
    pintarFaixaIcone();
    pintar();
  };
  // Três blocos (Rodrigo, 20/12/2026), como a folha de cor: Ícones mais usados, Ícones diversos (a biblioteca) e Ícones novos (a busca na internet; o nome, Rodrigo 21/12/2026).
  const blocoIcone = (nomeBloco: string, ...filhos: HTMLElement[]) => {
    const b = el("div", "identificador-bloco");
    b.append(el("p", "identificador-novos-titulo", nomeBloco), ...filhos);
    return b;
  };
  const blocoUsadosIcone = blocoIcone("Ícones mais usados", linhaUsados, restaurarIcones);
  blocoUsadosIcone.classList.add("compras-cor-usadas");
  const blocoDiversos = blocoIcone("Ícones diversos", todos);
  const pintarFaixaIcone = () => {
    const biblioteca = site().CicluzIconLibrary;
    const uso = (b: HTMLElement): [number, number] => (biblioteca && biblioteca.uso ? biblioteca.uso(b) : [0, 0]);
    const botoes = icones.map(botaoIcone);
    const ordem = botoes
      .map((b, k) => [b, uso(b), k] as const)
      .sort((x, y) => y[1][0] - x[1][0] || y[1][1] - x[1][1] || x[2] - y[2]); // mais vezes, depois o mais recente, depois a ordem da lista
    const mais = ordem.filter(([b]) => !ocultosIcone.has(b.dataset["id"]!)).slice(0, 12);
    setasIcone.repor(mais.map(([b]) => b));
    setasUsadosIcone.repor(
      mais.map(([b]) => {
        const ic = icones.find((x) => x.id === b.dataset["id"])!;
        const n = botaoIcone(ic); // os mesmos da faixa, no alto da folha
        if (excluindo) {
          n.setAttribute("aria-label", "Tirar " + ic.label + " dos mais usados");
          n.onclick = () => {
            ocultosIcone.add(ic.id);
            pintarFaixaIcone();
            pintar();
          };
        }
        return n;
      }),
    );
    blocoUsadosIcone.classList.toggle("editando", excluindo);
    linhaUsados.classList.toggle("aberta", gavetaAberta);
    gavetaUsados.inert = !gavetaAberta;
    setaUsados.setAttribute("aria-expanded", String(gavetaAberta));
    setaUsados.setAttribute("aria-label", gavetaAberta ? "Recolher a lixeira" : "Mostrar a lixeira dos mais usados");
    setaUsados.title = setaUsados.getAttribute("aria-label")!;
    lixeira.setAttribute(
      "aria-label",
      excluindo ? "Pronto: fechar a exclusão" : "Excluir: tirar ícones dos mais usados",
    );
    lixeira.title = excluindo ? "Pronto" : "Excluir";
    lixeira.setAttribute("aria-pressed", String(excluindo));
    lixeira.querySelector("svg")!.innerHTML = excluindo
      ? '<path d="m5 12 4 4L19 6"/>'
      : '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>';
    restaurarIcones.hidden = !(excluindo && ocultosIcone.size);
  };
  // Buscar na internet, opção C (Rodrigo, 20/12/2026; supera a busca na tarja): o terceiro bloco, "Ícones novos", com o título no padrão do
  // "Mais usadas", a pílula de busca e o Buscar (botão do padrão, com o globo) de 36; os achados aparecem embaixo. Tocar marca; o Adicionar leva os
  // marcados para a biblioteca (no modelo, só na memória).
  const blocoNet = el("div", "identificador-net");
  blocoNet.hidden = true;
  const buscaNet = el("input", "identificador-net-busca");
  buscaNet.type = "text";
  buscaNet.placeholder = "Ex.: pão, forno, bolo";
  buscaNet.autocomplete = "off";
  buscaNet.enterKeyHint = "search";
  buscaNet.setAttribute("aria-label", "Buscar ícones na internet");
  buscaNet.dataset["textoLivre"] = "1";
  const caixaNet = el("div", "identificador-net-caixa");
  caixaNet.insertAdjacentHTML("beforeend", U.svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>'));
  caixaNet.append(buscaNet);
  let esperaNet: ReturnType<typeof setTimeout> | undefined;
  const buscarNetBotao = P.linhaAdicionar(
    "Buscar",
    "Buscar",
    () => {
      clearTimeout(esperaNet);
      void buscarNet();
    },
    () => {},
  ).botao;
  buscarNetBotao.setAttribute("aria-label", "Buscar ícones na internet");
  buscarNetBotao.querySelector("svg")!.innerHTML =
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'; // o globo: a busca é na internet
  const linhaBuscaNet = el("div", "identificador-net-linha");
  linhaBuscaNet.append(caixaNet, buscarNetBotao); // a pílula na linha toda; o Buscar embaixo, à direita, do tamanho do Configurar (Rodrigo, 20/12/2026)
  const blocoNovos = el("div", "identificador-novos");
  blocoNovos.append(el("p", "identificador-novos-titulo", "Ícones novos"), linhaBuscaNet, blocoNet);
  const avisoNet = el("p", "identificador-net-aviso", "Digite o que procura.");
  avisoNet.setAttribute("role", "status");
  const gradeNet = el("div", "identificador-net-grade");
  // Achados marcáveis (Rodrigo, 20/12/2026): toca-se em cada um para marcar; o "Adicionar" ao lado da contagem, na mesma altura, leva os marcados para a biblioteca
  // (aqui, no modelo, para a grade dos Outros ícones, só na memória).
  const marcadosNet = new Set<string>();
  let achadosNet: (Icone & { id: string })[] = [];
  // Acrescentar na biblioteca (Rodrigo, 20/12/2026): o Adicionar (o mesmo botão comprido das linhas) ao lado da contagem, na mesma altura.
  const addNet = P.linhaAdicionar(
    "Acrescentar na biblioteca",
    "Adicionar",
    () => {},
    () => {},
  ).botao;
  const rodapeNet = el("div", "identificador-net-rodape");
  rodapeNet.append(avisoNet, addNet);
  const pintarNet = () => {
    gradeNet
      .querySelectorAll<HTMLElement>(".account-icon-dot")
      .forEach((b) => b.setAttribute("aria-pressed", String(marcadosNet.has(b.dataset["id"]!))));
    addNet.disabled = !marcadosNet.size;
    addNet.setAttribute(
      "aria-label",
      marcadosNet.size ? "Adicionar " + marcadosNet.size + " à biblioteca" : "Adicionar à biblioteca: marque os ícones",
    );
    if (achadosNet.length)
      avisoNet.textContent = marcadosNet.size
        ? marcadosNet.size + (marcadosNet.size === 1 ? " marcado" : " marcados") + " de " + achadosNet.length + "."
        : achadosNet.length + " encontrados. Marque os que quer.";
  };
  const daNet: IconeDaTela[] = []; // os achados escolhidos (só na memória)
  addNet.onclick = () => {
    const novos = achadosNet.filter((ic) => marcadosNet.has(ic.id));
    if (!novos.length) return;
    // No cadastro (gravar), cada achado entra na biblioteca do sistema (para todos os seletores); no modelo, só na memória.
    const biblioteca = site().CicluzIconLibrary;
    const lib = opcoes.gravar && biblioteca && biblioteca.adicionar ? biblioteca.adicionar.bind(biblioteca) : null;
    novos.forEach((ic) => {
      const salvo = lib ? lib(ic.path || "", ic.label) : null;
      const item: IconeDaTela = salvo
        ? { id: chaveDe(salvo.id), original: salvo.id, label: salvo.label, path: salvo.path }
        : { ...ic, original: ic.id };
      daNet.push(item);
      todos.append(botaoIcone(item));
    });
    achadosNet = achadosNet.filter((ic) => !marcadosNet.has(ic.id));
    gradeNet.querySelectorAll<HTMLElement>(".account-icon-dot").forEach((b) => {
      if (marcadosNet.has(b.dataset["id"]!)) b.remove();
    });
    marcadosNet.clear();
    pintarNet();
    avisoNet.textContent = novos.length + (novos.length === 1 ? " adicionado" : " adicionados") + " à biblioteca.";
    pintar();
  };
  blocoNet.append(gradeNet, rodapeNet);
  let vezNet = 0; // a busca da vez
  async function buscarNet() {
    const q = buscaNet.value.trim();
    const vez = ++vezNet;
    gradeNet.replaceChildren();
    achadosNet = [];
    marcadosNet.clear();
    blocoNet.hidden = !q;
    pintarNet();
    pintar();
    if (!q) {
      avisoNet.textContent = "Digite o que procura.";
      return;
    }
    const biblioteca = site().CicluzIconLibrary;
    if (!(biblioteca && biblioteca.buscar)) {
      avisoNet.textContent = "A busca na internet não está disponível.";
      return;
    }
    avisoNet.textContent = "Buscando…";
    try {
      const achados = await biblioteca.buscar(q);
      if (vez !== vezNet) return;
      if (!achados.length) {
        avisoNet.textContent = "Nada encontrado para “" + q + "”. Tente outra palavra.";
        return;
      }
      achadosNet = achados.map((a, k) => ({
        id: "net-" + vez + "-" + k,
        label: a.label.split(" · ")[0]!,
        path: a.path,
      })); /* o nome sem a coleção */
      gradeNet.append(
        ...achadosNet.map((ic) => {
          const b = botaoIcone(ic);
          b.onclick = () => {
            if (marcadosNet.has(ic.id)) marcadosNet.delete(ic.id);
            else marcadosNet.add(ic.id);
            pintarNet();
          };
          return b;
        }),
      );
      pintarNet();
      pintar();
    } catch {
      if (vez === vezNet) avisoNet.textContent = "Sem conexão com a internet. Tente de novo.";
    }
  }
  buscaNet.addEventListener("input", () => {
    clearTimeout(esperaNet);
    esperaNet = setTimeout(() => void buscarNet(), 500);
  });
  buscaNet.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      clearTimeout(esperaNet);
      void buscarNet();
    }
  });
  pintarNet();
  // Personalizar ícone (Rodrigo, 20/12/2026): a folha com todos os ícones e o Buscar na internet; tocar escolhe na hora, o ✓ fecha e o ✕ volta o que estava.
  const corpoIcone = el(
    "div",
    "identificador-folha-corpo",
  ); /* sem moldura (Rodrigo, 20/12/2026): os ícones a 12 da borda roxa */
  const peIcone = el("div", "compras-data-pe");
  const painelIcone = el("div", "compras-escolha-painel identificador-folha-icone");
  painelIcone.append(corpoIcone, peIcone);
  let abrirIcone: ((sim: boolean) => void) | null = null;
  const linhaPersIcone = personalizar("Personalizar ícone", () => abrirIcone?.(true));
  linhaPersIcone.append(painelIcone);
  let iconeAntes = "";
  let iconeOk = false;
  abrirIcone = U.flutuante(linhaPersIcone.botao, painelIcone, {
    rodape: peIcone,
    titulo: "Personalizar ícone",
    aoAbrir: () => {
      iconeAntes = id.icone;
      iconeOk = false;
    },
    aoConfirmar: () => {
      iconeOk = true;
    },
    aoFechar: () => {
      if (!iconeOk && id.icone !== iconeAntes) {
        id.icone = iconeAntes;
        pintar();
      }
    },
  });
  const linhaIcone = P.linha("Ícone", escolhidoIcone, faixaIcone);
  linhaIcone.classList.add("compras-campo-barra");
  pintarFaixaIcone();
  // Cor e Ícone em cartões próprios, colados embaixo do Identificador (Rodrigo, 20/12/2026), como os do Anexar documentos: cada um com a sua borda.
  const quadro = P.quadro("Identificador");
  const cartao = () => el("fieldset", "compras-fieldset compras-largo lancamento-bloco-colado");
  const quadroCor = cartao();
  const quadroIcone = cartao();
  const blocos = (opcoes.caixa || el("div")) as PecaDoIdentificador; // caixa: o nó que a tela já tem (o React dos Grupos)
  blocos.classList.add("lancamento-blocos-colados");
  blocos.replaceChildren(quadro);
  const iguais = (pai: Element, filhos: Element[]) =>
    filhos.length === pai.children.length && filhos.every((x, k) => pai.children[k] === x);
  // Só troca o que mudou: o que já está no lugar fica (o campo de busca não perde o cursor, não se tira o foco de quem digita).
  const repor = (q: HTMLElement, ...l: HTMLElement[]) => {
    const leg = q.querySelector(":scope > legend");
    const filhos = [...(leg ? [leg] : []), ...l];
    if (iguais(q, filhos)) return;
    const atuais = [...q.children];
    const n = Math.min(atuais.length, filhos.length);
    const comeco = atuais.slice(0, n).every((x, k) => x === filhos[k]);
    if (comeco) {
      atuais.slice(n).forEach((x) => x.remove());
      q.append(...filhos.slice(n));
    } else q.replaceChildren(...filhos);
    U.iconarLinhas(q);
  };
  const iconeAtual = () => icones.find((x) => x.id === id.icone) || daNet.find((x) => x.id === id.icone);
  function pintar() {
    const texto = id.modo === "text";
    const icone = iconeAtual();
    const logo = !texto && !!icone && /<img/i.test(icone.html || ""); // a logomarca (Operadoras, Bandeiras) fica no fundo branco, como no resto do sistema
    // O desenho e as letras VAZADOS, como nas listas: branco no dia, o fundo da tela na noite (Rodrigo, 24/12/2026: não mais preto nas cores claras).
    // As variáveis: a regra dos selos (unified-layout.css) pinta por --icon-accent.
    const fundo = logo ? "#fff" : id.cor;
    const tinta = logo ? id.cor : "var(--texto-vazado, #fff)";
    selo.style.background = fundo;
    selo.style.color = tinta;
    selo.style.setProperty("--icon-accent", fundo);
    selo.style.setProperty("--icon-ink", tinta);
    selo.classList.toggle("identificador-selo-logo", logo);
    if (texto) selo.textContent = id.letras || "—";
    else selo.innerHTML = icone ? desenhoDoIcone(icone) : "";
    if (!nomeNaLinha) {
      const r = linha.querySelector(":scope > .compras-rotulo");
      if (r) r.textContent = nomeMostrado || nome.value.trim() || rotuloNome;
    }
    letras.hidden = !texto;
    if (document.activeElement !== letras) letras.value = id.letras;
    tipo.no.classList.toggle("tem-letras", texto && letras.value.trim() !== ""); // com letras, o Tipo sobe e elas ficam embaixo
    [faixaIcone, usadosIcone, todos].forEach((g) =>
      g
        .querySelectorAll<HTMLElement>(".account-icon-dot")
        .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset["id"] === id.icone))),
    );
    nomeIcone.textContent = icone ? icone.label : "";
    iconeTopo.innerHTML = icone ? desenhoDoIcone(icone) : "";
    linha.botao.setAttribute("aria-expanded", String(aberto));
    seta.setAttribute("aria-expanded", String(aberto));
    seta.classList.toggle("aberto", aberto);
    seta.querySelector("span")!.textContent = aberto ? "Recolher" : "Expandir";
    repor(quadro, linha, ...(aberto && comTipo ? [tipo.no] : []));
    if (aberto) {
      if (!texto) repor(quadroIcone, linhaIcone, linhaPersIcone);
      if (linhaCor && linhaPers) repor(quadroCor, linhaCor, linhaPers);
    }
    repor(corpoIcone, blocoUsadosIcone, blocoDiversos, blocoNovos);
    addNet.hidden = !achadosNet.length;
    const cartoes = [
      quadro,
      ...(aberto ? [...(texto ? [] : [quadroIcone]), ...(cor ? [quadroCor] : [])] : []),
    ]; /* o Ícone antes da Cor (Rodrigo, 20/12/2026) */
    if (!iguais(blocos, cartoes)) blocos.replaceChildren(...cartoes);
    linha.querySelectorAll(":scope > .compras-campo-icone:not(.account-previa-icone)").forEach((x) => x.remove()); // o selo no lugar do ícone da linha
    if (repintar) repintar();
    if (opcoes.aoMudar) opcoes.aoMudar(ler());
  }
  const ler = (): ValorDoIdentificador => {
    const ic = iconeAtual();
    return { modo: id.modo, icone: ic ? ic.original : id.icone, letras: id.letras, cor: id.cor };
  };
  blocos.ler = ler;
  blocos.definirNome = (texto, mostrado) => {
    nome.value = texto || "";
    nomeMostrado = (texto && mostrado) || "";
    seguirNome();
    pintar();
  };
  // Os 3 caracteres são obrigatórios no modo letras: abre o Identificador, avisa na própria linha e põe o cursor nelas.
  blocos.validar = () => {
    if (id.modo !== "text" || id.letras.trim()) return true;
    aberto = true;
    pintar();
    U.avisoNoCampo(tipo.no, "Digite até 3 caracteres.");
    letras.focus();
    return false;
  };
  pintar();
  return blocos;
}
