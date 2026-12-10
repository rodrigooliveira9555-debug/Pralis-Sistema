// Ponto (DP bloco 10): leitor do AFD — Arquivo Fonte de Dados do relógio de ponto, leiaute do art. 81 da Portaria MTP 671/2021
// (gov.br, "Leiaute do AFD", 31/07/2026, versão 004; a 003 tem as mesmas posições nos registros lidos aqui). Vale para qualquer
// relógio (REP-C, REP-A ou REP-P), por isso não depende de qual for comprado.
// Lê o cabeçalho (tipo 1) e as marcações (tipo 3 do REP-C/REP-A, tipo 7 do REP-P). Os tipos 2, 4, 5 e 6, o trailer (999999999) e a
// linha de assinatura são contados e ignorados. Regra pura, sem zod e sem node:crypto: a tela e o servidor usam a mesma; o hash
// SHA-256 da linha e a conferência do hash do REP-P ficam no servidor. Nenhuma mensagem de erro traz o CPF, só o número da linha.
import { FUSO_NEGOCIO } from "../lancamentos/datas.ts";

export const LEIAUTES_AFD = ["003", "004"] as const;
export type LeiauteAfd = (typeof LEIAUTES_AFD)[number];

export type BatidaAfd = {
  /** Número da linha no arquivo (1 = primeira). */
  linha: number;
  nsr: number;
  tipo: 3 | 7;
  /** "AAAA-MM-DD" e "HH:MM" em America/Sao_Paulo (o fuso do negócio): a hora do relógio convertida, se ele gravou noutro fuso. */
  data: string;
  hora: string;
  /** O fuso que o relógio gravou ("-0300"), para saber a hora original. */
  fuso: string;
  /** Só os 11 dígitos. */
  cpf: string;
  /** A linha inteira como veio (sem o fim de linha): o servidor tira o SHA-256 dela e confere o hash do REP-P. */
  bruta: string;
  /** Tipo 7: o hash SHA-256 gravado pelo REP-P (64 hexadecimais, minúsculos). */
  repHash: string | null;
};

export type ErroLinhaAfd = { linha: number; motivo: string };
export type GeradoEm = { data: string; hora: string; instante: string };

export type LeituraAfd = {
  /** Problema que impede usar o arquivo (sem cabeçalho, leiaute antigo…); com ele, nada é importado. */
  problema: string | null;
  leiaute: LeiauteAfd | null;
  /** Campo 7 do cabeçalho: nº de fabricação (REP-C), processo do acordo (REP-A) ou registro no INPI (REP-P). */
  repNumero: string | null;
  /** Campos 3 e 4 do cabeçalho: CNPJ (14 dígitos) ou CPF (11) do empregador. */
  empregadorDoc: string | null;
  /** Campo 10 do cabeçalho: quando o arquivo foi gerado, em America/Sao_Paulo (e o instante ISO). O dia da geração só está coberto
   *  até essa hora. */
  geradoEm: GeradoEm | null;
  periodoDe: string | null;
  periodoAte: string | null;
  linhas: number;
  batidas: BatidaAfd[];
  ignoradas: number;
  erros: ErroLinhaAfd[];
  /** Registros dos tipos 1 a 3 com o CRC-16/KERMIT diferente do calculado (só aviso: o REP-C pode usar outro CRC). */
  avisosCrc: number;
  /** O trailer diz uma quantidade de marcações diferente da lida. */
  avisoTrailer: string | null;
};

const TAMANHO = { cabecalho: 302, tipo3: 50, tipo7: 137, assinatura: 100 } as const;
const ASSINATURA = "ASSINATURA_DIGITAL_EM_ARQUIVO_P7S";

/** CRC-16/KERMIT (CCITT-TRUE): polinômio 0x1021 refletido, início 0, sem xor final. "123456789" → "2189". */
export function crc16Kermit(texto: string): string {
  let crc = 0;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) & 0xff;
    for (let b = 0; b < 8; b++) crc = crc & 1 ? (crc >>> 1) ^ 0x8408 : crc >>> 1;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Dígitos verificadores do CPF (11 dígitos, sem todos iguais). */
export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(cpf[9]) && dv(10) === Number(cpf[10]);
}

/** Dia que existe no calendário ("2026-02-30" não). */
export function diaExiste(dia: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const d = new Date(dia + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}

/** Campo DH "AAAA-MM-ddThh:mm:00-0300" → partes; null se não estiver no formato. */
export function lerDataHora(campo: string): { data: string; hora: string; fuso: string } | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):00([+-]\d{4})$/.exec(campo);
  if (!m || !diaExiste(m[1]!) || Number(m[2]) > 23 || Number(m[3]) > 59) return null;
  const fuso = m[4]!;
  if (Number(fuso.slice(1, 3)) > 14 || Number(fuso.slice(3)) > 59) return null;
  return { data: m[1]!, hora: `${m[2]}:${m[3]}`, fuso };
}

const NO_FUSO_DO_NEGOCIO = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO_NEGOCIO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});

function instanteDe(data: string, hora: string, fuso: string): Date {
  const minutos = (fuso[0] === "-" ? -1 : 1) * (Number(fuso.slice(1, 3)) * 60 + Number(fuso.slice(3)));
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  const [hh, mm] = hora.split(":").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1, d, hh, mm) - minutos * 60_000);
}

/** Data e hora gravadas no fuso do relógio → data e hora de America/Sao_Paulo (o relógio de outro fuso não muda o dia do negócio). */
export function noFusoDoNegocio(data: string, hora: string, fuso: string): { data: string; hora: string } {
  return doInstante(instanteDe(data, hora, fuso));
}

/** Um instante → data e hora de America/Sao_Paulo. */
export function doInstante(instante: Date): { data: string; hora: string } {
  const partes = NO_FUSO_DO_NEGOCIO.formatToParts(instante);
  const p = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((x) => x.type === tipo)!.value;
  return { data: `${p("year")}-${p("month")}-${p("day")}`, hora: `${p("hour")}:${p("minute")}` };
}

/** Campo DH lido e já no fuso do negócio, com o fuso original. */
function dataHoraDoNegocio(campo: string): { data: string; hora: string; fuso: string } | null {
  const dh = lerDataHora(campo);
  return dh && { ...noFusoDoNegocio(dh.data, dh.hora, dh.fuso), fuso: dh.fuso };
}

/** CPF do empregado (12 posições numéricas): "0" + 11 dígitos, ou 11 dígitos e um espaço (preenchimento pela esquerda). */
function lerCpf(campo: string): string | null {
  const t = campo.trim();
  const cpf = /^0\d{11}$/.test(t) ? t.slice(1) : /^\d{11}$/.test(t) ? t : null;
  return cpf && cpfValido(cpf) ? cpf : null;
}

const vazia = (problema: string, linhas: number): LeituraAfd => ({
  problema,
  leiaute: null,
  repNumero: null,
  empregadorDoc: null,
  geradoEm: null,
  periodoDe: null,
  periodoAte: null,
  linhas,
  batidas: [],
  ignoradas: 0,
  erros: [],
  avisosCrc: 0,
  avisoTrailer: null
});

type Cabecalho = {
  leiaute: LeiauteAfd;
  repNumero: string;
  empregadorDoc: string;
  geradoEm: GeradoEm | null;
  de: string | null;
  ate: string | null;
  crcOk: boolean;
};

function lerCabecalho(linha: string): Cabecalho | string {
  if (linha.length === 232 || linha.length === 234) return "Este arquivo está no leiaute antigo da Portaria 1510 (com PIS). Peça ao fornecedor do relógio o AFD da Portaria 671.";
  if (linha.length !== TAMANHO.cabecalho) return `O cabeçalho do arquivo tem ${linha.length} posições; o do AFD da Portaria 671 tem 302.`;
  const leiaute = linha.slice(250, 253);
  if (!(LEIAUTES_AFD as readonly string[]).includes(leiaute)) return `Versão do leiaute "${leiaute}" não reconhecida (aceitas: 003 e 004).`;
  const repNumero = linha.slice(189, 206).trim();
  if (!/^\d{1,17}$/.test(repNumero)) return "O cabeçalho não traz o número do relógio (posições 190 a 206).";
  // Campo 3: 1 = CNPJ, 2 = CPF; campo 4: o número (14 posições; o CPF pode vir com zeros ou espaços).
  const doc = linha.slice(11, 25).trim();
  const empregadorDoc = linha[10] === "1" && /^\d{14}$/.test(doc) ? doc : linha[10] === "2" && /^\d{11,14}$/.test(doc) ? doc.slice(-11) : null;
  if (!empregadorDoc) return "O cabeçalho não traz o CNPJ ou o CPF do empregador (posições 11 a 25).";
  const de = linha.slice(206, 216);
  const ate = linha.slice(216, 226);
  const dh = lerDataHora(linha.slice(226, 250));
  const gerado = dh && { ...noFusoDoNegocio(dh.data, dh.hora, dh.fuso), instante: instanteDe(dh.data, dh.hora, dh.fuso).toISOString() };
  return {
    leiaute: leiaute as LeiauteAfd,
    repNumero,
    empregadorDoc,
    geradoEm: gerado,
    de: diaExiste(de) ? de : null,
    ate: diaExiste(ate) ? ate : null,
    crcOk: crc16Kermit(linha.slice(0, 298)) === linha.slice(298, 302).toUpperCase()
  };
}

/** Lê o texto do AFD. Linhas separadas por CRLF (aceita LF); linha em branco no fim é ignorada. */
export function lerAfd(conteudo: string): LeituraAfd {
  const linhas = conteudo.replace(/^\uFEFF/, "").split(/\r?\n/);
  while (linhas.length && linhas[linhas.length - 1] === "") linhas.pop();
  if (!linhas.length) return vazia("O arquivo está vazio.", 0);
  const primeira = linhas[0]!;
  if (!/^0{9}1/.test(primeira)) return vazia("A primeira linha não é o cabeçalho do AFD (deve começar com 0000000001).", linhas.length);
  const cab = lerCabecalho(primeira);
  if (typeof cab === "string") return vazia(cab, linhas.length);

  const r: LeituraAfd = {
    problema: null,
    leiaute: cab.leiaute,
    repNumero: cab.repNumero,
    empregadorDoc: cab.empregadorDoc,
    geradoEm: cab.geradoEm,
    periodoDe: cab.de,
    periodoAte: cab.ate,
    linhas: linhas.length,
    batidas: [],
    ignoradas: 0,
    erros: [],
    avisosCrc: cab.crcOk ? 0 : 1,
    avisoTrailer: null
  };
  const nsrs = new Set<number>();
  let trailer: { tipo3: number; tipo7: number } | null = null;
  const erro = (linha: number, motivo: string) => r.erros.push({ linha, motivo });

  for (let i = 1; i < linhas.length; i++) {
    const n = i + 1;
    const l = linhas[i]!;
    if (l.trim() === "") {
      erro(n, "Linha em branco.");
      continue;
    }
    if (l.startsWith("999999999")) {
      if (/^9{9}\d{54}9$/.test(l)) trailer = { tipo3: Number(l.slice(18, 27)), tipo7: Number(l.slice(54, 63)) };
      r.ignoradas++;
      continue;
    }
    if (l.length === TAMANHO.assinatura && !/^\d{9}/.test(l)) {
      r.ignoradas++;
      continue;
    }
    if (l.trimEnd() === ASSINATURA) {
      r.ignoradas++;
      continue;
    }
    if (!/^\d{9}[1-7]/.test(l)) {
      erro(n, "Linha não reconhecida (não começa com NSR e tipo de registro).");
      continue;
    }
    const tipo = l[9]!;
    if (tipo !== "3" && tipo !== "7") {
      r.ignoradas++;
      continue;
    }
    const esperado = tipo === "3" ? TAMANHO.tipo3 : TAMANHO.tipo7;
    if (l.length !== esperado) {
      erro(n, `Marcação do tipo ${tipo} com ${l.length} posições (o leiaute tem ${esperado}).`);
      continue;
    }
    const nsr = Number(l.slice(0, 9));
    if (nsr < 1) {
      erro(n, "NSR zerado.");
      continue;
    }
    const dh = dataHoraDoNegocio(l.slice(10, 34));
    if (!dh) {
      erro(n, "Data e hora da marcação fora do formato AAAA-MM-ddThh:mm:00-0300.");
      continue;
    }
    const cpf = lerCpf(l.slice(34, 46));
    if (!cpf) {
      erro(n, "CPF do empregado inválido.");
      continue;
    }
    let repHash: string | null = null;
    if (tipo === "3") {
      if (crc16Kermit(l.slice(0, 46)) !== l.slice(46, 50).toUpperCase()) r.avisosCrc++;
    } else {
      if (!lerDataHora(l.slice(46, 70)) || !/^0[1-5]$/.test(l.slice(70, 72)) || !/^[01]$/.test(l[72]!)) {
        erro(n, "Marcação do REP-P com gravação, coletor ou on-line/off-line fora do leiaute.");
        continue;
      }
      const h = l.slice(73, 137);
      if (!/^[0-9a-fA-F]{64}$/.test(h)) {
        erro(n, "Marcação do REP-P sem o código hash SHA-256.");
        continue;
      }
      repHash = h.toLowerCase();
    }
    if (nsrs.has(nsr)) {
      erro(n, `NSR ${nsr} repetido no mesmo arquivo.`);
      continue;
    }
    nsrs.add(nsr);
    r.batidas.push({ linha: n, nsr, tipo: tipo === "3" ? 3 : 7, ...dh, cpf, bruta: l, repHash });
  }
  if (trailer) {
    const t3 = r.batidas.filter((b) => b.tipo === 3).length;
    const t7 = r.batidas.length - t3;
    if (trailer.tipo3 !== t3 || trailer.tipo7 !== t7) {
      r.avisoTrailer = `O fim do arquivo diz ${trailer.tipo3 + trailer.tipo7} marcações; foram lidas ${r.batidas.length}.`;
    }
  }
  return r;
}

/** Campos do tipo 7 que entram no hash do REP-P (leiaute, campo 8: campos 1 a 7 e o hash do registro anterior, nessa ordem). */
export function textoDoHashRepP(bruta: string, hashAnterior: string | null): string {
  return bruta.slice(0, 73) + (hashAnterior ?? "");
}

// ---------- Gerar (só para o arquivo de exemplo e para os testes) ----------

const direita = (t: string, n: number) => (t + " ".repeat(n)).slice(0, n);
const zeros = (v: number | string, n: number) => String(v).padStart(n, "0");

export type CabecalhoAfd = { cnpj: string; razao: string; repNumero: string; de: string; ate: string; geradoEm: string; leiaute?: LeiauteAfd };

/** Linha do cabeçalho (tipo 1) com o CRC-16/KERMIT. geradoEm no formato DH. */
export function linhaCabecalho(c: CabecalhoAfd): string {
  const corpo =
    "000000000" +
    "1" +
    "1" +
    direita(c.cnpj, 14) +
    direita("", 14) +
    direita(c.razao, 150) +
    zeros(c.repNumero, 17) +
    c.de +
    c.ate +
    c.geradoEm +
    (c.leiaute ?? "004") +
    "1" +
    direita(c.cnpj, 14) +
    direita("", 30);
  return corpo + crc16Kermit(corpo);
}

/** Marcação do REP-C/REP-A (tipo 3) com o CRC. */
export function linhaTipo3(nsr: number, dh: string, cpf: string): string {
  const corpo = zeros(nsr, 9) + "3" + dh + "0" + cpf;
  return corpo + crc16Kermit(corpo);
}

/** Marcação do REP-P (tipo 7): o hash é calculado por quem chama (SHA-256 de textoDoHashRepP). */
export function linhaTipo7SemHash(nsr: number, dh: string, cpf: string, gravadoEm: string): string {
  return zeros(nsr, 9) + "7" + dh + "0" + cpf + gravadoEm + "04" + "0";
}

export function linhaTrailer(tipo3: number, tipo7: number): string {
  return "999999999" + zeros(0, 9) + zeros(tipo3, 9) + zeros(0, 9) + zeros(0, 9) + zeros(0, 9) + zeros(tipo7, 9) + "9";
}

export const LINHA_ASSINATURA = direita(ASSINATURA, TAMANHO.assinatura);
