/*
 * Dados da Empresa — porta do site antigo para o servidor (migração para React, 22/12/2026). A tela é React (/novo/dados-empresa). Os dados
 * pessoais de quem assina pela empresa (CPF, RG, contatos, endereço) saíram do documento do Compras e ficam cifrados no servidor (migration
 * 0100); o documento guarda de cada assinante só id, cargo e nome. A etapa Contrato do cadastro de cliente (React) e a Produção pedem a
 * lista das empresas por CicluzEmpresa.todas() (acessos/empresa-pecas.js), que usa a lista daqui quando ela já chegou: os assinantes vêm
 * completos para quem pode ver os dados pessoais (o administrador e quem ele liberou) e só com o nome para os outros.
 * Só é pedida quando um contrato precisa dela (22/12/2026, revisão): abrir o site não traz CPF de ninguém para o aparelho. Depois disso, é
 * lida de novo quando a aba volta a ficar visível (a pessoa pode ter mudado a empresa noutra aba). Se a leitura falhar, erro() diz por quê:
 * o contrato avisa em vez de sair com o CPF em branco. ocultos() = quem está logado não pode ver os dados pessoais dos assinantes.
 */
(function () {
  'use strict';
  let lista = null; // as empresas de /api/empresas, ou null antes da primeira resposta (ou sem acesso)
  let pedindo = null; let falha = ''; let ocultos = false;
  async function atualizar() {
    if (pedindo) return pedindo;
    pedindo = (async () => {
      try {
        const r = await fetch('/api/empresas', { credentials: 'same-origin' });
        const corpo = await r.json().catch(() => null);
        if (!r.ok) { falha = r.status === 503 && corpo && corpo.title ? corpo.title : ''; return lista; }
        const d = corpo && corpo.data;
        lista = d && Array.isArray(d.empresas) ? d.empresas : lista;
        ocultos = Boolean(d) && d.podeVerDadosPessoais === false;
        falha = d && d.semChave ? 'O servidor está sem a chave dos dados pessoais: os dados de quem assina pela empresa não aparecem. Avise o administrador.' : '';
      } catch (e) { /* sem conexão: fica a lista que havia (ou a do documento) */ }
      return lista;
    })();
    try { return await pedindo; } finally { pedindo = null; }
  }
  let pedida = false;
  const preparar = () => { if (pedida) return pedindo || Promise.resolve(lista); pedida = true; return atualizar(); };
  document.addEventListener('visibilitychange', () => { if (pedida && document.visibilityState === 'visible') void atualizar(); });
  window.CicluzEmpresaServidor = { atualizar, preparar, todas: () => lista, erro: () => falha, ocultos: () => ocultos };
})();
