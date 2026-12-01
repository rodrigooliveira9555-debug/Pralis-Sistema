/*
 * Configurações → Empresa → Feriados — regras puras (01/12/2026, pedido do Washington: o cadastro de feriados é GERAL, não é de colaborador).
 * Sem DOM e sem armazenamento; testado em tests/feriados-dominio.cjs.
 * Um feriado é { id, date: 'AAAA-MM-DD', name, createdAt, cancelledAt? }. Os feriados são digitados pela empresa (a plataforma não traz lista).
 * Cancelar não apaga: o registro fica com cancelledAt e deixa de valer. Não pode haver dois feriados ativos na mesma data.
 * Quem lê: DES - Escala Individual (marca o dia), Abertura de Caixa (usa a faixa "Feriado" de Horários Empresa neste dia).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CicluzFeriadosDominio = api;
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

  /** Data de calendário real (31/02 não vale). */
  function dataValida(iso) {
    const m = DATA.exec(String(iso || ''));
    if (!m) return false;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
  }

  const ativos = (lista) => (Array.isArray(lista) ? lista : []).filter((h) => h && !h.cancelledAt);
  /** Ativos, do mais antigo para o mais novo. */
  const ordenados = (lista) => ativos(lista).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  /** O feriado ativo de uma data 'AAAA-MM-DD' (ou null). */
  const noDia = (lista, iso) => ativos(lista).find((h) => h.date === iso) || null;
  /** 'AAAA-MM-DD' de uma Date, no fuso do computador. */
  const isoDe = (data) => data.getFullYear() + '-' + String(data.getMonth() + 1).padStart(2, '0') + '-' + String(data.getDate()).padStart(2, '0');

  /** Mensagem do primeiro problema, ou '' quando pode salvar. "ignorarId" é o feriado que está sendo editado. */
  function validar(h, lista, ignorarId) {
    const nome = String((h && h.name) || '').trim();
    if (!dataValida(h && h.date)) return 'Informe a data do feriado (DD/MM/AA).';
    if (nome.length < 2) return 'Informe o nome do feriado.';
    if (nome.length > 60) return 'O nome do feriado tem no máximo 60 letras.';
    const outro = ativos(lista).find((x) => x.date === h.date && x.id !== ignorarId);
    if (outro) return 'Já existe um feriado nesta data: ' + outro.name + '.';
    return '';
  }

  return { dataValida, ativos, ordenados, noDia, isoDe, validar };
}));
