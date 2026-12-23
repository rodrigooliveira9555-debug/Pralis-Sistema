/*
 * Modelo de preenchimento: o cartão de etapas com o anel (o do Novo cliente) e as etapas Dados, Contato, Endereço, Contrato e Revisão, com
 * os campos de cadastro: situação, barra, cartões de escolha, texto, CPF, data, telefone, e-mail, CEP, UF com bandeira, pílulas de vários.
 */
import { U, botao, el, entrada, janela, seletor } from "../site.ts";
import { clausulas } from "./observacao-e-clausulas.ts";
import { C, COR, COR_TEXTO, NADA_GRAVA, R, T, caixaDeCartoes, mascara } from "./pecas.ts";

export function modeloPreenchimento() {
  const X = T();
  const etapas = janela().CicluzStepper;
  if (!X?.padrao || !etapas) return U.avisar("Modelo indisponível: as peças do cadastro não foram carregadas.");
  const P = X.padrao;
  const ETAPAS = ["Dados", "Contato", "Endereço", "Contrato", "Revisão"];
  const dlg = U.dialogo({
    titulo: "Modelo de preenchimento",
    subtitulo: "Design System / Modelos de Tela / Preenchimento em etapas",
    largo: true,
    padrao: true,
    classe: "compras-form-padrao ds-modelo",
    cor: COR,
    corTexto: COR_TEXTO,
    rotuloSalvar: "Salvar",
    montar: (form, d) => {
      // Etapa 1 · Dados: situação, cartões de escolha, barra, texto, CPF, data, lista.
      const situacao = P.chave("Situação", true, ["Ativo", "Inativo"]);
      const tipoCadastro = caixaDeCartoes(
        "Tipo de cadastro *",
        [
          {
            id: "pf",
            titulo: "Pessoa física",
            detalhe: "Cadastro por CPF",
            icone: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/>',
          },
          {
            id: "pj",
            titulo: "Pessoa jurídica",
            detalhe: "Cadastro por CNPJ",
            icone: '<path d="M4 21V5l8-2v18M12 9h8v12M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01"/>',
          },
        ].map((o, k) => ({ ...o, marcado: k === 0 })),
      );
      const nome = entrada("text", "", { placeholder: "Ex.: Maria Exemplo", maxLength: 120 });
      const cpf = mascara(
        entrada("text", "", { placeholder: "000.000.000-00", inputMode: "numeric", maxLength: 14 }),
        R().cpfMask,
      );
      cpf.setAttribute("aria-label", "CPF");
      const nasc = P.data("Data de nascimento");
      const genero = seletor(
        [
          ["masculino", "Masculino"],
          ["feminino", "Feminino"],
          ["nao-informar", "Prefiro não informar"],
        ],
        "",
        "Selecione",
      );
      const etapa1 = el("div", "compras-etapa compras-largo");
      etapa1.append(
        P.quadro("Situação", situacao, tipoCadastro),
        P.quadro(
          "Identificação",
          P.barra(
            "Tipo de pessoa",
            [
              ["fisica", "Física"],
              ["juridica", "Jurídica"],
            ],
            "fisica",
          ).no,
          P.campo("Nome completo *", nome),
          P.campo("CPF *", cpf),
          nasc.no,
          P.campo("Gênero", genero),
        ),
      );

      // Etapa 2 · Contato: telefone, e-mail, pílulas de várias escolhas e a chave.
      const PH = janela().CicluzPhoneBR;
      const tel = mascara(
        entrada("tel", "", { placeholder: "(00) 00000-0000", inputMode: "tel", maxLength: 16 }),
        PH?.mask,
      );
      const email = entrada("email", "", { placeholder: "nome@exemplo.com", maxLength: 120 });
      const canais = el("div", "compras-chips");
      canais.setAttribute("role", "group");
      canais.setAttribute("aria-label", "Canais de contato");
      ["WhatsApp", "E-mail", "Ligação", "SMS"].forEach((n, i) => {
        const b = botao(
          n,
          () => {
            b.classList.toggle("ativo");
            b.setAttribute("aria-pressed", String(b.classList.contains("ativo")));
          },
          "compras-chip" + (i === 0 ? " ativo" : ""),
        );
        b.setAttribute("aria-pressed", String(i === 0));
        canais.append(b);
      });
      const linhaCanais = P.linha("Canais de contato", canais);
      linhaCanais.classList.add("compras-campo-barra");
      const etapa2 = el("div", "compras-etapa compras-largo");
      etapa2.append(
        P.quadro(
          "Contato",
          P.campo("WhatsApp *", tel),
          P.campo("E-mail", email),
          linhaCanais,
          P.chave("Aceita mensagens", true, ["Sim", "Não"]),
        ),
      );

      // Etapa 3 · Endereço: CEP, texto, número, UF com bandeira.
      const cep = mascara(
        entrada("text", "", { placeholder: "00000-000", inputMode: "numeric", maxLength: 9 }),
        C().cepMask,
      );
      const rua = entrada("text", "", { placeholder: "Ex.: Rua das Flores", maxLength: 120 });
      const numero = entrada("text", "", { placeholder: "Ex.: 100", maxLength: 10 });
      const bairro = entrada("text", "", { placeholder: "Ex.: Centro", maxLength: 80 });
      const cidade = entrada("text", "", { placeholder: "Ex.: Belo Horizonte", maxLength: 80 });
      const uf = seletor(C().UFS || [["MG", "MG - Minas Gerais"]], "", "Selecione");
      const etapa3 = el("div", "compras-etapa compras-largo");
      etapa3.append(
        P.quadro(
          "Endereço",
          P.campo("CEP", cep),
          P.campo("Rua / logradouro", rua),
          P.campo("Número", numero),
          P.campo("Bairro", bairro),
          P.campo("Cidade", cidade),
          P.campo("UF", uf),
        ),
      );

      // Etapa 4 · Contrato: as cláusulas, como nos tipos de contrato.
      const contrato = clausulas(P, () => form.dispatchEvent(new Event("focusout")));
      const etapaContrato = el("div", "compras-etapa compras-largo");
      etapaContrato.append(contrato.quadro);

      // Etapa 5 · Revisão: cada bloco com as linhas preenchidas e o Editar que leva à etapa.
      const etapa4 = el("div", "compras-etapa compras-largo");
      const quadros = [etapa1, etapa2, etapa3, etapaContrato, etapa4];
      let atual = 0;
      const pintarRevisao = () => {
        const blocos: [titulo: string, etapa: number, linhas: [string, string][]][] = [
          [
            "Dados",
            0,
            [
              ["Situação", situacao.ativo ? "Ativo" : "Inativo"],
              ["Nome completo", nome.value],
              ["CPF", cpf.value],
              ["Data de nascimento", nasc.input.value],
            ],
          ],
          [
            "Contato",
            1,
            [
              ["WhatsApp", tel.value],
              ["E-mail", email.value],
            ],
          ],
          [
            "Endereço",
            2,
            [
              ["CEP", cep.value],
              ["Rua / logradouro", rua.value],
              ["Número", numero.value],
              ["Cidade", cidade.value],
              ["UF", uf.value],
            ],
          ],
          [
            "Contrato",
            3,
            [
              [
                "Cláusulas",
                contrato.itens.length
                  ? contrato.itens.length + (contrato.itens.length === 1 ? " cláusula" : " cláusulas")
                  : "",
              ],
            ],
          ],
        ];
        etapa4.replaceChildren(
          ...blocos.map(([titulo, k, linhas]) => {
            const fs0 = el("fieldset", "compras-fieldset compras-revisao");
            fs0.append(el("legend", null, titulo), U.listaDaRevisao(linhas.filter(([, v]) => v)));
            return U.quadroComEditar(fs0, titulo, () => ir(k));
          }),
        );
      };
      const voltar = botao("Voltar", () => ir(atual - 1), "btn secondary footer-cancel-accent form-back-action");
      voltar.insertAdjacentHTML(
        "beforeend",
        '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
      );
      const avancar = botao("Avançar", () => ir(atual + 1), "btn form-next-action");
      const salvarFim = el("button", "btn", "Salvar");
      salvarFim.type = "submit";
      const cancelar = botao("Cancelar", () => d.close(), "btn secondary footer-cancel-accent");
      const nav = el("div", "compras-form-rodape compras-etapas-nav compras-largo");
      const barra = etapas.create({
        layout: "anel",
        steps: ETAPAS.map((label) => ({ label })),
        current: 0,
        label: "Etapas do modelo",
        onSelect: (i) => ir(i),
        vigiar: form,
      });
      function ir(i: number) {
        atual = Math.max(0, Math.min(quadros.length - 1, i));
        if (atual === quadros.length - 1) pintarRevisao();
        quadros.forEach((q, k) => {
          q.style.display = k === atual ? "" : "none";
        });
        barra.set(atual);
        nav.replaceChildren(
          ...(atual > 0 ? [voltar] : []),
          cancelar,
          atual === quadros.length - 1 ? salvarFim : avancar,
        );
        form.dispatchEvent(new Event("focusout"));
        U.subirAoTopo(barra.el, form);
      }
      form.append(barra.el, ...quadros, nav, U.nota(NADA_GRAVA)); // o aviso embaixo dos botões (vão de 60 do último bloco aos botões)
      U.topoDoCartao(form);
      ir(0);
      return {};
    },
    salvar: () => {
      U.avisar(NADA_GRAVA);
    },
  });
  return dlg;
}
