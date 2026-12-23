import { dataBR } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import { receberArquivo } from "./arquivos.ts";
import { PESSOAIS } from "./categorias.ts";
import { pessoaPorId } from "./controle.ts";
import { anexarPessoal, ler, pessoaisDe, type QualPessoal } from "./dados.ts";

// Cadastro Completo: os blocos de foto (base/pecas/captura-de-documento.ts) guardam o arquivo na pessoa para quem o formulário foi aberto.
// O bloco com seletor de tipo é o do documento de identificação: ele também lê a foto e preenche nome, CPF e nascimento.

type Lado = "frente" | "verso" | "unica" | undefined;
type Lidos = { name?: string; cpf?: string; birth?: string };
type DoSite = {
  CicluzDocCapture?: {
    tipo(bloco: Element): string;
    estado(bloco: Element, o: { texto?: string; ativo?: boolean }): void;
  };
  CicluzIdentityReader?: { extract(texto: string): Lidos };
  CicluzOccurrenceReader?: { read(arquivo: File, andamento: (pct: number) => void): Promise<{ text: string }> };
};
const doSite = () => window as unknown as DoSite;
const estado = (bloco: Element, texto: string, ativo = true) =>
  doSite().CicluzDocCapture?.estado(bloco, { texto, ativo });

async function guardar(pessoaId: string, qual: QualPessoal, arquivo: File): Promise<string | null> {
  if (!pessoaPorId(pessoaId)) return "Candidato não encontrado neste navegador.";
  const r = await receberArquivo(arquivo);
  if ("erro" in r) return r.erro;
  return anexarPessoal(pessoaId, qual, r.ficha) ? null : "Não foi possível salvar o registro neste navegador.";
}

export function ligarCaptura() {
  const form = document.getElementById("cadastro-completo");
  if (!form) return;
  let pessoaId: string | null = null;
  const nota = form.querySelector(".form-note:not(.people-complete-banner)");
  const textoDaNota = nota?.textContent ?? "";
  const leFoto = (bloco: Element) => !!bloco.querySelector(".doc-capture-type");
  const rotuloDe = (i: Element) => i.closest("label")?.textContent ?? "";

  /** O documento do bloco: o tipo escolhido (ou o título dele), de quem é e, com dois lados, qual lado. */
  function documentoDo(bloco: Element, lado?: Lado) {
    const titulo = (bloco.querySelector("strong")?.textContent ?? "")
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .replace(/\s*—\s*documento solicitado$/i, "")
      .replace(/\s*\*$/, "")
      .trim();
    const base = doSite().CicluzDocCapture?.tipo(bloco) || titulo;
    const docType = lado === "frente" || lado === "verso" ? `${base} (${lado})` : base;
    const dep = bloco.closest(".dep-card");
    if (!dep) return { base, docType, owner: "colaborador" as const, dependent: null };
    const nome = [...dep.querySelectorAll("input")].find((i) => /^\s*nome/i.test(rotuloDe(i)));
    return {
      base,
      docType,
      owner: "dependente" as const,
      dependent: [...form!.querySelectorAll(".dep-card")].indexOf(dep),
      dependentName: nome?.value.trim() ?? "",
    };
  }

  const campo = (re: RegExp) => {
    const achados = [...form.querySelectorAll("input")].filter((i) => !i.closest(".dep-card") && re.test(rotuloDe(i)));
    return achados.find((i) => i.dataset["dateNative"]) ?? achados[0];
  };
  /** Preenche o formulário. Com a pessoa já escolhida, só completa campo vazio e conta o que ficou diferente do documento. */
  function preencher(lidos: Lidos) {
    const feitos: string[] = [];
    const mantidos: string[] = [];
    const por = (re: RegExp, valor: string | undefined, nome: string) => {
      const i = campo(re);
      if (!i || !valor) return;
      if (pessoaId && i.value) {
        if (i.value.replace(/\D/g, "") !== valor.replace(/\D/g, "") && i.value !== valor) mantidos.push(nome);
        return;
      }
      i.value = valor;
      i.dispatchEvent(new Event("input", { bubbles: true }));
      i.dispatchEvent(new Event("change", { bubbles: true }));
      feitos.push(nome);
    };
    por(/^\s*nome completo/i, lidos.name, "nome");
    por(/^\s*cpf/i, lidos.cpf && (site().CicluzFieldRules?.cpfMask(lidos.cpf) ?? lidos.cpf), "CPF");
    por(/nascimento/i, lidos.birth && dataBR(lidos.birth), "data de nascimento");
    return (
      (feitos.length
        ? "Preenchido: " + feitos.join(", ") + ". Confira antes de seguir."
        : mantidos.length
          ? "Os campos já estavam preenchidos."
          : "Não consegui ler este documento; preencha à mão.") +
      (mantidos.length ? " Mantido o que já estava (diferente do documento): " + mantidos.join(", ") + "." : "")
    );
  }

  function pintar() {
    ler();
    if (nota)
      nota.textContent = pessoaId
        ? "Os dados preenchidos e os documentos anexados ficam salvos somente neste navegador e aparecem em Pastas Documentos → Documentos Colaboradores → " +
          PESSOAIS.nome +
          "."
        : textoDaNota;
    for (const bloco of form!.querySelectorAll(".doc-capture")) {
      if (!pessoaId) {
        const le = leFoto(bloco);
        estado(
          bloco,
          le
            ? "Os dados são preenchidos pela foto; o arquivo só é guardado ao abrir pelo link do candidato."
            : "Disponível ao abrir pelo link do candidato",
          le,
        );
        continue;
      }
      const d = documentoDo(bloco);
      const anexados = pessoaisDe(pessoaId).filter(
        (r) =>
          r.owner === d.owner &&
          (r.dependent ?? null) === d.dependent &&
          (r.docType === d.base || r.docType.startsWith(d.base + " (")),
      );
      estado(
        bloco,
        anexados.map((r) => `${r.docType}: anexado em ${dataBR(r.at.slice(0, 10))} · ${r.file.name}`).join(" | ") ||
          "Nenhum arquivo anexado",
      );
    }
  }

  // A frente e o verso são duas fotos: o que a frente leu vale, e o verso completa.
  const lidos = new WeakMap<Element, { dono: string | null; dados: Lidos }>();
  async function lerFoto(bloco: Element, arquivo: File, lado: Lado, base: string, dono: string | null) {
    estado(bloco, `Lendo o ${base}…`, false);
    try {
      const { text } = await doSite().CicluzOccurrenceReader!.read(arquivo, (pct) =>
        estado(bloco, `Lendo o ${base}… ${pct}%`, false),
      );
      const daFoto = Object.entries(doSite().CicluzIdentityReader!.extract(text)).filter(([, v]) => v);
      const anterior = lidos.get(bloco);
      const daFrente = Object.entries((lado === "verso" && anterior?.dono === dono && anterior.dados) || {}).filter(
        ([, v]) => v,
      );
      const tudo: Lidos = Object.fromEntries([...daFoto, ...daFrente]);
      lidos.set(bloco, { dono, dados: tudo });
      // O formulário trocou de pessoa durante a leitura: os dados não são dela.
      return pessoaId === dono ? preencher(tudo) : "";
    } catch {
      return "Não foi possível ler a foto neste aparelho; preencha à mão.";
    }
  }

  document.addEventListener("cicluz-complete-bound", (e) => {
    pessoaId = (e as CustomEvent<{ id?: string } | null>).detail?.id || null;
    pintar();
  });
  form.addEventListener("click", (e) => {
    if ((e.target as Element).closest("#add-dependent")) setTimeout(pintar, 0);
  });
  form.addEventListener("doc-capture", (e) => {
    const { file, block, side } = (e as CustomEvent<{ file: File; block: Element; side: Lado }>).detail;
    // A pessoa e o documento são os do momento da foto: a leitura demora, e o formulário pode trocar de pessoa no meio.
    const { base, ...qual } = documentoDo(block, side);
    const dono = pessoaId;
    void (async () => {
      const aviso = leFoto(block) ? await lerFoto(block, file, side, base, dono) : "";
      if (!dono) return pessoaId ? pintar() : estado(block, aviso);
      estado(block, "Guardando…", false);
      const erro = await guardar(dono, qual, file);
      pintar();
      if (erro || (aviso && pessoaId === dono)) estado(block, erro || aviso);
    })();
  });
}
