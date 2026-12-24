/*
 * Desenvolvimento do Sistema › Design System (18/11/2026, pedido do Rodrigo). Era dist/acessos/design-system.js; TypeScript em 23/12/2026.
 * O padrão visual do sistema explicado dentro do próprio sistema, em tópicos. Cada tópico é um cartão do setor e abre uma tela com
 * a explicação, as medidas e uma amostra viva, feita com as mesmas peças das telas (CicluzComprasUI), para a amostra nunca ficar
 * diferente do que o sistema usa de verdade. É só leitura: nada é gravado e nada é configurável aqui.
 * As medidas foram tiradas das telas em uso (cabeçalho, barra de baixo, botões, listas) em 18/11/2026.
 * A regra escrita continua em DESIGN_SYSTEM.md (para quem programa); esta tela é o resumo para quem usa. Mudou a regra, mude os dois
 * — e a lista de cartões em acessos/modulo.js, que repete os títulos.
 */
import { A, U, el, janela, type Tela } from "./site.ts";
import type { Topico } from "./tipos.ts";
import { botoes } from "./topicos/botoes.ts";
import { cabecalho } from "./topicos/cabecalho.ts";
import { campos, mascaras } from "./topicos/campos.ts";
import { padrao } from "./topicos/formulario.ts";
import { icones } from "./topicos/icones.ts";
import { conferencia, janelas, mensagens } from "./topicos/janelas.ts";
import { cores, espacamento, letras, tamanhos } from "./topicos/letras-e-cores.ts";
import { listas, menu, quadros } from "./topicos/telas.ts";

export const TOPICOS: Topico[] = [
  letras,
  tamanhos,
  cores,
  espacamento,
  icones,
  cabecalho,
  padrao,
  botoes,
  campos,
  mascaras,
  quadros,
  listas,
  menu,
  janelas,
  mensagens,
  conferencia,
];

const telas: Record<string, Tela> = {}; // uma tela por tópico, criada na primeira abertura
function abrirTopico(t: Topico) {
  const tela =
    telas[t.id] || (telas[t.id] = A.criarTela({ id: "acessos-ds-" + t.id, titulo: t.titulo, tela: "ds-" + t.id }));
  tela.view.classList.add("padrao-piloto"); // botões da tela no padrão do Salvar e do Cancelar (pílula, círculo de 36 na ponta): Rodrigo, 23/12/2026
  tela.ativar();
  // Padrão da Nova Transferência: cada quadro é um GRUPO — título pequeno acima, quadro branco com linhas (nome à esquerda, valor na coluna do valor, alinhado à esquerda). Nada de título na moldura.
  const corpo = el("div", "transferencia-tela ds-corpo");
  t.quadros.forEach((q) => {
    const sec = el("section", "transferencia-secao");
    sec.append(el("h4", "transferencia-secao-titulo", q.titulo));
    const caixa = el("div", "transferencia-quadro ds-quadro");
    (q.texto || []).forEach((p) => caixa.append(el("p", "ds-texto", p)));
    (q.itens || []).forEach(([k, v]) => {
      const l = el("div", "compras-campo ds-item");
      l.append(el("span", "compras-rotulo", k), el("span", "ds-item-valor", v));
      caixa.append(l);
    });
    if (q.amostra && !q.fora) {
      const am = el("div", "ds-amostra-linha");
      am.append(q.amostra());
      caixa.append(am);
    }
    sec.append(caixa);
    if (q.amostra && q.fora) sec.append(q.amostra());
    corpo.append(sec);
  });
  tela.body.replaceChildren(U.nota(t.resumo + ". Só leitura: nada é gravado aqui."), corpo);
}

export function ligarTopicos() {
  TOPICOS.forEach((t) => A.registrar("ds-" + t.id, () => abrirTopico(t)));
  janela().CicluzDesignSystem = { TOPICOS };
}
