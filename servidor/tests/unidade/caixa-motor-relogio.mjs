// Caixa — o relógio e a sessão fingidos da prova de equivalência do motor: o motor antigo e o novo leem as mesmas horas, na mesma ordem.
// Cada leitura da hora anda um segundo a partir das 09:00:00; hoje é 22/12/2026; o instante é fixo (12:00 UTC).

export const SESSAO = { nome: 'Operador Teste', usuarioId: 'u-1', colaboradorId: 'col-1' };
export const PDVS = ['TNP-PC-CXPDV-1', 'TNP-PC-CXPDV-2', 'TNP-PC-CXPDV-3', 'TNP-PC-CXPDV-4'];

export function relogio() {
  let n = 0;
  const dois = (x) => String(x).padStart(2, '0');
  return {
    hora() { n += 1; const s = 9 * 3600 + n; return dois(Math.floor(s / 3600)) + ':' + dois(Math.floor((s % 3600) / 60)) + ':' + dois(s % 60); },
    hoje: () => '22/12/2026',
    agoraMs: () => Date.UTC(2026, 11, 22, 12, 0, 0),
    chamadas: () => n,
  };
}
