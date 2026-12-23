import { cpfValido } from "@cicluz/shared/cpf-cnpj.ts";

// Nome, CPF e nascimento no texto lido da foto do RG, do CPF ou da CNH. Um campo só volta quando o rótulo dele, ou um CPF válido, está no
// texto: nada é adivinhado. Antes em dist/identity-reader.js.

export type LidoDoDocumento = { cpf?: string; birth?: string; name?: string };

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function diaValido(ano: number, mes: number, dia: number) {
  if (ano < 1900 || ano > new Date().getFullYear() || mes < 1 || mes > 12 || dia < 1) return false;
  return dia <= new Date(ano, mes, 0).getDate();
}
/** A primeira data possível do texto (DD/MM/AAAA, com barra, ponto ou traço), em AAAA-MM-DD. */
function dataEm(texto: string) {
  for (const [, dia, mes, ano] of texto.matchAll(/\b(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})\b/g))
    if (diaValido(Number(ano), Number(mes), Number(dia)))
      return ano + "-" + mes!.padStart(2, "0") + "-" + dia!.padStart(2, "0");
  return "";
}

/** Palavras dos rótulos dos documentos: a linha que tem uma delas não é o nome da pessoa. */
const NAO_E_NOME =
  /\b(filiacao|registro|nascimento|documento|identidade|republica|federativa|brasil|carteira|nacional|habilitacao|validade|categoria|expedicao|emissor|naturalidade|assinatura|pai|mae|cpf|secretaria|ministerio|detran|permiso|permissao|observacoes|social)\b/;
const LIGACOES = new Set(["da", "de", "do", "das", "dos", "e"]);
const comMaiusculas = (nome: string) =>
  nome
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => (i && LIGACOES.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
function nomeEm(linha: string | undefined) {
  const s = (linha || "")
    .replace(/[^A-Za-zÀ-ÿ' ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const palavras = s.split(" ").filter((p) => p.length > 1 || LIGACOES.has(p.toLowerCase()));
  if (palavras.length < 2 || s.length < 5 || s.length > 80 || NAO_E_NOME.test(semAcento(s))) return "";
  // No documento o nome vem em maiúsculas; começando em minúscula, é resto de outra frase.
  if (s !== s.toUpperCase() && !/^[A-ZÀ-Ý]/.test(s)) return "";
  return comMaiusculas(palavras.join(" "));
}

const CPF_NO_TEXTO = /(?<!\d)(\d{3})\s?[.,]?\s?(\d{3})\s?[.,]?\s?(\d{3})\s?[-–.]?\s?(\d{2})(?!\d)/g;
/** O rótulo "Nome", mas não "Nome social", "Nome do pai" nem "Nome da mãe". */
const ROTULO_NOME = /^nome(?!\s+(?:social|d[oa]\b))\b\s*[:-]?\s*(.*)$/i;

export function lerDocumento(texto: string): LidoDoDocumento {
  const linhas = String(texto || "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
  const cpf = [...linhas.join("\n").matchAll(CPF_NO_TEXTO)].map((m) => m.slice(1).join("")).find(cpfValido);
  // O valor vem na linha do rótulo ou na de baixo.
  const birth = linhas
    .map((l, i) => (/nasc/.test(semAcento(l)) ? dataEm(l) || dataEm(linhas[i + 1] || "") : ""))
    .find(Boolean);
  const name = linhas
    .map((l, i) => {
      const rotulo = ROTULO_NOME.exec(l);
      return rotulo ? nomeEm(rotulo[1]) || nomeEm(linhas[i + 1]) : "";
    })
    .find(Boolean);
  return { ...(cpf ? { cpf } : {}), ...(birth ? { birth } : {}), ...(name ? { name } : {}) };
}
