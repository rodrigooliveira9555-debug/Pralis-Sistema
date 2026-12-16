import { dataBR, lerData } from "../../site/formato.ts";
import type { ControleOcorrencias } from "./controle.ts";
import * as R from "./regras.ts";
import { doSite, type Achado, type Leitura } from "./site.ts";
import type { Anexo } from "./tipos.ts";
import { dados, soltar } from "./dados.ts";

// Anexos da ocorrência e a leitura do documento (como em dist/occurrences.js): JPG, PNG ou PDF até 10 MB, só na memória desta página.
// Ao anexar, a leitura local começa sozinha (dist/occurrence-reader.js); o que ela acha são sugestões, conferidas numa janela antes de
// ir ao formulário (JanelaDaLeitura). Valor digitado à mão nunca é trocado sem a pessoa marcar.

const ACEITOS = ["image/jpeg", "image/png", "application/pdf"];
const MAXIMO = 10 * 1024 * 1024;
let lendoAgora = false;
const novoId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export function adicionar(ctl: ControleOcorrencias, arquivos: File[], troca?: number) {
  const e = ctl.loja.ler();
  const lista = [...e.anexos],
    antes = new Set(lista),
    recusados: string[] = [];
  for (const file of arquivos) {
    if (!ACEITOS.includes(file.type)) {
      recusados.push(file.name + " (formato não aceito)");
      continue;
    }
    if (file.size > MAXIMO) {
      recusados.push(file.name + " (acima de 10 MB)");
      continue;
    }
    const item: Anexo = {
      id: novoId(),
      file,
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
    };
    if (troca !== undefined) {
      const velho = lista[troca];
      lista.splice(troca, 1, item);
      soltar(velho);
    } else lista.push(item);
  }
  ctl.mudar({
    anexos: lista,
    sujo: true,
    avisoDosAnexos: recusados.length ? "Não anexado: " + recusados.join("; ") + "." : "",
  });
  // Anexar uma foto ou PDF já começa a leitura local; o resultado só vai ao formulário depois de conferido.
  const novo = lista.find((a) => !antes.has(a));
  if (novo && !lendoAgora) void analisar(ctl, novo);
}
export function remover(ctl: ControleOcorrencias, i: number) {
  const lista = [...ctl.loja.ler().anexos];
  const [fora] = lista.splice(i, 1);
  ctl.mudar({ anexos: lista, sujo: true });
  soltar(fora);
}

export async function analisar(ctl: ControleOcorrencias, item: Anexo) {
  const L = doSite().CicluzOccurrenceReader;
  if (lendoAgora || !L) return;
  lendoAgora = true;
  ctl.mudar({
    lendo: { id: item.id, pct: 0 },
    avisoDosAnexos: "Leitura local em andamento. Na primeira vez, o leitor é carregado (pode levar alguns segundos).",
  });
  try {
    const leitura = await L.read(item.file, (pct) => ctl.mudar({ lendo: { id: item.id, pct } }));
    const achado = L.extract(leitura.text);
    ctl.mudar({ avisoDosAnexos: "", janela: { tipo: "leitura", achado, leitura, anexo: item } });
  } catch {
    ctl.mudar({
      avisoDosAnexos:
        "Não foi possível ler este documento neste navegador. O preenchimento manual continua disponível.",
    });
  } finally {
    lendoAgora = false;
    ctl.mudar({ lendo: null });
  }
}

/* ---------- Conferir o que a leitura achou ---------- */
export type Sugestao = { chave: string; nome: string; valor: string; marcado: boolean; digitado: string };
type Chave = R.CampoMedico | "date" | "days";
const CAMPOS_DA_DATA: (readonly [Chave, string])[] = [
  ["date", "Data do documento → Data da ocorrência"],
  ["days", "Dias de afastamento → Quantidade de dias"],
];
const camposDaLeitura = (): (readonly [Chave, string])[] => [
  ...(dados().podeVerSaude ? R.MEDICOS : []),
  ...CAMPOS_DA_DATA,
];

export function sugestoes(ctl: ControleOcorrencias, achado: Achado): Sugestao[] {
  const e = ctl.loja.ler();
  return camposDaLeitura()
    .filter(([k]) => achado[k] !== undefined)
    .map(([k, nome]) => {
      const valor = k === "date" ? dataBR(String(achado[k])) : String(achado[k]);
      const medico = k !== "date" && k !== "days";
      const digitado = medico && e.manuais.includes(k) ? e.medico[k].trim() : "";
      return { chave: k, nome, valor, marcado: k !== "date" && !(digitado && digitado !== valor.trim()), digitado };
    });
}
export const naoAchados = (achado: Achado) =>
  camposDaLeitura()
    .filter(([k]) => achado[k] === undefined)
    .map(([, n]) => n.split(" →")[0]);
export const comoLeu = (l: Leitura) =>
  (l.method === "pdf-text"
    ? "Texto obtido do PDF."
    : l.method === "pdf-ocr"
      ? "Primeira página do PDF lida por reconhecimento de texto."
      : "Imagem lida por reconhecimento de texto.") +
  " São sugestões: confira e corrija antes de aplicar. Nada foi preenchido ainda.";

/** Aplica as sugestões marcadas; devolve a mensagem que impede, ou null. */
export function aplicarLeitura(ctl: ControleOcorrencias, lista: Sugestao[]): string | null {
  const e = ctl.loja.ler();
  const medico = { ...e.medico };
  let lidos = [...e.lidos],
    manuais = [...e.manuais],
    data = e.data,
    dias = e.dias;
  const aplicados: string[] = [];
  for (const s of lista) {
    if (!s.marcado) continue;
    const v = s.valor.trim();
    if (s.chave === "date") {
      if (!lerData(v)) return "Data do documento inválida. Use DD/MM/AAAA ou desmarque.";
      data = v;
    } else if (s.chave === "days") {
      if (!/^\d+$/.test(v) || +v < 1) return "Dias devem ser um número inteiro a partir de 1, ou desmarque.";
      dias = v;
    } else {
      const k = s.chave as R.CampoMedico;
      medico[k] = k === "crm" ? v.toUpperCase() : v;
      manuais = manuais.filter((x) => x !== k);
      lidos = v ? [...new Set([...lidos, k])] : lidos.filter((x) => x !== k);
    }
    aplicados.push(s.nome.split(" →")[0]!);
  }
  ctl.mudar({
    medico,
    lidos,
    manuais,
    data,
    dias,
    sujo: true,
    aviso: aplicados.length
      ? "Sugestões aplicadas: " + aplicados.join(", ") + ". Confira antes de salvar."
      : "Nenhuma sugestão aplicada.",
  });
  return null;
}
