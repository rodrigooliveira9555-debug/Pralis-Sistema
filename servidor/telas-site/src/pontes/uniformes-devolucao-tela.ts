/*
 * Devolução de uniforme com estado por peça (DP bloco 07c, 08/12/2026). Regras: dist/dp/uniformes-devolucao-regras.js
 * (window.CicluzUniformDevolucao, cópia gerada de servidor/shared/src/dp/uniformes-devolucao.ts), as mesmas que o servidor confere.
 * Aqui só os campos de cada peça na janela do lançamento (uniforms.js) e as linhas do comprovante e dos detalhes.
 *   campos({ item, nome, origem, salvo, aoMudar }) → elemento com estado, destino, motivo, contestação e o aviso do valor sugerido;
 *     .atualizar() repinta a legenda quando a quantidade muda.
 *     item: rascunho da peça ({ quantity, estado, destino, motivo, contestacao }), alterado aqui; origem: lançamento de origem ou null;
 *     salvo: a peça como o servidor gravou (correção), para mostrar o sugerido já calculado.
 *   linhas(item, origem, dinheiro) → textos da peça para o comprovante e os detalhes.
 * Um estado vale para todas as unidades da linha: unidades em estados diferentes vão em devoluções separadas (a mesma entrega de origem
 * aceita várias devoluções até o total retirado).
 * O % e o valor sugerido são do servidor: a tela só avisa o bloqueio (sem termo assinado) e mostra o que já foi gravado.
 * Arquivo do site: dist/dp/uniformes-devolucao-tela.js (window.CicluzUniformDevolucaoTela), gerado daqui por
 * servidor/scripts/gerar-pecas-dp.mjs.
 */
import type { Origem } from "@cicluz/shared/dp/uniformes-devolucao.ts";
import type { JanelaPontes } from "./globais-pontes.ts";

/** O rascunho da peça na janela do lançamento (uniforms.js), alterado aqui. */
type ItemDaTela = {
  quantity: number | string;
  estado: string | null;
  destino: string | null;
  motivo: string | null;
  contestacao: string | null;
};
/** A peça como o servidor gravou (correção): o % e o valor sugeridos já calculados. */
type ItemSalvo = ItemDaTela & { quantity: number; percentualSugerido?: number | null; valorSugerido?: number | null };

// Lida uma vez, ao carregar. Sem as regras a peça não publica nada (o fim do arquivo confere).
const R = (window as JanelaPontes).CicluzUniformDevolucao as NonNullable<JanelaPontes["CicluzUniformDevolucao"]>;
let seq = 0;
const el = <T extends keyof HTMLElementTagNameMap>(
  tag: T,
  cls?: string | null,
  text?: string,
): HTMLElementTagNameMap[T] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const real = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// { texto, bloqueado }: bloqueado pinta o aviso no tom de atenção do sistema.
function aviso(item: ItemDaTela, origem: Origem | null | undefined, salvo: ItemSalvo | null | undefined) {
  if (!R.pedeMotivo(item.estado)) return { texto: "", bloqueado: false };
  const motivo = R.bloqueio(origem);
  // Mesma condição do servidor para manter o sugerido gravado: mesma peça (é a linha), mesmo estado e mesma quantidade.
  const mesmo =
    salvo && salvo.estado === item.estado && salvo.quantity === (parseInt(item.quantity as string, 10) || 0);
  if (mesmo && salvo.percentualSugerido !== null && salvo.percentualSugerido !== undefined)
    return { texto: R.textoDoSugerido({ ...salvo, contestacao: item.contestacao }, origem, real), bloqueado: !!motivo };
  if (motivo)
    return { texto: "Desconto bloqueado: " + motivo + ". A peça fica registrada para apuração.", bloqueado: true };
  return {
    texto:
      "Ao salvar, o sistema calcula o valor sugerido para apuração (% do parâmetro do DP × valor de venda). Não é desconto automático.",
    bloqueado: false,
  };
}

function texto(
  rotulo: string,
  valor: string | null | undefined,
  max: number,
  minimo: number,
  aoMudar: (v: string) => void,
) {
  const id = "udv-" + ++seq;
  const l = el("label", "uniformes-devolucao-texto"),
    area = el("textarea"),
    conta = el("small", "uniformes-devolucao-conta");
  // Texto livre: o padrão de nomes (iniciais maiúsculas) não mexe no que a pessoa escreveu.
  area.id = id;
  area.dataset["textoLivre"] = "1";
  area.maxLength = max;
  area.rows = 2;
  area.value = valor || "";
  if (minimo) area.required = true;
  conta.id = id + "-conta";
  area.setAttribute("aria-describedby", conta.id);
  const pintar = () => {
    const n = R.letras(area.value.trim());
    conta.textContent = minimo && n < minimo ? "Faltam " + (minimo - n) + " letra(s)" : n + "/" + max;
  };
  area.addEventListener("input", () => {
    pintar();
    aoMudar(area.value);
  });
  const nome = el("span", "uniformes-devolucao-rotulo", rotulo);
  nome.id = id + "-nome";
  area.setAttribute("aria-labelledby", nome.id);
  pintar();
  l.append(nome, area, conta);
  return l;
}

function campos({
  item,
  nome,
  origem,
  salvo,
  aoMudar,
}: {
  item: ItemDaTela;
  nome: string;
  origem: Origem | null | undefined;
  salvo: ItemSalvo | null | undefined;
  aoMudar: () => void;
}) {
  const box: HTMLDivElement & { atualizar?: () => void } = el("div", "uniformes-devolucao");
  const estados = el("fieldset", "uniformes-devolucao-estados"),
    legenda = el("legend", "uniformes-devolucao-rotulo");
  const dicaN = el(
    "small",
    "uniformes-devolucao-conta",
    "Unidades em estados diferentes? Salve uma devolução para cada estado.",
  );
  estados.append(legenda);
  const grupo = "udv-estado-" + ++seq;
  // Trocar para um estado sem motivo guarda o texto: voltar para danificado ou não devolvido devolve o que já foi escrito.
  let guardado: { motivo: string | null; contestacao: string | null } = { motivo: null, contestacao: null };
  for (const e of R.ESTADOS) {
    const l = el("label", "uniformes-devolucao-estado" + (R.pedeMotivo(e) ? " is-atencao" : "")),
      r = el("input");
    r.type = "radio";
    r.name = grupo;
    r.value = e;
    r.checked = item.estado === e;
    const nomeId = grupo + "-" + e,
      rotulo = el("span", null, R.ROTULO_ESTADO[e]),
      ajuda = el("span", "uniformes-devolucao-ajuda", R.AJUDA_ESTADO[e]);
    rotulo.id = nomeId;
    ajuda.id = nomeId + "-ajuda";
    r.setAttribute("aria-labelledby", nomeId);
    r.setAttribute("aria-describedby", ajuda.id);
    l.append(r, rotulo, ajuda);
    r.addEventListener("change", () => {
      const antes = item.estado;
      item.estado = e;
      if (e === "nao_devolvido") item.destino = null;
      if (!R.pedeMotivo(e)) {
        if (R.pedeMotivo(antes)) guardado = { motivo: item.motivo, contestacao: item.contestacao };
        item.motivo = null;
        item.contestacao = null;
      } else if (!R.pedeMotivo(antes)) {
        item.motivo = item.motivo || guardado.motivo;
        item.contestacao = item.contestacao || guardado.contestacao;
      }
      pintar();
      aoMudar();
    });
    estados.append(l);
  }
  estados.append(dicaN);
  const resto = el("div", "uniformes-devolucao-resto");
  const nota = el("p", "profiles-note uniformes-devolucao-sugerido");
  nota.setAttribute("aria-live", "polite");
  box.append(estados, resto, nota);

  function pintarNota() {
    const a = item.estado ? aviso(item, origem, salvo) : { texto: "Escolha o estado da peça.", bloqueado: false };
    if (nota.textContent !== a.texto) nota.textContent = a.texto;
    nota.classList.toggle("tom-atencao", a.bloqueado);
    nota.hidden = !a.texto;
  }
  function pintarLegenda() {
    const n = Math.max(parseInt(item.quantity as string, 10) || 1, 1);
    legenda.textContent = (n > 1 ? "Estado das " + n + " unidades de " : "Estado de ") + nome + " *";
    dicaN.hidden = n < 2;
  }
  function pintar() {
    resto.replaceChildren();
    if (item.estado === "nao_devolvido")
      resto.append(
        el(
          "p",
          "profiles-note",
          "Não devolvido não tem destino: a peça sai do que está com a pessoa e não volta ao estoque.",
        ),
      );
    else if (item.estado) {
      const l = el("label", "uniformes-devolucao-destino"),
        s = el("select");
      s.required = true;
      s.add(new Option("Selecione o destino", ""));
      for (const d of R.DESTINOS) s.add(new Option(R.ROTULO_DESTINO[d], d));
      s.value = item.destino || "";
      s.addEventListener("change", () => {
        item.destino = s.value || null;
        aoMudar();
      });
      const rotulo = el("span", "uniformes-devolucao-rotulo", "Destino de " + nome + " *"),
        dica = el("small", "uniformes-devolucao-conta", 'Só "Volta ao estoque" soma ao saldo.');
      rotulo.id = grupo + "-destino";
      dica.id = rotulo.id + "-dica";
      s.setAttribute("aria-labelledby", rotulo.id);
      s.setAttribute("aria-describedby", dica.id);
      l.append(rotulo, s, dica);
      resto.append(l);
    }
    if (R.pedeMotivo(item.estado)) {
      resto.append(
        texto("Motivo de " + nome + " *", item.motivo, R.MOTIVO_MAX, R.MOTIVO_MIN, (v) => {
          item.motivo = v;
        }),
        texto(
          "Contestação do colaborador sobre " + nome + " (se houver)",
          item.contestacao,
          R.CONTESTACAO_MAX,
          0,
          (v) => {
            item.contestacao = v;
            pintarNota();
          },
        ),
      );
    }
    resto.hidden = !resto.childElementCount;
    pintarNota();
  }
  pintarLegenda();
  pintar();
  box.atualizar = () => {
    pintarLegenda();
    pintarNota();
  };
  return box;
}

// Linhas da peça, abaixo do "• Peça — N un." do comprovante (o "◦" marca que são da peça de cima, também no papel e no WhatsApp).
function linhas(item: ItemSalvo, origem: Origem | null | undefined, dinheiro: (centavos: number) => string) {
  if (!item.estado) return [];
  const out = [
    "◦ Estado: " +
      ((R.ROTULO_ESTADO as Record<string, string | undefined>)[item.estado] || item.estado) +
      (item.destino
        ? " · Destino: " + ((R.ROTULO_DESTINO as Record<string, string | undefined>)[item.destino] || item.destino)
        : ""),
  ];
  if (item.motivo) out.push("◦ Motivo: " + item.motivo);
  if (item.contestacao) out.push("◦ Contestação do colaborador: " + item.contestacao);
  const s = R.textoDoSugerido(item, origem, dinheiro);
  if (s) out.push("◦ " + s);
  return out;
}

const tela = { campos, linhas };
if (R) (window as Window & { CicluzUniformDevolucaoTela?: typeof tela }).CicluzUniformDevolucaoTela = tela;
