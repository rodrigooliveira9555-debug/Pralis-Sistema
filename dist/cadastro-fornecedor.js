/*
 * Página pública do link de cadastro do fornecedor (P-29, 30/11/2026). Quem abre não tem login: o token no fim do endereço (#) é
 * a autorização, vale uma vez só e até o prazo. O que o fornecedor envia fica "recebido" no servidor até alguém do Compras aprovar
 * (vira fornecedor) ou recusar. CPF/CNPJ conferidos aqui com o field-validation.js (fonte única) e de novo no servidor.
 */
(function () {
  'use strict';
  const app = document.getElementById('app');
  const titulo = document.getElementById('titulo');
  const subtitulo = document.getElementById('subtitulo');
  const R = window.CicluzFieldRules;
  // O token sai do endereço assim que é lido (não fica no histórico de um aparelho dividido); recarregar pede abrir o link de novo.
  const token = (location.hash || '').slice(1);
  if (token) { try { history.replaceState(null, '', location.pathname); } catch (e) { /* segue com o endereço como está */ } }
  const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
  const digitos = (v) => String(v || '').replace(/\D/g, '');
  const el = (tag, cls, texto) => { const n = document.createElement(tag); if (cls) n.className = cls; if (texto != null) n.textContent = texto; return n; };
  const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');

  async function pedir(metodo, corpo) {
    let r;
    try {
      // O token vai no cabeçalho, nunca no endereço (o endereço fica nos registros do servidor).
      r = await fetch('/api/publico/convite', {
        method: metodo, credentials: 'omit', headers: Object.assign({ 'x-convite-token': token }, corpo ? { 'content-type': 'application/json' } : {}), body: corpo ? JSON.stringify(corpo) : undefined,
      });
    } catch (e) { throw new Error('Sem conexão. Confira a internet e tente de novo.'); }
    let json = null;
    try { json = await r.json(); } catch (e) { json = null; }
    if (!r.ok) {
      const erro = new Error((json && (json.message || json.title)) || 'Não foi possível concluir. Tente de novo.');
      erro.status = r.status; erro.detalhes = json && json.details; throw erro;
    }
    return json && 'data' in json ? json.data : json;
  }

  function mensagemFinal(texto, nota) {
    app.replaceChildren();
    const c = el('section', 'cf-cartao');
    c.append(el('p', null, texto));
    if (nota) c.append(el('p', 'cf-nota', nota));
    app.append(c);
  }

  /* ---------- Campos ---------- */
  function campo(rotulo, entrada, nota) {
    const l = el('label', 'cf-campo');
    l.append(document.createTextNode(rotulo), entrada);
    if (nota) l.append(el('span', 'cf-nota', nota));
    return l;
  }
  function entrada(tipo, extra = {}) {
    const i = el('input'); i.type = tipo; Object.assign(i, extra);
    // Enter não envia (regra do sistema): só o botão envia.
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    return i;
  }
  const mascara = (i, fn) => { i.addEventListener('input', () => { i.value = fn(i.value); }); return i; };
  const mascaraTelefone = (v) => { const d = digitos(v).slice(0, 11); if (d.length <= 2) return d.length ? '(' + d : ''; if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2); if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6); return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7); };
  const mascaraCep = (v) => { const d = digitos(v).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };
  function escolha(nome, tipo, opcoes, legenda) {
    const f = el('fieldset', 'cf-opcoes');
    f.append(el('legend', null, legenda));
    const caixas = opcoes.map(([valor, rotulo]) => {
      const l = el('label', 'cf-opcao'); const i = el('input'); i.type = tipo; i.name = nome; i.value = valor;
      l.append(i, document.createTextNode(rotulo)); f.append(l); return i;
    });
    return { el: f, valores: () => caixas.filter((c) => c.checked).map((c) => c.value), caixas };
  }

  function formulario(info) {
    titulo.textContent = 'Cadastro de fornecedor';
    subtitulo.textContent = info.empresa + ' · preencha até ' + quando(info.expiraEm);
    app.replaceChildren();

    const apresentacao = el('section', 'cf-cartao');
    apresentacao.append(el('p', null, info.empresa + ' convidou você para se cadastrar como fornecedor. Preencha os dados abaixo e toque em Enviar cadastro.'),
      el('p', 'cf-nota', 'O link vale para um envio só. O cadastro será conferido antes de ser ativado. Os campos com * são obrigatórios.'),
      el('p', 'cf-nota', 'Os dados servem só para ' + info.empresa + ' cadastrar você como fornecedor e pedir cotações. Ficam guardados à espera da conferência e, depois dela, só no cadastro de fornecedores (ou são apagados, se o cadastro for recusado).'));

    /* Empresa */
    const s1 = el('section', 'cf-cartao'); s1.append(el('h2', null, 'Dados da empresa'));
    const tipo = escolha('tipoPessoa', 'radio', [['juridica', 'Empresa (CNPJ)'], ['fisica', 'Pessoa física (CPF)']], 'Tipo *');
    tipo.caixas[0].checked = true;
    const categorias = escolha('categorias', 'checkbox', [['produto', 'Vendo produtos'], ['servico', 'Presto serviços']], 'O que você oferece *');
    const nome = entrada('text', { maxLength: 120, autocomplete: 'organization' });
    const razao = entrada('text', { maxLength: 160 });
    const doc = entrada('text', { inputMode: 'numeric', autocomplete: 'off' });
    const campoNome = campo('Nome fantasia *', nome);
    const campoRazao = campo('Razão social *', razao);
    const campoDoc = campo('CNPJ *', doc);
    const grade1 = el('div', 'cf-grade'); grade1.append(campoNome, campoRazao, campoDoc);
    s1.append(tipo.el, categorias.el, grade1);
    const ehPF = () => tipo.valores()[0] === 'fisica';
    function pintarTipo() {
      campoNome.firstChild.textContent = ehPF() ? 'Nome completo *' : 'Nome fantasia *';
      campoRazao.classList.toggle('cf-oculto', ehPF());
      campoDoc.firstChild.textContent = ehPF() ? 'CPF *' : 'CNPJ *';
      doc.value = ehPF() ? R.cpfMask(doc.value) : R.cnpjMask(doc.value);
    }
    tipo.caixas.forEach((c) => c.addEventListener('change', pintarTipo));
    doc.addEventListener('input', () => { doc.value = ehPF() ? R.cpfMask(doc.value) : R.cnpjMask(doc.value); doc.removeAttribute('aria-invalid'); });

    /* Contato */
    const s2 = el('section', 'cf-cartao'); s2.append(el('h2', null, 'Contato para pedidos'));
    const contato = entrada('text', { maxLength: 120, autocomplete: 'name' });
    const whats = mascara(entrada('tel', { inputMode: 'numeric', placeholder: '(00) 00000-0000', autocomplete: 'tel' }), mascaraTelefone);
    const email = entrada('email', { maxLength: 160, inputMode: 'email', autocapitalize: 'off', autocomplete: 'email' });
    const grade2 = el('div', 'cf-grade');
    grade2.append(campo('Nome de quem atende *', contato), campo('WhatsApp com DDD *', whats, 'É por ele que chegam as cotações.'), campo('E-mail', email));
    s2.append(grade2);

    /* Endereço */
    const s3 = el('section', 'cf-cartao'); s3.append(el('h2', null, 'Endereço'));
    const cep = mascara(entrada('text', { inputMode: 'numeric', placeholder: '00000-000', autocomplete: 'postal-code' }), mascaraCep);
    const rua = entrada('text', { maxLength: 160, autocomplete: 'address-line1' });
    const numero = entrada('text', { maxLength: 20 });
    const complemento = entrada('text', { maxLength: 80, autocomplete: 'address-line2' });
    const bairro = entrada('text', { maxLength: 80 });
    const cidade = entrada('text', { maxLength: 80, autocomplete: 'address-level2' });
    const uf = el('select'); uf.append(new Option('—', ''), ...UFS.map((x) => new Option(x, x)));
    const grade3 = el('div', 'cf-grade');
    grade3.append(campo('CEP', cep), campo('Rua', rua), campo('Número', numero), campo('Complemento', complemento), campo('Bairro', bairro), campo('Cidade', cidade), campo('UF', uf));
    s3.append(grade3);

    const erro = el('p', 'cf-erro'); erro.setAttribute('role', 'alert');
    const enviar = el('button', 'cf-botao', 'Enviar cadastro'); enviar.type = 'button';
    const acoes = el('div', 'cf-acoes'); acoes.append(enviar);
    app.append(apresentacao, s1, s2, s3, erro, acoes);

    function validar() {
      if (!categorias.valores().length) return ['Marque se vende produtos, presta serviços ou os dois.', categorias.caixas[0]];
      if (nome.value.trim().length < 2) return [ehPF() ? 'Escreva o nome completo.' : 'Escreva o nome fantasia.', nome];
      if (!ehPF() && razao.value.trim().length < 2) return ['Escreva a razão social.', razao];
      if (ehPF() ? !R.cpfValid(doc.value) : !R.cnpjValid(doc.value)) { doc.setAttribute('aria-invalid', 'true'); return [ehPF() ? 'Confira o CPF.' : 'Confira o CNPJ.', doc]; }
      if (contato.value.trim().length < 2) return ['Escreva o nome de quem atende.', contato];
      const w = digitos(whats.value).length;
      if (w < 10 || w > 11) return ['Escreva o WhatsApp com DDD.', whats];
      if (email.value.trim() && !email.checkValidity()) return ['Confira o e-mail.', email];
      return null;
    }
    let enviando = false;
    enviar.addEventListener('click', async () => {
      if (enviando) return;
      const falta = validar();
      if (falta) { erro.textContent = falta[0]; falta[1].focus(); return; }
      erro.textContent = ''; enviando = true; enviar.disabled = true; enviar.textContent = 'Enviando…';
      try {
        await pedir('POST', {
          tipoPessoa: ehPF() ? 'fisica' : 'juridica', categorias: categorias.valores(), nome: nome.value.trim(), razaoSocial: ehPF() ? '' : razao.value.trim(),
          documento: doc.value.trim(), contatoNome: contato.value.trim(), whatsapp: whats.value.trim(), email: email.value.trim(),
          endereco: { cep: cep.value.trim(), logradouro: rua.value.trim(), numero: numero.value.trim(), complemento: complemento.value.trim(), bairro: bairro.value.trim(), cidade: cidade.value.trim(), uf: uf.value },
        });
        subtitulo.textContent = info.empresa;
        mensagemFinal('Recebemos o seu cadastro. Obrigado!', info.empresa + ' vai conferir os dados antes de ativar. Você já pode fechar esta página.');
      } catch (e) {
        if (e.status === 410 || e.status === 404) { mensagemFinal(e.message); return; }
        erro.textContent = e.message;
      } finally { enviando = false; enviar.disabled = false; enviar.textContent = 'Enviar cadastro'; }
    });
  }

  async function iniciar() {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) { subtitulo.textContent = ''; mensagemFinal('Este link de cadastro não está completo. Abra o link exatamente como recebeu, ou peça um novo a quem enviou.'); return; }
    try { formulario(await pedir('GET')); } catch (e) { subtitulo.textContent = ''; mensagemFinal(e.message); }
  }
  iniciar();
})();
