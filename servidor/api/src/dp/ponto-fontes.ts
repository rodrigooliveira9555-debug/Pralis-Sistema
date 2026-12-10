import { createHash, createHmac } from "node:crypto";
import { Ponto as P } from "@cicluz/shared";
import type { ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";

// Ponto (DP bloco 10): FONTES DE BATIDAS. Toda fonte entrega um LOTE no mesmo formato (P.LeituraAfd: cabeçalho, marcações com NSR,
// linha bruta e hash do REP-P, erros por linha) e passa pela MESMA gravação imutável (ponto-importacao.service.ts → gravar): trava do
// ponto, relógio cadastrado conferido (CNPJ/CPF e REP do cabeçalho), chave por relógio e NSR, CPF e hash do REP-P cifrados, hashes da
// linha e do arquivo com chave (HMAC, 0065). Hoje:
// - "arquivo": o DP sobe o AFD baixado do relógio (origem "relogio");
// - "exemplo": o servidor gera um AFD simulado (origem "exemplo", apagável).
// Relógio novo com API (REP-P, semana que vem): uma função loteDaApi(...) aqui, que busca as marcações no aparelho e monta o lote — de
// preferência pedindo o próprio AFD (todo REP-P o exporta; aí é loteDoTexto com fonte "api" e o relogioId do cadastro) e, se a API só
// der marcações soltas, montando as linhas do leiaute 671 com P.linhaTipo7SemHash. Leitor, gravação e tela não mudam.

export type LoteDaFonte = {
  origem: P.OrigemPonto;
  fonte: P.FontePonto;
  /** Relógio cadastrado (origem "relogio"); nulo no exemplo. */
  relogioId: string | null;
  /** Nome que aparece na lista de importações (o nome do arquivo, "AFD de exemplo …", "API do relógio …"). */
  nome: string;
  /** O texto inteiro como chegou: só para o hash do arquivo. */
  conteudo: string;
  leitura: P.LeituraAfd;
};

const loteDoTexto = (origem: P.OrigemPonto, fonte: P.FontePonto, relogioId: string | null, nome: string, conteudo: string): LoteDaFonte => ({
  origem,
  fonte,
  relogioId,
  nome,
  conteudo,
  leitura: P.lerAfd(conteudo)
});

/** O AFD que o DP baixou do relógio escolhido e subiu na tela. */
export const loteDoArquivo = (relogioId: string, nome: string, conteudo: string) => loteDoTexto("relogio", "arquivo", relogioId, nome, conteudo);
/** O AFD simulado que o servidor gerou (gerarAfdDeExemplo). */
export const loteDoExemplo = (nome: string, conteudo: string) => loteDoTexto("exemplo", "exemplo", null, nome, conteudo);

/** Número do "relógio" de exemplo (17 dígitos, campo 7 do cabeçalho). Arquivo de relógio com este número é recusado. */
export const REP_EXEMPLO = "90000000000000001";
/** CNPJ do cabeçalho do exemplo (não existe: não confunde com o empregador). */
export const DOC_EXEMPLO = "00000000000000";
/** Contexto da cifra do hash do REP-P gravado (com ele e a linha anterior dava para achar o CPF por força bruta). */
export const CTX_REP_HASH = "dp_ponto_batidas.rep_hash";

/** SHA-256 sem chave: só para conferir o hash que o próprio REP-P grava (Portaria 671) e para o sorteio do exemplo. Nunca gravado. */
export const sha256 = (texto: string) => createHash("sha256").update(texto, "latin1").digest("hex");

/** HMAC-SHA256 com a subchave de busca dos dados pessoais (0065): o hash da linha e do arquivo, que levam CPF, não abrem por força
 *  bruta sem a chave do Coolify. */
export const hmacDoPonto = (chaves: ChavesDadosPessoais, texto: string) =>
  createHmac("sha256", chaves.busca).update("dp_ponto|", "utf8").update(texto, "latin1").digest("hex");

export type PessoaDoExemplo = { chave: string; cpf: string; previstoNoDia: (dia: string) => P.Previsto };

/** Inteiro estável a partir de um texto (o mesmo dia e pessoa geram sempre o mesmo caso). */
function sorteio(texto: string): number {
  return parseInt(sha256(texto).slice(0, 8), 16);
}

const somar = (hora: string, min: number) => P.horaDe(Math.max(0, Math.min(1439, P.minutosDe(hora) + min)));

/** Horas que a pessoa "bateu" no dia: casos de 0 a 9 cobrem o normal, o atraso, a entrada esquecida (exemplo do PLT §4.6), o dia sem
 *  batida e a batida a mais. */
export function horasDoExemplo(chave: string, dia: string, previsto: string[]): string[] {
  const s = sorteio(chave + "|" + dia);
  const caso = s % 10;
  const jit = (i: number) => ((s >>> (4 + i * 3)) % 7) - 3; // −3 a +3 min
  const normal = previsto.map((h, i) => somar(h, jit(i)));
  if (caso === 5) return [somar(previsto[0]!, 12), ...normal.slice(1)];
  if (caso === 6) return normal.slice(1);
  if (caso === 7) return [];
  if (caso === 8 && previsto.length > 1) return [...normal.slice(0, 1), somar(previsto[0]!, 40), ...normal.slice(1)];
  return normal;
}

/** Gera o texto de um AFD 671 (REP-P, tipo 7, hash encadeado) para os dias e pessoas dados. */
export function gerarAfdDeExemplo(e: {
  de: string;
  ate: string;
  dias: string[];
  pessoas: PessoaDoExemplo[];
  cpfDesconhecido: string;
  nsrInicial: number;
  hashAnterior: string | null;
  agora: string;
}): string {
  const linhas = [
    P.linhaCabecalho({ cnpj: DOC_EXEMPLO, razao: "EXEMPLO SIMULADO", repNumero: REP_EXEMPLO, de: e.de, ate: e.ate, geradoEm: e.agora })
  ];
  let nsr = e.nsrInicial;
  let anterior = e.hashAnterior;
  const marcar = (dia: string, hora: string, cpf: string) => {
    const dh = `${dia}T${hora}:00-0300`;
    const corpo = P.linhaTipo7SemHash(++nsr, dh, cpf, dh);
    const hash = sha256(P.textoDoHashRepP(corpo, anterior));
    anterior = hash;
    linhas.push(corpo + hash);
  };
  let total = 0;
  for (const dia of e.dias) {
    const doDia: { hora: string; cpf: string }[] = [];
    for (const p of e.pessoas) {
      const prev = p.previstoNoDia(dia);
      if (prev.tipo !== "trabalho") continue;
      for (const hora of horasDoExemplo(p.chave, dia, prev.posicoes.map((x) => x.hora))) doDia.push({ hora, cpf: p.cpf });
    }
    doDia.push({ hora: "12:00", cpf: e.cpfDesconhecido });
    doDia.sort((a, b) => a.hora.localeCompare(b.hora));
    for (const m of doDia) marcar(dia, m.hora, m.cpf);
    total += doDia.length;
  }
  linhas.push(P.linhaTrailer(0, total), P.LINHA_ASSINATURA);
  return linhas.join("\r\n") + "\r\n";
}

/** CPF válido que não é de nenhuma pessoa cadastrada (para a batida "sem cadastro" do exemplo). */
export function cpfDeExemplo(usado: (cpf: string) => boolean): string {
  for (let base = 100000001; ; base += 7919) {
    const nove = String(base).slice(0, 9);
    const dv = (s: string, n: number) => {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += Number(s[i]) * (n + 1 - i);
      const r = (soma * 10) % 11;
      return String(r === 10 ? 0 : r);
    };
    const dez = nove + dv(nove, 9);
    const cpf = dez + dv(dez, 10);
    if (P.cpfValido(cpf) && !usado(cpf)) return cpf;
  }
}
