/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/uniformes-api.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Uniformes: conversão entre as telas e /api/dp/uniformes e a transferência única do aparelho (bloco 07a).
 * Publica window.CicluzUniformesApi.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/uniformes-api.ts
  var CHAVE_LOCAL = "cicluz-uniformes-v1";
  var SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
  var FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
  var MENSAGEM = {
    UNIFORMES_VERSAO: "Outro aparelho mudou este registro agora. Feche e abra de novo antes de gravar."
  };
  var maiusculo = (v) => String(v || "").toUpperCase();
  var minusculo = (v) => String(v || "").toLowerCase();
  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch("/api/dp/uniformes" + caminho, {
        method: metodo,
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        ...corpo ? { body: JSON.stringify(corpo) } : {}
      });
      let j = null;
      try {
        j = await r.json();
      } catch {
      }
      if (r.ok) return { ok: true, data: j && j.data };
      const codigo = j && j.code || "";
      return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || j && j.title || FALHOU };
    } catch {
      return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
    }
  }
  var devolucaoDoServidor = (i) => i.estado ? {
    estado: i.estado,
    destino: i.destino || null,
    motivo: i.motivo || null,
    contestacao: i.contestacao || null,
    percentualSugerido: i.percentualSugerido ?? null,
    valorSugerido: i.valorSugeridoCentavos ?? null
  } : {};
  function movimentoDoServidor(m) {
    return {
      id: m.id,
      versao: m.versao,
      date: m.data,
      // Lançamento antigo de pessoa que não existe no servidor: fica pelo nome, sem se misturar com outra pessoa.
      collaboratorId: m.colaboradorId || "sem-pessoa:" + m.id,
      collaboratorName: m.colaboradorNome,
      jobName: m.cargoNome || "",
      type: maiusculo(m.tipo),
      returnOf: m.devolucaoDe || null,
      status: maiusculo(m.situacao),
      createdAt: m.criadoEm,
      updatedAt: m.atualizadoEm,
      excecaoMotivo: m.excecaoMotivo || null,
      termoAssinadoEm: m.termoAssinadoEm || null,
      items: m.itens.map((i) => ({
        uniformId: i.pecaId,
        quantity: i.quantidade,
        ...i.valorUnitarioCentavos ? { unitPrice: i.valorUnitarioCentavos } : {},
        ...m.devolucaoDe ? { returnOf: m.devolucaoDe } : {},
        ...devolucaoDoServidor(i)
      }))
    };
  }
  function compraDoServidor(c) {
    return {
      id: c.id,
      versao: c.versao,
      date: c.data,
      supplierId: c.fornecedorId || null,
      supplierName: c.fornecedorNome || "",
      whatsapp: c.whatsapp || "",
      status: maiusculo(c.situacao),
      createdAt: c.criadoEm,
      updatedAt: c.atualizadoEm,
      items: c.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade, unitPrice: i.valorUnitarioCentavos }))
    };
  }
  function estadoDoServidor(d) {
    const stock = {}, references = {};
    for (const p of d.pecas)
      stock[p.pecaId] = {
        initial: p.estoqueInicial,
        price: p.vendaCentavos,
        cost: p.custoCentavos,
        minimo: p.estoqueMinimo ?? null,
        ca: { caNumero: p.caNumero ?? null, caValidade: p.caValidade ?? null },
        versao: p.versao
      };
    for (const c of d.cargos)
      references[c.cargoChave] = {
        jobName: c.cargoNome,
        versao: c.versao,
        items: c.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade }))
      };
    const vacancyReferences = {};
    for (const v of d.postos || [])
      vacancyReferences[v.postoId] = {
        cargoChave: v.cargoChave,
        versao: v.versao,
        items: v.itens.map((i) => ({ uniformId: i.pecaId, quantity: i.quantidade }))
      };
    return {
      version: 1,
      hoje: d.hoje || null,
      podeEditar: !!d.podeEditar,
      podeAutorizarExcecao: !!d.podeAutorizarExcecao,
      movements: d.movimentos.map(movimentoDoServidor),
      purchases: d.compras.map(compraDoServidor),
      stock,
      references,
      vacancyReferences
    };
  }
  var movimentoParaServidor = (m) => ({
    tipo: minusculo(m.type),
    data: m.date,
    colaboradorId: m.collaboratorId,
    devolucaoDe: m.type === "DEVOLVIDO" ? m.returnOf || null : null,
    itens: m.items.map((i) => ({
      pecaId: i.uniformId,
      quantidade: i.quantity,
      valorUnitarioCentavos: m.type === "VENDIDO" ? i.unitPrice ?? null : null,
      // Devolução (07c): o % e o valor sugerido são do servidor, nunca da tela.
      ...m.type === "DEVOLVIDO" ? {
        estado: i.estado || null,
        destino: i.estado === "nao_devolvido" ? null : i.destino || null,
        motivo: i.motivo || null,
        contestacao: i.contestacao || null
      } : {}
    })),
    excecaoMotivo: m.type === "ENTREGUE" ? m.excecaoMotivo || null : null,
    versao: m.versao ?? null
  });
  var compraParaServidor = (p) => ({
    data: p.date,
    fornecedorId: p.supplierId || null,
    fornecedorNome: p.supplierName || null,
    whatsapp: p.whatsapp || null,
    itens: p.items.map((i) => ({ pecaId: i.uniformId, quantidade: i.quantity, valorUnitarioCentavos: i.unitPrice })),
    versao: p.versao ?? null
  });
  var resultado = (r) => r.ok ? { estado: estadoDoServidor(r.data), id: r.data.id } : { erro: r.erro, status: r.status };
  async function ler() {
    const r = await pedir("GET", "");
    return r.ok ? { estado: estadoDoServidor(r.data) } : { erro: r.status === 403 ? "Uniformes são de quem vê pessoas." : r.erro, status: r.status };
  }
  var gravarMovimento = async (m) => resultado(
    await pedir(
      m.versao ? "PUT" : "POST",
      "/movimentos" + (m.versao ? "/" + encodeURIComponent(m.id) : ""),
      movimentoParaServidor(m)
    )
  );
  var marcarTermo = async (m, data) => resultado(
    await pedir("POST", "/movimentos/" + encodeURIComponent(m.id) + "/termo", {
      data: data || null,
      versao: m.versao
    })
  );
  var cancelarMovimento = async (m) => resultado(
    await pedir("POST", "/movimentos/" + encodeURIComponent(m.id) + "/cancelar", {
      versao: m.versao
    })
  );
  var gravarCompra = async (p) => resultado(
    await pedir(
      p.versao ? "PUT" : "POST",
      "/compras" + (p.versao ? "/" + encodeURIComponent(p.id) : ""),
      compraParaServidor(p)
    )
  );
  var cancelarCompra = async (p) => resultado(
    await pedir("POST", "/compras/" + encodeURIComponent(p.id) + "/cancelar", { versao: p.versao })
  );
  var gravarPeca = async (id, v) => resultado(
    await pedir("PUT", "/pecas/" + encodeURIComponent(id), {
      estoqueInicial: v.initial,
      custoCentavos: v.cost,
      vendaCentavos: v.price,
      ...v.ca ? { caNumero: v.ca.caNumero, caValidade: v.ca.caValidade } : {},
      ...v.minimo !== void 0 ? { estoqueMinimo: v.minimo } : {},
      versao: v.versao ?? null
    })
  );
  var gravarCargos = async (cargos) => resultado(
    await pedir("PUT", "/cargos", {
      cargos: cargos.map((c) => ({
        cargoChave: c.key,
        cargoNome: c.jobName,
        itens: c.items.map((i) => ({ pecaId: i.uniformId, quantidade: i.quantity })),
        versao: c.versao ?? null
      }))
    })
  );
  var inteiro = (v) => Number.isInteger(v) ? v : null;
  var positivo = (v) => Number.isInteger(v) && v > 0 ? v : null;
  var SITUACAO = { ATIVO: "ativo", CORRIGIDO: "corrigido", CANCELADO: "cancelado" };
  function localParaServidor(local) {
    const itensMov = (m) => m.items.filter((i) => i && i.uniformId && Number.isInteger(i.quantity) && i.quantity >= 1).map((i) => ({
      pecaId: i.uniformId,
      quantidade: i.quantity,
      valorUnitarioCentavos: m.type === "VENDIDO" ? positivo(i.unitPrice) : null
    }));
    const movimentos = (local.movements || []).filter((m) => m && m.id && ["VENDIDO", "ENTREGUE", "DEVOLVIDO", "DESCARTADO"].includes(m.type)).map((x) => {
      const m = x;
      return {
        id: String(m.id),
        tipo: minusculo(m.type),
        data: m.date,
        colaboradorId: m.collaboratorId || null,
        colaboradorNome: m.collaboratorName || "Sem nome",
        cargoNome: m.jobName || null,
        devolucaoDe: m.type === "DEVOLVIDO" ? m.returnOf || null : null,
        situacao: SITUACAO[m.status] || "ativo",
        itens: itensMov(m)
      };
    }).filter((m) => m.itens.length && (m.tipo !== "vendido" || m.itens.every((i) => i.valorUnitarioCentavos)));
    const compras = (local.purchases || []).filter((p) => p && p.id).map((x) => {
      const p = x;
      return {
        id: String(p.id),
        data: p.date,
        fornecedorId: p.supplierId || null,
        fornecedorNome: p.supplierName || null,
        whatsapp: /^\d{10,11}$/.test(p.whatsapp || "") ? p.whatsapp : null,
        situacao: SITUACAO[p.status] || "ativo",
        itens: (p.items || []).filter((i) => Number.isInteger(i.quantity) && i.quantity >= 1 && positivo(i.unitPrice)).map((i) => ({
          pecaId: i.uniformId,
          quantidade: i.quantity,
          valorUnitarioCentavos: i.unitPrice
        }))
      };
    }).filter((p) => p.itens.length);
    const pecas = Object.entries(local.stock || {}).filter(([id, s]) => /^uni-\d{2,}$/.test(id) && s && (inteiro(s.initial) !== null || positivo(s.price))).map(([id, x]) => {
      const s = x;
      return {
        pecaId: id,
        estoqueInicial: inteiro(s.initial) !== null && s.initial >= 0 ? s.initial : null,
        vendaCentavos: positivo(s.price)
      };
    });
    const cargos = Object.entries(local.references || {}).map(([chave, r]) => ({
      cargoChave: chave,
      cargoNome: r && r.jobName || chave,
      itens: (r && r.items || []).filter((i) => Number.isInteger(i.quantity) && i.quantity >= 1).map((i) => ({ pecaId: i.uniformId, quantidade: Math.min(i.quantity, 3) }))
    })).filter((c) => c.itens.length);
    return { movimentos, compras, pecas, cargos };
  }
  async function transferirDoAparelho() {
    let bruto = null;
    try {
      bruto = localStorage.getItem(CHAVE_LOCAL);
    } catch {
      return null;
    }
    if (!bruto) return null;
    let local = null;
    try {
      local = JSON.parse(bruto);
    } catch {
      return { erro: "Os uniformes guardados neste navegador estão ilegíveis. Nada foi transferido." };
    }
    const corpo = localParaServidor(local || {});
    if (!corpo.movimentos.length && !corpo.compras.length && !corpo.pecas.length && !corpo.cargos.length) {
      try {
        localStorage.removeItem(CHAVE_LOCAL);
      } catch {
      }
      return null;
    }
    const r = await pedir("POST", "/importacao", corpo);
    if (!r.ok) return { erro: r.status === 403 ? null : r.erro, status: r.status };
    try {
      localStorage.removeItem(CHAVE_LOCAL);
    } catch {
    }
    return {
      estado: estadoDoServidor(r.data),
      recebidos: r.data.recebidos,
      jaExistiam: r.data.jaExistiam,
      semColaborador: r.data.semColaborador
    };
  }
  var api = {
    ler,
    gravarMovimento,
    marcarTermo,
    cancelarMovimento,
    gravarCompra,
    cancelarCompra,
    gravarPeca,
    gravarCargos,
    transferirDoAparelho,
    localParaServidor,
    estadoDoServidor
  };
  window.CicluzUniformesApi = api;
})();
