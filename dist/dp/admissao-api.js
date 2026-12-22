/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/admissao-api.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Admissão: exame, período de teste, contrato de experiência e exames por cargo entre as telas e /api/dp (bloco 05a).
 * Publica window.CicluzAdmissaoApi.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/admissao-api.ts
  var TIPO = {
    admissional: "ADMISSIONAL",
    periodico: "PERIÓDICO",
    retorno: "RETORNO AO TRABALHO",
    mudanca_funcao: "MUDANÇA DE FUNÇÃO",
    demissional: "DEMISSIONAL"
  };
  var AGENDA = {
    pendente: "Pendente",
    agendado: "Agendado",
    realizado: "Realizado",
    cancelado: "Cancelado"
  };
  var RESULTADO = { aguardando: "Aguardando resultado", apto: "APTO", nao_apto: "NÃO APTO" };
  var inverso = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
  var DE_TIPO = inverso(TIPO);
  var DE_AGENDA = inverso(AGENDA);
  var DE_RESULTADO = inverso(RESULTADO);
  var SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
  var FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
  var MENSAGEM = {
    EXAME_VERSAO: "Outro aparelho mudou este exame agora. Feche e abra de novo antes de gravar.",
    PERIODO_VERSAO: "Outro aparelho mudou este período de teste agora. Feche e abra de novo antes de gravar.",
    COLABORADOR_VERSAO: "Outro aparelho mudou este cadastro agora. Feche e abra de novo antes de gravar.",
    EXPERIENCIA_VERSAO: "Outro aparelho mudou este contrato de experiência agora. Feche e abra de novo antes de gravar."
  };
  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch("/api/dp/" + caminho, {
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
  var asoDoServidor = (a) => a ? {
    origin: a.origem,
    file: a.arquivo ? { id: a.arquivo.id, name: a.arquivo.nome, type: a.arquivo.tipo, size: a.arquivo.tamanho } : null,
    issuedAt: a.emitidoEm,
    receivedAt: a.recebidoEm,
    doctor: a.medico,
    crm: a.crm,
    aptidao: RESULTADO[a.aptidao],
    nextPeriodicAt: a.proximoPeriodico,
    recordedAt: a.lancadoEm,
    recordedBy: a.lancadoPor,
    checkedAt: a.conferidoEm,
    checkedBy: a.conferidoPor
  } : void 0;
  function exameDoServidor(x, nome) {
    const d = x.dados;
    return {
      id: x.id,
      versao: x.versao,
      personId: x.colaboradorId,
      personName: nome || "",
      company: {
        name: d.empresa.nome,
        cnpj: d.empresa.cnpj,
        authorizer: d.empresa.autorizador,
        authorizerPhone: d.empresa.telefoneAutorizador
      },
      snapshot: {
        birthDate: d.pessoa.nascimento,
        cpf: d.pessoa.cpf,
        rg: d.pessoa.rg,
        sector: d.pessoa.setor,
        jobName: d.pessoa.cargo,
        admissionDate: d.pessoa.admissao
      },
      change: { sector: d.mudanca.setor, jobName: d.mudanca.cargo, cbo: d.mudanca.cbo },
      whatsapp: d.whatsapp,
      type: TIPO[x.tipo],
      complementary: d.complementar,
      complementaryList: d.complementares,
      unit: d.unidade,
      date: x.data || "",
      time: x.hora || "",
      scheduleStatus: AGENDA[x.agenda],
      result: RESULTADO[x.resultado],
      referrer: { name: d.encaminhador.nome, date: d.encaminhador.data },
      ...d.preparadoEm ? { preparedAt: d.preparadoEm } : {},
      ...d.aso ? { aso: asoDoServidor(d.aso) } : {},
      // Bloco 06: vencimento calculado pelo servidor (data do ASO ou APTO + periodicidade do cargo); só leitura.
      dueAt: x.venceEm || "",
      createdAt: x.criadoEm,
      updatedAt: x.atualizadoEm
    };
  }
  var so = (v, n) => String(v || "").replace(/\D/g, "").slice(0, n);
  var asoParaServidor = (a) => a ? {
    origem: a.origin,
    arquivo: a.file ? {
      id: String(a.file.id),
      nome: String(a.file.name || ""),
      tipo: String(a.file.type || ""),
      tamanho: Number(a.file.size) || 0
    } : null,
    emitidoEm: a.issuedAt,
    recebidoEm: a.receivedAt,
    medico: a.doctor || "",
    crm: a.crm || "",
    aptidao: DE_RESULTADO[a.aptidao],
    proximoPeriodico: a.nextPeriodicAt || "",
    lancadoEm: a.recordedAt || "",
    lancadoPor: a.recordedBy || "",
    conferidoEm: a.checkedAt || null,
    conferidoPor: a.checkedBy || ""
  } : null;
  function exameParaServidor(e) {
    const c = e.company || {};
    const s = e.snapshot || {};
    const m = e.change || {};
    const r = e.referrer || {};
    return {
      colaboradorId: e.personId,
      tipo: DE_TIPO[e.type],
      agenda: DE_AGENDA[e.scheduleStatus ?? ""] || "pendente",
      resultado: DE_RESULTADO[e.result ?? ""] || "aguardando",
      data: e.date || null,
      hora: e.time || null,
      versao: e.versao || null,
      dados: {
        empresa: {
          nome: c.name || "",
          cnpj: so(c.cnpj, 14),
          autorizador: c.authorizer || "",
          telefoneAutorizador: so(c.authorizerPhone, 11)
        },
        pessoa: {
          nascimento: s.birthDate || "",
          cpf: so(s.cpf, 11),
          rg: s.rg || "",
          setor: s.sector || "",
          cargo: s.jobName || "",
          admissao: s.admissionDate || ""
        },
        mudanca: { setor: m.sector || "", cargo: m.jobName || "", cbo: m.cbo || "" },
        whatsapp: so(e.whatsapp, 11),
        complementar: e.complementary || "",
        complementares: e.complementaryList || [],
        unidade: e.unit || "",
        encaminhador: { nome: r.name || "", data: r.date || "" },
        preparadoEm: e.preparedAt || null,
        aso: asoParaServidor(e.aso)
      }
    };
  }
  function periodoDoServidor(pt, hoje) {
    const status = pt.decisao === "aprovado" ? "Aprovado para continuidade" : pt.decisao === "reprovado" ? "Não aprovado" : pt.cancelado ? "Cancelado" : hoje < pt.inicio ? "Aguardando início" : hoje > pt.fim ? "Prazo encerrado" : "Em andamento";
    return {
      start: pt.inicio,
      end: pt.fim,
      days: pt.dias,
      status,
      notes: pt.observacoes || "",
      versao: pt.versao,
      createdAt: pt.criadoEm,
      updatedAt: pt.atualizadoEm,
      ...pt.decisao ? { decision: pt.decisao, decidedAt: pt.decididoEm } : {}
    };
  }
  async function lerExames() {
    const r = await pedir("GET", "exames");
    return r.ok && r.data && Array.isArray(r.data.exames) ? r.data.exames : null;
  }
  async function gravarExame(e) {
    const r = e.id ? await pedir("PUT", "exames/" + encodeURIComponent(e.id), exameParaServidor(e)) : await pedir("POST", "exames", exameParaServidor(e));
    return r.ok ? { id: r.data.id } : { erro: r.erro };
  }
  async function excluirExame(e) {
    const r = await pedir("DELETE", "exames/" + encodeURIComponent(e.id) + "?versao=" + encodeURIComponent(e.versao));
    return r.ok ? {} : { erro: r.erro };
  }
  async function gravarPeriodo(id, p) {
    const r = await pedir("PUT", "colaboradores/" + encodeURIComponent(id) + "/periodo-teste", p);
    return r.ok ? { primeiro: !!r.data.primeiro } : { erro: r.erro };
  }
  async function decidirPeriodo(id, decisao, versao) {
    const r = await pedir("POST", "colaboradores/" + encodeURIComponent(id) + "/periodo-teste/decisao", {
      decisao,
      versao
    });
    return r.ok ? {} : { erro: r.erro };
  }
  var experienciaDoServidor = (x) => x ? {
    start: x.inicio,
    stage1Days: x.primeiraEtapaDias,
    stage2Days: x.prorrogacaoDias,
    notes: x.observacoes || "",
    versao: x.versao,
    updatedAt: x.atualizadoEm
  } : void 0;
  async function gravarExperiencia(id, x) {
    const r = await pedir("PUT", "colaboradores/" + encodeURIComponent(id) + "/experiencia", {
      inicio: x.start,
      primeiraEtapaDias: x.stage1Days,
      prorrogacaoDias: x.stage2Days,
      observacoes: x.notes || "",
      versao: x.versao || null
    });
    return r.ok ? {} : { erro: r.erro };
  }
  async function lerExamesCargo() {
    const r = await pedir("GET", "exames-cargo");
    return r.ok && r.data ? r.data : { erro: r.status === 403 ? "Só quem edita pessoas vê os exames por cargo." : r.erro };
  }
  async function gravarExamesCargo(chave, corpo) {
    const r = await pedir(
      "PUT",
      "exames-cargo/" + encodeURIComponent(chave),
      corpo
    );
    return r.ok ? { dados: r.data } : { erro: r.erro };
  }
  var api = {
    exameDoServidor,
    exameParaServidor,
    periodoDoServidor,
    experienciaDoServidor,
    gravarExperiencia,
    lerExames,
    gravarExame,
    excluirExame,
    gravarPeriodo,
    decidirPeriodo,
    lerExamesCargo,
    gravarExamesCargo
  };
  window.CicluzAdmissaoApi = api;
})();
