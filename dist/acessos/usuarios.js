/*
 * Configurações → Usuários → Pessoas com Acesso. Um lugar só para criar e editar contas: pessoa ou
 * posto do caixa (PDV × turno), papel, cargos de acesso e se a conta entra ou não. Senha de outra
 * pessoa fica em Configurações → Senhas (um caminho só para cada ato).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const A = window.CicluzAcessos;
  let tela = null;
  const estado = { filtro: 'todas', busca: '', usuarios: [], cargos: [], ctx: null };

  const rotuloPosto = (p, turnos) => 'PDV' + p.pdv + ' · ' + ((turnos.find((t) => t.id === p.turno) || {}).nome || p.turno);
  const turnos = () => estado.ctx.catalogo.postos.turnos;
  const pdvs = () => estado.ctx.catalogo.postos.pdvs;

  async function abrir() {
    if (!tela) {
      tela = A.criarTela({ id: 'acessos-usuarios-view', titulo: 'Pessoas com Acesso', tela: 'usuarios' });
      tela.botaoNovo = U.atalho(tela, 'Novo usuário', 'M12 5v14M5 12h14', () => editar(null), { criar: true });
    }
    tela.ativar();
    if (!tela.body.childElementCount) tela.body.replaceChildren(U.nota('Carregando…'));
    try {
      estado.ctx = await A.contexto();
      if (!estado.ctx.perfil.tem('usuarios_visualizar') && !estado.ctx.perfil.tem('usuarios_gerenciar')) {
        tela.botaoNovo.hidden = true;
        return A.aviso(tela.body, 'Sem acesso a esta tela', 'Peça a quem cuida das permissões o acesso "Ver as pessoas com acesso".');
      }
      const [usuarios, cargos] = await Promise.all([A.api('/usuarios'), A.api('/cargos-acesso')]);
      estado.usuarios = usuarios.usuarios;
      estado.cargos = cargos.cargos;
      tela.botaoNovo.hidden = !estado.ctx.perfil.tem('usuarios_gerenciar');
      desenhar();
    } catch (erro) {
      A.aviso(tela.body, 'Não deu para carregar', A.mensagemErro(erro), U.botao('Tentar de novo', abrir));
    }
  }

  function filtrados() {
    const termo = U.dobrar(estado.busca);
    return estado.usuarios.filter((u) => {
      if (estado.filtro === 'pessoas' && u.posto) return false;
      if (estado.filtro === 'sem-acesso' && u.ativo) return false;
      if (estado.filtro !== 'sem-acesso' && estado.filtro !== 'todas' && !u.ativo) return false;
      if (!termo) return true;
      return U.dobrar(u.nome + ' ' + u.email + ' ' + u.cargos.map((c) => c.nome).join(' ')).includes(termo);
    });
  }

  function desenhar() {
    const podeEditar = estado.ctx.perfil.tem('usuarios_gerenciar');
    const barra = U.el('div', 'acessos-barra');
    const busca = U.busca('Buscar nome, e-mail ou cargo', (v) => { estado.busca = v; desenharLista(); });
    busca.value = estado.busca;
    const semAcesso = estado.usuarios.filter((u) => !u.ativo).length;
    const chips = U.chips([
      ['todas', 'Todas'], ['pessoas', 'Pessoas'], ['postos', 'Postos do Caixa'], ['sem-acesso', 'Sem Acesso' + (semAcesso ? ' · ' + semAcesso : '')],
    ], estado.filtro, (v) => { estado.filtro = v; desenharLista(); });
    chips.setAttribute('aria-label', 'Filtrar contas');
    barra.append(busca, chips);
    // Ação com nome visível (pedido do Marco); faz o mesmo que o "+" do menu rápido.
    if (podeEditar) barra.append(U.botao('Novo usuário', () => editar(null), 'btn acessos-novo'));
    const lista = U.el('div', 'acessos-lista-box');
    tela.body.replaceChildren(barra, lista);
    tela.lista = lista;
    tela.podeEditar = podeEditar;
    desenharLista();
  }

  function desenharLista() {
    const caixa = tela.lista;
    if (estado.filtro === 'postos') return caixa.replaceChildren(gradePostos());
    const linhas = filtrados();
    const titulo = { todas: 'Contas', pessoas: 'Pessoas', 'sem-acesso': 'Contas sem acesso' }[estado.filtro] || 'Contas';
    const s = U.secao(titulo, linhas.length);
    if (!linhas.length) s.append(U.vazio(estado.busca ? 'Ninguém encontrado' : 'Nenhuma conta aqui', estado.busca ? 'Tente outro nome ou e-mail.' : ''));
    const ul = U.el('div', 'acessos-lista');
    linhas.forEach((u) => ul.append(linhaPessoa(u)));
    s.append(ul);
    caixa.replaceChildren(s);
  }

  function linhaPessoa(u) {
    const eu = u.id === estado.ctx.perfil.usuarioId;
    const r = U.el(tela.podeEditar ? 'button' : 'div', 'acessos-pessoa' + (u.ativo ? '' : ' inativa'));
    if (tela.podeEditar) {
      r.type = 'button';
      r.onclick = () => editar(u);
    }
    const av = U.el('span', 'acessos-avatar' + (u.posto ? ' posto' : ''), u.posto ? 'P' + u.posto.pdv : A.iniciais(u.nome));
    av.setAttribute('aria-hidden', 'true');
    const meio = U.el('span', 'acessos-pessoa-texto');
    const nome = U.el('b', null, u.nome + (eu ? ' (você)' : ''));
    // O leitor de tela ouve "Editar Fulano, e-mail, etiquetas" (aria-label apagaria o resto da linha).
    if (tela.podeEditar) nome.prepend(U.el('span', 'acessos-oculto', 'Editar '));
    meio.append(nome, U.el('small', null, u.email));
    const tags = U.el('span', 'acessos-tags');
    if (!u.ativo) tags.append(U.situacao('Sem acesso', 'negativo'));
    if (u.posto) tags.append(U.situacao(rotuloPosto(u.posto, turnos()), 'info'));
    if (u.papel === 'administrador') tags.append(U.situacao('Administrador', 'marca'));
    else if (u.cargos.length) u.cargos.forEach((c) => tags.append(U.situacao(c.nome, 'neutro')));
    else if (u.legado) tags.append(U.situacao('Acesso de antes', 'atencao'));
    else tags.append(U.situacao('Sem cargo · não acessa nada', 'negativo'));
    r.append(av, meio, tags);
    return r;
  }

  /** Os 8 postos (PDV × turno) lado a lado: livre mostra "Criar conta"; ocupado abre a conta. */
  function gradePostos() {
    const s = U.secao('Postos do caixa', estado.usuarios.filter((u) => u.posto).length + '/' + pdvs().length * turnos().length);
    s.append(U.nota('Cada posto tem uma conta só. Quem opera o PDV naquele turno entra com ela; o operador não escolhe PDV nem turno.'));
    const grade = U.el('div', 'acessos-postos');
    pdvs().forEach((pdv) => turnos().forEach((t) => {
      const conta = estado.usuarios.find((u) => u.posto && u.posto.pdv === pdv && u.posto.turno === t.id);
      const c = U.el('div', 'acessos-posto' + (conta ? (conta.ativo ? ' ocupado' : ' ocupado inativa') : ''));
      c.append(U.el('b', null, 'PDV' + pdv + ' · ' + t.nome));
      c.append(U.el('small', null, conta ? conta.nome + (conta.ativo ? '' : ' · sem acesso') : 'Livre'));
      if (tela.podeEditar) {
        c.append(U.botao(conta ? 'Editar' : 'Criar conta', () => editar(conta || null, { pdv, turno: t.id }), conta ? 'btn secondary' : 'btn'));
      }
      grade.append(c);
    }));
    s.append(grade);
    return s;
  }

  /** Cargos de acesso como botões liga/desliga (vários podem ficar ligados). */
  function escolhaCargos(selecionados, aoMudar) {
    // O nome do grupo vem de A.grupo('Cargos de acesso', …) em volta.
    const box = U.el('div', 'acessos-escolha');
    const ativos = estado.cargos.filter((c) => c.ativo || selecionados.has(c.id));
    if (!ativos.length) box.append(U.nota('Nenhum cargo de acesso cadastrado.'));
    ativos.forEach((c) => {
      const b = U.botao(c.nome, () => {
        if (selecionados.has(c.id)) selecionados.delete(c.id); else selecionados.add(c.id);
        b.classList.toggle('ativo', selecionados.has(c.id));
        b.setAttribute('aria-pressed', String(selecionados.has(c.id)));
        if (aoMudar) aoMudar();
      }, 'compras-chip' + (selecionados.has(c.id) ? ' ativo' : ''));
      b.setAttribute('aria-pressed', String(selecionados.has(c.id)));
      if (c.descricao) b.title = c.descricao;
      box.append(b);
    });
    return box;
  }

  /*
   * Liberações por pessoa (gravadas como ajuste da pessoa em PUT /usuarios/:id/acessos; a API troca o mapa inteiro de ajustes,
   * então manda os outros como vieram). Uma peça só para as três:
   * - Dado de saúde (DP bloco 02, Marco 08/12/2026): exames, ASO, atestado e CID. Aparece para quem monta permissões e já tem a de
   *   saúde (ninguém libera o que não tem).
   * - Dados pessoais de clientes e de fornecedores (Rodrigo, 13/12/2026: "Quem tem acesso a cadastra, e depois o acesso à
   *   informação só com o administrador autorizando."): aparece só para o administrador (o servidor também recusa outro autor).
   */
  const SAUDE = 'dp_saude_visualizar';
  const LIBERACOES = [
    {
      chave: SAUDE,
      titulo: 'Dado de saúde',
      dica: 'Exames, ASO, atestado e CID (LGPD art. 11). Só para quem faz o DP. Cada leitura fica registrada.',
      pode: (perfil) => perfil.tem('permissoes_gerenciar') && perfil.tem(SAUDE),
    },
    {
      chave: 'clientes_dados_pessoais',
      titulo: 'Dados pessoais dos clientes',
      dica: 'CPF, WhatsApp, e-mail, razão social e dados do responsável. Quem cadastra digita, mas só vê depois de gravado quem o administrador liberar.',
      pode: (perfil) => perfil.papel === 'administrador',
    },
    {
      chave: 'fornecedores_dados_pessoais',
      titulo: 'Dados pessoais dos fornecedores',
      dica: 'CPF, WhatsApp, e-mail e dados do responsável. Só passa a valer quando os fornecedores forem gravados no servidor.',
      pode: (perfil) => perfil.papel === 'administrador',
    },
  ];
  // Cargos MARCADOS no diálogo (não os salvos) que dão a chave: a tela mostra o que vai valer ao salvar.
  const cargosCom = (chave, ids) => [...ids].map((id) => estado.cargos.find((c) => c.id === id))
    .filter((c) => c && c.ativo && (c.permissoes || []).includes(chave)).map((c) => c.nome);
  // Ajuste que fica na conta; sem escolha aqui, o que a conta já tem. "Não vê" grava sempre o bloqueio (se um cargo ganhar a chave
  // depois, ou se a troca de cargo falhar, a pessoa continua sem ver); "Vê" só vira ajuste quando nenhum cargo marcado a dá.
  function ajusteDe(lib, ajustes, cargos) {
    const escolha = ajustes.escolhas[lib.chave];
    if (escolha === undefined) return ajustes.excecoes[lib.chave];
    if (!escolha) return false;
    return cargosCom(lib.chave, cargos).length > 0 ? undefined : true;
  }
  // O que vale ao salvar: o ajuste da pessoa vence o cargo.
  function valeAoSalvar(lib, ajustes, cargos) {
    const ajuste = ajusteDe(lib, ajustes, cargos);
    return ajuste === undefined ? cargosCom(lib.chave, cargos).length > 0 : ajuste;
  }
  function textoDaOrigem(lib, ajustes, cargos) {
    const nomes = cargosCom(lib.chave, cargos);
    const cargo = (nomes.length > 1 ? 'os cargos ' : 'o cargo ') + nomes.join(', ');
    const ajuste = ajusteDe(lib, ajustes, cargos);
    if (ajuste === false) return nomes.length ? 'Bloqueado nesta conta, mesmo com ' + cargo + '.' : 'Bloqueado nesta conta.';
    if (ajuste === true) return 'Liberado nesta conta.';
    return nomes.length ? (nomes.length > 1 ? 'Vem dos cargos ' : 'Vem do cargo ') + nomes.join(', ') + '.' : '';
  }

  /**
   * Grupos das liberações que o autor pode dar: chips com o que vai valer e a linha de onde vem; atualizar() redesenha quando os
   * cargos mudam. Lê os ajustes da conta uma vez só para todos os grupos.
   */
  function blocosLiberacao(u, libs, ajustes, cargos) {
    const blocos = libs.map((lib) => {
      const corpo = U.el('div', 'acessos-saude');
      corpo.setAttribute('aria-live', 'polite');
      corpo.append(U.nota(u.legado ? 'Conta de antes dos cargos: salve os cargos de acesso dela primeiro; depois esta opção aparece aqui.' : 'Carregando…'));
      return { lib, corpo, no: A.grupo(lib.titulo, corpo, lib.dica), atualizar() {} };
    });
    const todos = { nos: blocos.map((b) => b.no), atualizar: () => blocos.forEach((b) => b.atualizar()) };
    if (u.legado || !blocos.length) return todos;
    A.api('/usuarios/' + encodeURIComponent(u.id) + '/acessos').then((r) => {
      ajustes.excecoes = r.excecoes || {};
      ajustes.carregado = true;
      blocos.forEach((b) => {
        const chips = U.chips([['nao', 'Não vê'], ['sim', 'Vê']], 'nao', (x) => { ajustes.escolhas[b.lib.chave] = x === 'sim'; b.atualizar(); });
        const origem = U.el('small', 'profiles-note');
        origem.setAttribute('aria-live', 'polite');
        // Depois de carregar, só a linha de origem fala (os chips redesenhados não são lidos de novo a cada cargo).
        b.corpo.removeAttribute('aria-live');
        b.corpo.replaceChildren(chips, origem);
        b.atualizar = () => {
          chips.atualizar(valeAoSalvar(b.lib, ajustes, cargos) ? 'sim' : 'nao');
          origem.textContent = textoDaOrigem(b.lib, ajustes, cargos);
          origem.hidden = !origem.textContent;
        };
        b.atualizar();
      });
    }, (falha) => {
      blocos.forEach((b) => {
        const aviso = U.el('small', 'acessos-alerta', 'Não deu para ler o acesso de "' + b.lib.titulo + '" (' + A.mensagemErro(falha) + '). Feche e abra a conta de novo.');
        aviso.setAttribute('role', 'status');
        b.corpo.replaceChildren(aviso);
      });
    });
    return todos;
  }

  /** Alguma liberação mudou em relação ao que a conta já tem? */
  const liberacaoMudou = (libs, ajustes, cargos) => ajustes.carregado
    && libs.some((lib) => ajustes.escolhas[lib.chave] !== undefined && ajusteDe(lib, ajustes, cargos) !== ajustes.excecoes[lib.chave]);

  /** Mapa inteiro de ajustes a gravar (a API troca todos): os outros como vieram, os das liberações como ficaram. */
  function excecoesComLiberacoes(libs, ajustes, cargos) {
    const excecoes = { ...ajustes.excecoes };
    libs.forEach((lib) => {
      const ajuste = ajusteDe(lib, ajustes, cargos);
      if (ajuste === undefined) delete excecoes[lib.chave];
      else excecoes[lib.chave] = ajuste;
    });
    return excecoes;
  }

  /** Manda ao servidor os colaboradores (só nome, cargo, áreas e situação) e as configurações do Acesso por Tela. */
  function enviarAcessos() {
    const H = window.CicluzHierarquia;
    if (!H || !H.paraServidor) return Promise.resolve();
    return A.api('/acessos-por-tela/sincronizar', { metodo: 'PUT', corpo: H.paraServidor() });
  }

  function editar(u, postoInicial) {
    const perfil = estado.ctx.perfil;
    const admin = perfil.papel === 'administrador';
    if (u && u.papel === 'administrador' && !admin) return U.avisar('Só o administrador altera um administrador.');
    const eu = u && u.id === perfil.usuarioId;
    const v = {
      tipo: (u ? u.posto : postoInicial) ? 'posto' : 'pessoa',
      posto: u && u.posto ? { ...u.posto } : postoInicial ? { ...postoInicial } : { pdv: pdvs()[0], turno: turnos()[0].id },
      papel: u ? u.papel : 'usuario',
      ativo: u ? u.ativo : true,
      colaboradorId: u && u.colaboradorId ? u.colaboradorId : '',
      cargos: new Set(u ? u.cargos.map((c) => c.id) : []),
    };
    if (!u && postoInicial) {
      const caixa = estado.cargos.find((c) => c.ativo && U.dobrar(c.nome) === 'caixa');
      if (caixa) v.cargos.add(caixa.id);
    }
    // escolha null = não mexeu no grupo; vale o que a conta e os cargos marcados dão.
    const ajustes = { carregado: false, escolhas: {}, excecoes: {} };
    let liberacoesUI = null;
    // Liberações que este autor pode dar nesta conta (nunca na própria).
    const libs = u && !eu ? LIBERACOES.filter((lib) => lib.pode(perfil)) : [];
    const donoDoPosto = () => estado.usuarios.find((x) => x.posto && x.posto.pdv === v.posto.pdv && x.posto.turno === v.posto.turno && (!u || x.id !== u.id));
    A.dialogoApi({
      titulo: u ? 'Editar ' + u.nome : 'Cadastro usuário',
      subtitulo: u ? u.email : 'A conta entra no sistema com o e-mail e a senha inicial.',
      rotuloSalvar: u ? 'Salvar alterações' : 'Criar conta',
      montar: (form) => {
        const ctx = {};
        const grade = U.el('div', 'acessos-form');
        // Administrador nunca é conta de posto (Washington, 01/12/2026; o servidor também recusa): com papel de administrador o tipo de conta some e vale "pessoa".
        const grupoTipo = A.grupo('Tipo de conta', U.chips([['pessoa', 'Pessoa'], ['posto', 'Posto do caixa']], v.tipo, (x) => { v.tipo = x; mostrar(); }));
        grade.append(grupoTipo);
        const blocoPosto = U.el('div', 'acessos-form-linha');
        const pdv = U.seletor(pdvs().map((n) => [String(n), 'PDV' + n]), String(v.posto.pdv));
        pdv.onchange = () => { v.posto.pdv = Number(pdv.value); conferirPosto(); };
        const turno = U.chips(turnos().map((t) => [t.id, t.nome]), v.posto.turno, (x) => { v.posto.turno = x; conferirPosto(); });
        const avisoPosto = U.el('small', 'acessos-alerta');
        avisoPosto.setAttribute('role', 'status');
        blocoPosto.append(U.campo('PDV', pdv), A.grupo('Turno', turno));
        grade.append(blocoPosto, avisoPosto);
        ctx.nome = U.entrada('text', u ? u.nome : '', { autocomplete: 'off', maxLength: 120 });
        const campoNome = U.campo('Nome', ctx.nome);
        const dicaNome = U.el('small', 'profiles-note', 'Conta de posto: use o nome do posto, ex.: PDV1 · Manhã.');
        campoNome.append(dicaNome);
        grade.append(campoNome);
        if (!u) {
          const minimo = A.senhaMinima(estado.ctx);
          ctx.email = U.entrada('email', '', { autocomplete: 'off', autocapitalize: 'none', spellcheck: false });
          const senha = A.campoSenha('Senha inicial', 'new-password', 'Pelo menos ' + minimo + ' caracteres. Confira com "Mostrar" antes de entregar; a pessoa troca em Minha Senha.');
          ctx.senha = senha.input;
          grade.append(U.campo('E-mail', ctx.email), senha.no);
        }
        if (admin && !eu) {
          grade.append(A.grupo('Papel', U.chips([['usuario', 'Usuário'], ['administrador', 'Administrador']], v.papel, (x) => { v.papel = x; mostrar(); })));
        }
        const dicaCargos = u && u.legado
          ? 'Conta de antes dos cargos: hoje tem o acesso de antes. Ao salvar com cargo, passa a valer só o que o cargo libera.'
          : 'Sem cargo, a conta entra mas não acessa nada. Pode escolher mais de um.';
        const blocoCargos = A.grupo('Cargos de acesso', escolhaCargos(v.cargos, () => { if (liberacoesUI) liberacoesUI.atualizar(); }), dicaCargos);
        const notaAdmin = U.nota('Administrador tem todos os acessos; cargo não muda nada para ele.');
        grade.append(blocoCargos, notaAdmin);
        liberacoesUI = libs.length ? blocosLiberacao(u, libs, ajustes, v.cargos) : null;
        const gruposLiberacao = liberacoesUI ? liberacoesUI.nos : [];
        grade.append(...gruposLiberacao);
        if (u && !eu) {
          grade.append(A.grupo('Acesso ao sistema', U.chips([['sim', 'Entra no sistema'], ['nao', 'Sem acesso']], v.ativo ? 'sim' : 'nao', (x) => { v.ativo = x === 'sim'; }),
            'Sem acesso, a conta sai dos aparelhos na hora. Nada é apagado.'));
        }
        const gente = (window.CicluzHierarquia ? window.CicluzHierarquia.pessoas() : []).filter((p) => p.active !== false || p.id === v.colaboradorId);
        ctx.colaborador = U.seletor([['', 'Escolha o colaborador']].concat(gente.map((p) => [String(p.id), p.name + (p.jobName ? ' · ' + p.jobName : '')])), v.colaboradorId);
        ctx.colaborador.onchange = () => {
          v.colaboradorId = ctx.colaborador.value;
          const p = gente.find((x) => String(x.id) === v.colaboradorId);
          if (p && !u && (!ctx.nome.value || ctx.nome.dataset.auto)) { ctx.nome.value = p.name; ctx.nome.dataset.auto = '1'; }
        };
        const blocoColab = A.grupo('Colaborador', ctx.colaborador, 'Usuário e colaborador são o mesmo cadastro. Sem permissão (do cargo ou da área) a conta entra, mas não abre nada. O Caixa usa este vínculo para achar o gerente responsável pelo fechamento; administrador também pode ligar.');
        grade.insertBefore(blocoColab, campoNome);
        form.append(grade);
        function conferirPosto() {
          const dono = donoDoPosto();
          avisoPosto.textContent = v.tipo === 'posto' && dono ? 'Este posto já é da conta ' + dono.nome + '.' : '';
          if (v.tipo === 'posto' && !u && (!ctx.nome.value || ctx.nome.dataset.auto)) {
            ctx.nome.value = rotuloPosto(v.posto, turnos());
            ctx.nome.dataset.auto = '1';
          }
        }
        function mostrar() {
          if (v.papel === 'administrador') v.tipo = 'pessoa';
          grupoTipo.hidden = v.papel === 'administrador';
          blocoPosto.hidden = v.tipo !== 'posto';
          blocoColab.hidden = v.tipo === 'posto' || v.papel === 'administrador';
          avisoPosto.hidden = v.tipo !== 'posto';
          dicaNome.hidden = v.tipo !== 'posto';
          blocoCargos.hidden = v.papel === 'administrador';
          notaAdmin.hidden = v.papel !== 'administrador';
          gruposLiberacao.forEach((no) => { no.hidden = v.papel === 'administrador' || v.tipo === 'posto'; });
          conferirPosto();
        }
        ctx.nome.oninput = () => { delete ctx.nome.dataset.auto; };
        mostrar();
        return ctx;
      },
      enviar: (ctx) => {
        const nome = ctx.nome.value.trim();
        if (nome.length < 2) return 'Informe o nome.';
        const posto = v.tipo === 'posto' && v.papel !== 'administrador' ? { pdv: v.posto.pdv, turno: v.posto.turno } : null;
        const dono = posto && donoDoPosto();
        if (dono) return 'O posto ' + rotuloPosto(posto, turnos()) + ' já é da conta ' + dono.nome + '. Escolha outro ou edite a conta dele.';
        const cargos = v.papel === 'administrador' ? [] : [...v.cargos];
        const precisaColab = v.tipo !== 'posto' && v.papel !== 'administrador' && !(u && !u.colaboradorId && !v.colaboradorId);
        if (precisaColab && !v.colaboradorId) return 'Escolha o colaborador dono desta conta.';
        const colaboradorId = v.tipo === 'posto' ? null : (v.colaboradorId || null); // administrador também pode ligar o colaborador (P-66: o Caixa acha o gerente do fechamento por ele); só o posto não tem
        const gravar = (chamada) => (colaboradorId ? enviarAcessos().then(chamada) : chamada());
        if (!u) {
          const minimo = A.senhaMinima(estado.ctx);
          if (!/^\S+@\S+\.\S+$/.test(ctx.email.value.trim())) { ctx.email.focus(); return 'Informe um e-mail válido.'; }
          if (ctx.senha.value.length < minimo) { ctx.senha.focus(); return 'A senha inicial precisa ter pelo menos ' + minimo + ' caracteres.'; }
          return gravar(() => A.api('/usuarios', { metodo: 'POST', corpo: { nome, email: ctx.email.value.trim(), papel: v.papel, senha: ctx.senha.value, cargos, posto, colaboradorId } }));
        }
        const mudou = {};
        if (nome !== u.nome) mudou.nome = nome;
        if (v.papel !== u.papel) mudou.papel = v.papel;
        if (v.ativo !== u.ativo) mudou.ativo = v.ativo;
        if (JSON.stringify(posto) !== JSON.stringify(u.posto)) mudou.posto = posto;
        if (v.papel !== 'administrador' && [...v.cargos].sort().join() !== u.cargos.map((c) => c.id).sort().join()) mudou.cargos = cargos;
        if (colaboradorId !== (u.colaboradorId || null)) mudou.colaboradorId = colaboradorId;
        // As liberações gravam antes do resto: se o servidor recusar, nada da conta muda.
        const mudouLiberacao = v.papel !== 'administrador' && v.tipo !== 'posto' && liberacaoMudou(libs, ajustes, v.cargos);
        const gravarLiberacoes = () => (mudouLiberacao
          ? A.api('/usuarios/' + encodeURIComponent(u.id) + '/acessos', { metodo: 'PUT', corpo: { excecoes: excecoesComLiberacoes(libs, ajustes, v.cargos) } })
          : Promise.resolve());
        if (!Object.keys(mudou).length) return mudouLiberacao ? gravarLiberacoes().then(() => ({ nome: u.nome })) : Promise.resolve(null);
        return gravarLiberacoes().then(() => gravar(() => A.api('/usuarios/' + encodeURIComponent(u.id), { metodo: 'PATCH', corpo: mudou })));
      },
      aoSalvar: (salvo) => {
        if (salvo) U.avisar(u ? 'Conta de ' + salvo.nome + ' atualizada.' : salvo.nome + ' já pode entrar no sistema.');
        abrir();
      },
    });
  }

  A.registrar('usuarios', abrir);
})();
