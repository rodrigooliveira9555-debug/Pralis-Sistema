/*
 * Peças de quem assina (responsável legal) que os cadastros do site antigo ainda usam: o bloco do responsável (blocoResponsavel) no
 * representante do fornecedor (compras/cadastros.js) e do cliente com contrato (React embutido, servidor/telas-site), e as listas e
 * conferências dele; e a lista das empresas cadastradas para os contratos e a Produção (todas).
 * A TELA Dados da Empresa saiu daqui em 22/12/2026 (migração para React): é /novo/dados-empresa, com as regras em
 * servidor/shared/src/empresa.ts e os dados pessoais dos assinantes cifrados no servidor (migration 0100). Este arquivo era
 * acessos/empresa.js; sai quando o fornecedor e o cliente com contrato forem React.
 * As empresas ficam em dados.empresas, dentro do documento do Compras (cicluz-compras-v1). Com o servidor, os assinantes completos
 * (com os dados pessoais, para quem pode vê-los) vêm de /api/empresas pela porta acessos/empresa-api.js.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzComprasDominio;
  const S = window.CicluzComprasDados;
  if (!U || !D || !S) return;
  const { el, botao, campo, entrada, seletor } = U;
  const regras = () => window.CicluzFieldRules;
  const C = () => window.CicluzConsultas;
  const mascara = (input, fn) => { input.addEventListener('input', () => { input.value = fn(input.value); }); return input; };
  const cheio = (v) => String(v || '').trim();
  const CARGOS_EMPRESA = [['proprietario', 'Proprietário'], ['socio-proprietario', 'Sócio-proprietário'], ['diretor-nao-socio', 'Diretor não sócio'], ['procurador', 'Procurador']];
  const nomeDoCargo = (id) => (CARGOS_EMPRESA.find(([x]) => x === id) || [])[1] || '';
  const ESTADOS_CIVIS = [['solteiro', 'Solteiro(a)'], ['casado', 'Casado(a)'], ['uniao-estavel', 'União estável'], ['divorciado', 'Divorciado(a)'], ['separado', 'Separado(a)'], ['viuvo', 'Viúvo(a)']];
  /*
   * Representante legal do responsável (pedido do Rodrigo, 17/11/2026): quando quem responde pela empresa não pode
   * assinar sozinho. Fica dentro do próprio responsável: representacao { precisa, motivo, representantes[] }.
   *   menor de 16 anos        → representado por pai, mãe ou tutor
   *   entre 16 e 18 anos      → assistido por pai, mãe ou tutor (assina junto)
   *   interditado (curatela)  → representado pelo curador
   *   espólio (sócio falecido)→ representado pelo inventariante
   * Menor emancipado assina sozinho e procurador é cargo: nenhum dos dois entra aqui.
   */
  const MOTIVOS_REPRESENTACAO = [['menor-16', 'Menor de 16 anos'], ['menor-16-18', 'Entre 16 e 18 anos (não emancipado)'], ['interditado', 'Interditado (curatela)'], ['espolio', 'Espólio (sócio falecido)']];
  const VINCULOS_REPRESENTANTE = [['pai', 'Pai'], ['mae', 'Mãe'], ['tutor', 'Tutor(a)'], ['curador', 'Curador(a)'], ['inventariante', 'Inventariante']];
  const DOCUMENTOS_REPRESENTACAO = [['certidao-nascimento', 'Certidão de nascimento'], ['termo-tutela', 'Termo de tutela'], ['termo-curatela', 'Termo de curatela'], ['termo-inventariante', 'Termo de inventariante']];
  const nomeEm = (lista, id) => (lista.find(([x]) => x === id) || [])[1] || '';
  const formaDaRepresentacao = (motivo) => (motivo === 'menor-16-18' ? 'assistido por' : 'representado por');
  const VINCULO_SUGERIDO = { interditado: 'curador', espolio: 'inventariante' };
  const ENDERECO_VAZIO = () => ({ cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' });
  const REPRESENTANTE_VAZIO = (motivo) => ({ id: S.novoId('rep'), vinculo: VINCULO_SUGERIDO[motivo] || '', nome: '', cpf: '', rg: '', rgOrgao: '', genero: '', nacionalidadePais: '', nacionalidade: '', estadoCivil: '', profissao: '', whatsapp: '', email: '', endereco: ENDERECO_VAZIO(), documento: '', processo: '', validade: '' });
  const representacaoDe = (r) => {
    const x = r.representacao || {};
    return { precisa: Boolean(x.precisa), motivo: nomeEm(MOTIVOS_REPRESENTACAO, x.motivo) ? x.motivo : '', representantes: (Array.isArray(x.representantes) ? x.representantes : []).map((p) => ({ ...REPRESENTANTE_VAZIO(), ...p, id: p.id || S.novoId('rep'), endereco: { ...ENDERECO_VAZIO(), ...(p.endereco || {}) } })) };
  };
  /** Idade em anos completos numa data 'AAAA-MM-DD' (ou null). */
  function idadeEm(iso, hoje = new Date()) {
    const p = String(iso || '').split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    let anos = hoje.getFullYear() - p[0];
    if (hoje.getMonth() + 1 < p[1] || (hoje.getMonth() + 1 === p[1] && hoje.getDate() < p[2])) anos--;
    return anos;
  }
  const RESPONSAVEL_VAZIO = () => ({ id: S.novoId('resp'), nascimento: '', representacao: { precisa: false, motivo: '', representantes: [] }, cargo: '', nome: '', cpf: '', rg: '', rgOrgao: '', genero: '', nacionalidadePais: '', nacionalidade: '', estadoCivil: '', profissao: '', whatsapp: '', email: '', endereco: { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' } });
  const tituloDoResponsavel = (cargo) => 'Assinante da empresa' + (nomeDoCargo(cargo) ? ' — ' + nomeDoCargo(cargo) : '');

  /*
   * Várias empresas (pedido do Rodrigo, 17/11/2026): a primeira cadastrada é a Matriz; cada empresa seguinte começa
   * pelo tipo de vínculo com ela. Ficam em dados.empresas (lista); a ficha única anterior (dados.empresa) é lida como a
   * Matriz e passa para a lista na primeira gravação.
   *   Filial                  → mesmo CNPJ raiz da matriz (muda o final, /0002…); é a mesma pessoa jurídica.
   *   Empresa do mesmo grupo  → outro CNPJ, com os mesmos donos.
   *   Franquia                → outro dono, que usa a marca por contrato.
   *   Loja parceira           → empresa independente que trabalha junto.
   *   Associado               → empresa independente ligada por associação ou rede (opção pedida pelo Rodrigo).
   */
  const VINCULOS = [['matriz', 'Matriz'], ['filial', 'Filial'], ['grupo', 'Empresa do mesmo grupo'], ['franquia', 'Franquia'], ['parceira', 'Loja parceira'], ['associado', 'Associado']];
  const nomeDoVinculo = (id) => (VINCULOS.find(([x]) => x === id) || [])[1] || '';
  const empresasEm = (d) => (Array.isArray(d.empresas) ? d.empresas : d.empresa && cheio(d.empresa.cnpj) ? [{ id: 'emp-matriz', vinculo: 'matriz', ...d.empresa }] : []);
  // As empresas: com o servidor, a lista que /api/empresas devolveu (assinantes completos para quem vê os dados pessoais); sem ela, a do
  // documento (os assinantes só com id, cargo e nome, depois da cópia para o servidor).
  const todas = () => { const sv = window.CicluzEmpresaServidor; const daApi = sv && sv.todas(); return daApi || empresasEm(S.dados); };

  /** Responsáveis gravados; o primeiro formato (um responsável só, em "responsavel") vira o primeiro da lista. */
  function responsaveisDe(v) {
    const lista = Array.isArray(v.responsaveis) ? v.responsaveis : v.responsavel ? [v.responsavel] : [];
    const nomeArrumado = (v0) => (typeof window.formatSystemName === 'function' ? window.formatSystemName(cheio(v0)) : cheio(v0));
    return lista.map((r) => ({ ...RESPONSAVEL_VAZIO(), ...r, nascimento: r.nascimento || '', representacao: representacaoDe(r), nome: nomeArrumado(r.nome), id: r.id || S.novoId('resp'), cargo: nomeDoCargo(r.cargo) ? r.cargo : '', endereco: { ...RESPONSAVEL_VAZIO().endereco, ...(r.endereco || {}) } }));
  }

  /** Responsáveis: opcionais; o que vier preenchido precisa estar no formato. */
  function validarResponsaveis(x) {
    if (x.responsaveisDaMatriz) return '';
    const lista = x.responsaveis || [];
    for (let i = 0; i < lista.length; i++) {
      const r = lista[i]; const quem = 'responsável ' + (i + 1);
      const fone = D.digitos(r.whatsapp);
      if (fone && (fone.length < 10 || fone.length > 11)) return 'WhatsApp do ' + quem + ' inválido: informe o DDD e o número.';
      const mail = cheio(r.email);
      if (mail && (mail.includes(' ') || mail.split('@').length !== 2 || !mail.split('@')[0] || !mail.split('@')[1].includes('.'))) return 'E-mail do ' + quem + ' inválido.';
      if (r.cargo && !nomeDoCargo(r.cargo)) return 'Cargo do ' + quem + ' inválido.';
      const rep0 = r.representacao;
      if (rep0 && rep0.precisa) {
        if (!nomeEm(MOTIVOS_REPRESENTACAO, rep0.motivo)) return 'Escolha o motivo da representação legal do ' + quem + '.';
        const reps = rep0.representantes || [];
        if (!reps.some((p) => cheio(p.nome))) return 'Informe o nome do representante legal do ' + quem + '.';
        for (const p of reps) {
          if (p.vinculo && !nomeEm(VINCULOS_REPRESENTANTE, p.vinculo)) return 'Vínculo do representante do ' + quem + ' inválido.';
          if (cheio(p.cpf) && !regras().cpfValid(p.cpf)) return 'CPF do representante do ' + quem + ' inválido.';
          const foneP = D.digitos(p.whatsapp);
          if (foneP && (foneP.length < 10 || foneP.length > 11)) return 'WhatsApp do representante do ' + quem + ' inválido: informe o DDD e o número.';
          const cepP = D.digitos(p.endereco && p.endereco.cep);
          if (cepP && cepP.length !== 8) return 'CEP do representante do ' + quem + ' deve ter 8 dígitos.';
          // Endereço completo de todo representante informado, com o complemento (29/11/2026, Rodrigo).
          if (cheio(p.nome)) { const faltaP = D.faltaNoEndereco(p.endereco); if (faltaP.length) return 'Endereço do representante do ' + quem + ': falta ' + faltaP.join(', ') + '.'; }
        }
      }
      if (cheio(r.cpf) && !regras().cpfValid(r.cpf)) return 'CPF do ' + quem + ' inválido.';
      if (r.estadoCivil && !ESTADOS_CIVIS.some(([id]) => id === r.estadoCivil)) return 'Estado civil do ' + quem + ' inválido.';
      const cepR = D.digitos(r.endereco && r.endereco.cep);
      if (cepR && cepR.length !== 8) return 'CEP do ' + quem + ' deve ter 8 dígitos.';
      // Endereço completo de todo assinante informado, com o complemento (29/11/2026, Rodrigo).
      if (cheio(r.nome)) { const faltaR = D.faltaNoEndereco(r.endereco); if (faltaR.length) return 'Endereço do ' + quem + ': falta ' + faltaR.join(', ') + '.'; }
    }
    return '';
  }

  /** Um responsável como é gravado: textos aparados, e-mail em minúsculas, representação só quando precisa. */
  function lerResponsavel(r) {
    return {
    nascimento: r.nascimento || '',
    representacao: r.representacao && r.representacao.precisa ? {
      precisa: true, motivo: r.representacao.motivo || '',
      representantes: r.representacao.representantes.map((p) => ({ ...p, nome: cheio(p.nome), cpf: cheio(p.cpf), rg: cheio(p.rg), rgOrgao: cheio(p.rgOrgao), nacionalidade: cheio(p.nacionalidade), profissao: cheio(p.profissao), whatsapp: cheio(p.whatsapp), email: cheio(p.email).toLocaleLowerCase('pt-BR'), processo: cheio(p.processo), endereco: Object.fromEntries(Object.entries(p.endereco || {}).map(([k, val]) => [k, cheio(val)])) })).filter((p) => p.nome || p.cpf || p.vinculo),
    } : { precisa: false, motivo: '', representantes: [] },
    id: r.id, cargo: r.cargo || '', nome: cheio(r.nome), cpf: cheio(r.cpf), rg: cheio(r.rg), rgOrgao: cheio(r.rgOrgao), genero: r.genero || '', nacionalidadePais: r.nacionalidadePais || '', nacionalidade: cheio(r.nacionalidade), estadoCivil: r.estadoCivil || '', profissao: cheio(r.profissao),
    whatsapp: cheio(r.whatsapp), email: cheio(r.email).toLocaleLowerCase('pt-BR'),
    endereco: Object.fromEntries(Object.entries(r.endereco || {}).map(([k, val]) => [k, cheio(val)])),
    };
  }
  /**
   * Bloco (quadro) com todos os dados de um responsável legal: cargo, dados pessoais para a qualificação em contrato, endereço e,
   * quando precisa, o representante legal dele. Peça única: Dados da Empresa e o responsável legal do cliente com contrato
   * (18/11/2026, Rodrigo). r: um responsável normalizado por responsaveisDe (o bloco altera r enquanto a pessoa digita).
   * aoMudar(): chamado quando o bloco ganha ou perde campos. titulo(cargo): o texto da moldura. semCargo, quem e quemLegal: para a
   * pessoa física com contrato, que não tem cargo e é chamada de "cliente" nos rótulos.
   */
  /**
   * Gênero e Nacionalidade (29/11/2026, Rodrigo): a nacionalidade é escolhida pelo PAÍS, com a bandeira e a busca, e grava no gênero da pessoa
   * ("brasileira" / "brasileiro") — é o que vai para o contrato. Campos novos e opcionais: genero ('feminino' / 'masculino') e nacionalidadePais
   * (código ISO). Cadastro antigo: o texto digitado abre com o país marcado quando é reconhecido e fica como estava até a pessoa escolher o gênero;
   * texto que não é reconhecido aparece como "(cadastro anterior)" e continua gravado. alvo: o responsável ou o representante (alterado aqui).
   */
  function camposNacionalidade(alvo) {
    const P = window.CicluzPaises;
    const textoInicial = alvo.nacionalidade || '';
    const paisInicial = P ? P.paisDoTexto(textoInicial) : null;
    if (!alvo.nacionalidadePais && paisInicial) alvo.nacionalidadePais = paisInicial;
    const antigo = textoInicial && !alvo.nacionalidadePais ? textoInicial : '';
    // Gênero (29/11/2026, Rodrigo): Masculino, Feminino, Outros. Em Outros o contrato sai "de nacionalidade brasileira" (concorda com
    // "nacionalidade", serve para qualquer pessoa). Gravado como "Não binário" / "Prefiro não informar" (versão do mesmo dia) abre como Outros.
    if (alvo.genero === 'nao-binario' || alvo.genero === 'nao-informado') alvo.genero = 'outros';
    const genero = seletor([['masculino', 'Masculino'], ['feminino', 'Feminino'], ['outros', 'Outros']], alvo.genero || '', 'Selecione');
    const pais = U.escolhaNaLinha({ rotulo: 'Nacionalidade', valor: alvo.nacionalidadePais || (antigo ? 'antigo' : ''), textoVazio: 'Selecione o país', rotuloBusca: 'Buscar país', vazio: 'Nenhum país.',
      itens: () => [...(antigo ? [{ id: 'antigo', nome: antigo + ' (cadastro anterior)' }] : []), ...(P ? P.paises().map((x) => ({ id: x.codigo, nome: x.nome, html: P.bandeira(x.codigo) })) : [])] });
    const nota = el('small', 'profiles-note'); pais.append(nota); U.iconarLinhas(pais); // a linha da escolha não vem de campo(): o ícone entra aqui
    const pintar = () => {
      const c = pais.value; alvo.genero = genero.value;
      if (c === 'antigo') { alvo.nacionalidadePais = ''; alvo.nacionalidade = antigo; }
      else {
        alvo.nacionalidadePais = c || '';
        // Sem gênero, o texto antigo do mesmo país fica como estava (nada se perde); com gênero, a forma certa.
        alvo.nacionalidade = c ? (genero.value ? P.nacionalidade(c, genero.value) : (c === paisInicial ? textoInicial : '')) : '';
      }
      nota.textContent = c && c !== 'antigo' ? (genero.value ? 'No contrato: ' + alvo.nacionalidade + '.' : 'Informe o gênero para a nacionalidade sair certa no contrato.') : '';
    };
    genero.addEventListener('change', pintar); pais.addEventListener('change', pintar); pintar();
    return { genero: campo('Gênero', genero), pais };
  }

  function blocoResponsavel(r, { aoMudar = () => {}, titulo: tituloDe = tituloDoResponsavel, semCargo = false, quem = 'assinante', quemLegal = 'assinante' } = {}) {
    const texto = (valor, extra = {}) => entrada('text', valor || '', { maxLength: 120, ...extra });
    const CAD = window.CicluzComprasCadastros;
    const falha = { 'nao-encontrado': 'não encontrado', indisponivel: 'consulta indisponível agora' };
    const aoEnter = (buscar) => (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); buscar(true); } };
    const pintarModo = aoMudar;
    // Sem quadro em volta dos quadros (29/11/2026, Rodrigo: o título de fora encavalava no de dentro): o bloco é só o grupo, o título
    // do responsável é o título do primeiro quadro (dados pessoais) e entre os quadros fica o espaço padrão.
    const bloco = el('div', 'compras-etapa compras-largo');
    const titulo = el('legend', null, tituloDe(r.cargo));
    const cargo = seletor(CARGOS_EMPRESA, r.cargo, 'Selecione');
    const nome = texto(r.nome);
    const whats = entrada('tel', r.whatsapp, { inputMode: 'numeric', placeholder: '(00) 00000-0000' });
    if (CAD && CAD.mascaraTelefone) mascara(whats, CAD.mascaraTelefone);
    const mail = entrada('email', r.email, { maxLength: 160, inputMode: 'email', autocapitalize: 'off' }); mail.dataset.textoLivre = '1';
    cargo.addEventListener('change', () => { r.cargo = cargo.value; titulo.textContent = tituloDe(r.cargo); });
    nome.addEventListener('input', () => { r.nome = nome.value; });
    whats.addEventListener('input', () => { r.whatsapp = whats.value; });
    mail.addEventListener('input', () => { r.email = mail.value; });
    // Dados que um contrato pede para qualificar quem assina: nome completo, nacionalidade, estado civil,
    // profissão, RG, CPF e endereço (pedido do Rodrigo, 17/11/2026). Tudo opcional; o que vier preenchido é conferido.
    const liga = (input, chave, alvo = r) => { input.addEventListener('input', () => { alvo[chave] = input.value; }); input.addEventListener('change', () => { alvo[chave] = input.value; }); return input; };
    const cpf = liga(mascara(entrada('text', r.cpf, { inputMode: 'numeric', placeholder: '000.000.000-00', maxLength: 14 }), regras().cpfMask), 'cpf');
    const rg = liga(entrada('text', r.rg, { maxLength: 20, placeholder: 'Ex: MG-00.000.000...' }), 'rg'); rg.dataset.textoLivre = '1';
    const rgOrgao = liga(entrada('text', r.rgOrgao, { maxLength: 20, placeholder: 'Ex: SSP/MG...' }), 'rgOrgao'); rgOrgao.dataset.textoLivre = '1';
    const nac = camposNacionalidade(r);
    const estadoCivil = liga(seletor(ESTADOS_CIVIS, r.estadoCivil, 'Selecione'), 'estadoCivil');
    const profissao = liga(texto(r.profissao, { maxLength: 60, placeholder: 'Ex: Empresário...' }), 'profissao');
    const en = r.endereco;
    const rCep = liga(mascara(entrada('text', en.cep, { inputMode: 'numeric', placeholder: '00000-000', maxLength: 9 }), C().cepMask), 'cep', en);
    const rRua = liga(texto(en.logradouro, { maxLength: 160 }), 'logradouro', en); const rNumero = liga(texto(en.numero, { maxLength: 20 }), 'numero', en);
    const rCompl = liga(texto(en.complemento, { maxLength: 80 }), 'complemento', en); const rBairro = liga(texto(en.bairro, { maxLength: 80 }), 'bairro', en);
    const rCidade = liga(texto(en.cidade, { maxLength: 80 }), 'cidade', en); const rUf = liga(seletor(C().UFS, en.uf, 'UF'), 'uf', en);
    const avisoCepR = el('p', 'profiles-note compras-largo'); avisoCepR.setAttribute('role', 'status');
    let cepRFeito = D.digitos(en.cep);
    const buscarCepR = async (forcar) => {
      const nn = D.digitos(rCep.value); if (nn.length !== 8 || (nn === cepRFeito && !forcar)) return;
      const trocouCepR = Boolean(cepRFeito) || Boolean(forcar); cepRFeito = nn; // CEP diferente: o endereço novo substitui o antigo
      avisoCepR.textContent = 'Buscando o endereço do CEP…';
      const res = await C().cep(nn); if (D.digitos(rCep.value) !== nn) return;
      if (res.erro) { avisoCepR.textContent = 'CEP ' + falha[res.erro] + ': preencha o endereço à mão.'; return; }
      [[rRua, 'logradouro'], [rBairro, 'bairro'], [rCidade, 'cidade'], [rUf, 'uf']].forEach(([alvo, chave]) => { if (trocouCepR || (res.dados[chave] && !alvo.value.trim())) { alvo.value = res.dados[chave] || ''; en[chave] = alvo.value; } });
      avisoCepR.textContent = trocouCepR ? 'CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento.' : 'Endereço do CEP conferido. Confira e informe o número.';
    };
    rCep.addEventListener('input', () => buscarCepR(false)); rCep.addEventListener('keydown', aoEnter(buscarCepR));
    // Dois quadros com borda dentro do bloco (pedido do Rodrigo, 17/11/2026): os dados pessoais e o endereço.
    const quadro = (legenda, ...nos) => { const q = el('fieldset', 'compras-fieldset compras-largo'); q.append(el('legend', null, legenda), ...nos); return q; };
    const quadroPessoal = quadro('', ...(semCargo ? [] : [campo('Cargo na empresa', cargo)]), campo('Nome completo do ' + quem, nome),
        campo('CPF do ' + quem, cpf), campo('RG do ' + quem, rg), campo('Órgão emissor do RG', rgOrgao),
        nac.genero, nac.pais, campo('Estado civil', estadoCivil), campo('Profissão', profissao),
        campo('WhatsApp do ' + quem, whats), campo('E-mail do ' + quem, mail));
    quadroPessoal.querySelector('legend').replaceWith(titulo);
    bloco.append(quadroPessoal,
      quadro('Endereço do ' + quemLegal, campo('CEP do ' + quem + ' *', rCep), campo('Rua / logradouro *', rRua), campo('Número *', rNumero), campo('Complemento *', rCompl), campo('Bairro *', rBairro), campo('Cidade *', rCidade), campo('UF *', rUf), avisoCepR));
    /* Representante legal deste responsável: interruptor Sim/Não e, com Sim, o quadro com o motivo e um quadro por
       representante (pode haver mais de um, como pai e mãe). A data de nascimento só serve para o sistema avisar
       que a pessoa é menor de idade; não entra em contrato sozinha. */
    const rp0 = r.representacao;
    const nasc = liga(entrada('date', r.nascimento || ''), 'nascimento');
    const avisoIdade = el('small', 'profiles-note');
    const campoNasc = campo('Data de nascimento', nasc, 'Opcional. Serve para o sistema avisar quando o ' + quem + ' é menor de idade.');
    campoNasc.append(avisoIdade);
    quadroPessoal.append(campoNasc);
    const quadroRep = el('fieldset', 'compras-fieldset compras-largo');
    const tituloRep = el('legend', null, '');
    const motivo = seletor(MOTIVOS_REPRESENTACAO, rp0.motivo, 'Selecione');
    const formaNota = el('small', 'profiles-note');
    const campoMotivo = campo('Motivo da representação *', motivo); campoMotivo.classList.add('compras-largo'); campoMotivo.append(formaNota);
    const caixaReps = el('div', 'compras-etapa compras-largo');
    const maisRep = botao('Adicionar representante', () => { rp0.representantes.push(REPRESENTANTE_VAZIO(rp0.motivo)); desenharReps(); pintarModo(); }, 'btn');
    const linhaMaisRep = el('div', 'compras-form-rodape compras-largo compras-empresa-remover'); linhaMaisRep.append(maisRep);
    quadroRep.append(tituloRep, campoMotivo);
    /* A pergunta abre o quadro do representante (29/11/2026, Rodrigo): com Não, o quadro mostra só a pergunta (compras-so-pergunta, como
       "Preencher endereço"); com Sim, abre o motivo e, logo abaixo, o quadro de cada representante (um quadro ao lado do outro, sem quadro
       dentro de quadro) e o Adicionar representante. */
    const precisa = U.quadroSituacao('O ' + quem + ' precisa de alguém que assine por ele?', rp0.precisa, {
      textos: ['Sim', 'Não'], dica: 'Sim quando o ' + quem + ' é menor de idade, interditado ou falecido (espólio) e outra pessoa assina por ele.',
      aoMudar: (sim) => { rp0.precisa = sim; if (sim && !rp0.representantes.length) rp0.representantes.push(REPRESENTANTE_VAZIO(rp0.motivo)); desenharReps(); pintarRep(); pintarModo(); },
    });
    precisa.classList.add('compras-largo'); tituloRep.after(precisa);
    function pintarRep() {
      quadroRep.classList.toggle('compras-so-pergunta', !rp0.precisa); caixaReps.style.display = linhaMaisRep.style.display = rp0.precisa ? '' : 'none';
      tituloRep.textContent = 'Representante do ' + quem;
      formaNota.textContent = rp0.motivo ? 'No contrato: "' + formaDaRepresentacao(rp0.motivo) + '…".' : '';
      const anos = idadeEm(r.nascimento);
      avisoIdade.textContent = anos == null ? '' : anos < 18 ? 'Menor de idade (' + anos + ' anos): precisa de alguém que assine por ele.' : anos + ' anos.';
    }
    function desenharReps() {
      caixaReps.replaceChildren(...rp0.representantes.map((p, k) => {
        const caixa = el('fieldset', 'compras-fieldset');
        const tit = el('legend', null, '');
        const pinta = () => { tit.textContent = 'Representante' + (nomeEm(VINCULOS_REPRESENTANTE, p.vinculo) ? ' — ' + nomeEm(VINCULOS_REPRESENTANTE, p.vinculo) : ''); };
        const lg = (input, chave, alvo = p) => { input.addEventListener('input', () => { alvo[chave] = input.value; }); input.addEventListener('change', () => { alvo[chave] = input.value; }); return input; };
        const vinc = lg(seletor(VINCULOS_REPRESENTANTE, p.vinculo, 'Selecione'), 'vinculo'); vinc.addEventListener('change', pinta);
        const pNome = lg(texto(p.nome), 'nome');
        const pCpf = lg(mascara(entrada('text', p.cpf, { inputMode: 'numeric', placeholder: '000.000.000-00', maxLength: 14 }), regras().cpfMask), 'cpf');
        const pRg = lg(entrada('text', p.rg, { maxLength: 20, placeholder: 'Ex: MG-00.000.000...' }), 'rg'); pRg.dataset.textoLivre = '1';
        const pOrgao = lg(entrada('text', p.rgOrgao, { maxLength: 20, placeholder: 'Ex: SSP/MG...' }), 'rgOrgao'); pOrgao.dataset.textoLivre = '1';
        const pNac = camposNacionalidade(p);
        const pCivil = lg(seletor(ESTADOS_CIVIS, p.estadoCivil, 'Selecione'), 'estadoCivil');
        const pProf = lg(texto(p.profissao, { maxLength: 60, placeholder: 'Ex: Empresário...' }), 'profissao');
        const pWhats = lg(entrada('tel', p.whatsapp, { inputMode: 'numeric', placeholder: '(00) 00000-0000' }), 'whatsapp'); if (CAD && CAD.mascaraTelefone) mascara(pWhats, CAD.mascaraTelefone);
        const pMail = lg(entrada('email', p.email, { maxLength: 160, inputMode: 'email', autocapitalize: 'off' }), 'email'); pMail.dataset.textoLivre = '1';
        const pe = p.endereco;
        const pCep = lg(mascara(entrada('text', pe.cep, { inputMode: 'numeric', placeholder: '00000-000', maxLength: 9 }), C().cepMask), 'cep', pe);
        const pRua = lg(texto(pe.logradouro, { maxLength: 160 }), 'logradouro', pe); const pNum = lg(texto(pe.numero, { maxLength: 20 }), 'numero', pe);
        const pCompl = lg(texto(pe.complemento, { maxLength: 80 }), 'complemento', pe); const pBairro = lg(texto(pe.bairro, { maxLength: 80 }), 'bairro', pe);
        const pCidade = lg(texto(pe.cidade, { maxLength: 80 }), 'cidade', pe); const pUf = lg(seletor(C().UFS, pe.uf, 'UF'), 'uf', pe);
        const avisoCepP = el('p', 'profiles-note compras-largo'); avisoCepP.setAttribute('role', 'status');
        let cepPFeito = D.digitos(pe.cep);
        // Mesma regra de todo CEP do sistema: número diferente (ou Enter) busca e troca rua, bairro, cidade e UF.
        const buscarCepP = async (forcar) => {
          const nn = D.digitos(pCep.value); if (nn.length !== 8 || (nn === cepPFeito && !forcar)) return;
          const trocouP = Boolean(cepPFeito) || Boolean(forcar); cepPFeito = nn;
          avisoCepP.textContent = 'Buscando o endereço do CEP…';
          const res = await C().cep(nn); if (D.digitos(pCep.value) !== nn) return;
          if (res.erro) { avisoCepP.textContent = 'CEP ' + falha[res.erro] + ': preencha o endereço à mão.'; return; }
          [[pRua, 'logradouro'], [pBairro, 'bairro'], [pCidade, 'cidade'], [pUf, 'uf']].forEach(([alvo, chave]) => { if (trocouP || (res.dados[chave] && !alvo.value.trim())) { alvo.value = res.dados[chave] || ''; pe[chave] = alvo.value; } });
          avisoCepP.textContent = trocouP ? 'CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento.' : 'Endereço do CEP conferido. Confira e informe o número.';
        };
        pCep.addEventListener('input', () => buscarCepP(false)); pCep.addEventListener('keydown', aoEnter(buscarCepP));
        const pDoc = lg(seletor(DOCUMENTOS_REPRESENTACAO, p.documento, 'Selecione'), 'documento');
        const pProc = lg(entrada('text', p.processo, { maxLength: 40 }), 'processo'); pProc.dataset.textoLivre = '1';
        const pVal = lg(entrada('date', p.validade || ''), 'validade');
        caixa.append(tit, campo('Vínculo com o ' + quem, vinc), campo('Nome completo do representante *', pNome),
          campo('CPF do representante', pCpf), campo('RG do representante', pRg), campo('Órgão emissor do RG', pOrgao),
          pNac.genero, pNac.pais, campo('Estado civil', pCivil), campo('Profissão', pProf),
          campo('WhatsApp do representante', pWhats), campo('E-mail do representante', pMail),
          campo('CEP do representante *', pCep), campo('Rua / logradouro *', pRua), campo('Número *', pNum), campo('Complemento *', pCompl), campo('Bairro *', pBairro), campo('Cidade *', pCidade), campo('UF *', pUf), avisoCepP,
          campo('Documento que comprova', pDoc), campo('Número do processo', pProc, 'Quando houver (tutela, curatela ou inventário).'), campo('Validade do documento', pVal, 'Curatela provisória tem prazo. Vazio = sem prazo.'));
        if (rp0.representantes.length > 1) {
          const tirarRep = botao('Remover', () => { rp0.representantes.splice(k, 1); desenharReps(); pintarModo(); }, 'btn secondary acao-do-quadro acao-apagar');
          // O Remover fica dentro do quadro, na última linha, como o Editar da Revisão (29/11/2026, Rodrigo).
          const peRep = el('div', 'compras-form-rodape compras-largo compras-empresa-remover compras-acoes-do-bloco'); peRep.append(tirarRep);
          caixa.append(peRep);
        }
        pinta();
        return caixa;
      }));
    }
    motivo.addEventListener('change', () => {
      rp0.motivo = motivo.value;
      // O motivo sugere o vínculo de quem ainda não tem um (curador, inventariante).
      rp0.representantes.forEach((p) => { if (!p.vinculo && VINCULO_SUGERIDO[rp0.motivo]) p.vinculo = VINCULO_SUGERIDO[rp0.motivo]; });
      desenharReps(); pintarRep(); pintarModo();
    });
    nome.addEventListener('input', pintarRep);
    const aoMudarNascimento = () => {
      const anos = idadeEm(r.nascimento);
      // Menor de idade: liga a representação e sugere o motivo pela idade; a pessoa confere.
      if (anos != null && anos < 18 && !rp0.precisa) { rp0.precisa = true; precisa.ativo = true; if (!rp0.motivo) { rp0.motivo = anos < 16 ? 'menor-16' : 'menor-16-18'; motivo.value = rp0.motivo; } if (!rp0.representantes.length) rp0.representantes.push(REPRESENTANTE_VAZIO(rp0.motivo)); desenharReps(); pintarModo(); }
      pintarRep();
    };
    nasc.addEventListener('input', aoMudarNascimento); nasc.addEventListener('change', aoMudarNascimento);
    desenharReps(); pintarRep();
    bloco.append(quadroRep, caixaReps, linhaMaisRep);
    return bloco;
  }


  window.CicluzEmpresa = { blocoResponsavel, lerResponsavel, responsaveisDe, validarResponsaveis, ESTADOS_CIVIS, VINCULOS, CARGOS_EMPRESA, MOTIVOS_REPRESENTACAO, VINCULOS_REPRESENTANTE, idadeEm, formaDaRepresentacao, todas, dados: () => todas()[0] || null };
})();
