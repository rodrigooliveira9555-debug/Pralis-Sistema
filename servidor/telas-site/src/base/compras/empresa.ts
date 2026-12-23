// Peças de quem assina (responsável legal) que os cadastros do site usam: o bloco do responsável no cliente com contrato (React embutido) e a
// lista das empresas cadastradas para os contratos e a Produção. Era dist/acessos/empresa-pecas.js; migração para TypeScript, 23/12/2026. A
// TELA Dados da Empresa é /novo/dados-empresa, com as regras em servidor/shared/src/empresa.ts e os dados pessoais cifrados no servidor
// (migration 0100). As empresas ficam em dados.empresas, dentro do documento do Compras (cicluz-compras-v1). Publica window.CicluzEmpresa.
import {
  CARGOS_EMPRESA,
  DOCUMENTOS_REPRESENTACAO,
  ESTADOS_CIVIS,
  MOTIVOS_REPRESENTACAO,
  VINCULOS_REPRESENTANTE,
  lerResponsavel,
} from "@cicluz/shared/clientes-regras.ts";
import {
  VINCULOS,
  VINCULO_SUGERIDO,
  enderecoVazio,
  formaDaRepresentacao,
  idadeEm,
  nomeDe as nomeEm,
  nomeDoCargo,
  representanteVazio as representanteCom,
  responsavelVazio,
  tituloDoResponsavel,
  type Endereco,
  type Representacao,
  type Representante,
  type Responsavel,
} from "@cicluz/shared/empresa.ts";
import * as Paises from "@cicluz/shared/paises.ts";
import { UFS, cepMask, consultarCep } from "../../../../telas/src/paginas/compras-empresa/consultas.ts";
import { mascaraTelefone } from "./cadastros.ts";
import { digitos, isoData } from "./dominio.ts";
import { empresasDoServidor } from "./empresa-api.ts";
import { novoId, site } from "./site.ts";
import type { DocumentoCompras } from "./tipos.ts";
import { ui } from "./ui-do-site.ts";

type Pessoa = Representante | Responsavel;
type OpcoesDoBloco = {
  aoMudar?(): void;
  titulo?(cargo: string): string;
  semCargo?: boolean;
  quem?: string;
  quemLegal?: string;
};
type CampoDoResponsavel = Exclude<keyof Responsavel, "endereco" | "representacao">;
type CampoDoRepresentante = Exclude<keyof Representante, "endereco">;
type Controle = HTMLInputElement | HTMLSelectElement;
type Solto<T> = { [K in keyof T]?: unknown };

const cpfMask = (v: string) => (site()["CicluzFieldRules"] as { cpfMask(v: string): string }).cpfMask(v);
const mascara = (input: HTMLInputElement, fn: (v: string) => string) => {
  input.addEventListener("input", () => {
    input.value = fn(input.value);
  });
  return input;
};
/** O campo escreve no dado enquanto a pessoa digita ou escolhe. */
function ligar<C extends Controle, T, K extends keyof T>(input: C, alvo: T, chave: K): C {
  const escrever = () => {
    alvo[chave] = input.value as T[K];
  };
  input.addEventListener("input", escrever);
  input.addEventListener("change", escrever);
  return input;
}
const cheio = (v: unknown) => String(v || "").trim();
/*
 * Representante legal do responsável (Rodrigo, 17/11/2026): quando quem responde pela empresa não pode assinar sozinho. Fica dentro do
 * próprio responsável: representacao { precisa, motivo, representantes[] }.
 *   menor de 16 anos         → representado por pai, mãe ou tutor
 *   entre 16 e 18 anos       → assistido por pai, mãe ou tutor (assina junto)
 *   interditado (curatela)   → representado pelo curador
 *   espólio (sócio falecido) → representado pelo inventariante
 * Menor emancipado assina sozinho e procurador é cargo: nenhum dos dois entra aqui.
 */
const representanteVazio = (motivo = "") => representanteCom(novoId("rep"), motivo);
const enderecoDe = (e: unknown): Endereco => ({ ...enderecoVazio(), ...((e as Endereco | null) || {}) });
function representacaoDe(r: Solto<Responsavel>): Representacao {
  const x = (r.representacao || {}) as Solto<Representacao>;
  return {
    precisa: Boolean(x.precisa),
    motivo: nomeEm(MOTIVOS_REPRESENTACAO, x.motivo) ? String(x.motivo) : "",
    representantes: (Array.isArray(x.representantes) ? (x.representantes as Partial<Representante>[]) : []).map((p) => {
      const base = representanteVazio();
      return { ...base, ...p, id: p.id || base.id, endereco: enderecoDe(p.endereco) };
    }),
  };
}

/* Várias empresas (Rodrigo, 17/11/2026): a primeira cadastrada é a Matriz. Ficam em dados.empresas (lista); a ficha única anterior
   (dados.empresa) é lida como a Matriz e passa para a lista na primeira gravação. */
function empresasEm(d: DocumentoCompras): Record<string, unknown>[] {
  if (Array.isArray(d.empresas)) return d.empresas;
  const unica = d.empresa as Record<string, unknown> | undefined;
  return unica && cheio(unica["cnpj"]) ? [{ id: "emp-matriz", vinculo: "matriz", ...unica }] : [];
}
/** Com o servidor, a lista que /api/empresas devolveu (assinantes completos para quem vê os dados pessoais); sem ela, a do documento. */
const todas = () =>
  empresasDoServidor() || empresasEm((site()["CicluzComprasDados"] as { dados: DocumentoCompras }).dados);

/** Responsáveis gravados; o primeiro formato (um responsável só, em "responsavel") vira o primeiro da lista. */
function responsaveisDe(v: { responsaveis?: unknown; responsavel?: unknown }): Responsavel[] {
  const lista = (
    Array.isArray(v.responsaveis) ? v.responsaveis : v.responsavel ? [v.responsavel] : []
  ) as Partial<Responsavel>[];
  const formatar = site().formatSystemName;
  return lista.map((r) => {
    const base = responsavelVazio(novoId("resp"));
    const nome = cheio(r.nome);
    return {
      ...base,
      ...r,
      nascimento: r.nascimento || "",
      representacao: representacaoDe(r),
      nome: typeof formatar === "function" ? formatar(nome) : nome,
      id: r.id || base.id,
      cargo: nomeDoCargo(r.cargo) ? r.cargo! : "",
      endereco: enderecoDe(r.endereco),
    };
  });
}

/**
 * Gênero e Nacionalidade (29/11/2026, Rodrigo): a nacionalidade é escolhida pelo PAÍS, com a bandeira e a busca, e grava no gênero da pessoa
 * ("brasileira" / "brasileiro") — é o que vai para o contrato. Campos novos e opcionais: genero ('feminino' / 'masculino') e nacionalidadePais
 * (código ISO). Cadastro antigo: o texto digitado abre com o país marcado quando é reconhecido e fica como estava até a pessoa escolher o gênero;
 * texto que não é reconhecido aparece como "(cadastro anterior)" e continua gravado. alvo: o responsável ou o representante (alterado aqui).
 */
function camposNacionalidade(alvo: Pessoa) {
  const U = ui();
  const { el, campo, seletor } = U;
  const textoInicial = alvo.nacionalidade || "";
  const paisInicial = Paises.paisDoTexto(textoInicial);
  if (!alvo.nacionalidadePais && paisInicial) alvo.nacionalidadePais = paisInicial;
  const antigo = textoInicial && !alvo.nacionalidadePais ? textoInicial : "";
  // Gênero (29/11/2026, Rodrigo): Masculino, Feminino, Outros. Em Outros o contrato sai "de nacionalidade brasileira" (concorda com
  // "nacionalidade", serve para qualquer pessoa). Gravado como "Não binário" / "Prefiro não informar" (versão do mesmo dia) abre como Outros.
  if (alvo.genero === "nao-binario" || alvo.genero === "nao-informado") alvo.genero = "outros";
  const genero = seletor(
    [
      ["masculino", "Masculino"],
      ["feminino", "Feminino"],
      ["outros", "Outros"],
    ],
    alvo.genero || "",
    "Selecione",
  );
  const pais = U.escolhaNaLinha({
    rotulo: "Nacionalidade",
    valor: alvo.nacionalidadePais || (antigo ? "antigo" : ""),
    textoVazio: "Selecione o país",
    rotuloBusca: "Buscar país",
    vazio: "Nenhum país.",
    itens: () => [
      ...(antigo ? [{ id: "antigo", nome: antigo + " (cadastro anterior)" }] : []),
      ...Paises.paises().map((x) => ({ id: x.codigo, nome: x.nome, html: Paises.bandeira(x.codigo) })),
    ],
  });
  const nota = el("small", "profiles-note");
  pais.append(nota);
  U.iconarLinhas(pais); // a linha da escolha não vem de campo(): o ícone entra aqui
  const pintar = () => {
    const c = pais.value;
    alvo.genero = genero.value;
    if (c === "antigo") {
      alvo.nacionalidadePais = "";
      alvo.nacionalidade = antigo;
    } else {
      alvo.nacionalidadePais = c || "";
      // Sem gênero, o texto antigo do mesmo país fica como estava (nada se perde); com gênero, a forma certa.
      alvo.nacionalidade = c
        ? genero.value
          ? Paises.nacionalidade(c, genero.value)
          : c === paisInicial
            ? textoInicial
            : ""
        : "";
    }
    nota.textContent =
      c && c !== "antigo"
        ? genero.value
          ? "No contrato: " + alvo.nacionalidade + "."
          : "Informe o gênero para a nacionalidade sair certa no contrato."
        : "";
  };
  genero.addEventListener("change", pintar);
  pais.addEventListener("change", pintar);
  pintar();
  return { genero: campo("Gênero", genero), pais };
}

/**
 * Bloco (quadro) com todos os dados de um responsável legal: cargo, dados pessoais para a qualificação em contrato, endereço e,
 * quando precisa, o representante legal dele. Peça única: Dados da Empresa e o responsável legal do cliente com contrato
 * (18/11/2026, Rodrigo). r: um responsável normalizado por responsaveisDe (o bloco altera r enquanto a pessoa digita).
 * aoMudar(): chamado quando o bloco ganha ou perde campos. titulo(cargo): o texto da moldura. semCargo, quem e quemLegal: para a
 * pessoa física com contrato, que não tem cargo e é chamada de "cliente" nos rótulos.
 */
function blocoResponsavel(
  r: Responsavel,
  {
    aoMudar = () => {},
    titulo: tituloDe = tituloDoResponsavel,
    semCargo = false,
    quem = "assinante",
    quemLegal = "assinante",
  }: OpcoesDoBloco = {},
) {
  const U = ui();
  const { el, botao, campo, entrada, seletor } = U;
  const texto = (valor: string, extra: object = {}) => entrada("text", valor || "", { maxLength: 120, ...extra });
  const falha: Record<string, string> = {
    "nao-encontrado": "não encontrado",
    indisponivel: "consulta indisponível agora",
  };
  const aoEnter = (buscar: (forcar: boolean) => unknown) => (ev: KeyboardEvent) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      ev.stopPropagation();
      buscar(true);
    }
  };
  // Sem quadro em volta dos quadros (29/11/2026, Rodrigo: o título de fora encavalava no de dentro): o bloco é só o grupo, o título
  // do responsável é o título do primeiro quadro (dados pessoais) e entre os quadros fica o espaço padrão.
  const bloco = el("div", "compras-etapa compras-largo");
  const titulo = el("legend", null, tituloDe(r.cargo));
  const cargo = seletor(CARGOS_EMPRESA, r.cargo, "Selecione");
  const nome = texto(r.nome);
  const whats = entrada("tel", r.whatsapp, { inputMode: "numeric", placeholder: "(00) 00000-0000" });
  mascara(whats, mascaraTelefone);
  const mail = entrada("email", r.email, { maxLength: 160, inputMode: "email", autocapitalize: "off" });
  mail.dataset["textoLivre"] = "1";
  cargo.addEventListener("change", () => {
    r.cargo = cargo.value;
    titulo.textContent = tituloDe(r.cargo);
  });
  nome.addEventListener("input", () => {
    r.nome = nome.value;
  });
  whats.addEventListener("input", () => {
    r.whatsapp = whats.value;
  });
  mail.addEventListener("input", () => {
    r.email = mail.value;
  });
  // Dados que um contrato pede para qualificar quem assina: nome completo, nacionalidade, estado civil,
  // profissão, RG, CPF e endereço (pedido do Rodrigo, 17/11/2026). Tudo opcional; o que vier preenchido é conferido.
  const liga = <C extends Controle>(input: C, chave: CampoDoResponsavel): C => ligar(input, r, chave);
  const cpf = liga(
    mascara(entrada("text", r.cpf, { inputMode: "numeric", placeholder: "000.000.000-00", maxLength: 14 }), cpfMask),
    "cpf",
  );
  const rg = liga(entrada("text", r.rg, { maxLength: 20, placeholder: "Ex: MG-00.000.000..." }), "rg");
  rg.dataset["textoLivre"] = "1";
  const rgOrgao = liga(entrada("text", r.rgOrgao, { maxLength: 20, placeholder: "Ex: SSP/MG..." }), "rgOrgao");
  rgOrgao.dataset["textoLivre"] = "1";
  const nac = camposNacionalidade(r);
  const estadoCivil = liga(seletor(ESTADOS_CIVIS, r.estadoCivil, "Selecione"), "estadoCivil");
  const profissao = liga(texto(r.profissao, { maxLength: 60, placeholder: "Ex: Empresário..." }), "profissao");
  const en = r.endereco;
  const rCep = ligar(
    mascara(entrada("text", en.cep, { inputMode: "numeric", placeholder: "00000-000", maxLength: 9 }), cepMask),
    en,
    "cep",
  );
  const rRua = ligar(texto(en.logradouro, { maxLength: 160 }), en, "logradouro");
  const rNumero = ligar(texto(en.numero, { maxLength: 20 }), en, "numero");
  const rCompl = ligar(texto(en.complemento, { maxLength: 80 }), en, "complemento");
  const rBairro = ligar(texto(en.bairro, { maxLength: 80 }), en, "bairro");
  const rCidade = ligar(texto(en.cidade, { maxLength: 80 }), en, "cidade");
  const rUf = ligar(seletor(UFS, en.uf, "UF"), en, "uf");
  const avisoCepR = el("p", "profiles-note compras-largo");
  avisoCepR.setAttribute("role", "status");
  let cepRFeito = digitos(en.cep);
  const buscarCepR = async (forcar: boolean) => {
    const nn = digitos(rCep.value);
    if (nn.length !== 8 || (nn === cepRFeito && !forcar)) return;
    const trocouCepR = Boolean(cepRFeito) || Boolean(forcar);
    cepRFeito = nn; // CEP diferente: o endereço novo substitui o antigo
    avisoCepR.textContent = "Buscando o endereço do CEP…";
    const res = await consultarCep(nn);
    if (digitos(rCep.value) !== nn) return;
    if ("erro" in res) {
      avisoCepR.textContent = "CEP " + falha[res.erro] + ": preencha o endereço à mão.";
      return;
    }
    (
      [
        [rRua, "logradouro"],
        [rBairro, "bairro"],
        [rCidade, "cidade"],
        [rUf, "uf"],
      ] as const
    ).forEach(([alvo, chave]) => {
      if (trocouCepR || (res.dados[chave] && !alvo.value.trim())) {
        alvo.value = res.dados[chave] || "";
        en[chave] = alvo.value;
      }
    });
    avisoCepR.textContent = trocouCepR
      ? "CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento."
      : "Endereço do CEP conferido. Confira e informe o número.";
  };
  rCep.addEventListener("input", () => buscarCepR(false));
  rCep.addEventListener("keydown", aoEnter(buscarCepR));
  // Dois quadros com borda dentro do bloco (pedido do Rodrigo, 17/11/2026): os dados pessoais e o endereço.
  const quadro = (legenda: string, ...nos: HTMLElement[]) => {
    const q = el("fieldset", "compras-fieldset compras-largo");
    q.append(el("legend", null, legenda), ...nos);
    return q;
  };
  const quadroPessoal = quadro(
    "",
    ...(semCargo ? [] : [campo("Cargo na empresa", cargo)]),
    campo("Nome completo do " + quem, nome),
    campo("CPF do " + quem, cpf),
    campo("RG do " + quem, rg),
    campo("Órgão emissor do RG", rgOrgao),
    nac.genero,
    nac.pais,
    campo("Estado civil", estadoCivil),
    campo("Profissão", profissao),
    campo("WhatsApp do " + quem, whats),
    campo("E-mail do " + quem, mail),
  );
  quadroPessoal.querySelector("legend")!.replaceWith(titulo);
  bloco.append(
    quadroPessoal,
    quadro(
      "Endereço do " + quemLegal,
      campo("CEP do " + quem + " *", rCep),
      campo("Rua / logradouro *", rRua),
      campo("Número *", rNumero),
      campo("Complemento *", rCompl),
      campo("Bairro *", rBairro),
      campo("Cidade *", rCidade),
      campo("UF *", rUf),
      avisoCepR,
    ),
  );
  /* Representante legal deste responsável: interruptor Sim/Não e, com Sim, o quadro com o motivo e um quadro por
     representante (pode haver mais de um, como pai e mãe). A data de nascimento só serve para o sistema avisar
     que a pessoa é menor de idade; não entra em contrato sozinha. */
  const rp0 = r.representacao;
  const nasc = liga(entrada("date", r.nascimento || ""), "nascimento");
  const avisoIdade = el("small", "profiles-note");
  const campoNasc = campo(
    "Data de nascimento",
    nasc,
    "Opcional. Serve para o sistema avisar quando o " + quem + " é menor de idade.",
  );
  campoNasc.append(avisoIdade);
  quadroPessoal.append(campoNasc);
  const quadroRep = el("fieldset", "compras-fieldset compras-largo");
  const tituloRep = el("legend", null, "");
  const motivo = seletor(MOTIVOS_REPRESENTACAO, rp0.motivo, "Selecione");
  const formaNota = el("small", "profiles-note");
  const campoMotivo = campo("Motivo da representação *", motivo);
  campoMotivo.classList.add("compras-largo");
  campoMotivo.append(formaNota);
  const caixaReps = el("div", "compras-etapa compras-largo");
  const maisRep = botao(
    "Adicionar representante",
    () => {
      rp0.representantes.push(representanteVazio(rp0.motivo));
      desenharReps();
      aoMudar();
    },
    "btn",
  );
  const linhaMaisRep = el("div", "compras-form-rodape compras-largo compras-empresa-remover");
  linhaMaisRep.append(maisRep);
  quadroRep.append(tituloRep, campoMotivo);
  /* A pergunta abre o quadro do representante (29/11/2026, Rodrigo): com Não, o quadro mostra só a pergunta (compras-so-pergunta, como
     "Preencher endereço"); com Sim, abre o motivo e, logo abaixo, o quadro de cada representante (um quadro ao lado do outro, sem quadro
     dentro de quadro) e o Adicionar representante. */
  const precisa = U.quadroSituacao("O " + quem + " precisa de alguém que assine por ele?", rp0.precisa, {
    textos: ["Sim", "Não"],
    dica:
      "Sim quando o " + quem + " é menor de idade, interditado ou falecido (espólio) e outra pessoa assina por ele.",
    aoMudar: (sim) => {
      rp0.precisa = sim;
      if (sim && !rp0.representantes.length) rp0.representantes.push(representanteVazio(rp0.motivo));
      desenharReps();
      pintarRep();
      aoMudar();
    },
  });
  precisa.classList.add("compras-largo");
  tituloRep.after(precisa);
  function pintarRep() {
    quadroRep.classList.toggle("compras-so-pergunta", !rp0.precisa);
    caixaReps.style.display = linhaMaisRep.style.display = rp0.precisa ? "" : "none";
    tituloRep.textContent = "Representante do " + quem;
    formaNota.textContent = rp0.motivo ? 'No contrato: "' + formaDaRepresentacao(rp0.motivo) + '…".' : "";
    const anos = idadeEm(r.nascimento, isoData(new Date()));
    avisoIdade.textContent =
      anos == null
        ? ""
        : anos < 18
          ? "Menor de idade (" + anos + " anos): precisa de alguém que assine por ele."
          : anos + " anos.";
  }
  function desenharReps() {
    caixaReps.replaceChildren(
      ...rp0.representantes.map((p, k) => {
        const caixa = el("fieldset", "compras-fieldset");
        const tit = el("legend", null, "");
        const pinta = () => {
          tit.textContent =
            "Representante" +
            (nomeEm(VINCULOS_REPRESENTANTE, p.vinculo) ? " — " + nomeEm(VINCULOS_REPRESENTANTE, p.vinculo) : "");
        };
        const lg = <C extends Controle>(input: C, chave: CampoDoRepresentante): C => ligar(input, p, chave);
        const vinc = lg(seletor(VINCULOS_REPRESENTANTE, p.vinculo, "Selecione"), "vinculo");
        vinc.addEventListener("change", pinta);
        const pNome = lg(texto(p.nome), "nome");
        const pCpf = lg(
          mascara(
            entrada("text", p.cpf, { inputMode: "numeric", placeholder: "000.000.000-00", maxLength: 14 }),
            cpfMask,
          ),
          "cpf",
        );
        const pRg = lg(entrada("text", p.rg, { maxLength: 20, placeholder: "Ex: MG-00.000.000..." }), "rg");
        pRg.dataset["textoLivre"] = "1";
        const pOrgao = lg(entrada("text", p.rgOrgao, { maxLength: 20, placeholder: "Ex: SSP/MG..." }), "rgOrgao");
        pOrgao.dataset["textoLivre"] = "1";
        const pNac = camposNacionalidade(p);
        const pCivil = lg(seletor(ESTADOS_CIVIS, p.estadoCivil, "Selecione"), "estadoCivil");
        const pProf = lg(texto(p.profissao, { maxLength: 60, placeholder: "Ex: Empresário..." }), "profissao");
        const pWhats = lg(
          entrada("tel", p.whatsapp, { inputMode: "numeric", placeholder: "(00) 00000-0000" }),
          "whatsapp",
        );
        mascara(pWhats, mascaraTelefone);
        const pMail = lg(
          entrada("email", p.email, { maxLength: 160, inputMode: "email", autocapitalize: "off" }),
          "email",
        );
        pMail.dataset["textoLivre"] = "1";
        const pe = p.endereco;
        const pCep = ligar(
          mascara(entrada("text", pe.cep, { inputMode: "numeric", placeholder: "00000-000", maxLength: 9 }), cepMask),
          pe,
          "cep",
        );
        const pRua = ligar(texto(pe.logradouro, { maxLength: 160 }), pe, "logradouro");
        const pNum = ligar(texto(pe.numero, { maxLength: 20 }), pe, "numero");
        const pCompl = ligar(texto(pe.complemento, { maxLength: 80 }), pe, "complemento");
        const pBairro = ligar(texto(pe.bairro, { maxLength: 80 }), pe, "bairro");
        const pCidade = ligar(texto(pe.cidade, { maxLength: 80 }), pe, "cidade");
        const pUf = ligar(seletor(UFS, pe.uf, "UF"), pe, "uf");
        const avisoCepP = el("p", "profiles-note compras-largo");
        avisoCepP.setAttribute("role", "status");
        let cepPFeito = digitos(pe.cep);
        // Mesma regra de todo CEP do sistema: número diferente (ou Enter) busca e troca rua, bairro, cidade e UF.
        const buscarCepP = async (forcar: boolean) => {
          const nn = digitos(pCep.value);
          if (nn.length !== 8 || (nn === cepPFeito && !forcar)) return;
          const trocouP = Boolean(cepPFeito) || Boolean(forcar);
          cepPFeito = nn;
          avisoCepP.textContent = "Buscando o endereço do CEP…";
          const res = await consultarCep(nn);
          if (digitos(pCep.value) !== nn) return;
          if ("erro" in res) {
            avisoCepP.textContent = "CEP " + falha[res.erro] + ": preencha o endereço à mão.";
            return;
          }
          (
            [
              [pRua, "logradouro"],
              [pBairro, "bairro"],
              [pCidade, "cidade"],
              [pUf, "uf"],
            ] as const
          ).forEach(([alvo, chave]) => {
            if (trocouP || (res.dados[chave] && !alvo.value.trim())) {
              alvo.value = res.dados[chave] || "";
              pe[chave] = alvo.value;
            }
          });
          avisoCepP.textContent = trocouP
            ? "CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento."
            : "Endereço do CEP conferido. Confira e informe o número.";
        };
        pCep.addEventListener("input", () => buscarCepP(false));
        pCep.addEventListener("keydown", aoEnter(buscarCepP));
        const pDoc = lg(seletor(DOCUMENTOS_REPRESENTACAO, p.documento, "Selecione"), "documento");
        const pProc = lg(entrada("text", p.processo, { maxLength: 40 }), "processo");
        pProc.dataset["textoLivre"] = "1";
        const pVal = lg(entrada("date", p.validade || ""), "validade");
        caixa.append(
          tit,
          campo("Vínculo com o " + quem, vinc),
          campo("Nome completo do representante *", pNome),
          campo("CPF do representante", pCpf),
          campo("RG do representante", pRg),
          campo("Órgão emissor do RG", pOrgao),
          pNac.genero,
          pNac.pais,
          campo("Estado civil", pCivil),
          campo("Profissão", pProf),
          campo("WhatsApp do representante", pWhats),
          campo("E-mail do representante", pMail),
          campo("CEP do representante *", pCep),
          campo("Rua / logradouro *", pRua),
          campo("Número *", pNum),
          campo("Complemento *", pCompl),
          campo("Bairro *", pBairro),
          campo("Cidade *", pCidade),
          campo("UF *", pUf),
          avisoCepP,
          campo("Documento que comprova", pDoc),
          campo("Número do processo", pProc, "Quando houver (tutela, curatela ou inventário)."),
          campo("Validade do documento", pVal, "Curatela provisória tem prazo. Vazio = sem prazo."),
        );
        if (rp0.representantes.length > 1) {
          const tirarRep = botao(
            "Remover",
            () => {
              rp0.representantes.splice(k, 1);
              desenharReps();
              aoMudar();
            },
            "btn secondary acao-do-quadro acao-apagar",
          );
          // O Remover fica dentro do quadro, na última linha, como o Editar da Revisão (29/11/2026, Rodrigo).
          const peRep = el("div", "compras-form-rodape compras-largo compras-empresa-remover compras-acoes-do-bloco");
          peRep.append(tirarRep);
          caixa.append(peRep);
        }
        pinta();
        return caixa;
      }),
    );
  }
  motivo.addEventListener("change", () => {
    rp0.motivo = motivo.value;
    // O motivo sugere o vínculo de quem ainda não tem um (curador, inventariante).
    rp0.representantes.forEach((p) => {
      if (!p.vinculo) p.vinculo = VINCULO_SUGERIDO[rp0.motivo] || "";
    });
    desenharReps();
    pintarRep();
    aoMudar();
  });
  nome.addEventListener("input", pintarRep);
  const aoMudarNascimento = () => {
    const anos = idadeEm(r.nascimento, isoData(new Date()));
    // Menor de idade: liga a representação e sugere o motivo pela idade; a pessoa confere.
    if (anos != null && anos < 18 && !rp0.precisa) {
      rp0.precisa = true;
      precisa.ativo = true;
      if (!rp0.motivo) {
        rp0.motivo = anos < 16 ? "menor-16" : "menor-16-18";
        motivo.value = rp0.motivo;
      }
      if (!rp0.representantes.length) rp0.representantes.push(representanteVazio(rp0.motivo));
      desenharReps();
      aoMudar();
    }
    pintarRep();
  };
  nasc.addEventListener("input", aoMudarNascimento);
  nasc.addEventListener("change", aoMudarNascimento);
  desenharReps();
  pintarRep();
  bloco.append(quadroRep, caixaReps, linhaMaisRep);
  return bloco;
}

export function ligarEmpresa() {
  site()["CicluzEmpresa"] = {
    blocoResponsavel,
    lerResponsavel,
    responsaveisDe,
    ESTADOS_CIVIS,
    VINCULOS,
    CARGOS_EMPRESA,
    todas,
    dados: () => todas()[0] || null,
  };
}
