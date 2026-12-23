// Janela de escolha em árvore. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type Cores, dobrar, el, svg } from "./basico.ts";
import { entrada } from "./campos.ts";
import { dialogo } from "./dialogo.ts";

declare const formatSystemName: undefined | ((nome: string) => string);
export type NoDaArvore = {
  id: string;
  nome: string;
  ativo?: boolean;
  conta?: string | number | null;
  folha?: boolean;
  selecionavel?: boolean;
  sigla?: string;
  cor?: string;
  semEstado?: boolean;
  filhos?: NoDaArvore[];
};
/* =============== Janela de escolha em árvore (peça única) =============== */
/**
 * Janela de escolha em árvore, no mesmo desenho da lista de origem (19/11/2026, Rodrigo): cada linha tem a seta de abrir, a caixa de
 * marcar (quadrada, de cantos arredondados), o ícone com a sigla da origem (DES, MER, RET), o nome, a contagem e a situação. Serve a
 * qualquer cadastro em níveis — grupo › subgrupo › item. Morava em contratos.js; desde 23/11/2026 é a peça única do sistema.
 * nos: () => [{ id, nome, ativo, conta, folha, selecionavel (padrão: sim), sigla e cor (opcionais: as do ramo, no lugar das gerais),
 *   semEstado (não mostra "Ativo"/"Inativo"), filhos: [...] }]. A sigla do ramo também vale na busca. marcados: Set de ids. bloqueados: Map id → motivo.
 * Padrão (vários): marcar um nível marca tudo abaixo; ao confirmar grava só o nível mais alto marcado.
 * unico: escolha de UM nó (o grupo, o subgrupo ou o item), sem cascata; a árvore abre já mostrando o escolhido.
 */
export function seletorArvore({
  titulo,
  cores,
  sigla,
  iconeFolha,
  rotuloBusca = "Buscar",
  vazio = "Nada cadastrado.",
  nos,
  marcados,
  bloqueados = new Map(),
  aoConfirmar,
  unico = false,
}: {
  titulo: string;
  cores?: Cores | (() => Cores);
  sigla?: string;
  iconeFolha?: string;
  rotuloBusca?: string;
  vazio?: string;
  nos(): NoDaArvore[];
  marcados?: Iterable<string>;
  bloqueados?: Map<string, string>;
  aoConfirmar(escolha: Set<string>): unknown;
  unico?: boolean;
}) {
  const escolha = new Set(marcados);
  const abertos = new Set<string>();
  const pais = new Map<string, string>();
  const porId = new Map<string, NoDaArvore>();
  const mapear = (lista: NoDaArvore[], pai: NoDaArvore | null) =>
    lista.forEach((n) => {
      porId.set(n.id, n);
      if (pai) pais.set(n.id, pai.id);
      mapear(n.filhos || [], n);
    });
  mapear(nos(), null);
  const marcavel = (n: NoDaArvore) => n.selecionavel !== false && n.ativo !== false && !bloqueados.has(n.id);
  const descer = (n: NoDaArvore, fn: (f: NoDaArvore) => void) =>
    (n.filhos || []).forEach((f) => {
      fn(f);
      descer(f, fn);
    });
  if (unico)
    for (const id of escolha) {
      let p = pais.get(id);
      while (p) {
        abertos.add(p);
        p = pais.get(p);
      }
    }
  else
    for (const id of [...escolha]) {
      const n = porId.get(id);
      if (n)
        descer(n, (f) => {
          if (marcavel(f)) escolha.add(f.id);
        });
    }
  const compacta = () =>
    unico
      ? new Set(escolha)
      : new Set(
          [...escolha].filter((id) => {
            let p = pais.get(id);
            while (p) {
              if (escolha.has(p)) return false;
              p = pais.get(p);
            }
            return true;
          }),
        );
  const formatar = (n: string) =>
    typeof formatSystemName === "function" ? formatSystemName(String(n || "")) : String(n || "");
  const plural = (n: number) => n + (n === 1 ? " item" : " itens");
  const c0 = typeof cores === "function" ? cores() : cores || {};
  dialogo({
    titulo,
    ...c0,
    largo: true,
    classe: "compras-hier-dialogo",
    rotuloSalvar: "Confirmar",
    montar: (form, janela) => {
      const busca = entrada("text", "", { placeholder: rotuloBusca, maxLength: 80, autocomplete: "off" });
      busca.setAttribute("aria-label", rotuloBusca);
      busca.addEventListener("keydown", (e) => {
        if (e.key === "Enter") e.preventDefault();
      });
      const resumo = el("small", "profiles-note");
      resumo.setAttribute("role", "status");
      const arvore = el("div", "compras-hier");
      arvore.setAttribute("role", "tree");
      const contar = () => {
        const q = compacta().size;
        resumo.textContent = (q === 1 ? "1 selecionado" : q + " selecionados") + ".";
      };
      // Expandir / recolher tudo é UM botão só, redondo, na cor do cabeçalho: um toque expande tudo, o seguinte recolhe.
      const barra = el("div", "escolha-barra");
      let tudoAberto = false;
      const alternarTudo = el("button", "compras-redondo escolha-expandir");
      alternarTudo.type = "button";
      alternarTudo.innerHTML = svg('<path d="m5 9 7-6 7 6M5 15l7 6 7-6"/>');
      const pintarAlternar = () => {
        const r = tudoAberto ? "Recolher tudo" : "Expandir tudo";
        alternarTudo.title = r;
        alternarTudo.setAttribute("aria-label", r);
        alternarTudo.setAttribute("aria-expanded", String(tudoAberto));
      };
      alternarTudo.onclick = () => {
        tudoAberto = !tudoAberto;
        abertos.clear();
        if (tudoAberto)
          porId.forEach((n, id) => {
            if ((n.filhos || []).length) abertos.add(id);
          });
        pintarAlternar();
        desenhar();
      };
      pintarAlternar();
      // Na folha (cadastro piloto), como na lista da UF: a busca e o botão de expandir na MESMA linha, parados em cima; embaixo, o quadro branco
      // das opções, que é o único que rola (a contagem fica no alto dele).
      const naFolha = Boolean(janela && janela.classList.contains("compras-dialogo-folha"));
      const topo = el("div", "escolha-barra compras-hier-topo");
      if (naFolha) {
        busca.classList.add("compras-lista-busca");
        topo.append(busca, alternarTudo);
        barra.append(resumo);
      } else barra.append(resumo, alternarTudo);
      const casa = (no: NoDaArvore, caminho: string, termo: string): boolean =>
        !termo ||
        dobrar(caminho + " " + (no.sigla || "") + " " + no.nome).includes(termo) ||
        (no.filhos || []).some((f) => casa(f, caminho + " " + no.nome, termo));
      const linha = (no: NoDaArvore, nivel: number, caminho: string, termo: string): HTMLElement[] => {
        const filhos = (no.filhos || []).filter((f) => casa(f, caminho + " " + no.nome, termo));
        const aberto = Boolean(termo) || abertos.has(no.id);
        const l = el("div", "compras-hier-linha");
        l.setAttribute("role", "treeitem");
        l.style.setProperty("--nivel", String(nivel));
        const seta = el("button", "compras-hier-seta" + (aberto ? " aberto" : ""));
        seta.type = "button";
        seta.innerHTML = svg('<path d="m9 6 6 6-6 6"/>');
        seta.disabled = !(no.filhos || []).length;
        seta.setAttribute("aria-label", (aberto ? "Recolher " : "Expandir ") + no.nome);
        seta.setAttribute("aria-expanded", String(aberto));
        seta.onclick = () => {
          if (abertos.has(no.id)) abertos.delete(no.id);
          else abertos.add(no.id);
          desenhar();
        };
        const ativo = no.ativo !== false;
        const travado = bloqueados.has(no.id);
        // Escolha de um só: a marcação redonda com check; vários: a caixa.
        const c = entrada("checkbox");
        c.className = unico ? "compras-selecao-bolinha" : "compras-hier-caixa";
        c.checked = escolha.has(no.id) || travado;
        c.disabled = travado || (!ativo && !escolha.has(no.id));
        c.setAttribute("aria-label", "Selecionar " + no.nome);
        c.onchange = () => {
          if (unico) {
            escolha.clear();
            if (c.checked) escolha.add(no.id);
            desenhar();
            return;
          }
          if (c.checked) {
            escolha.add(no.id);
            descer(no, (f) => {
              if (marcavel(f)) escolha.add(f.id);
            });
          } else {
            escolha.delete(no.id);
            descer(no, (f) => {
              if (!bloqueados.has(f.id)) escolha.delete(f.id);
            });
            let p = pais.get(no.id);
            while (p) {
              escolha.delete(p);
              p = pais.get(p);
            }
          }
          desenhar();
        };
        if (no.selecionavel === false) {
          c.disabled = true;
          c.style.visibility = "hidden";
        }
        const ic = el("span", "compras-hier-icone");
        ic.setAttribute("aria-hidden", "true");
        if (no.cor) ic.style.setProperty("--menu-accent", no.cor);
        /* selo vazado: o quadradinho na cor da origem, o desenho na cor do fundo da tela */ if (no.folha && iconeFolha)
          ic.innerHTML = svg(iconeFolha);
        else ic.append(el("span", "sigla-text", no.sigla || sigla)); // grupo e subgrupo levam a sigla da origem; o item final leva o ícone dele
        const tx = el("span", "compras-hier-texto");
        tx.append(el("b", null, no.folha ? no.nome : (no.sigla || sigla) + " " + formatar(no.nome)));
        const conta = no.conta != null ? no.conta : no.filhos ? plural(no.filhos.length) : "";
        if (conta) tx.append(el("small", null, conta));
        if (travado) tx.append(el("small", null, bloqueados.get(no.id)));
        l.append(seta, c, ic, tx, el("span", "compras-hier-estado", no.semEstado ? "" : ativo ? "Ativo" : "Inativo"));
        return [l, ...(aberto ? filhos.flatMap((f) => linha(f, nivel + 1, caminho + " " + no.nome, termo)) : [])];
      };
      const desenhar = () => {
        const termo = dobrar(busca.value.trim());
        const lista = nos().filter((n) => casa(n, "", termo));
        arvore.replaceChildren(barra, ...lista.flatMap((n) => linha(n, 0, "", termo)));
        if (!lista.length)
          arvore.append(el("p", "profiles-note compras-hier-vazio", termo ? "Nada encontrado." : vazio));
        contar();
      };
      busca.addEventListener("input", desenhar);
      // A busca e a árvore ficam uma embaixo da outra, no quadro todo (não é uma linha de campo: a linha dividia a largura entre as duas).
      const box = el("div", "compras-largo compras-hier-corpo");
      box.append(naFolha ? topo : busca, arvore);
      form.append(box);
      desenhar();
    },
    salvar: () => aoConfirmar(compacta()),
  });
}
