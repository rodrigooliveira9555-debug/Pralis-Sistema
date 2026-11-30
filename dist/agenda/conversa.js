/*
 * Agenda — chat e arquivos (no servidor: servidor/api/src/agenda).
 * - Chat do compromisso: conversa de quem participa dele. Chat do grupo (P-46): cada lista é um grupo, e quem é
 *   membro conversa ali. As duas conversas usam a MESMA janela, no jeito do WhatsApp (balões, dia, hora no balão).
 *   Com a janela aberta, confere novidades a cada 5 s; não lidas aparecem na linha do compromisso e na lista.
 * - Arquivos: até 10 MB (imagem, PDF, Word, Excel, PowerPoint, TXT, CSV). O responsável manda
 *   "evidência" (o que fez); o gestor e quem pode editar mandam "material". Só quem enviou ou o gestor
 *   exclui. O servidor confere tudo isso pelo compromisso (quem não participa não vê).
 * Sem login (revisão local) não há servidor: a seção explica isso.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzAgendaDominio;
  const A = window.CicluzAgendaDados;
  const { el, botao, svg } = U;
  const TAMANHO_MAXIMO = 10 * 1024 * 1024;
  const ACEITOS = '.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.webm,.ogg,.m4a,.mp3';
  const INTERVALO_CHAT = 5000;
  const INTERVALO_NAO_LIDAS = 30000;
  const ICONE_CHAT = '<path d="M4 5h16v11H8l-4 4z"/>';
  const ICONE_ENVIAR = '<path d="M4 12 20 4l-4 16-4-7zM12 13l8-9"/>';
  const ICONE_ARQUIVO = '<path d="M14 3H6v18h12V7zM14 3v4h4"/>';
  const ICONE_FOTO = '<path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="3.5"/>';
  const ICONE_MIC = '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3"/>';

  const api = (caminho, opcoes) => window.CicluzSync.api(caminho, opcoes);
  const online = () => Boolean(A.usuarioAtual() && window.CicluzSync && window.CicluzSync.api);
  const cor = () => ({ cor: window.CicluzAgenda.COR, corTexto: window.CicluzAgenda.COR_TEXTO });
  // A rota inteira não existe (404 genérico, não o do compromisso): a API publicada é anterior ao chat.
  const apiSemAgenda = (e) => Boolean(e && e.status === 404 && e.codigo !== 'AGENDA_COMPROMISSO_NAO_ENCONTRADO' && e.codigo !== 'ARQUIVO_NAO_ENCONTRADO');
  function mensagemErro(e) {
    if (e && e.codigo === 'AGENDA_COMPROMISSO_NAO_ENCONTRADO') return 'Este compromisso ainda está indo para o servidor. Tente de novo em alguns segundos.';
    if (apiSemAgenda(e)) return 'O servidor ainda não tem chat e arquivos: a API precisa ser atualizada (avise o responsável pelo sistema).';
    if (e && e.codigo === 'NETWORK') return 'Sem conexão com o servidor agora. Tente de novo daqui a pouco.';
    return (e && e.message) || 'Não foi possível falar com o servidor.';
  }
  const hora = (iso) => { const d = new Date(iso); return D.rotuloData(D.isoData(d), new Date()) + ' ' + D.horaAgora(d); };
  /** Separador de dia do chat: Hoje, Ontem ou DD/MM/AA. */
  function rotuloDia(iso) {
    const dia = D.isoData(new Date(iso));
    const hoje = D.isoData(new Date());
    if (dia === hoje) return 'Hoje';
    if (dia === D.somarDias(hoje, -1)) return 'Ontem';
    return D.dataCurta(dia);
  }
  const iniciais = (nome) => String(nome || '?').split(/\s+/).filter((p) => /^[A-Za-zÀ-ÿ]/.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
  const tamanho = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB');

  /* ---------- Não lidas (para a linha do compromisso, a da atividade e a lista) ---------- */
  let naoLidas = {};
  let naoLidasPorChat = {}; // "compromisso|atividade" (atividade '' = o chat do compromisso), 0015
  let naoLidasGrupos = {};
  let ultimaConsulta = 0;
  async function atualizarNaoLidas(forcar) {
    if (!online() || A.situacao !== 'servidor' || (!forcar && Date.now() - ultimaConsulta < INTERVALO_NAO_LIDAS - 1000)) return;
    ultimaConsulta = Date.now();
    try {
      const auto = { automatico: true };
      const [r, g] = await Promise.all([api('/agenda/chat/nao-lidas', auto), api('/agenda/grupos-chat/nao-lidas', auto).catch(() => ({ naoLidas: naoLidasGrupos }))]);
      const novo = r.naoLidas || {};
      const novoPorChat = r.porChat || {};
      const novoGrupos = g.naoLidas || {};
      if (JSON.stringify(novo) !== JSON.stringify(naoLidas) || JSON.stringify(novoPorChat) !== JSON.stringify(naoLidasPorChat) || JSON.stringify(novoGrupos) !== JSON.stringify(naoLidasGrupos)) {
        naoLidas = novo;
        naoLidasPorChat = novoPorChat;
        naoLidasGrupos = novoGrupos;
        document.dispatchEvent(new CustomEvent('cicluz-agenda-conversa'));
      }
    } catch (e) { /* sem servidor agora: tenta na próxima */ }
  }
  setInterval(() => { const v = document.getElementById('agenda-view'); if (v && v.classList.contains('show')) atualizarNaoLidas(); }, INTERVALO_NAO_LIDAS);

  /* ---------- Chat (compromisso ou grupo), no jeito do WhatsApp ---------- */
  /**
   * base: '/agenda/compromissos/<id>' ou '/agenda/grupos/<id>' (as duas têm /mensagens e /leitura).
   * mostrarAutor: no grupo, o nome de quem escreveu aparece sempre (como num grupo do WhatsApp).
   */
  /** criar: no chat de um compromisso ou de uma atividade, abre "Nova atividade pelo chat" (P-58); recebe quem desenha o aviso. */
  function abrirConversa({ titulo, subtitulo, base, mostrarAutor = true, criar = null }) {
    if (!online()) return U.avisar('O chat precisa do servidor: entre com seu usuário.');
    let ultima = '';
    let ultimoDia = '';
    let ultimoAutor = '';
    let timer = null;
    const eu = A.usuarioAtual();
    U.dialogo({
      titulo,
      subtitulo,
      ...cor(),
      classe: 'agenda-dialog agenda-chat-dialog',
      aoFechar: () => { clearInterval(timer); atualizarNaoLidas(true); },
      montar: (form) => {
        form.dataset.textoLivre = '';
        const lista = el('div', 'agenda-chat-lista');
        lista.setAttribute('role', 'log');
        lista.setAttribute('aria-live', 'polite');
        lista.setAttribute('aria-label', 'Mensagens');
        const estado = el('p', 'profiles-note agenda-chat-estado', 'Carregando…');
        const linha = el('div', 'agenda-chat-envio');
        // Campo de uma linha, como o do WhatsApp (a caixa de várias linhas do sistema tem 84 px no mínimo).
        const texto = el('input');
        texto.type = 'text';
        texto.maxLength = 2000;
        texto.placeholder = 'Mensagem';
        texto.autocomplete = 'off';
        texto.enterKeyHint = 'send';
        texto.setAttribute('aria-label', 'Mensagem (Enter envia)');
        const enviar = botao('', () => mandar(), 'agenda-chat-enviar');
        enviar.innerHTML = svg(ICONE_ENVIAR);
        enviar.title = 'Enviar';
        enviar.setAttribute('aria-label', 'Enviar mensagem');
        // Foto e áudio (P-53, áudio do Rodrigo de 25/11/2026): só no chat do compromisso (o arquivo fica nos arquivos dele).
        const doCompromisso = base.startsWith('/agenda/compromissos/');
        if (doCompromisso) {
          const foto = el('input');
          foto.type = 'file';
          foto.accept = 'image/*';
          foto.hidden = true;
          foto.setAttribute('aria-label', 'Escolher foto');
          const botaoFoto = botao('', () => foto.click(), 'agenda-chat-mais');
          botaoFoto.innerHTML = svg(ICONE_FOTO);
          botaoFoto.title = 'Mandar foto';
          botaoFoto.setAttribute('aria-label', 'Mandar foto');
          foto.onchange = () => { const f = foto.files[0]; foto.value = ''; if (f) mandarArquivo(f, 'Foto'); };
          const botaoAudio = botao('', () => gravarOuParar(), 'agenda-chat-mais');
          botaoAudio.innerHTML = svg(ICONE_MIC);
          botaoAudio.title = 'Gravar áudio';
          botaoAudio.setAttribute('aria-label', 'Gravar áudio');
          linha.append(foto, botaoFoto, botaoAudio);
          let gravador = null;
          async function gravarOuParar() {
            if (gravador) { gravador.stop(); return; }
            if (!navigator.mediaDevices || !window.MediaRecorder) { estado.textContent = 'Este aparelho não grava áudio pelo navegador.'; return; }
            try {
              const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
              const tipo = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
              const partes = [];
              gravador = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined);
              gravador.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
              gravador.onstop = () => {
                fluxo.getTracks().forEach((t) => t.stop());
                const real = gravador.mimeType || tipo || 'audio/webm';
                gravador = null;
                botaoAudio.classList.remove('gravando');
                botaoAudio.setAttribute('aria-label', 'Gravar áudio');
                estado.textContent = '';
                const ext = /mp4/.test(real) ? 'm4a' : /ogg/.test(real) ? 'ogg' : 'webm';
                const blob = new Blob(partes, { type: real });
                if (blob.size) mandarArquivo(new File([blob], 'audio-' + Date.now() + '.' + ext, { type: real }), 'Áudio');
              };
              gravador.start();
              botaoAudio.classList.add('gravando');
              botaoAudio.setAttribute('aria-label', 'Parar e mandar o áudio');
              estado.textContent = 'Gravando… toque de novo para parar e mandar.';
            } catch (e) { estado.textContent = 'Não foi possível usar o microfone.'; gravador = null; }
          }
        }
        if (criar) {
          const botaoCriar = botao('', () => criar((m) => desenhar([m])), 'agenda-chat-mais agenda-chat-criar');
          botaoCriar.innerHTML = svg('<path d="M12 5v14M5 12h14"/>');
          botaoCriar.title = base.includes('/atividades/') ? 'Criar subatividade' : 'Criar atividade';
          botaoCriar.setAttribute('aria-label', (base.includes('/atividades/') ? 'Criar subatividade' : 'Criar atividade') + ' pelo chat');
          linha.append(botaoCriar);
        }
        linha.append(texto, enviar);
        form.append(lista, estado, linha);

        const desenhar = (mensagens) => {
          if (!mensagens.length) return;
          if (lista.querySelector('.compras-vazio')) lista.replaceChildren();
          mensagens.forEach((m) => {
            if (lista.querySelector('[data-id="' + m.id + '"]')) return;
            const dia = rotuloDia(m.criadoEm);
            if (dia !== ultimoDia) { lista.append(el('div', 'agenda-chat-dia', dia)); ultimoDia = dia; ultimoAutor = ''; }
            const minha = m.autorId === eu;
            const seguida = m.autorId === ultimoAutor;
            const b = el('div', 'agenda-chat-msg' + (minha ? ' minha' : '') + (seguida ? ' seguida' : ''));
            b.dataset.id = m.id;
            if (!minha && !seguida) {
              const av = el('span', 'agenda-chat-avatar', iniciais(m.autorNome));
              av.setAttribute('aria-hidden', 'true');
              b.append(av);
            }
            const balao = el('div', 'agenda-chat-balao');
            if (!minha && !seguida && mostrarAutor) balao.append(el('small', 'agenda-chat-autor', m.autorNome));
            if (m.arquivo) {
              const url = '/api/agenda/arquivos/' + encodeURIComponent(m.arquivo.id);
              if (m.arquivo.tipo.startsWith('audio/')) { const a = el('audio', 'agenda-chat-anexo-audio'); a.controls = true; a.preload = 'none'; a.src = url; balao.append(a); }
              else if (m.arquivo.tipo.startsWith('image/') && m.arquivo.tipo !== 'image/heic') { const im = el('img', 'agenda-chat-anexo-foto'); im.src = url; im.alt = m.arquivo.nome; im.loading = 'lazy'; balao.append(im); }
            }
            balao.append(el('span', 'agenda-chat-texto', m.texto), el('small', 'agenda-chat-hora', D.horaAgora(new Date(m.criadoEm))));
            b.append(balao);
            b.title = (minha ? 'Você' : m.autorNome) + ' · ' + hora(m.criadoEm);
            lista.append(b);
            ultima = m.criadoEm;
            ultimoAutor = m.autorId;
          });
          lista.scrollTop = lista.scrollHeight;
        };
        async function buscar(primeira) {
          try {
            // Só a primeira leitura é da pessoa; as seguintes (a cada X s) são automáticas.
            const auto = primeira ? {} : { automatico: true };
            const r = await api(base + '/mensagens' + (ultima ? '?depois=' + encodeURIComponent(ultima) : ''), auto);
            if (primeira && !r.mensagens.length) lista.replaceChildren(U.vazio('Nenhuma mensagem ainda.', 'Comece a conversa abaixo.'));
            if (r.mensagens.length || primeira) { desenhar(r.mensagens); api(base + '/leitura', Object.assign({ metodo: 'POST', corpo: {} }, auto)).catch(() => {}); }
            estado.textContent = '';
          } catch (e) {
            estado.textContent = mensagemErro(e);
            if (apiSemAgenda(e)) { clearInterval(timer); lista.replaceChildren(); enviar.disabled = true; texto.disabled = true; }
          }
        }
        async function mandar() {
          const t = texto.value.trim();
          if (!t) return;
          enviar.disabled = true;
          try {
            const m = await api(base + '/mensagens', { metodo: 'POST', corpo: { texto: t } });
            texto.value = '';
            desenhar([m]);
            estado.textContent = '';
          } catch (e) { estado.textContent = mensagemErro(e); }
          finally { enviar.disabled = false; texto.focus(); }
        }
        /** Foto ou áudio: vai para os arquivos do compromisso e a mensagem aponta para ele. */
        async function mandarArquivo(f, rotulo) {
          if (f.size > TAMANHO_MAXIMO) { estado.textContent = 'O arquivo passa de 10 MB.'; return; }
          estado.textContent = 'Enviando ' + rotulo.toLowerCase() + '…';
          try {
            // O arquivo é do compromisso (também no chat de uma atividade dele).
            const arq = await enviarArquivo({ id: decodeURIComponent(base.split('/')[3]) }, f);
            const m = await api(base + '/mensagens', { metodo: 'POST', corpo: { texto: rotulo, arquivoId: arq.id } });
            desenhar([m]);
            estado.textContent = '';
          } catch (e) { estado.textContent = mensagemErro(e); }
        }
        // Chat: Enter envia, como no WhatsApp (exceção ao "Enter nunca salva", registrada no DESIGN_SYSTEM).
        texto.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); mandar(); } });
        buscar(true);
        timer = setInterval(() => buscar(false), INTERVALO_CHAT);
        setTimeout(() => texto.focus(), 150);
        return {};
      },
    });
  }
  /**
   * Quem cria atividade pelo chat (Zé, 30/11/2026): o gestor, quem edita o compromisso e, no chat de uma atividade, o
   * executor dela (no áudio, quem cria é o executor do roteador).
   */
  function podeCriarNoChat(item, s) {
    const ac = A.acesso(item);
    return Boolean(!A.somenteLeitura && (ac.gestor || ac.editar || (s && (s.executorId || item.criadoPor) === A.usuarioAtual())));
  }
  /** "Rodrigo, liga para a empresa": a atividade nasce no compromisso, com executor e prazo, e o aviso fica no chat. */
  function criarPeloChat(item, s, aoCriar) {
    const P = window.CicluzTransferencias.pecas;
    const membros = [...new Set([item.criadoPor, ...(item.pessoas || []).map((p) => p.id)])];
    // No chat de uma atividade, o "+" cria uma subatividade dentro dela (P-58, 30/11/2026).
    const oQue = s ? 'subatividade' : 'atividade';
    U.dialogo({
      titulo: s ? 'Nova subatividade' : 'Nova atividade', subtitulo: (s ? s.titulo + ' · ' : '') + item.titulo, ...cor(), classe: 'agenda-dialog agenda-sub-janela', rotuloSalvar: 'Criar',
      montar: (form) => {
        form.dataset.textoLivre = '';
        const corpo = el('div', 'transferencia-tela transferencia-corpo agenda-form');
        form.append(corpo);
        const tituloA = U.entrada('text', '', { maxLength: 200, placeholder: 'Ex.: Ligar para a empresa' });
        const executor = U.seletor(membros.map((id) => [id, A.nomePessoa(id) + (id === item.criadoPor ? ' (gestor)' : '')]), '', 'Selecione');
        const dias = U.roletaNumero({ rotulo: 'Dias depois da data', titulo: 'Dias depois', min: 0, max: 365, valor: '' });
        const horaP = U.campoHora({ rotulo: 'Hora do prazo', valor: '' });
        const linhaDias = P.linhaDe('Dias depois da data', dias.input);
        linhaDias.append(dias.painel);
        P.abreAoTocarNaLinha(linhaDias, dias.input, dias.painel);
        const linhaHora = P.abreAoTocarNaLinha(P.linha('Hora', horaP.caixa, horaP.painel), horaP.input, horaP.painel);
        corpo.append(
          P.secao('', P.quadro(P.linhaDe(s ? 'Subatividade *' : 'Atividade *', tituloA), P.linhaDe('Executor *', executor))),
          P.secao('Prazo', P.quadro(linhaDias, linhaHora), U.nota(item.data ? 'Conta a partir da data do compromisso.' : 'O compromisso não tem data: o prazo conta quando ele ganhar uma.')),
          U.nota(s ? 'A subatividade entra na atividade "' + s.titulo + '" e o aviso fica nesta conversa. O executor precisa estar nas Pessoas do compromisso.' : 'A atividade entra no compromisso e o aviso fica nesta conversa. O executor precisa estar nas Pessoas do compromisso.'),
        );
        setTimeout(() => tituloA.focus(), 120);
        return { tituloA, executor, dias, horaP };
      },
      salvar: async (c) => {
        if (!c.tituloA.value.trim()) return 'Escreva a ' + oQue + '.';
        if (!c.executor.value) return 'Escolha o executor.';
        if (!c.horaP.input.checkValidity()) return c.horaP.input.validationMessage || 'Hora do prazo inválida. Use HH:MM.';
        const d = c.dias.valor();
        try {
          const r = await api('/agenda/compromissos/' + encodeURIComponent(item.id) + '/atividades-pelo-chat', {
            metodo: 'POST',
            corpo: { origem: s ? s.id : '', titulo: c.tituloA.value.trim(), executorId: c.executor.value, prazoDias: d === null || d === undefined || d === '' ? null : Number(d), prazoHora: c.horaP.input.value || '' },
          });
          aoCriar(r.mensagem);
          A.atualizar(true);
          U.avisar(s ? 'Subatividade criada.' : 'Atividade criada.');
          return undefined;
        } catch (e) { return mensagemErro(e); }
      },
    });
  }
  const abrirChat = (item) => abrirConversa({
    titulo: 'Chat · ' + item.titulo, subtitulo: 'Quem participa do compromisso vê esta conversa.', base: '/agenda/compromissos/' + encodeURIComponent(item.id),
    criar: podeCriarNoChat(item, null) ? (desenhar) => criarPeloChat(item, null, desenhar) : null,
  });
  /** Chat de uma atividade (0015, P-58): quem vê o compromisso vê e escreve; o executor também cria atividade por aqui. */
  const abrirChatAtividade = (item, s) => abrirConversa({
    titulo: 'Chat · ' + s.titulo, subtitulo: item.titulo + ' · quem participa do compromisso vê esta conversa.',
    base: '/agenda/compromissos/' + encodeURIComponent(item.id) + '/atividades/' + encodeURIComponent(s.id),
    criar: podeCriarNoChat(item, s) ? (desenhar) => criarPeloChat(item, s, desenhar) : null,
  });
  /** Chat do grupo: a lista é o grupo; conversam os membros, quem criou a lista e o administrador. */
  const abrirChatGrupo = (lista) => abrirConversa({ titulo: 'Grupo · ' + lista.nome, subtitulo: 'Conversa de quem é membro da lista "' + lista.nome + '".', base: '/agenda/grupos/' + encodeURIComponent(lista.id) });

  /* ---------- Seção do compromisso: chat + arquivos ---------- */
  function secao(item) {
    const s = el('fieldset', 'agenda-form-secao agenda-conversa');
    s.append(el('legend', null, 'Chat e arquivos'));
    if (!online()) { s.append(U.nota('Chat e arquivos ficam no servidor: entre com seu usuário para usar.')); return s; }
    const ac = A.acesso(item);
    const n = naoLidas[item.id] || 0;
    const chat = botao(n ? 'Abrir chat (' + n + ' nova' + (n > 1 ? 's' : '') + ')' : 'Abrir chat', () => abrirChat(item), 'btn secondary');
    s.append(chat);

    const lista = el('div', 'compras-lista agenda-arquivos');
    const estado = el('p', 'profiles-note');
    estado.setAttribute('role', 'status');
    const podeEnviar = ac.gestor || ac.editar || ac.responsavel;
    const entrada = el('input');
    entrada.type = 'file';
    entrada.multiple = true;
    entrada.accept = ACEITOS;
    entrada.hidden = true;
    entrada.setAttribute('aria-label', 'Escolher arquivos');
    const anexar = botao(ac.responsavel && !ac.gestor ? 'Enviar evidência' : 'Adicionar arquivos', () => entrada.click(), 'btn secondary');
    anexar.hidden = !podeEnviar;
    s.append(lista, estado, anexar, entrada, U.nota('Até 10 MB cada: imagem, áudio, PDF, Word, Excel, PowerPoint, TXT ou CSV.' + (ac.responsavel && !ac.gestor ? ' O que você enviar fica marcado como evidência do responsável.' : '')));

    async function carregar() {
      try {
        const r = await api('/agenda/compromissos/' + encodeURIComponent(item.id) + '/arquivos');
        desenhar(r.arquivos);
      } catch (e) { lista.replaceChildren(); estado.textContent = mensagemErro(e); if (apiSemAgenda(e)) anexar.hidden = true; }
    }
    function desenhar(arquivos) {
      lista.replaceChildren(...(arquivos.length ? arquivos.map((a) => {
        const url = '/api/agenda/arquivos/' + a.id;
        const linha = el('div', 'compras-linha agenda-arquivo');
        if (a.tipo.startsWith('image/') && a.tipo !== 'image/heic') {
          const img = el('img', 'agenda-arquivo-miniatura');
          img.src = url;
          img.alt = '';
          img.loading = 'lazy';
          linha.append(img);
        } else { const i = el('span', 'agenda-arquivo-icone'); i.innerHTML = svg(ICONE_ARQUIVO); linha.append(i); }
        const meio = el('span', 'compras-linha-texto');
        const link = el('a', 'agenda-arquivo-nome', a.nome);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        meio.append(link, el('small', null, (a.papel === 'evidencia' ? 'Evidência do responsável' : 'Material') + ' · ' + a.enviadoPorNome + ' · ' + hora(a.criadoEm) + ' · ' + tamanho(a.tamanho)));
        linha.append(meio);
        if (a.podeExcluir) {
          linha.append(botao('Excluir', () => U.confirmar('Excluir arquivo', 'Excluir "' + a.nome + '"? Não dá para desfazer.', 'Excluir', () => {
            api('/agenda/arquivos/' + a.id, { metodo: 'DELETE' }).then(() => { U.avisar('Arquivo excluído.'); carregar(); }).catch((e) => U.avisar(mensagemErro(e)));
          }, { ...cor(), classe: 'agenda-dialog' }), 'btn secondary perigo-texto'));
        }
        return linha;
      }) : [U.nota('Nenhum arquivo.')]));
    }
    entrada.onchange = async () => {
      const arquivos = [...entrada.files];
      entrada.value = '';
      for (const f of arquivos) {
        if (f.size > TAMANHO_MAXIMO) { estado.textContent = '"' + f.name + '" passa de 10 MB.'; continue; }
        estado.textContent = 'Enviando "' + f.name + '"…';
        try {
          await enviarArquivo(item, f);
          estado.textContent = '"' + f.name + '" enviado.';
        } catch (e) { estado.textContent = '"' + f.name + '": ' + mensagemErro(e); }
      }
      carregar();
    };
    lista.append(U.nota('Carregando…'));
    carregar();
    return s;
  }

  /**
   * Um arquivo para os arquivos do compromisso — caminho ÚNICO (chat, "Arquivos e evidências" e a prova da atividade, P-58).
   * Devolve o arquivo gravado ({ id, nome, … }); erro de envio vira exceção com a mensagem do servidor.
   */
  async function enviarArquivo(item, f) {
    if (f.size > TAMANHO_MAXIMO) throw new Error('O arquivo passa de 10 MB.');
    const base64 = await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => falha(new Error('leitura')); r.readAsDataURL(f); });
    try {
      return await api('/agenda/compromissos/' + encodeURIComponent(item.id) + '/arquivos', { metodo: 'POST', corpo: { nome: f.name, conteudoBase64: base64 } });
    } catch (e) { throw new Error(mensagemErro(e)); }
  }

  /* ---------- Aba Mensagens (P-58): os grupos e os chats dos compromissos e das atividades ---------- */
  function renderMensagens(body) {
    const P = window.CicluzTransferencias.pecas;
    const caixa = el('div', 'transferencia-tela transferencia-corpo agenda-form agenda-mensagens');
    body.append(caixa);
    if (!online()) { caixa.append(U.vazio('As mensagens ficam no servidor.', 'Entre com seu usuário para usar.')); return; }
    caixa.append(U.nota('Carregando…'));
    api('/agenda/mensagens/conversas').then((r) => {
      const linhas = (r.conversas || []).map((cv) => {
        const b = el('button', 'transferencia-linha transferencia-linha-acao agenda-conversa-linha' + (cv.naoLidas ? ' com-novas' : ''));
        b.type = 'button';
        const icone = el('span', 'agenda-conversa-icone');
        icone.setAttribute('aria-hidden', 'true');
        icone.innerHTML = svg(cv.tipo === 'grupo' ? '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a5 5 0 0 1 8-4"/>' : ICONE_CHAT);
        const texto = el('span', 'agenda-conversa-texto');
        texto.append(el('b', null, cv.titulo), el('small', null, cv.subtitulo + (cv.ultima ? ' · ' + cv.ultima.autorNome + ': ' + cv.ultima.texto : ' · sem mensagens')));
        const lado = el('span', 'agenda-conversa-lado');
        if (cv.ultima) lado.append(el('small', null, hora(cv.ultima.em)));
        if (cv.naoLidas) {
          const n = el('span', 'agenda-novas', String(cv.naoLidas));
          n.title = cv.naoLidas + (cv.naoLidas > 1 ? ' não lidas' : ' não lida');
          lado.append(n);
        }
        b.append(icone, texto, lado);
        b.onclick = () => {
          if (cv.tipo === 'grupo') { const l = (A.dados.listas || []).find((x) => x.id === cv.grupoId); if (l) abrirChatGrupo(l); return; }
          const item = A.item(cv.compromissoId);
          if (!item) return U.avisar('Compromisso não encontrado.');
          const s = cv.atividadeId ? (item.subtarefas || []).find((x) => x.id === cv.atividadeId) : null;
          if (s) abrirChatAtividade(item, s); else abrirChat(item);
        };
        return b;
      });
      caixa.replaceChildren(linhas.length
        ? P.secao('Conversas', P.quadro(...linhas), U.nota('Grupos das listas e chats dos compromissos e das atividades. Para conversar sobre uma atividade, toque no balão dela na lista.'))
        : U.vazio('Nenhuma conversa ainda.', 'Os grupos das suas listas e os chats dos compromissos aparecem aqui.'));
    }).catch((e) => caixa.replaceChildren(U.situacao(mensagemErro(e), 'negativo')));
  }

  window.CicluzAgendaConversa = { secao, abrirChat, abrirChatAtividade, renderMensagens, naoLidasPorChat: () => naoLidasPorChat, enviarArquivo, abrirChatGrupo, atualizarNaoLidas, naoLidas: () => naoLidas, naoLidasGrupos: () => naoLidasGrupos, ICONE_CHAT };
})();
