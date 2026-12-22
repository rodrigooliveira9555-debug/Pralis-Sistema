/*
 * Dados da Empresa — porta do site antigo para o servidor (migração para React, 22/12/2026). A tela é React (/novo/dados-empresa). Os dados
 * pessoais de quem assina pela empresa (CPF, RG, contatos, endereço) saíram do documento do Compras e ficam cifrados no servidor (migration
 * 0100); o documento guarda de cada assinante só id, cargo e nome. Os contratos do site antigo (compras/contratos.js) e a Produção pedem a
 * lista das empresas por CicluzEmpresa.todas() (acessos/empresa-pecas.js), que usa a lista daqui quando ela já chegou: os assinantes vêm
 * completos para quem pode ver os dados pessoais (o administrador e quem ele liberou) e só com o nome para os outros.
 * Lida ao abrir o site e de novo quando a aba volta a ficar visível (a pessoa pode ter mudado a empresa noutra aba).
 */
(function () {
  'use strict';
  let lista = null; // as empresas de /api/empresas, ou null antes da primeira resposta (ou sem acesso)
  let pedindo = null;
  async function atualizar() {
    if (pedindo) return pedindo;
    pedindo = (async () => {
      try {
        const r = await fetch('/api/empresas', { credentials: 'same-origin' });
        if (!r.ok) return lista;
        const d = (await r.json()).data;
        lista = d && Array.isArray(d.empresas) ? d.empresas : lista;
      } catch (e) { /* sem conexão: fica a lista que havia (ou a do documento) */ }
      return lista;
    })();
    try { return await pedindo; } finally { pedindo = null; }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void atualizar(); });
  window.CicluzEmpresaServidor = { atualizar, todas: () => lista };
  void atualizar();
})();
