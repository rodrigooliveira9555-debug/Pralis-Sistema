// Marcas de bandeiras e operadoras (era dist/payment-marks.js; migração para TypeScript, 23/12/2026). Publica paymentMarks,
// paymentOperatorPrefixes e getPaymentMark, com os mesmos nomes de antes.

const MARCAS: Record<string, string> = {
  redecompras: "assets/payment-marks/redecompras.png",
  elo: "assets/payment-marks/elo.svg",
  amex: "assets/payment-marks/amex.svg",
  hipercard: "assets/payment-marks/hipercard.svg",
  pix: "assets/payment-marks/pix.svg",
  pluxee: "assets/payment-marks/pluxee.svg",
  ben: "assets/payment-marks/ben.svg",
  cabal: "assets/payment-marks/cabal.svg",
  up: "assets/payment-marks/up.svg",
  alelo: "assets/payment-marks/alelo.svg",
  vr: "assets/payment-marks/vr.svg",
  ticket: "assets/payment-marks/ticket.svg",
  sodexo: "assets/payment-marks/sodexo.webp",
  greencard: "assets/payment-marks/greencard.webp",
  safrapay: "assets/payment-marks/safrapay.svg",
  rede: "assets/payment-marks/rede.png",
  sumup: "assets/payment-marks/sumup.png",
  ton: "assets/payment-marks/ton.svg",
  infinitepay: "assets/payment-marks/infinitepay.ico",
  visa: "assets/banks/visa.png",
  mastercard: "assets/banks/mastercard.png",
  stone: "assets/banks/stone.png",
  getnet: "assets/banks/getnet.png",
  cielo: "assets/banks/cielo.png",
  pagbank: "assets/banks/pagbank.ico",
  mercadopago: "assets/banks/mercadopago.png",
  bkbank: "assets/payment-marks/bkbank-transparent.svg",
  maestro: "assets/payment-marks/maestro.svg",
};
const BANDEIRAS: Record<string, string> = {
  REDECOMPRAS: "redecompras",
  "REDE COMPRAS": "redecompras",
  ELO: "elo",
  VISA: "visa",
  MASTERCARD: "mastercard",
  HIPERCARD: "hipercard",
  AMEX: "amex",
  CABAL: "cabal",
  SODEXO: "sodexo",
  UP: "up",
  ALELO: "alelo",
  VR: "vr",
  "TICKET. RES": "ticket",
  "GREEN CARD": "greencard",
  "BEN VISA VALE": "ben",
  "BK BANK": "bkbank",
  PIX: "pix",
  MAESTRO: "maestro",
  PLUXEE: "pluxee",
};
const OPERADORAS: Record<string, string> = {
  STONE: "stone",
  GETNET: "getnet",
  CIELO: "cielo",
  PAGBANK: "pagbank",
  SAFRAPAY: "safrapay",
  REDE: "rede",
  "MERCADO PAGO": "mercadopago",
  SUMUP: "sumup",
  TON: "ton",
  INFINITEPAY: "infinitepay",
};

/** O desenho da marca pelo começo do nome (o prefixo mais comprido ganha: "REDE COMPRAS" antes de "REDE"); null quando não há. */
export function marcaDoPagamento(tipo: string, nome: unknown): string | null {
  if (tipo !== "bandeiras" && tipo !== "operadoras") return null;
  const texto = String(nome || "")
    .toUpperCase()
    .trim();
  const achada = Object.entries(tipo === "bandeiras" ? BANDEIRAS : OPERADORAS)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([prefixo]) => texto === prefixo || texto.startsWith(prefixo + " "));
  return achada ? MARCAS[achada[1]] || null : null;
}

export function ligarMarcas() {
  Object.assign(window, {
    paymentMarks: MARCAS,
    paymentOperatorPrefixes: OPERADORAS,
    getPaymentMark: marcaDoPagamento,
  });
}
