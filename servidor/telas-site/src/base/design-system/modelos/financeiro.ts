/*
 * Modelo de lançamento financeiro: o cartão do valor com a calculadora no topo (o da Nova Transferência) e, embaixo, todo tipo de campo
 * que um lançamento pode ter: anexar, data, hora, dias com − e +, escolha na linha (uma e várias), lista com bandeira, barras de 2 e 3,
 * chave Sim/Não, dinheiro, percentual, quantidade, linha só de leitura, repetição com a Personalizada (a mesma da Agenda) e observação
 * com Ditar texto e Gravar áudio.
 */
import { U, botao, el, entrada } from "../site.ts";
import { dataComPilula, soHoje } from "./data-com-pilula.ts";
import { documentos, type BlocosDeDocumentos } from "./documentos.ts";
import { observacao } from "./observacao-e-clausulas.ts";
import { COR, COR_TEXTO, NADA_GRAVA, T, caixaDeCartoes, contasDoModelo, desenhoDoMenu, hoje } from "./pecas.ts";
import { repeticao } from "./repeticao.ts";

export function modeloFinanceiro() {
  let docs: BlocosDeDocumentos | null = null; // os dois blocos do Anexar documentos (dizem se a conferência está pendente)
  const X = T();
  if (!X?.padrao) return U.avisar("Modelo indisponível: a tela de Transferências não foi carregada.");
  const P = X.padrao;
  U.dialogo({
    titulo: "Modelo de lançamento",
    subtitulo: "Design System / Modelos de Tela / Lançamento",
    largo: true,
    padrao: true,
    classe: "compras-form-padrao lancamento-tela ds-modelo",
    cor: COR,
    corTexto: COR_TEXTO,
    rotuloSalvar: "Salvar",
    montar: (form, dlg) => {
      const repintar = () => form.dispatchEvent(new Event("focusout"));
      U.botaoSalvarECriar(dlg, form);
      // Linha de Voltar · Avançar embaixo do rodapé (Rodrigo, 15/12/2026), para mostrar o par de navegação no mesmo tamanho e vão dos outros botões.
      setTimeout(() => {
        const acoes = dlg.querySelector(".compras-dialog-acoes");
        if (!acoes) return;
        const seta = (d: string) =>
          '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
        const voltar = botao("Voltar", () => U.avisar(NADA_GRAVA), "btn ghost footer-cancel-accent form-back-action");
        voltar.insertAdjacentHTML("beforeend", seta("m15 5-7 7 7 7"));
        const avancar = botao("Avançar", () => U.avisar(NADA_GRAVA), "btn footer-save-accent form-next-action");
        avancar.insertAdjacentHTML("beforeend", seta("m9 5 7 7-7 7"));
        const linha = el("div", "actions compras-dialog-acoes compras-modelo-nav");
        linha.append(voltar, avancar);
        acoes.after(linha, U.nota(NADA_GRAVA)); // o aviso do modelo fica embaixo dos botões: o vão do último bloco aos botões é 60 (Rodrigo, 15/12/2026)
      }, 0);
      if (X.subirAoAbrir) X.subirAoAbrir(form);
      const calc = X.calculadora("Valor do lançamento *");
      const anexos = X.quadroAnexar({ tela: "modelo" });

      // Datas e horários: data com calendário, data vazia, hora com roleta e dias com − e + (Tempo de aceite).
      const linhaHora = P.hora("Hora").no;
      const aceite = X.pecas.opcaoAceite("Tempo de aceite", { noPadrao: true });
      const dataLanc = P.data("Data do lançamento *", hoje());
      const qDatas = P.quadro("Data/Horário", dataLanc.no, P.data("Vencimento").no, linhaHora, aceite.no);
      // Bloco Data (Rodrigo, 18/12/2026): os três tipos de data. 1) Só a data: o toque na linha abre o preenchimento (calendário).
      // 2) A data com uma pílula embaixo, só "Hoje". 3) A data com a pílula "Hoje · Ontem · Anteontem". Tocar na pílula põe a data; mudar a data acende a pílula que bate.
      const qSoData = P.quadro(
        "Data",
        P.data("Data").no,
        soHoje(P),
        dataComPilula(P, "Data", [
          ["hoje", "Hoje"],
          ["ontem", "Ontem"],
          ["anteontem", "Anteontem"],
          ["outros", "Lançar"],
        ]),
      );

      // Transferências (Rodrigo, 16/12/2026): origem, destino (ou vários destinos com a chave Múltiplos) e o lacre; o bloco termina aí.
      // Depois, o bloco "Transferências de retorno" (a mesma peça da Nova Transferência).
      const origem = U.escolhaNaLinha({
        rotulo: "CNT Origem (-) *",
        itens: contasDoModelo("o"),
        textoVazio: "Selecione",
        vazio: "Nenhuma conta.",
        rotuloBusca: "Buscar conta",
      });
      const destino = U.escolhaNaLinha({
        rotulo: "CNT Destino (+) *",
        itens: contasDoModelo("d"),
        textoVazio: "Selecione",
        vazio: "Nenhuma conta.",
        rotuloBusca: "Buscar conta",
      });
      const destinos = U.escolhaNaLinha({
        rotulo: "CNT Destinos (+) *",
        itens: contasDoModelo("d"),
        valor: [],
        textoVazio: "Escolher",
        vazio: "Nenhuma conta.",
        rotuloBusca: "Buscar conta",
        varios: true,
      });
      P.seloDoMenu(origem, "menos", "#f97316");
      P.seloDoMenu(destino, "mais", "#f97316");
      P.seloDoMenu(destinos, "mais", "#f97316"); // −$ sai, +$ entra (Rodrigo, 16/12/2026)
      let multiplo = false;
      const linhaMultiplo = P.chave("Múltiplos CNT Destinos (+)", false, ["Sim", "Não"], (v) => {
        multiplo = v;
        pintarTransf();
      });
      const lacre = P.lacre("Lacre Destino (+)", { com: false, numero: "" }, (v) => {
        lacre.pintar();
        if (v) lacre.campo.focus();
      });
      const qEscolhas = P.quadro("Transferências");
      function pintarTransf() {
        P.repor(qEscolhas, origem, multiplo ? destinos : destino, linhaMultiplo, lacre);
        U.iconarLinhas(qEscolhas);
        repintar();
      }
      const qRetornos = P.retornos("Transferência/Retorno", [], () => repintar());
      pintarTransf();

      // Opções (Rodrigo, 15/12/2026): cartões Produto / Serviço (o desenho da Categoria do fornecedor: ícone do menu e a cor da origem, MER verde e DES vermelho)
      // e as barras de 2 e de 3, todos no mesmo padrão: escolhido, o nome encolhe e o escolhido aparece embaixo; tocar de novo desmarca. Depois, as chaves.
      const qOpcoes = P.quadro(
        "Opções",
        caixaDeCartoes("Tipo do documento", [
          {
            id: "produto",
            titulo: "Produto",
            detalhe: "Mercadoria",
            ...desenhoDoMenu("3:Cadastros Geral", "MER - Fornecedores"),
            cor: U.corOrigem("mercadorias", U.COR),
          },
          {
            id: "servico",
            titulo: "Serviço",
            detalhe: "Prestação de serviço",
            ...desenhoDoMenu("2:Cadastros Geral", "DES - Fornecedores"),
            cor: U.corOrigem("despesas", "#ef4444"),
          },
        ]),
        P.barra(
          "Desconto ou acréscimo",
          [
            ["desconto", "Desconto"],
            ["acrescimo", "Acréscimo"],
          ],
          "",
          null,
          undefined,
          true,
        ).no,
        P.barra(
          "Situação do pagamento",
          [
            ["aberto", "Em aberto"],
            ["pago", "Pago"],
            ["atrasado", "Atrasado"],
          ],
          "",
          null,
          undefined,
          true,
        ).no,
        P.chave("Realizado", false, ["Sim", "Não"]),
      );

      // Valores: dinheiro (máscara R$), percentual, quantidade, texto curto e uma linha só de leitura.
      const dinheiro = entrada("text", "", { placeholder: "R$ 0,00", inputMode: "numeric" });
      dinheiro.dataset["money"] = "true";
      dinheiro.setAttribute("aria-label", "Valor dos juros");
      const pct = entrada("text", "", { placeholder: "0,00%", inputMode: "decimal" });
      if (U.mascaraPercentual) U.mascaraPercentual(pct);
      const qtd = entrada("number", "", { min: 0, placeholder: "Ex.: 3" });
      const doc = entrada("text", "", { placeholder: "Ex.: 000123", maxLength: 30 });
      const qValores = P.quadro(
        "Valores",
        P.campo("Valor dos juros (R$)", dinheiro),
        P.campo("Percentual", pct),
        P.campo("Quantidade", qtd),
        P.campo("Nº do documento", doc),
        P.leitura("Total com juros", "R$ 0,00"),
      );

      const corpo = el("div", "compras-etapa");
      docs = documentos(
        P,
        repintar,
        () => dataLanc.valor(),
        (fn) => dataLanc.input.addEventListener("change", fn),
      );
      corpo.append(
        anexos.no,
        docs,
        qDatas,
        qSoData,
        qEscolhas,
        qRetornos,
        qOpcoes,
        qValores,
        repeticao(P, repintar),
        observacao(P, form),
      );
      form.append(calc.no, corpo);
      return {};
    },
    salvar: () => {
      const p = docs && docs.pendente();
      if (p) return p;
      U.avisar(NADA_GRAVA);
      return undefined;
    },
  });
}
