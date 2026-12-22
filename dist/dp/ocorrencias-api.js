/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/ocorrencias-api.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Ocorrências: conversão entre a tela e /api/dp/ocorrencias, o áudio no aparelho e a transferência única do aparelho (bloco 08a).
 * Publica window.CicluzOcorrenciasApi.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/ocorrencias-api.ts
  var w = window;
  var CHAVE_LOCAL = "cicluz-ocorrencias-v1";
  var CHAVE_AUDIO = "cicluz-ocorrencias-audio-v1";
  var SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
  var FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
  var CHAVE_RESERVA = "cicluz-ocorrencias-v1-nao-transferidas";
  var MENSAGEM = {
    OCORRENCIA_VERSAO: "Alguém alterou esta ocorrência agora. A lista foi atualizada: abra de novo e refaça a alteração."
  };
  var R = () => w.CicluzOcorrenciasRegras;
  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch("/api/dp/ocorrencias" + caminho, {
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
      const campos = codigo === "VALIDATION_ERROR" && Array.isArray(j?.details) ? j.details.map((d) => d.mensagem).filter(Boolean).join(" ") : "";
      return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || campos || j && j.title || FALHOU };
    } catch {
      return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
    }
  }
  function audios() {
    try {
      return JSON.parse(localStorage.getItem(CHAVE_AUDIO) || "{}") || {};
    } catch {
      return {};
    }
  }
  function guardarAudio(id, meta) {
    const a = audios();
    if (meta) a[id] = meta;
    else delete a[id];
    try {
      localStorage.setItem(CHAVE_AUDIO, JSON.stringify(a));
      return true;
    } catch {
      return false;
    }
  }
  var MEDICO = [
    ["clinic", "clinica"],
    ["cid", "cid"],
    ["doctor", "medico"],
    ["crm", "crm"]
  ];
  function pessoa(id) {
    const p = w.CicluzPeople && w.CicluzPeople.byId ? w.CicluzPeople.byId(id) : null;
    return p ? { name: p.name, active: p.status !== "INATIVO" } : null;
  }
  function ocorrenciaDoServidor(o, audio) {
    const rot = (s) => s ? R().rotuloDaSituacao(o.tipo, s) : "";
    const p = pessoa(o.colaboradorId);
    const type = R().TIPO_ROTULO[o.tipo] || o.tipo;
    const label = o.categoriaNome ? o.categoriaNome + (o.subcategoriaNome ? " · " + o.subcategoriaNome : "") : "";
    const medicos = o.dadosMedicos;
    return {
      id: o.id,
      versao: o.versao,
      date: o.data,
      days: o.dias,
      collaboratorId: o.colaboradorId,
      collaboratorName: p ? p.name : "Colaborador fora do cadastro",
      collaboratorActive: p ? p.active : false,
      type,
      status: rot(o.situacao),
      communicated: o.comunicado ? "SIM" : "NÃO",
      reason: o.motivo || "",
      note: o.observacao || "",
      categoryId: o.matrizLinhaId || "",
      matrixCatId: o.matrizCategoriaId || "",
      matrixSubId: o.matrizSubcategoriaId || "",
      matrixLabel: label,
      subcategoryName: o.subcategoriaNome || "",
      documentName: o.documentoNome || "",
      classification: {
        rowId: o.matrizLinhaId || "",
        catId: o.matrizCategoriaId || "",
        subId: o.matrizSubcategoriaId || "",
        type,
        category: o.categoriaNome || "",
        subcategory: o.subcategoriaNome || "",
        document: o.documentoNome || ""
      },
      decisions: o.historico.map((h) => ({ at: h.em, by: h.por, from: rot(h.de), to: rot(h.para) })),
      // Dado médico: só vem para quem vê saúde (undefined = não pode ver; null = não há).
      hasMedical: !!o.temDadosMedicos,
      medical: medicos === void 0 ? void 0 : medicos ? Object.fromEntries(MEDICO.map(([t, s]) => [t, medicos[s] || ""])) : null,
      // Aviso de ausência (09a): hora local "AAAA-MM-DDTHH:MM", canal, entrada prevista "HH:MM" e a exceção grave.
      // mensagemId: a mensagem recebida no WhatsApp da empresa que virou o aviso (Evolution, TESTE); a hora é a da chegada.
      aviso: {
        em: o.avisoEm || "",
        canal: o.avisoCanal || "",
        entrada: o.entradaPrevista || "",
        excecao: !!o.excecaoGrave,
        justificativa: o.excecaoJustificativa || "",
        mensagemId: o.avisoMensagemId || ""
      },
      // Atestado pendente (09b): ciência do prazo, canal, prazo (fixado pelo servidor) e entrega; hora local "AAAA-MM-DDTHH:MM".
      atestado: {
        ciencia: o.atestadoCienciaEm || "",
        canal: o.atestadoCienciaCanal || "",
        prazo: o.atestadoPrazoEm || "",
        entregue: o.atestadoEntregueEm || ""
      },
      audio: audio[o.id] || null,
      createdAt: o.criadoEm,
      updatedAt: o.atualizadoEm
    };
  }
  function estadoDoServidor(d) {
    const a = audios();
    return {
      records: d.ocorrencias.map((o) => ocorrenciaDoServidor(o, a)),
      podeEditar: !!d.podeEditar,
      podeVerSaude: !!d.podeVerSaude,
      podeFormalizar: !!d.podeFormalizar
    };
  }
  var texto = (v) => String(v || "").trim() || null;
  function envio(f) {
    const medico = f.medical;
    return {
      colaboradorId: f.collaboratorId,
      tipo: R().tipoDoRotulo(f.type),
      data: f.date,
      dias: f.days,
      matrizLinhaId: texto(f.rowId),
      matrizCategoriaId: texto(f.matrixCatId),
      matrizSubcategoriaId: texto(f.matrixSubId),
      categoriaNome: texto(f.category),
      subcategoriaNome: texto(f.subcategory),
      documentoNome: texto(f.document),
      situacao: R().situacaoDoRotulo(f.status),
      comunicado: f.communicated === "SIM",
      motivo: texto(f.reason),
      observacao: texto(f.note),
      ...medico === void 0 ? {} : { dadosMedicos: medico ? Object.fromEntries(MEDICO.map(([t, s]) => [s, texto(medico[t])])) : null },
      exigeDp: !!f.exigeDp,
      exigeJuridico: !!f.exigeJuridico,
      avisoEm: texto(f.aviso?.em),
      avisoCanal: texto(f.aviso?.canal),
      entradaPrevista: texto(f.aviso?.entrada),
      excecaoGrave: !!f.aviso?.excecao,
      excecaoJustificativa: f.aviso?.excecao ? texto(f.aviso.justificativa) : null,
      avisoMensagemId: texto(f.aviso?.mensagemId),
      // f.atestado: { ciencia, canal, entregue } (09b; null = sem pendência). O prazo é do servidor.
      atestadoCienciaEm: texto(f.atestado?.ciencia),
      atestadoCienciaCanal: texto(f.atestado?.canal),
      atestadoEntregueEm: texto(f.atestado?.entregue),
      versao: f.versao ?? null
    };
  }
  var resultado = (r) => r.ok ? { estado: estadoDoServidor(r.data), id: r.data.id } : { erro: r.erro, status: r.status, codigo: r.codigo };
  async function ler() {
    const r = await pedir("GET", "");
    return r.ok ? { estado: estadoDoServidor(r.data) } : {
      erro: r.status === 403 ? "Sua conta não tem acesso às ocorrências. Peça a liberação de Pessoas em Configurações › Usuários." : r.erro,
      status: r.status
    };
  }
  var gravar = async (id, f) => resultado(await pedir(id ? "PUT" : "POST", id ? "/" + encodeURIComponent(id) : "", envio(f)));
  var cancelar = async (r) => resultado(await pedir("POST", "/" + encodeURIComponent(r.id) + "/cancelar", { versao: r.versao }));
  var ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;
  var instante = (v) => {
    const t = Date.parse(v || "");
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  };
  var corte = (v, n) => String(v || "").trim().slice(0, n) || null;
  function localParaServidor(local) {
    const ocorrencias = [], audio = {};
    let ignorados = 0;
    for (const r of local && Array.isArray(local.records) ? local.records : []) {
      const tipo = r && R().tipoDoRotulo(r.type), situacao = r && R().situacaoDoRotulo(r.status);
      const comunicado = r && (r.communicated === "SIM" ? true : r.communicated === "NÃO" ? false : null);
      if (!r || !r.id || String(r.id).length > 64 || !r.collaboratorId || !tipo || !situacao || comunicado === null || !ISO_DIA.test(r.date || "")) {
        ignorados++;
        continue;
      }
      const c = r.classification || {};
      ocorrencias.push({
        id: String(r.id),
        colaboradorId: String(r.collaboratorId).slice(0, 64),
        tipo,
        data: r.date,
        dias: Number.isInteger(r.days) && r.days >= 1 ? r.days : null,
        matrizLinhaId: corte(r.categoryId || c.rowId, 64),
        matrizCategoriaId: corte(r.matrixCatId, 64),
        matrizSubcategoriaId: corte(r.matrixSubId, 64),
        categoriaNome: corte(c.category || (r.matrixLabel || "").split(" · ")[0], 200),
        subcategoriaNome: corte(r.subcategoryName || c.subcategory, 200),
        documentoNome: corte(r.documentName || c.document, 200),
        situacao,
        comunicado,
        motivo: corte(r.reason, 1e3),
        observacao: corte(r.note, 1e3),
        criadoEm: instante(r.createdAt),
        historico: (Array.isArray(r.decisions) ? r.decisions : []).map((d) => ({
          de: R().situacaoDoRotulo(d.from || "") || null,
          para: R().situacaoDoRotulo(d.to || ""),
          por: corte(d.by, 200) || "",
          em: instante(d.at)
        })).filter((h) => h.para && h.em).slice(0, 200)
      });
      if (r.audio) audio[r.id] = r.audio;
    }
    return { ocorrencias, ignorados, audio };
  }
  function guardarReserva(registros) {
    if (!registros.length) return true;
    try {
      const atual = JSON.parse(localStorage.getItem(CHAVE_RESERVA) || '{"records":[]}');
      const ids = new Set(atual.records.map((x) => x && x.id));
      atual.records.push(...registros.filter((x) => !x || !ids.has(x.id)));
      localStorage.setItem(CHAVE_RESERVA, JSON.stringify({ version: 1, records: atual.records }));
      return true;
    } catch {
      return false;
    }
  }
  function fecharLocal(registros) {
    if (!guardarReserva(registros)) return;
    try {
      localStorage.removeItem(CHAVE_LOCAL);
    } catch {
    }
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
      return { erro: "As ocorrências guardadas neste navegador estão ilegíveis. Nada foi transferido." };
    }
    const todos = local && Array.isArray(local.records) ? local.records : [];
    const { ocorrencias, audio } = localParaServidor(local);
    if (!ocorrencias.length) {
      fecharLocal(todos);
      return todos.length ? { fora: todos.length } : null;
    }
    const r = await pedir("POST", "/importacao", { ocorrencias });
    if (!r.ok)
      return {
        erro: r.status === 403 ? "Há ocorrências guardadas só neste navegador. Entre aqui com o administrador para transferi-las ao servidor." : r.erro,
        status: r.status
      };
    for (const [id, meta] of Object.entries(audio)) guardarAudio(id, meta);
    const noServidor = new Set(r.data.ocorrencias.map((o) => o.id));
    const fora = todos.filter((x) => !x || !noServidor.has(String(x.id)));
    fecharLocal(fora);
    return {
      estado: estadoDoServidor(r.data),
      recebidos: r.data.recebidos,
      jaExistiam: r.data.jaExistiam,
      fora: fora.length
    };
  }
  var api = { ler, gravar, cancelar, guardarAudio, transferirDoAparelho, localParaServidor, estadoDoServidor, envio };
  window.CicluzOcorrenciasApi = api;
})();
