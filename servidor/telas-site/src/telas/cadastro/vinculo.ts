import { flushSync } from "react-dom";
import { site, type Pessoa } from "../../site/globais.ts";
import { dobrar } from "../../site/formato.ts";
import { criarLoja } from "../../site/loja.ts";
import * as API from "../completo/api.ts";
import { coletar, type DadosParciais } from "../completo/dados.ts";
import * as E from "./etapas.ts";
import { perguntar } from "./perguntar.tsx";
import { cpfMascarado } from "./ponte.ts";
import * as R from "./registro.ts";

// DES - Completo Colaborador C/Dependente: de quem é o cadastro aberto (a escolha do Cadastro Simples, o link demonstrativo ou a lista), o que
// vem do servidor e a gravação. O vínculo é pelo id. Sem pessoa escolhida, o CPF acha o cadastro (e pergunta se completa esse) ou cria o
// candidato. Antes em dist/people.js.

export type EstadoDoVinculo = {
  /** De quem é o cadastro; "perdido": o link não existe neste navegador. */
  pessoa: { id: string; nome: string; concluido: boolean } | "perdido" | null;
  escolhida: string;
  busca: string;
  /** O que a gravação ou a leitura está fazendo. */
  andamento: string;
  /** Sobe quando o cadastro é relido, para refazer as opções. */
  leitura: number;
};
type DaTela = {
  form: HTMLFormElement;
  preencher: (dados: DadosParciais | null) => void;
  irPara: (etapa: number) => void;
  /** Um cadastro foi concluído: a lista se refaz. */
  aoGravar: () => void;
};

export const podeSeguir = (p: Pessoa) => E.emAdmissao(p) && E.prontoParaCompleto(p, R.lidos().exams);

export function criarVinculo({ form, preencher, irPara, aoGravar }: DaTela) {
  const loja = criarLoja<EstadoDoVinculo>({ pessoa: null, escolhida: "", busca: "", andamento: "", leitura: 0 });
  const mudar = (parcial: Partial<EstadoDoVinculo>) => flushSync(() => loja.mudar(parcial));
  let aberto: string | null = null;
  let versao: number | null = null;
  /** A abertura que está gravando agora. */
  let gravando = -1;
  /** Sobe a cada pessoa aberta: a resposta de uma gravação não mexe no formulário que já é de outra. */
  let abertura = 0;
  const resumo = (id: string | null) => {
    const p = R.porId(id);
    return p ? { id: p.id, nome: p.name, concluido: p.complete?.status === "concluido" } : null;
  };

  /** Só o que o Cadastro Simples já tem; o CPF, só inteiro. */
  const doSimples = (p: Pessoa): DadosParciais => ({
    pessoais: {
      nomeCompleto: p.name || "",
      cpf: p.cpf && !p.cpf.includes("•") ? (site().CicluzFieldRules?.cpfMask(p.cpf) ?? p.cpf) : "",
      nascimento: p.birthDate || "",
    },
    endereco: {
      telefone: p.whatsapp ? (site().CicluzPhoneBR?.mask(p.whatsapp) ?? p.whatsapp) : "",
      email: p.email || "",
    },
  });

  /** Liga (ou desliga, com null) o formulário à pessoa; trazer: preenche com o Simples e busca o Completo no servidor. */
  async function ligar(id: string | null, trazer: boolean) {
    aberto = id;
    abertura++;
    versao = null;
    mudar({ pessoa: resumo(id), escolhida: id ?? "" });
    // Os blocos de foto guardam o arquivo na pessoa (telas/documentos/captura.ts).
    document.dispatchEvent(new CustomEvent("cicluz-complete-bound", { detail: { id } }));
    const p = R.porId(id);
    if (!id || !trazer || !p) return;
    preencher(doSimples(p));
    irPara(0);
    mudar({ andamento: `Buscando o Cadastro Completo de ${p.name} no servidor…` });
    const r = await API.ler(id);
    // O formulário trocou de pessoa durante a leitura.
    if (aberto !== id) return;
    if (!r.ok) return mudar({ andamento: r.erro });
    const c = r.data.completo;
    if (!c)
      return mudar({
        andamento: `Dados já cadastrados de ${p.name} preenchidos. Complete as demais informações.`,
      });
    preencher(c.dados ?? null);
    versao = c.versao ?? null;
    mudar({ andamento: `Cadastro Completo de ${p.name} aberto do servidor.` });
  }

  /** Algum campo do formulário já tem texto (os seletores nascem com valor e não contam). */
  const temDigitado = () =>
    [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name],textarea[name]")].some(
      (x) => !["file", "checkbox", "radio", "hidden"].includes(x.type) && x.value,
    );
  function escolher(id: string) {
    if (!id) return void ligar(null, false);
    if (aberto || !temDigitado()) return void ligar(id, true);
    perguntar(
      "Substituir os dados digitados?",
      "Os dados já digitados neste formulário serão trocados pelos do Cadastro Simples.",
      "Substituir",
      () => {
        void ligar(id, true);
        return null;
      },
    );
  }

  /* ---------- Gravar ---------- */
  type Completo = { versao?: number; atualizadoEm?: string; dependentes?: number };
  async function concluir(id: string, c: Completo, daAbertura: number) {
    await R.sincronizar();
    R.marcarCompleto(id, c);
    aoGravar();
    if (daAbertura !== abertura) return;
    aberto = id;
    versao = c.versao ?? null;
    mudar({
      pessoa: resumo(id),
      escolhida: id,
      andamento:
        `Cadastro Completo gravado no servidor para ${R.porId(id)?.name || "o colaborador"}. ` +
        "Próximo passo: ativação pelo DP em Colaboradores Cadastrados.",
    });
  }
  /** Um clique duplo no Salvar não manda duas gravações. */
  async function gravar() {
    const minha = abertura;
    if (gravando === minha) return;
    gravando = minha;
    try {
      await mandar(minha);
    } finally {
      if (gravando === minha) gravando = -1;
    }
  }
  async function mandar(daAbertura: number) {
    const dados = coletar(form);
    /** Com outra pessoa já aberta, o recado diz de quem é a gravação. */
    const avisar = (recado: string) =>
      mudar({
        andamento:
          daAbertura === abertura
            ? recado
            : `Cadastro Completo de ${dados.pessoais["nomeCompleto"] || "outra pessoa"}: ${recado}`,
      });
    avisar("Gravando no servidor…");
    if (aberto) {
      const id = aberto;
      const r = await API.gravar(id, dados, versao);
      return r.ok ? concluir(id, r.data.completo, daAbertura) : avisar(r.erro);
    }
    const r = await API.gravarSemVinculo(dados);
    if (r.ok) return concluir(r.data.id, r.data.completo, daAbertura);
    const id = r.detalhes?.id;
    if (r.codigo !== "COLABORADOR_CPF_REPETIDO" || !id) return avisar(r.erro);
    const nome = r.detalhes?.nome || "esta pessoa";
    const atual = await API.ler(id);
    if (!atual.ok) return avisar(atual.erro);
    const ja = atual.data.completo;
    avisar(`Nada foi gravado: este CPF já tem cadastro. Confirme para completar o cadastro de ${nome}.`);
    perguntar(
      "Já existe cadastro com este CPF",
      `O CPF é de ${nome}. ` +
        (ja ? "Esse cadastro já tem Cadastro Completo, que será trocado por estes dados. " : "") +
        `Completar o cadastro de ${nome} com estes dados?`,
      "Completar",
      async () => {
        const g = await API.gravar(id, dados, ja?.versao ?? null);
        if (!g.ok) return g.erro;
        await concluir(id, g.data.completo, daAbertura);
        return null;
      },
    );
  }

  window.addEventListener("cicluz-pessoas-atualizadas", () => mudar({ leitura: loja.ler().leitura + 1 }));

  return {
    loja,
    escolher,
    gravar,
    buscar: (busca: string) => mudar({ busca }),
    /** Quem já pode seguir para o Completo, por nome, com o CPF mascarado; quem está escolhido fica mesmo fora da busca. */
    opcoes({ busca, escolhida }: EstadoDoVinculo) {
      const q = dobrar(busca);
      const digitos = busca.replace(/\D/g, "");
      return R.lidos()
        .people.filter(podeSeguir)
        .filter((p) => p.id === escolhida || dobrar(p.name).includes(q) || (digitos && p.cpf?.includes(digitos)))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((p) => ({ id: p.id, texto: p.name + (p.cpf ? " · " + cpfMascarado(p.cpf) : "") }));
    },
    concluirPeloBotao: () => form.requestSubmit(),
    /** Abre o formulário em branco, sem pessoa. */
    abrirNovo() {
      preencher(null);
      mudar({ andamento: "" });
      irPara(0);
      void ligar(null, false);
    },
    abrirPessoa: (id: string) => void ligar(id, true),
    desligar: () => void ligar(null, false),
    /** O link aberto não é de ninguém deste navegador. */
    linkPerdido() {
      void ligar(null, false);
      mudar({ pessoa: "perdido" });
    },
  };
}
export type Vinculo = ReturnType<typeof criarVinculo>;
