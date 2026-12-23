import { U, el, entrada, type PadraoDoFormulario } from "../site.ts";
import { T } from "./pecas.ts";

/** O quadro do Enviar (texto, Ditar texto e Gravar áudio), com a caixa e o nome à mão. */
function quadroDoEnviar() {
  const msg = U.mensagemEnvio("");
  const [linha] = msg.campos;
  return { msg, caixa: linha.querySelector("textarea")!, rotulo: linha.querySelector(".compras-rotulo")! };
}

/* Observação: a pergunta e, com Sim, o quadro do Enviar (texto, Ditar texto e Gravar áudio), como na Nova Mercadoria e na Transferência. */
export function observacao(P: PadraoDoFormulario, form: HTMLFormElement) {
  const { msg, caixa, rotulo } = quadroDoEnviar();
  caixa.maxLength = 500;
  caixa.setAttribute("aria-label", "Observação");
  caixa.placeholder = "Ex.: texto livre do lançamento";
  rotulo.textContent = "Observação";
  let tem = false;
  const quadro = P.quadro("Observação");
  const chave = P.chave("Tem observação", false, ["Sim", "Não"], (sim) => {
    tem = sim;
    pintar();
    if (sim) caixa.focus();
  });
  const pintar = () => {
    P.repor(quadro, chave, ...(tem ? msg.campos : []));
    form.dispatchEvent(new Event("focusout"));
  };
  pintar();
  return quadro;
}

/* Cláusulas do contrato (Rodrigo, 15/12/2026), no desenho dos tipos de contrato: a linha "Cláusulas" com o Adicionar na ponta (como os Lacres) e, para
     cada uma, o título (opcional, com a lixeira) e o texto no quadro do Enviar (Ditar texto e Gravar áudio). O sistema não escreve cláusula nenhuma. */
export function clausulas(P: PadraoDoFormulario, repintar: () => void) {
  const quadro = P.quadro("Cláusulas do contrato");
  const itens: { titulo: string; texto: string }[] = [];
  let abertas = true;
  const nota = el("div", "lancamento-linha-nota");
  nota.append(el("p", null, "Escreva só o texto aprovado pela empresa. O sistema não cria cláusulas."));
  const linhaBotao = P.linhaAdicionar(
    "Cláusulas",
    "Adicionar",
    () => {
      itens.push({ titulo: "", texto: "" });
      abertas = true;
      pintar(itens.length - 1);
    },
    () => {
      abertas = !abertas;
      pintar();
    },
  );
  linhaBotao.botao.setAttribute("aria-label", "Adicionar cláusula");
  function pintar(focar?: number) {
    linhaBotao.contar(itens.length, abertas, "cláusula", "cláusulas");
    const linhas = !abertas
      ? []
      : itens.flatMap((c, k) => {
          const n = k + 1;
          const titulo = entrada("text", c.titulo, { maxLength: 120, placeholder: "Título" });
          titulo.dataset["textoLivre"] = "1";
          titulo.oninput = () => {
            c.titulo = titulo.value;
          };
          const linhaTitulo = P.campo("Cláusula " + n, titulo);
          linhaTitulo.classList.add("lancamento-retorno");
          const lixo = el("button", "shortcut-circle compras-redondo perigo lancamento-retorno-excluir");
          lixo.type = "button";
          lixo.title = "Excluir cláusula " + n;
          lixo.setAttribute("aria-label", "Excluir cláusula " + n);
          lixo.innerHTML = U.svg(T()!.pecas.ICONE.lixeira);
          lixo.onclick = () => {
            itens.splice(k, 1);
            pintar();
          };
          linhaTitulo.append(lixo);
          const { msg, caixa, rotulo } = quadroDoEnviar();
          caixa.maxLength = 4000;
          caixa.value = c.texto;
          caixa.dataset["textoLivre"] = "1";
          caixa.placeholder = "Texto da cláusula";
          caixa.setAttribute("aria-label", "Texto da cláusula " + n);
          caixa.oninput = () => {
            c.texto = caixa.value;
          };
          rotulo.textContent = "Texto da cláusula " + n;
          if (focar === k) queueMicrotask(() => titulo.focus());
          return [linhaTitulo, ...msg.campos];
        });
    P.repor(quadro, nota, linhaBotao, ...linhas);
    U.iconarLinhas(quadro);
    repintar();
  }
  pintar();
  return { quadro, itens };
}
