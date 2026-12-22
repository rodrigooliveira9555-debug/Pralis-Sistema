/*
 * Feriados da empresa no aparelho (01/12/2026, pedido do Washington). A TELA de Configurações → Empresa → Feriados é React desde a migração
 * entrega 21 (21/12/2026; /novo/feriados, o servidor grava em cicluz-compras-v1.feriadosEmpresa). Aqui ficou só o que o site antigo ainda
 * precisa, sem tela:
 *  - feriadoEm(iso) e ativos(): a Abertura de Caixa, a Vendas dos PDVs e os Cadastros leem os feriados por aqui;
 *  - as duas migrações que rodam uma vez em cada aparelho e não podem se perder (dados do aparelho são sagrados): a separação da lista do
 *    DES - Escala Individual (cicluz-jornadas-v1.holidays) e a carga inicial de 2026 a 2030 (acessos/feriados-carga.js).
 * Regras em feriados-dominio.js (gerado de servidor/shared/src/feriados.ts; testado em tests/feriados-dominio.cjs).
 */
(function () {
  'use strict';
  const F = window.CicluzFeriadosDominio;
  if (!F) return;
  const S = window.CicluzComprasDados;
  const lista = () => (S && S.dados && Array.isArray(S.dados.feriadosEmpresa) ? S.dados.feriadosEmpresa : []);
  const ativosDaEmpresa = () => F.ordenados(lista());
  /** O feriado da empresa numa data 'AAAA-MM-DD' (ou null): a Abertura de Caixa e a Vendas dos PDVs leem por aqui. */
  const feriadoEm = (iso) => F.noDia(lista(), iso);

  /**
   * Carga inicial de 2026 a 2030 (Brasil, Minas Gerais, Zona da Mata, Juiz de Fora; acessos/feriados-carga.js): só ACRESCENTA o que falta, nos dados da empresa. Uma vez por navegador
   * (a marca guarda que já rodou, então o feriado que alguém cancelar não volta); rodar de novo à mão, por cadastrarModelo(), também não duplica nem mexe no que existe.
   */
  const MARCA_CARGA = 'cicluz-feriados-carga-2026-2030-v1';
  function cadastrarModelo() {
    const C = window.CicluzFeriadosCarga;
    if (!C || !S) return { ok: false, erro: 'Feriados ainda não carregaram.', incluidos: 0, ignorados: 0 };
    const novos = C.faltantes(lista(), C.LOTE); const ignorados = C.LOTE.length - novos.length;
    if (!novos.length) return { ok: true, incluidos: 0, ignorados };
    const at = S.agoraIso();
    const ok = S.transacao((d) => { if (!Array.isArray(d.feriadosEmpresa)) d.feriadosEmpresa = []; novos.forEach((n) => d.feriadosEmpresa.push({ id: S.novoId('fe'), date: n.date, name: n.name, createdAt: at, origem: 'carga-2026-2030' })); });
    if (!ok) return { ok: false, erro: 'Não foi possível salvar neste navegador.', incluidos: 0, ignorados };
    return { ok: true, incluidos: novos.length, ignorados };
  }
  function aplicarCargaInicial() {
    try {
      if (localStorage.getItem(MARCA_CARGA)) return;
      const r = cadastrarModelo();
      if (r.ok) localStorage.setItem(MARCA_CARGA, new Date().toISOString());
    } catch (e) { /* sem armazenamento: a carga não roda e nada se perde */ }
  }
  /**
   * Separação das duas listas (01/12/2026, Washington): até aqui os feriados da empresa moravam nas escalas (cicluz-jornadas-v1.holidays). Copia para os dados da empresa o que ainda não está
   * lá (planoDeSeparacao) e tira das escalas só os registros da carga de 2026 a 2030. O que o DES já tinha continua no DES. Uma vez por aparelho; só marca como feito se tudo deu certo.
   */
  const MARCA_SEPARACAO = 'cicluz-feriados-separados-v1';
  function separarDoDes() {
    try {
      if (localStorage.getItem(MARCA_SEPARACAO)) return null;
      const J = window.CicluzJornada; if (!J || !J.feriadosParaMigrar || !S) return null;
      const plano = F.planoDeSeparacao(J.feriadosParaMigrar(), lista());
      if (plano.copiar.length && !S.transacao((d) => { if (!Array.isArray(d.feriadosEmpresa)) d.feriadosEmpresa = []; plano.copiar.forEach((h) => d.feriadosEmpresa.push({ ...h })); })) return null;
      if (plano.retirarIds.length && !J.retirarFeriados(plano.retirarIds)) return null;
      localStorage.setItem(MARCA_SEPARACAO, new Date().toISOString());
      return { copiados: plano.copiar.length, retirados: plano.retirarIds.length };
    } catch (e) { return null; }
  }
  // As escalas (dp/react/telas-dp.js) e a carga já carregaram antes deste arquivo; se não, espera a página montar. A separação vem antes da carga.
  const rodar = () => { separarDoDes(); aplicarCargaInicial(); };
  if (window.CicluzJornada && window.CicluzJornada.feriadosParaMigrar && window.CicluzFeriadosCarga) rodar(); else window.addEventListener('DOMContentLoaded', rodar);
  window.CicluzFeriados = { cadastrarModelo, feriadoEm, ativos: ativosDaEmpresa, separarDoDes };
})();