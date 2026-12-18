/* HIERARQUIA ÁREA › CARGO › PESSOA (24/11/2026, pedido do Rodrigo). Cola as regras de hierarquia-dominio.js nos dados do sistema:
   - cargos(): os cargos com id fixo (DES - Cargos C/Salários; os de referência usam 'ref:N', os cadastrados têm id próprio);
   - a ÁREA guarda cargoIds (location-tree.js: cargosDaArea / definirCargosDaArea) — a única cópia do vínculo Área › Cargo;
   - a PESSOA guarda jobKey (id do cargo) além de jobName (o nome, que nunca é apagado) — people.js;
   - arvore(): Área › Cargo › Pessoa, para a tela de permissões e para o organograma.
   Migração (uma vez, marca cicluz-hierarquia-v1, sem apagar nada): põe o jobKey nas pessoas pelo nome do cargo (só quando há UM cargo com o nome)
   e copia para as áreas os vínculos que já existiam nas Fichas de Cargos (unitIds por nome). O que não casa fica listado em relatorio().
   Este arquivo carrega depois de people.js e location-tree.js; os dois guardam os dados pelo próprio código, então a migração passa por eles. */
(() => {
  'use strict';
  const D = window.CicluzHierarquiaDominio; if (!D) return;
  const FLAG = 'cicluz-hierarquia-v1';

  const cargos = () => {
    try { return jobsCurrent().map((e) => ({ id: e.id, key: e.key, nome: e.j.nome, nomeReduzido: e.j.nomeReduzido || '', categoria: e.j.categoria || '' })).filter((c) => c.id); } catch (e) { return []; }
  };
  const cargoIdPorNome = (nome) => D.casarCargo(nome, cargos()).id;
  const lerArvore = () => { try { const s = JSON.parse(localStorage.getItem('cicluz-location-tree-v1') || '[]'); return Array.isArray(s) ? s : s.tree || []; } catch (e) { return []; } };
  const lerFichas = () => { try { const s = JSON.parse(localStorage.getItem('cicluz-job-profiles-v1') || 'null'); return s && s.cards && typeof s.cards === 'object' ? Object.values(s.cards) : []; } catch (e) { return []; } };
  /* As áreas da pessoa são as que ela tem marcadas; sem nenhuma marcada, valem todas as áreas que têm o cargo dela. */
  const pessoas = () => {
    const P = window.CicluzPeople; if (!P) return [];
    try {
      const areas = window.CicluzLocationTree && window.CicluzLocationTree.areasComCargos ? window.CicluzLocationTree.areasComCargos() : [];
      return P.selectable().map((p) => { const proprias = p.orgUnitIds || []; return { id: p.id, name: p.name, jobName: p.jobName, jobKey: p.jobKey, areaIds: proprias.length ? proprias : areas.filter((a) => p.jobKey && a.cargoIds.includes(p.jobKey)).map((a) => a.id), active: p.active }; });
    } catch (e) { return []; }
  };

  /** Área › Cargo › Pessoa, com o que existe agora nos dados. */
  const arvore = () => D.arvore({ areas: lerArvore(), cargos: cargos(), pessoas: pessoas() });

  function migrar() {
    const P = window.CicluzPeople, LT = window.CicluzLocationTree;
    if (!P || !LT || !LT.areasComCargos || typeof jobsCurrent !== 'function') return null;
    let marca = null; try { marca = JSON.parse(localStorage.getItem(FLAG) || 'null'); } catch (e) { marca = null; }
    if (marca && marca.version === 1) return marca;
    const lista = cargos(); if (!lista.length) return null;
    P.load(); if (P.failed && P.failed()) return null;
    const rel = { version: 1, em: new Date().toISOString(), pessoasVinculadas: 0, pessoasSemCargo: [], pessoasAmbiguas: [], vinculosDeArea: 0 };
    const r = D.vincularPessoas(P.get().people, lista);
    if (r.mudancas.length) {
      const ok = P.transact((d) => { r.mudancas.forEach((m) => { const x = d.people.find((p) => p.id === m.id); if (x) x.jobKey = m.jobKey; }); });
      if (!ok) return null;
      rel.pessoasVinculadas = r.mudancas.length;
    }
    rel.pessoasSemCargo = r.semCargo; rel.pessoasAmbiguas = r.ambiguos;
    const novos = D.vinculosDasFichas(LT.areasComCargos(), lerFichas(), lista);
    const porArea = new Map();
    novos.forEach((n) => { if (!porArea.has(n.areaId)) porArea.set(n.areaId, []); porArea.get(n.areaId).push(n.cargoId); });
    let falhou = false;
    porArea.forEach((ids, areaId) => { if (LT.definirCargosDaArea(areaId, D.juntarCargoIds(LT.cargosDaArea(areaId), ids))) rel.vinculosDeArea += ids.length; else falhou = true; });
    if (falhou) return null;
    try { localStorage.setItem(FLAG, JSON.stringify(rel)); } catch (e) { return null; }
    return rel;
  }

  const relatorio = () => { try { return JSON.parse(localStorage.getItem(FLAG) || 'null'); } catch (e) { return null; } };
  /* Configuração do Acesso por Tela (24/11/2026): chave nova cicluz-acessos-telas-v1 = { version:1, configs: { 'area:ID' | 'cargo:ÁREA|CARGO' | 'pessoa:ID': { telas: { chave: [permissões] }, acoes: [], conhecidas: [] } } }.
     Chave nova e opcional: sem ela ninguém tem permissão configurada. Fica neste aparelho (ainda não vai para o servidor). */
  const KEY_ACESSOS = 'cicluz-acessos-telas-v1';
  const lerAcessos = () => { try { const s = JSON.parse(localStorage.getItem(KEY_ACESSOS) || 'null'); if (s && s.version === 1 && s.configs && typeof s.configs === 'object') return s; } catch (e) { /* começa vazio */ } return { version: 1, configs: {} }; };
  const gravarAcessos = (a) => { try { a.atualizadoEm = new Date().toISOString(); localStorage.setItem(KEY_ACESSOS, JSON.stringify(a)); return true; } catch (e) { return false; } };
  const configs = () => lerAcessos().configs;
  const salvarConfig = (chave, config) => { const a = lerAcessos(); a.configs[chave] = config; return gravarAcessos(a); };
  const removerConfig = (chave) => { const a = lerAcessos(); delete a.configs[chave]; return gravarAcessos(a); };

  /** A pessoa (inclusive candidato em admissão) com as áreas dela: as marcadas ou, sem nenhuma, as que têm o cargo dela. */
  function pessoaPorId(id) {
    const P = window.CicluzPeople; if (!P) return null;
    try {
      const p = P.byId(id); if (!p) return null;
      const areas = window.CicluzLocationTree && window.CicluzLocationTree.areasComCargos ? window.CicluzLocationTree.areasComCargos() : [];
      const proprias = p.orgUnitIds || [];
      return { id: p.id, name: p.name, jobKey: p.jobKey || '', areaIds: proprias.length ? proprias : areas.filter((a) => p.jobKey && a.cargoIds.includes(p.jobKey)).map((a) => a.id) };
    } catch (e) { return null; }
  }
  /** O colaborador pode começar a usar o sistema? (precisa de cargo e de permissão, do cargo, da área ou dele mesmo). */
  const acessoDe = (id) => { const p = pessoaPorId(id); if (!p) return { ok: false, nivel: null, origens: [], motivo: 'Colaborador não encontrado.' }; return D.podeUsar(p, configs(), arvore()); };
  /** Colaboradores ativos que hoje não têm permissão nenhuma. */
  const semAcesso = () => pessoas().filter((p) => p.active && !D.podeUsar(p, configs(), arvore()).ok);

  /** O mínimo que o servidor recebe (sem CPF, filiação ou salário): colaborador (id, nome, cargo, áreas, situação), pai de cada área e as configurações. */
  function paraServidor() {
    const areaPais = {};
    const andar = (n, pai) => { areaPais[n.id] = pai; (n.areas || n.children || []).forEach((f) => andar(f, n.id)); };
    arvore().forEach((r) => andar(r, null));
    const colaboradores = pessoas().map((p) => ({ id: String(p.id), nome: String(p.name || '').slice(0, 120) || 'Sem nome', cargoId: p.jobKey || null, areaIds: (p.areaIds || []).map(String), ativo: p.active !== false }));
    return { colaboradores, areaPais, configs: configs() };
  }

  /**
   * As contas que quem entrou pode usar de um lado (Rodrigo, 16/12/2026): o que está marcado no Acesso por Tela › Cadastros Geral ›
   * CNT - Grupos de Contas, na configuração que vale para a pessoa (a dela, a do cargo ou a da área). lado 'o' = origem (o dinheiro sai;
   * é o lado da conta única dos outros lançamentos), 'd' = destino. Sem nada marcado não vê nenhuma. Devolve null = todas: administrador
   * ou sem sessão (a casca de demonstração).
   */
  function contasLiberadas(lado, perm = 'lan') {
    const perfil = window.CicluzSessao && window.CicluzSessao.perfil;
    if (!perfil || perfil.papel === 'administrador') return null;
    const p = perfil.colaboradorId ? pessoaPorId(String(perfil.colaboradorId)) : null;
    if (!p) return [];
    const mapa = ((D.resolverConfig(p, configs(), arvore()).config.itens || {})['ti-contas']) || {};
    return Object.keys(mapa).filter((nome) => String((mapa[nome] || {})[perm] || '').includes(lado));
  }
  /** Filtra uma lista de nomes de conta pelo lado; manter = a conta já gravada (edição), que nunca some. */
  const filtrarContas = (nomes, lado, manter) => { const l = contasLiberadas(lado); return l ? nomes.filter((n) => l.includes(n) || (manter && n === manter)) : nomes; };

  window.CicluzHierarquia = { contasLiberadas, filtrarContas, paraServidor, configs, salvarConfig, removerConfig, acessoDe, semAcesso, cargos, cargoIdPorNome, arvore, pessoas, migrar, relatorio, dominio: D };
  try { migrar(); } catch (e) { /* a migração tenta de novo no próximo carregamento */ }
})();
