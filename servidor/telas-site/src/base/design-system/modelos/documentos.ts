import { U, el, entrada, janela, type ItemDeEscolha, type PadraoDoFormulario } from "../site.ts";
import { anexoComFoto, type LinhaConferivel } from "./anexo-com-foto.ts";

/** Os dois blocos do Anexar documentos; pendente() diz a conferência que falta ('' = nenhuma). */
export type BlocosDeDocumentos = HTMLElement & { pendente(): string };

/* Anexar documentos (Rodrigo, 15/12/2026): só as linhas "Anexar nota" e depois "Anexar pagamento", cada uma com a seta (sempre: mesmo sem foto ela abre os campos para preencher à mão) e a câmera; a foto tirada abre a linha sozinha. O resto fica escondido e aparece preenchido
     pela leitura da foto (a IA):
     - nota: fornecedor, tipo da nota (NF-e, NFC-e, NFS-e ou Outros), data da emissão e o número (Outros não tem número). Sem identificar o documento
       fiscal, o tipo vem Outros;
     - pagamento: fornecedor, vencimento, a forma (Pix, Boleto, Boleto com Pix ou Dinheiro) e o código. Sem identificar boleto nem Pix, vem Dinheiro:
       o vencimento é posto à mão e não há código.
     A leitura ainda não está ligada: no modelo a foto chega como "não identificado" (Outros / Dinheiro) e os campos ficam para preencher. */
export function documentos(
  P: PadraoDoFormulario,
  repintar: () => void,
  dataDoLancamento: () => string,
  aoMudarLancamento: (fn: () => void) => void,
): BlocosDeDocumentos {
  // Os checks de conferência: um botão redondo de 24 na ponta de cada campo do anexo (nasce uma vez por linha).
  function pintarChecks() {
    for (const peca of [nota, pagamento]) {
      const campos = peca.campos();
      for (const c of campos) {
        if (!c._conferir) {
          const b = el("button", "lancamento-conferir");
          b.type = "button";
          const nome = (c.querySelector(".compras-rotulo, legend, span")?.textContent || "campo")
            .replace(/\s*\*$/, "")
            .trim();
          b.setAttribute("aria-label", "Conferido: " + nome);
          b.title = "Conferir " + nome;
          b.onclick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (peca.conferidos.has(c)) peca.conferidos.delete(c);
            else peca.conferidos.add(c);
            pintarChecks();
          };
          c._conferir = b;
          c.classList.add("tem-conferir");
          c.append(b);
        }
        c._conferir.setAttribute("aria-pressed", String(peca.conferidos.has(c)));
      }
      peca.chave.ativo = campos.length > 0 && campos.every((c) => peca.conferidos.has(c));
    }
  }
  const lido = (ph = "Lido da foto") => entrada("text", "", { placeholder: ph });
  const avisoDe = (texto: string) => {
    const a = el("div", "lancamento-linha-nota");
    a.append(el("p", null, texto));
    return a;
  };
  const NAO_LIGADA = "A leitura por IA ainda é só o desenho: o que não foi identificado fica para preencher.";
  // Nota
  let tipoNotaV = "";
  const fornecedorNota = lido();
  const emissao = P.data("Data da emissão");
  const tipoNota = P.barra(
    "Tipo nota/\u200BRecebimento",
    [
      ["nfe", "NF-e"],
      ["nfce", "NFC-e"],
      ["nfse", "NFS-e"],
      ["outros", "Outros"],
    ],
    "",
    (v) => {
      tipoNotaV = v;
      pintar();
    },
    undefined,
    true,
  );
  const linhaNumero = P.campo(
    "Nº da nota",
    entrada("text", "", { placeholder: "Lido da foto", inputMode: "numeric", maxLength: 20 }),
  );
  // Valores (Rodrigo, 16/12/2026): o da nota e o do documento de pagamento; diferentes, aparece o custo (a diferença) e a despesa em que ele entra.
  const dinheiroEm = (rotulo: string) => {
    const i = entrada("text", "", { placeholder: "R$ 0,00", inputMode: "numeric" });
    i.dataset["money"] = "true";
    i.setAttribute("aria-label", rotulo);
    i.addEventListener("input", () => pintarDiferenca());
    i.addEventListener("change", () => pintarDiferenca());
    return i;
  };
  const centavos = (i: HTMLInputElement) => {
    const d = String(i.value || "").replace(/\D/g, "");
    return d ? Number(d) : null;
  };
  const reais = (c: number) =>
    (c < 0 ? "−" : "") +
    "R$ " +
    (Math.abs(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const valorNota = dinheiroEm("Valor nota/Recebimento");
  const linhaValorNota = P.campo("Valor nota/\u200BRecebimento", valorNota);
  const valorPag = dinheiroEm("Valor doc./Pagamento");
  const linhaValorPag = P.campo("Valor doc./\u200BPagamento", valorPag);
  const linhaCusto = P.leitura("Custo (diferença)", "R$ 0,00");
  // A despesa do custo (Rodrigo, 16/12/2026): o mesmo campo "DES - Grupos de Despesas" das Associações da Bandeira, com o ícone do menu de
  // despesas (o −$ vermelho) e a lista em níveis: o grupo e, dentro dele, os subgrupos ativos (lidos do cadastro, por id).
  const COR_DES = "#ef4444";
  const gruposDespesa = (): ItemDeEscolha[] =>
    (janela().CicluzProducaoDados?.gruposDespesa?.() || [])
      .filter((g) => g.ativo)
      .map((g) => {
        const subs = (g.subgrupos || []).filter((s) => s.ativo);
        return {
          id: g.id,
          nome: "DES - " + g.nome,
          detalhe: subs.length === 1 ? "1 subgrupo" : subs.length + " subgrupos",
          sigla: "DES",
          cor: COR_DES,
          filhos: subs.map((s) => ({
            id: g.id + "|" + s.id,
            nome: s.nome,
            detalhe: "DES - " + g.nome,
            sigla: "DES",
            cor: COR_DES,
          })),
        };
      });
  const despesa = U.escolhaNaLinha({
    rotulo: "DES - Grupos de Despesas *",
    itens: gruposDespesa,
    textoVazio: "Selecione",
    vazio: "Nenhum grupo de despesa cadastrado.",
    rotuloBusca: "Buscar grupo ou subgrupo",
  });
  P.seloDoMenu(despesa, "menos", COR_DES);
  despesa.classList.add("lancamento-linha-des"); // o −$ vermelho do menu de despesas
  // A diferença só mostra ou esconde as duas linhas (sem redesenhar o bloco: o cursor continua no valor que está sendo digitado).
  function pintarDiferenca() {
    const n = centavos(valorNota),
      p = centavos(valorPag);
    const dif = n != null && p != null ? p - n : 0;
    linhaCusto.valor.textContent = reais(dif);
    linhaCusto.hidden = despesa.hidden = dif === 0;
    pintarChecks();
  }
  const nota = anexoComFoto(P, "Anexar nota/\u200BRecebimento", {
    aoTirar: () => {
      tipoNota.value = "outros";
      U.avisar(NAO_LIGADA);
    },
    pintar,
    pintarChecks,
  });
  // Pagamento (Rodrigo, 16/12/2026): fornecedor, vencimento, forma de pagamento (barra) e o código, nessa ordem, como a nota (fornecedor, emissão,
  // tipo e número). Boleto: o vencimento e o código vêm do próprio boleto. Pix: o código é posto à mão. Dinheiro (nota branca): sem código, e o
  // vencimento só numa sexta-feira, da data do lançamento em diante.
  let formaV = "";
  const fornecedorPag = lido();
  const venc = P.data("Vencimento");
  const forma = P.barra(
    "Tipo doc./\u200BPagamento",
    [
      ["boleto-barras", "Cód. barra"],
      ["boleto-pix", "Cód. Pix"],
      ["pix", "Pix"],
      ["dinheiro", "Dinheiro"],
    ],
    "",
    (v) => {
      formaV = v;
      regraDoVencimento();
      pintar();
    },
    undefined,
    true,
  );
  const campoCodigo = entrada("text", "", { placeholder: "Lido do boleto", inputMode: "numeric" });
  const linhaCodigo = P.campo("Código", campoCodigo);
  const pagamento = anexoComFoto(P, "Anexar doc./\u200BPagamento", {
    aoTirar: () => {
      forma.value = "dinheiro";
      formaV = "dinheiro";
      regraDoVencimento();
      U.avisar(NAO_LIGADA);
    },
    pintar,
    pintarChecks,
  });
  const linhaFornNota = P.campo("Fornecedor", fornecedorNota);
  const linhaFornPag = P.campo("Fornecedor", fornecedorPag);
  function regraDoVencimento() {
    if (formaV !== "dinheiro") {
      venc.limitar(null);
      return;
    }
    const desde = dataDoLancamento() || new Date().toISOString().slice(0, 10);
    venc.limitar(
      (iso) => iso >= desde && new Date(iso + "T12:00:00Z").getUTCDay() === 5,
      "Em dinheiro o vencimento é numa sexta-feira, da data do lançamento em diante.",
    );
  }
  aoMudarLancamento(regraDoVencimento);
  // Dois blocos colados (Rodrigo, 16/12/2026): a nota/recebimento e o doc./pagamento, cada um com a sua borda; ao expandir, o fim de um encosta no começo do outro.
  const quadro = P.quadro("Anexar documentos");
  const quadroPag = el("fieldset", "compras-fieldset compras-largo lancamento-bloco-colado");
  const blocos = Object.assign(el("div", "lancamento-blocos-colados"), { pendente });
  blocos.append(quadro, quadroPag);
  function pintar() {
    const daNota: LinhaConferivel[] = !nota.aberto
      ? []
      : [
          ...(nota.arquivo
            ? [nota.previa, avisoDe("Preenchido pela leitura da foto da nota.")]
            : [avisoDe("Sem foto: preencha à mão ou tire a foto da nota.")]),
          linhaFornNota,
          emissao.no,
          tipoNota.no,
          ...(tipoNotaV !== "outros" ? [linhaNumero] : []),
          linhaValorNota,
        ];
    const comCodigo = formaV !== "dinheiro";
    const rotuloCodigo =
      formaV === "boleto-barras"
        ? "Nº do código de barras do boleto"
        : formaV === "boleto-pix"
          ? "Nº do código Pix do boleto"
          : formaV === "pix"
            ? "Nº do Pix"
            : "Nº do doc.";
    linhaCodigo.querySelector(".compras-rotulo")!.textContent = rotuloCodigo;
    const icone = linhaCodigo.querySelector(".compras-campo-icone");
    if (icone) icone.innerHTML = U.svg(U.iconeDoCampo(rotuloCodigo)); // o ícone acompanha o tipo
    linhaNumero.querySelector(".compras-rotulo")!.textContent =
      tipoNotaV === "nfe"
        ? "Nº da NF-e"
        : tipoNotaV === "nfce"
          ? "Nº da NFC-e"
          : tipoNotaV === "nfse"
            ? "Nº da NFS-e"
            : "Nº da nota";
    campoCodigo.placeholder = formaV === "pix" ? "Digite ou cole o número" : "Lido do boleto";
    const aviso =
      formaV === "dinheiro"
        ? "Em dinheiro (nota branca): o vencimento é numa sexta-feira, do lançamento em diante, e não há código."
        : formaV === "pix"
          ? "Pix: o código é posto à mão."
          : formaV
            ? "Boleto: o vencimento e o código vêm do próprio boleto."
            : pagamento.arquivo
              ? "Preenchido pela leitura da foto do pagamento."
              : "Sem foto: preencha à mão ou tire a foto do pagamento.";
    const doPag: LinhaConferivel[] = !pagamento.aberto
      ? []
      : [
          ...(pagamento.arquivo ? [pagamento.previa] : []),
          avisoDe(aviso),
          linhaFornPag,
          venc.no,
          forma.no,
          ...(comCodigo ? [linhaCodigo] : []),
          linhaValorPag,
          linhaCusto,
          despesa,
        ];
    P.repor(quadro, nota.no, ...daNota);
    quadroPag.replaceChildren(pagamento.no, ...doPag);
    pintarDiferenca();
    nota.campos = () =>
      daNota.filter((c) => !c.hidden && c !== nota.previa && !c.classList.contains("lancamento-linha-nota"));
    pagamento.campos = () =>
      doPag.filter((c) => !c.hidden && c !== pagamento.previa && !c.classList.contains("lancamento-linha-nota"));
    pintarChecks();
    U.iconarLinhas(quadro);
    U.iconarLinhas(quadroPag);
    repintar();
  }
  // Pendente: um anexo em uso (aberto, com foto ou com algum check) que ainda tem campo sem conferir. O Salvar salva assim mesmo e
  // avisa o documento pendente (Rodrigo, 25/12/2026; antes travava o Salvar).
  function pendente() {
    for (const [peca, nome] of [
      [nota, "Anexar nota/Recebimento"],
      [pagamento, "Anexar doc./Pagamento"],
    ] as const) {
      const c = peca.campos();
      if (
        (peca.aberto || peca.arquivo || peca.conferidos.size) &&
        !(c.length && c.every((x) => peca.conferidos.has(x)))
      )
        return "Documento pendente em " + nome + ": falta conferir campos.";
    }
    return "";
  }
  pintar();
  return blocos;
}
