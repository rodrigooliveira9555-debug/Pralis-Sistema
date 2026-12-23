import type { TURNOS_COLABORADOR } from "@cicluz/shared/dp/colaboradores.ts";
import type { PostosDpResposta } from "@cicluz/shared/dp/postos.ts";
import { flushSync } from "react-dom";
import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR, dobrar, hoje, lerData } from "../../site/formato.ts";
import { criarLoja } from "../../site/loja.ts";
import * as API from "./api.ts";
import { lerDocumento, type LidoDoDocumento } from "./leitor-de-documento.ts";
import { perguntar } from "./perguntar.tsx";
import * as R from "./registro.ts";
import { conferirSimples } from "./simples-regras.ts";

// DES - Simples Colaborador, a primeira etapa da admissão: o andamento do formulário (quem está aberto, o que falta, a gravação). Os campos de
// texto não são controlados pelo React, porque as máscaras do site escrevem neles; os seletores são. Antes em dist/people.js.

export const TURNOS: (typeof TURNOS_COLABORADOR)[number][] = ["Manhã", "Tarde", "Integral"];
/** Já existe cadastro com este CPF: de quem é e, sendo candidato, o botão abre o cadastro dele. */
type Repetido = { id: string; texto: string; candidato: boolean };
export type EstadoDoSimples = {
  /** O nome de quem está aberto; vazio no cadastro novo. */
  nomeAberto: string;
  postoId: string;
  buscaPosto: string;
  turno: string;
  /** Os postos do Organograma: cargo · horário · lugar, em ordem. */
  postos: { id: string; texto: string }[];
  cpfTravado: boolean;
  podeGravar: boolean;
  repetido: Repetido | null;
  erro: string;
  aviso: string;
};
const EM_BRANCO = { nomeAberto: "", postoId: "", turno: "", cpfTravado: false, repetido: null, erro: "" };
const SITUACAO: Record<string, string> = {
  ATIVO: "colaborador ativo",
  INATIVO: "colaborador inativo",
  CANDIDATO: "candidato em admissão",
};

/** Postos do Organograma Multifuncional: cargo · horário · caminho do lugar. */
export function postosComCaminho({ lugares, postos }: Pick<PostosDpResposta, "lugares" | "postos">) {
  const porLugar = new Map(lugares.map((l) => [l.id, l]));
  const caminho = (id: string) => {
    const nomes: string[] = [];
    for (let l = porLugar.get(id); l; l = l.paiId ? porLugar.get(l.paiId) : undefined) nomes.unshift(l.nome);
    return nomes.join(" › ");
  };
  return postos
    .map((p) => ({
      id: p.id,
      texto: [p.cargoNome || "Cargo sem nome", p.horarioNome, caminho(p.localId)].filter(Boolean).join(" · "),
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, "pt-BR"));
}

type LeitorDeFoto = { read(foto: File, andamento: (pct: number) => void): Promise<{ text: string }> };
const leitorDeFoto = () => (window as unknown as { CicluzOccurrenceReader?: LeitorDeFoto }).CicluzOccurrenceReader;

export function criarSimples(aoGravar: () => void) {
  const loja = criarLoja<EstadoDoSimples>({ ...EM_BRANCO, buscaPosto: "", postos: [], podeGravar: false, aviso: "" });
  const mudar = (parcial: Partial<EstadoDoSimples>) => flushSync(() => loja.mudar(parcial));
  const campo = () => ({ current: null as HTMLInputElement | null });
  const nascimento = campo();
  const campos = {
    nome: campo(),
    cpf: campo(),
    whatsapp: campo(),
    email: campo(),
    nascimento: { ref: nascimento, iso: () => lerData(nascimento.current?.value ?? "") },
  };
  const texto = (c: { current: HTMLInputElement | null }) => c.current?.value ?? "";
  const por = (c: { current: HTMLInputElement | null }, valor: string) => {
    if (c.current) c.current.value = valor;
  };
  /** A data escrita pela tela é válida: a marca de erro do que se digitou antes sai junto. */
  const porNascimento = (iso: string | undefined) => {
    por(nascimento, iso ? dataBR(iso) : "");
    nascimento.current?.setCustomValidity("");
  };
  const digitos = (v: string) => v.replace(/\D/g, "");
  const comMascara = (cpf: string) => site().CicluzFieldRules?.cpfMask(cpf) ?? cpf;

  let aberto: string | null = null;
  let mexido = false;
  let gravando = false;
  /** O que a foto já leu, só do formulário aberto agora: a cada abertura começa de novo. */
  let lido: LidoDoDocumento = {};
  let abertura = 0;
  /** Os dados entraram e a releitura falhou: a versão daqui está velha. */
  let faltaReler = false;
  const travado = () => !!aberto && R.porId(aberto)?.status !== "CANDIDATO";
  const podeGravar = () => !gravando && !R.falhou() && R.podeEditar();

  /* ---------- Quem está no formulário ---------- */
  function preencher(p: Pessoa | null | undefined) {
    aberto = p?.id ?? null;
    lido = {};
    abertura++;
    por(campos.nome, p?.name || "");
    por(campos.cpf, p?.cpf ? comMascara(p.cpf) : "");
    por(campos.whatsapp, p?.whatsapp ? (site().CicluzPhoneBR?.mask(p.whatsapp) ?? p.whatsapp) : "");
    por(campos.email, p?.email || "");
    porNascimento(p?.birthDate);
    mexido = false;
    mudar({
      ...EM_BRANCO,
      nomeAberto: p?.name || "",
      postoId: p?.postoId || "",
      turno: p?.shift || "",
      cpfTravado: travado(),
      podeGravar: podeGravar(),
    });
  }
  /** Abre o cadastro da pessoa (ou um novo), sem perguntar. */
  function abrir(id: string | null) {
    R.carregar();
    const p = R.porId(id);
    preencher(p);
    const pronto = "Cadastro já marcado como OK; alterações salvas continuam válidas.";
    mudar({ aviso: !p ? "" : p.simple?.status === "ok" ? pronto : "Complete os campos e salve." });
  }
  function novo() {
    preencher(null);
    mudar({ aviso: "" });
  }
  /** Com alteração não salva, pergunta antes de seguir. */
  function descartarE(seguir: () => void, texto: string) {
    if (!mexido) return seguir();
    perguntar("Descartar alterações?", texto, "Descartar", () => {
      seguir();
      return null;
    });
  }
  const abrirOutra = (id: string) => {
    if (aberto === id) abrir(id);
    else descartarE(() => abrir(id), "As alterações não salvas serão descartadas.");
  };
  function cancelar() {
    if (!mexido) {
      preencher(null);
      mudar({ aviso: "Nenhuma alteração pendente." });
      return;
    }
    perguntar(
      "Cancelar edição?",
      "As alterações não salvas serão descartadas. Nenhum cadastro salvo é excluído e o status do candidato não muda.",
      "Descartar alterações",
      () => {
        if (aberto) abrir(aberto);
        else preencher(null);
        mudar({ aviso: "Alterações descartadas." });
        return null;
      },
    );
  }

  /* ---------- Um cadastro por CPF ---------- */
  function conferirRepetido() {
    const cpf = digitos(texto(campos.cpf));
    const outra = cpf.length === 11 ? R.lidos().people.find((p) => p.cpf === cpf && p.id !== aberto) : undefined;
    mudar({
      repetido: outra
        ? {
            id: outra.id,
            candidato: outra.status === "CANDIDATO",
            texto: `Já existe cadastro com este CPF: ${outra.name} (${SITUACAO[outra.status] ?? "cadastro cancelado"}).`,
          }
        : null,
    });
    return !!outra;
  }
  function irParaRepetido(r: Repetido) {
    if (!r.candidato) return site().showCollaborators?.({ personId: r.id });
    mexido = false;
    abrir(r.id);
  }

  /* ---------- Gravar ---------- */
  function lerCampos() {
    return {
      nome: texto(campos.nome).trim(),
      cpf: digitos(texto(campos.cpf)),
      whatsapp: digitos(texto(campos.whatsapp)),
      email: texto(campos.email).trim(),
      nascimento: campos.nascimento.iso(),
      turno: loja.ler().turno,
    };
  }
  function salvar() {
    if (gravando) return;
    R.carregar();
    mudar({ erro: "", aviso: "" });
    const c = lerCampos();
    const erros = conferirSimples({ ...c, dataDigitada: !!texto(nascimento) }, hoje(), conferirRepetido);
    if (erros.length) return mudar({ erro: erros.join(" ") });
    if (aberto) return void gravar(c);
    perguntar(
      "Salvar Cadastro?",
      `O Cadastro Simples de ${c.nome} será salvo e concluído (OK), e o candidato ficará disponível no Exame Admissional.`,
      "Salvar Cadastro",
      async () => {
        await gravar(c);
        return null;
      },
    );
  }
  async function gravar(c: ReturnType<typeof lerCampos>) {
    const minha = abertura;
    const id = aberto;
    const semCpf = travado();
    const postoId = loja.ler().postoId || null;
    gravando = true;
    mudar({ podeGravar: false });
    if (faltaReler) faltaReler = !(await R.reler());
    const atual = R.porId(id);
    const r = atual ? await API.alterarSimples(atual, c, postoId, semCpf) : await API.criarSimples(c, postoId);
    gravando = false;
    if ("erro" in r) {
      let erro = r.erro;
      // Só o posto foi recusado: relê, para o próximo Salvar levar a versão nova.
      if (r.dadosGravados) {
        faltaReler = !(await R.reler());
        erro = "Os dados foram gravados, mas o posto não mudou. " + erro.replace(" Nada foi gravado.", "");
      }
      // O formulário já é de outra pessoa: o aviso diz de quem é e nada do que está digitado muda.
      if (minha !== abertura) return mudar({ podeGravar: podeGravar(), aviso: `Cadastro de ${c.nome}: ${erro}` });
      if (r.dadosGravados) return mudar({ podeGravar: podeGravar(), erro });
      const repetido = r.repetido ? { id: r.repetido, candidato: true, texto: r.erro } : null;
      return mudar({ podeGravar: podeGravar(), ...(repetido ? { repetido } : { erro: r.erro }) });
    }
    await R.reler();
    R.anotar(r.id, atual ? "Cadastro Simples alterado." : "Candidato incluído pelo Cadastro Simples.");
    if (minha === abertura) preencher(R.porId(r.id));
    aoGravar();
    mudar({
      podeGravar: podeGravar(),
      aviso: atual
        ? "Cadastro salvo: " + c.nome + "."
        : "Cadastro Simples concluído: " + c.nome + " está disponível no Exame Admissional.",
    });
  }

  /* ---------- Foto do documento: o aparelho lê e só preenche os campos (nada sai do navegador nem é guardado aqui) ---------- */
  async function lerFoto(
    foto: File,
    lado: string | undefined,
    estado: (texto: string, ativo: boolean) => void,
    tipo: string,
  ) {
    const minha = abertura;
    estado(`Lendo o ${tipo}…`, false);
    try {
      const { text } = await leitorDeFoto()!.read(foto, (pct) => estado(`Lendo o ${tipo}… ${pct}%`, false));
      // O formulário trocou de pessoa durante a leitura: a foto era da outra.
      if (minha !== abertura) return estado("", true);
      // A frente e o verso são duas fotos: o que a frente leu vale, e o verso completa.
      lido = { ...lerDocumento(text), ...(lado === "verso" ? lido : {}) };
      const feitos: string[] = [];
      if (lido.name) feitos.push("nome");
      if (lido.cpf) feitos.push("CPF");
      if (lido.birth) feitos.push("data de nascimento");
      if (lido.name) por(campos.nome, lido.name);
      if (lido.cpf) por(campos.cpf, comMascara(lido.cpf));
      if (lido.birth) porNascimento(lido.birth);
      // O site confere e marca os campos pelo evento de digitação.
      for (const c of [campos.nome, campos.cpf]) c.current?.dispatchEvent(new Event("input", { bubbles: true }));
      estado(
        feitos.length
          ? "Preenchido: " + feitos.join(", ") + ". Confira antes de salvar."
          : "Não consegui ler este documento. Tire outra foto, de frente, com boa luz e sem reflexo.",
        true,
      );
    } catch {
      estado("Não foi possível ler a foto neste aparelho. Preencha os campos à mão.", true);
    }
  }

  // A permissão chega com a leitura do servidor, que pode terminar com o formulário já aberto.
  window.addEventListener("cicluz-pessoas-atualizadas", () => mudar({ podeGravar: podeGravar() }));

  return {
    loja,
    campos,
    abrir,
    novo,
    cancelar,
    salvar,
    lerFoto,
    irParaRepetido,
    abrirOutra,
    /** Volta à lista: com alteração não salva, pergunta; o formulário fica em branco. */
    sair: (seguir: () => void) =>
      descartarE(() => {
        novo();
        seguir();
      }, "As alterações não salvas serão descartadas. Nenhum cadastro salvo é excluído."),
    mexeu: () => {
      mexido = true;
      if (loja.ler().erro) mudar({ erro: "" });
    },
    /** Depois que a máscara do site escreveu no campo. */
    digitouCpf: () => queueMicrotask(conferirRepetido),
    escolher: (parcial: Partial<Pick<EstadoDoSimples, "postoId" | "turno">>) => {
      mexido = true;
      mudar({ ...parcial, erro: "" });
    },
    buscarPosto: (buscaPosto: string) => mudar({ buscaPosto }),
    /** O posto escolhido fica na lista mesmo fora da busca, ou fora do organograma. */
    postosDaBusca({ postos, postoId, buscaPosto }: EstadoDoSimples) {
      const q = dobrar(buscaPosto);
      const achados = postos.filter((p) => p.id === postoId || dobrar(p.texto).includes(q));
      if (postoId && !postos.some((p) => p.id === postoId))
        achados.push({ id: postoId, texto: R.porId(aberto)?.jobName || "Posto fora do organograma" });
      return achados;
    },
    /** A tela apareceu: relê os postos; a pessoa que saiu do cadastro sai do formulário. */
    async aoAbrir() {
      R.carregar();
      if (aberto && !R.porId(aberto)) preencher(null);
      const r = await API.lerPostosDoOrganograma();
      if (r) mudar({ postos: postosComCaminho(r) });
    },
  };
}
export type ControleDoSimples = ReturnType<typeof criarSimples>;
