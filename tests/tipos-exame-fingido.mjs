// API fingida de DES - Tipos de Exame para os testes de navegador, com o contrato de servidor/api/src/dp/tipos-exame.controller.ts
// (regras e banco em servidor/tests/integracao/dp-tipos-exame.test.ts). Dados fictícios.
const chave = (n) => n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const CLINICOS = ['Admissional', 'Periódico', 'Retorno ao trabalho', 'Mudança de riscos ocupacionais', 'Demissional'];
const COMPLEMENTARES = ['Audiometria', 'Acuidade visual', 'Espirometria', 'Eletrocardiograma', 'Eletroencefalograma', 'Hemograma', 'Glicemia'];

export function fingirTiposDeExame(extras = {}) {
  let n = 0;
  const novo = (grupo) => (nome) => ({ id: '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'), nome, grupo, codigoEsocial: null, preparatorio: '', prestadorId: null, ativo: true, versao: 1, cargos: 0, vagas: 0, ...extras[nome] });
  const tipos = [...CLINICOS.map(novo('clinico')), ...COMPLEMENTARES.map(novo('complementar'))];
  const pedidos = [];
  const estado = { fora: false };
  const erro = (status, code, title) => [status, { title, status, code }];
  function atender(metodo, id, corpo) {
    if (estado.fora) return erro(503, 'FORA', 'O servidor não respondeu.');
    if (metodo === 'GET') return [200, { ok: true, data: { tipos } }];
    pedidos.push({ metodo, id, corpo });
    const outro = tipos.find((t) => chave(t.nome) === chave(corpo.nome));
    if (outro && outro.id !== id) return erro(409, 'TIPO_EXAME_REPETIDO', outro.ativo ? `Já existe o exame ${corpo.nome}.` : `${corpo.nome} já existe e está desativado: reative em vez de cadastrar outro.`);
    const campos = { nome: corpo.nome, codigoEsocial: corpo.codigoEsocial || null, preparatorio: corpo.preparatorio, prestadorId: corpo.prestadorId, ativo: corpo.ativo };
    const t = tipos.find((x) => x.id === id);
    if (id && t.versao !== corpo.versao) return erro(409, 'TIPO_EXAME_VERSAO', 'Outro aparelho mudou este tipo de exame agora. Feche e abra de novo antes de gravar.');
    if (t) Object.assign(t, campos, { versao: t.versao + 1 });
    else tipos.push({ ...novo('complementar')(corpo.nome), ...campos });
    return [200, { ok: true, data: { tipos } }];
  }
  return {
    tipos, pedidos, estado,
    /** Liga a rota na página do Playwright. */
    ligar: (pagina) => pagina.route(/\/api\/dp\/tipos-exame/, (r) => {
      const req = r.request();
      const [status, corpo] = atender(req.method(), new URL(req.url()).pathname.split('/')[4], req.postDataJSON());
      return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
    }),
  };
}
