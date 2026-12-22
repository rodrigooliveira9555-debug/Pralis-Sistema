/*
 * Compras — regras de negócio puras (sem DOM, sem armazenamento).
 * Espelham o módulo Compras do S1 (SISTEMA_CAIXA, branch main) para o protótipo.
 * Carregado no navegador como window.CicluzComprasDominio e testado em Node (tests/compras-dominio.cjs).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CicluzComprasDominio = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Datas (sempre em horário local, formato ISO curto) ---------- */

  const pad = (n) => String(n).padStart(2, '0');
  const isoData = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const lerData = (iso) => {
    const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return new Date(a, m - 1, d);
  };
  const somarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const diasEntre = (a, b) => Math.round((lerData(isoData(b)) - lerData(isoData(a))) / 86400000);
  const inicioSemana = (d) => somarDias(d, -d.getDay());
  const diasNoMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

  /* ---------- Recorrência (agendamento de pedidos e de conferências) ----------
   * regra.tipo: 'nunca' | 'diaria' | 'semanal' | 'quinzenal' | 'mensal' | 'anual' | 'personalizada'
   * personalizada: { frequencia: 'diaria'|'semanal'|'mensal'|'anual', intervalo, diasSemana[], diasMes[], meses[] }
   * termino: { tipo: 'nunca' | 'data' | 'vezes', data, vezes }
   */
  const REPETICOES = [
    ['nunca', 'Nunca'],
    ['diaria', 'Todo dia'],
    ['semanal', 'Toda semana'],
    ['quinzenal', 'A cada 2 semanas'],
    ['mensal', 'Todo mês'],
    ['anual', 'Todo ano'],
    ['personalizada', 'Personalizado…'],
  ];
  const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  function normalizarRegra(regra, inicio) {
    const r = regra || { tipo: 'nunca' };
    const base = { intervalo: 1, diasSemana: [inicio.getDay()], diasMes: [inicio.getDate()], meses: [inicio.getMonth()] };
    switch (r.tipo) {
      case 'diaria': return { ...base, frequencia: 'diaria' };
      case 'semanal': return { ...base, frequencia: 'semanal' };
      case 'quinzenal': return { ...base, frequencia: 'semanal', intervalo: 2 };
      case 'mensal': return { ...base, frequencia: 'mensal' };
      case 'anual': return { ...base, frequencia: 'anual' };
      case 'personalizada': {
        const p = r.personalizada || {};
        return {
          frequencia: p.frequencia || 'semanal',
          intervalo: Math.max(1, Number(p.intervalo) || 1),
          diasSemana: p.diasSemana && p.diasSemana.length ? p.diasSemana.map(Number) : base.diasSemana,
          diasMes: p.diasMes && p.diasMes.length ? p.diasMes.map(Number) : base.diasMes,
          meses: p.meses && p.meses.length ? p.meses.map(Number) : base.meses,
        };
      }
      default: return null; // nunca
    }
  }

  function casaComRegra(dia, inicio, r) {
    if (dia < inicio) return false;
    switch (r.frequencia) {
      case 'diaria':
        return diasEntre(inicio, dia) % r.intervalo === 0;
      case 'semanal': {
        const semanas = Math.round(diasEntre(inicioSemana(inicio), inicioSemana(dia)) / 7);
        return semanas % r.intervalo === 0 && r.diasSemana.includes(dia.getDay());
      }
      case 'mensal': {
        const meses = (dia.getFullYear() - inicio.getFullYear()) * 12 + dia.getMonth() - inicio.getMonth();
        return meses % r.intervalo === 0 && r.diasMes.includes(dia.getDate());
      }
      case 'anual': {
        const anos = dia.getFullYear() - inicio.getFullYear();
        return anos % r.intervalo === 0 && r.meses.includes(dia.getMonth()) && dia.getDate() === inicio.getDate();
      }
      default:
        return false;
    }
  }

  /**
   * Datas geradas pela série, em ordem. Considera término (data/vezes) e exceções
   * (datas canceladas ou movidas). Retorna [{ previsto, data, hora, movida }].
   */
  function ocorrencias(agenda, opcoes = {}) {
    const inicio = lerData(agenda.inicio);
    const hora = agenda.hora || '08:00';
    const limite = opcoes.limite || 12;
    const desde = opcoes.desde ? lerData(opcoes.desde) : inicio;
    const ate = opcoes.ate ? lerData(opcoes.ate) : somarDias(desde, 366 * 3);
    const termino = agenda.termino || { tipo: 'nunca' };
    const fimPorData = termino.tipo === 'data' && termino.data ? lerData(termino.data) : null;
    const maxVezes = termino.tipo === 'vezes' ? Math.max(1, Number(termino.vezes) || 1) : Infinity;
    const excecoes = agenda.excecoes || {};
    const regra = normalizarRegra(agenda.regra, inicio);

    const brutas = [];
    if (!regra) brutas.push(isoData(inicio));
    else {
      let geradas = 0;
      for (let dia = inicio; dia <= ate && geradas < maxVezes; dia = somarDias(dia, 1)) {
        if (fimPorData && dia > fimPorData) break;
        if (casaComRegra(dia, inicio, regra)) { brutas.push(isoData(dia)); geradas++; }
      }
    }

    const saida = [];
    for (const previsto of brutas) {
      const ex = excecoes[previsto];
      if (ex && ex.cancelada) continue;
      const data = ex && ex.data ? ex.data : previsto;
      const h = ex && ex.hora ? ex.hora : hora;
      if (lerData(data) < desde || lerData(data) > ate) continue;
      saida.push({ previsto, data, hora: h, movida: Boolean(ex && ex.data) });
    }
    saida.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    return saida.slice(0, limite);
  }

  function resumoRegra(regra, inicioIso) {
    const r = regra || { tipo: 'nunca' };
    if (r.tipo !== 'personalizada') return (REPETICOES.find((x) => x[0] === r.tipo) || REPETICOES[0])[1];
    const n = normalizarRegra(r, lerData(inicioIso));
    const cada = n.intervalo > 1 ? 'A cada ' + n.intervalo + ' ' : 'Todo(a) ';
    if (n.frequencia === 'diaria') return n.intervalo > 1 ? cada + 'dias' : 'Todo dia';
    if (n.frequencia === 'semanal') return cada + (n.intervalo > 1 ? 'semanas' : 'semana') + ': ' + n.diasSemana.slice().sort().map((d) => DIAS_SEMANA[d]).join(', ');
    if (n.frequencia === 'mensal') return cada + (n.intervalo > 1 ? 'meses' : 'mês') + ': dia ' + n.diasMes.slice().sort((a, b) => a - b).join(', ');
    return cada + (n.intervalo > 1 ? 'anos' : 'ano') + ': ' + n.meses.slice().sort((a, b) => a - b).map((m) => MESES[m]).join(', ');
  }

  /* ---------- Bolinhas: topo 20% dos últimos 3 meses ---------- */

  /**
   * Recebe [{ id, valor }] e devolve um Set de ids no topo (ceil 20% dos positivos; empate na fronteira entra). Fonte única:
   * servidor/shared/src/produto/regras.ts (no site, a cópia gerada produto-regras.js; nos testes em Node, o mesmo arquivo).
   */
  function topoDoRanking(itens) {
    const R = typeof self !== 'undefined' && self.CicluzProdutoRegras ? self.CicluzProdutoRegras : require('./produto-regras.js');
    return R.topoDoRanking(itens);
  }

  /* ---------- Fornecedor ---------- */

  const digitos = (s) => String(s || '').replace(/\D/g, '');
  /** Endereço completo (29/11/2026, Rodrigo: "todos os endereços" — empresa, cliente, fornecedor, assinante e representante): CEP, rua, número,
   *  complemento, bairro, cidade e UF. Devolve o que falta (nomes para a mensagem); [] quando está completo. */
  const faltaNoEndereco = (e) => { const x = e || {}; return [['cep', 'CEP'], ['logradouro', 'rua'], ['numero', 'número'], ['complemento', 'complemento'], ['bairro', 'bairro'], ['cidade', 'cidade'], ['uf', 'UF']].filter(([k]) => !String(x[k] || '').trim()).map(([, n]) => n); };
  /** Algum campo do endereço preenchido: o endereço passa a ser conferido por inteiro. */
  const temEndereco = (e) => ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'].some((k) => String((e || {})[k] || '').trim());
  /** Só pode receber cotação quem está ativo e tem WhatsApp com DDD (≥ 10 dígitos). */
  function motivoNaoConvidavel(f) {
    if (!f) return 'Fornecedor não encontrado';
    if (f.situacao !== 'ativo') return 'Fornecedor inativo';
    if (digitos(f.whatsapp).length < 10) return 'WhatsApp válido (com DDD)';
    return '';
  }
  const podeConvidar = (f) => motivoNaoConvidavel(f) === '';

  /* ---------- Cadastro de fornecedor (decisões do Rodrigo, 15/11/2026) ---------- */
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  /**
   * Categoria do fornecedor (decisão do Rodrigo, 15/11/2026): o que ele fornece, Produto OU Serviço (escolha única;
   * a opção de marcar os dois existiu por algumas horas e saiu). O dado continua em f.categorias (lista), agora com
   * um item só. Registro antigo com os dois não é decidido pelo sistema: fica como "sem categoria escolhida" (nome
   * vazio aqui), aparece em "Completar cadastro" e a pessoa escolhe ao editar; o que está gravado não é apagado.
   */
  const CATEGORIAS_FORNECEDOR = [['produto', 'Produto'], ['servico', 'Serviço']];
  const categoriasDe = (f) => CATEGORIAS_FORNECEDOR.filter(([id]) => Array.isArray(f && f.categorias) && f.categorias.includes(id));
  const categoriaFornecedor = (f) => { const c = categoriasDe(f); return c.length === 1 ? c[0][0] : ''; };
  /**
   * Migração (marca d.migracoes.ramoFornecedor): o texto livre que o cadastro antigo chamava de "categoria"
   * (Bebidas, Laticínios, Mercearia…) é o ramo do fornecedor e passa para o campo f.ramo. Também desfaz a lista de
   * categorias que existiu só neste dia: quem tinha categoriaId recebe como ramo o nome que estava na lista. Nada é
   * classificado como Produto ou Serviço aqui: f.categorias fica vazio até alguém escolher. A lista antiga
   * d.categoriasFornecedor, se existir, fica no dado sem uso.
   */
  function migrarRamoFornecedor(d) {
    if (d.migracoes && d.migracoes.ramoFornecedor) return d;
    const lista = Array.isArray(d.categoriasFornecedor) ? d.categoriasFornecedor : [];
    for (const f of d.fornecedores || []) {
      const daLista = f.categoriaId ? lista.find((c) => c.id === f.categoriaId) : null;
      const texto = String(f.ramo || f.categoria || (daLista && daLista.nome) || '').trim();
      f.ramo = texto;
      delete f.categoria;
      delete f.categoriaId;
    }
    d.migracoes = { ...(d.migracoes || {}), ramoFornecedor: 1 };
    return d;
  }
  /** Quantas vezes o id aparece na chave dada, em qualquer nível do dado. */
  function contarVinculos(dado, chave, id) {
    if (!dado || typeof dado !== 'object') return 0;
    let n = 0;
    for (const [k, v] of Object.entries(dado)) n += k === chave && v === id ? 1 : contarVinculos(v, chave, id);
    return n;
  }
  /** Vínculos do fornecedor com produtos no documento do Compras: catálogo, histórico de compras, cotação e pedido. */
  const vinculosComProdutos = (d, fornecedorId) => contarVinculos({ ...d, fornecedores: null }, 'fornecedorId', fornecedorId);
  /**
   * Migração (marca d.migracoes.nomesPadrao; ordem do Rodrigo, 17/11/2026): os nomes e endereços JÁ GRAVADOS em
   * fornecedores, clientes e empresas entram no padrão de nomes do sistema (inicial maiúscula em cada palavra, "de/da/do/e"
   * em minúsculas) e os e-mails ficam em minúsculas. Roda uma vez por documento. Nada se perde: cada valor trocado fica
   * guardado em d.migracoes.nomesPadrao.antes como [onde, campo, valor antigo], para poder ser desfeito.
   * formatar: a regra central de nomes (formatSystemName), passada por quem chama; sem ela, não faz nada e não marca.
   * Produtos ficam de fora (seguem a regra própria, em maiúsculas).
   */
  function migrarNomesPadrao(d, formatar, agora) {
    if (typeof formatar !== 'function' || (d.migracoes && d.migracoes.nomesPadrao)) return d;
    const antes = [];
    const troca = (obj, campo, onde, novoDe) => {
      if (!obj || typeof obj[campo] !== 'string' || !obj[campo].trim()) return;
      const novo = novoDe(obj[campo].trim());
      if (novo !== obj[campo]) { antes.push([onde, campo, obj[campo]]); obj[campo] = novo; }
    };
    const nome = (obj, campo, onde) => troca(obj, campo, onde, formatar);
    const mail = (obj, campo, onde) => troca(obj, campo, onde, (v) => v.toLocaleLowerCase('pt-BR'));
    const endereco = (e, onde) => ['logradouro', 'complemento', 'bairro', 'cidade'].forEach((c) => nome(e, c, onde + '.endereco'));
    const contato = (c, onde) => { nome(c, 'nome', onde); mail(c, 'email', onde); };
    for (const f of d.fornecedores || []) {
      const o = 'fornecedor:' + f.id;
      ['nome', 'razaoSocial', 'contatoNome'].forEach((c) => nome(f, c, o));
      mail(f, 'email', o); endereco(f.endereco, o);
      contato(f.financeiro, o + '.financeiro'); contato(f.representante, o + '.representante');
      (f.prestadores || []).forEach((p) => contato(p, o + '.prestador:' + p.id));
    }
    for (const c of d.clientes || []) {
      const o = 'cliente:' + c.id;
      ['nome', 'razaoSocial', 'nomeFantasia', 'contatoNome'].forEach((k) => nome(c, k, o));
      mail(c, 'email', o); endereco(c.endereco, o);
      contato(c.financeiro, o + '.financeiro'); contato(c.representante, o + '.representante');
    }
    for (const e of (Array.isArray(d.empresas) ? d.empresas : d.empresa ? [d.empresa] : [])) {
      const o = 'empresa:' + (e.id || 'matriz');
      ['razaoSocial', 'nomeFantasia'].forEach((k) => nome(e, k, o));
      endereco(e.endereco, o);
      (e.responsaveis || []).forEach((r) => { const or = o + '.responsavel:' + r.id; ['nome', 'nacionalidade', 'profissao'].forEach((k) => nome(r, k, or)); mail(r, 'email', or); endereco(r.endereco, or); });
    }
    d.migracoes = { ...(d.migracoes || {}), nomesPadrao: { em: agora || new Date().toISOString(), antes } };
    return d;
  }
  /**
   * Migração (marca d.migracoes.categoriaProdutoFornecedor; decisão do Rodrigo, 15/11/2026): o fornecedor que já
   * existia, está ligado a produtos (catálogo, histórico, cotação ou pedido) e ainda não tem categoria passa a ser
   * Produto. Quem já tem categoria marcada não é tocado; quem não tem vínculo com produto continua sem categoria.
   * Roda uma vez por documento: fornecedor cadastrado depois escolhe a categoria no formulário.
   */
  function migrarCategoriaProduto(d) {
    if (d.migracoes && d.migracoes.categoriaProdutoFornecedor) return d;
    for (const f of d.fornecedores || []) {
      if (Array.isArray(f.categorias) && f.categorias.length) continue;
      if (vinculosComProdutos(d, f.id)) f.categorias = ['produto'];
    }
    d.migracoes = { ...(d.migracoes || {}), categoriaProdutoFornecedor: 1 };
    return d;
  }
  /** Regime tributário do fornecedor pessoa jurídica: só guarda a opção escolhida, não entra em cálculo nenhum. */
  const REGIMES_TRIBUTARIOS = [['mei', 'MEI'], ['simples', 'Simples Nacional'], ['presumido', 'Lucro Presumido'], ['real', 'Lucro Real'], ['imune-isenta', 'Imune / Isenta'], ['nao-informado', 'Não informado']];
  /** O que o representante é na empresa (lista fixa, escolha única; campo opcional). */
  const CARGOS_REPRESENTANTE = [['proprietario', 'Proprietário'], ['socio-proprietario', 'Sócio-proprietário'], ['diretor-geral', 'Diretor geral'], ['diretor-comercial', 'Diretor comercial'],
    ['gerente-geral', 'Gerente geral'], ['gerente-comercial', 'Gerente comercial'], ['supervisor-geral', 'Supervisor geral'], ['supervisor-comercial', 'Supervisor comercial'],
    ['representante-comercial', 'Representante comercial'], ['administrador', 'Administrador'], ['financeiro', 'Financeiro'], ['procurador', 'Procurador'], ['outro', 'Outro']];
  /**
   * Aniversário do vendedor ou prestador, só mês e ano (AAAA-MM; decisão do Rodrigo, 15/11/2026). Quem tem a data
   * completa antiga (vendedorNascimento) e ainda não tem o campo novo mostra o mês e o ano dela; a data antiga
   * continua gravada, sem uso. Campo novo vazio ('') é vazio de verdade (a pessoa apagou).
   */
  function aniversarioVendedor(f) {
    if (!f) return '';
    if (typeof f.vendedorAniversario === 'string') return f.vendedorAniversario;
    return /^\d{4}-\d{2}-\d{2}$/.test(f.vendedorNascimento || '') ? f.vendedorNascimento.slice(5) : '';
  }
  /**
   * Aniversário só com dia e mês, sem ano (decisão de 16/11/2026): guardado como "MM-DD" (ex.: "08-15"). Dado antigo
   * continua legível: "AAAA-MM-DD" vira dia e mês; "AAAA-MM" (mês e ano, formato do dia anterior) mostra só o mês e fica
   * como está enquanto a pessoa não escolher o dia. Nunca inventa ano. 29/02 vale.
   */
  function aniversarioPartes(v) {
    const t = String(v || '');
    let m = /^(\d{2})-(\d{2})$/.exec(t);
    if (m) return { mes: m[1], dia: m[2], legado: false };
    m = /^\d{4}-(\d{2})-(\d{2})$/.exec(t);
    if (m) return { mes: m[1], dia: m[2], legado: true };
    m = /^\d{4}-(\d{2})$/.exec(t);
    if (m) return { mes: m[1], dia: '', legado: true };
    return { mes: '', dia: '', legado: false };
  }
  /** Texto de erro do aniversário, ou ''. Aceita '', "MM-DD" e o formato antigo "AAAA-MM" já gravado. */
  function aniversarioRuim(v) {
    if (!v) return '';
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return +v.slice(0, 4) >= 1900 ? '' : 'Aniversário inválido: escolha o dia e o mês.';
    const m = /^(\d{2})-(\d{2})$/.exec(v);
    if (!m) return 'Aniversário incompleto: escolha o dia e o mês.';
    const mes = +m[1]; const dia = +m[2];
    if (mes < 1 || mes > 12) return 'Aniversário inválido: escolha um mês.';
    if (dia < 1 || dia > diasNoMes(2000, mes - 1)) return 'Aniversário inválido: esse mês não tem dia ' + dia + '.';
    return '';
  }
  const MESES_ABREVIADOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  /** Aniversário como "25/jan" (dia e mês abreviado; pedido do Rodrigo, 17/11/2026), ou '' quando falta o dia ou o mês. */
  function aniversarioTexto(v) {
    const p = aniversarioPartes(v);
    return p.dia && p.mes && MESES_ABREVIADOS[Number(p.mes) - 1] ? p.dia + '/' + MESES_ABREVIADOS[Number(p.mes) - 1] : '';
  }
  /**
   * Migração (marca d.migracoes.vendedorFornecedor): no cadastro em etapas o contato do fornecedor é o vendedor ou
   * prestador de serviço (2ª etapa). Nome, WhatsApp e e-mail continuam nos mesmos campos (contatoNome, whatsapp, email:
   * a cotação segue lendo f.whatsapp); só a data de nascimento, que era do fornecedor pessoa física, passa para
   * vendedorNascimento. Nada é apagado sem ir para o campo novo.
   */
  function migrarVendedorFornecedor(d) {
    if (d.migracoes && d.migracoes.vendedorFornecedor) return d;
    for (const f of d.fornecedores || []) {
      if (f.nascimento && !f.vendedorNascimento) f.vendedorNascimento = f.nascimento;
      delete f.nascimento;
    }
    d.migracoes = { ...(d.migracoes || {}), vendedorFornecedor: 1 };
    return d;
  }
  /* ---------- Prestadores de serviço e as funções deles (decisão do Rodrigo, 15/11/2026) ---------- */
  /** Lista inicial de funções do prestador; depois dela, a lista cresce pelo "Acrescentar opção" do cadastro. */
  const FUNCOES_PRESTADOR_INICIAIS = ['Advogado', 'Advogado trabalhista', 'Advogado tributarista', 'Departamento pessoal', 'Contador', 'Mecânico',
    'Mecânico de máquinas', 'Mecânico de refrigeração', 'Mecânico eletricista', 'Eletricista', 'Pintor', 'Marceneiro', 'Carpinteiro', 'Serralheiro',
    'Encanador', 'Pedreiro', 'Técnico de informática', 'Dedetizador'];
  /** Id da função inicial a partir do nome: igual em todo aparelho, para dois aparelhos não criarem a mesma função duas vezes. */
  const idFuncaoPrestador = (nome) => 'fp-' + semAcento(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  /**
   * Migração (marca d.migracoes.prestadoresFornecedor): (1) cria o cadastro d.funcoesPrestador ({ id, nome, ativa })
   * com a lista inicial, se ainda estiver vazio; (2) no fornecedor de categoria Serviço, o contato único vira o
   * Prestador 1 em f.prestadores ([{ id, nome, whatsapp, email, aniversario, funcoes: [ids] }]). Os campos de
   * contato do fornecedor (contatoNome, whatsapp, email, vendedorAniversario) continuam como estão e seguem
   * espelhando o primeiro prestador: é deles que a lista e a cotação leem. Nada é apagado. Uma vez por documento.
   */
  function migrarPrestadoresFornecedor(d) {
    if (d.migracoes && d.migracoes.prestadoresFornecedor) return d;
    if (!Array.isArray(d.funcoesPrestador)) d.funcoesPrestador = [];
    if (!d.funcoesPrestador.length) d.funcoesPrestador = FUNCOES_PRESTADOR_INICIAIS.map((nome) => ({ id: idFuncaoPrestador(nome), nome, ativa: true }));
    for (const f of d.fornecedores || []) {
      if (categoriaFornecedor(f) !== 'servico' || (Array.isArray(f.prestadores) && f.prestadores.length)) continue;
      f.prestadores = [{ id: 'pr-' + f.id, nome: String(f.contatoNome || ''), whatsapp: String(f.whatsapp || ''), email: String(f.email || ''), aniversario: aniversarioVendedor(f), funcoes: [] }];
    }
    d.migracoes = { ...(d.migracoes || {}), prestadoresFornecedor: 1 };
    return d;
  }
  /* ---------- Contrato do fornecedor, dentro dos dados do financeiro (decisão do Rodrigo, 16/11/2026) ---------- */
  /**
   * Migração (marca d.migracoes.contratoFinanceiro): início, fim, valor e observações do contrato, que por um dia
   * ficaram na etapa "Contrato", passam a pertencer ao quadro "Tem contrato?" dos dados do financeiro. Os campos
   * continuam em f.contrato; quem já tinha algum deles preenchido passa a ter contrato.tem = true, para os dados
   * continuarem à vista. Nada é apagado. Uma vez por documento.
   */
  function migrarContratoFinanceiro(d) {
    if (d.migracoes && d.migracoes.contratoFinanceiro) return d;
    for (const f of d.fornecedores || []) {
      const c = f.contrato;
      if (!c || typeof c !== 'object' || typeof c.tem === 'boolean') continue;
      c.tem = Boolean(c.inicio || c.fim || c.valorCentavos != null || String(c.observacoes || '').trim());
    }
    d.migracoes = { ...(d.migracoes || {}), contratoFinanceiro: 1 };
    return d;
  }
  /* As regras do contrato (financeiro, recorrência, atividades, tipos de contrato e o que falta para imprimir) saíram daqui em 22/12/2026:
   * servidor/shared/src/clientes-regras.ts e fornecedores.ts, com testes em servidor/tests/unidade/contrato-regras.test.ts. */

  /* Salário mínimo vigente (validar, vigente, alerta e percentual ↔ valor): saiu daqui em 22/12/2026 e mora em
   * servidor/shared/src/salario-minimo.ts; o site antigo usa a cópia gerada dist/acessos/salario-minimo-dominio.js. */
  /* As regras da cotação (compra automática, referência, margem, matriz), do estoque máximo, das formas de pedir e do recebimento saíram para o
   * servidor: servidor/shared/src/compras/cotacao.ts (22/12/2026), pedido-compra.ts e pedidos-receber.ts. */

  /* ---------- Formatação ---------- */

  /** Lê número digitado em formato brasileiro ("R$ 1.234,56", "12,5") ou ponto decimal ("12.5"). Vazio → null. */
  function lerNumero(v) {
    if (v == null) return null;
    let s = String(v).replace(/[^\d,.-]/g, '').trim();
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  const moeda = (v, casas = 2) =>
    v == null || v === '' || Number.isNaN(Number(v))
      ? '—'
      : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas });
  const numero = (v, casas = 3) =>
    v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas });
  const dataCurta = (iso) => (iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : '');
  const dataLonga = (iso) => (iso ? dataCurta(iso) + '/' + String(iso).slice(2, 4) : '');
  return {
    isoData, lerData, somarDias, diasNoMes,
    REPETICOES, DIAS_SEMANA, MESES, ocorrencias, resumoRegra,
    topoDoRanking,
    digitos, motivoNaoConvidavel, podeConvidar,
    CATEGORIAS_FORNECEDOR, categoriaFornecedor, migrarRamoFornecedor, migrarNomesPadrao, migrarCategoriaProduto, vinculosComProdutos, contarVinculos, 
    REGIMES_TRIBUTARIOS, CARGOS_REPRESENTANTE, aniversarioVendedor, migrarVendedorFornecedor,
    FUNCOES_PRESTADOR_INICIAIS, idFuncaoPrestador, migrarPrestadoresFornecedor,
    migrarContratoFinanceiro,
    aniversarioPartes, aniversarioRuim, aniversarioTexto, MESES_ABREVIADOS,
    moeda, numero, dataCurta, dataLonga, lerNumero, faltaNoEndereco, temEndereco,
  };
});
