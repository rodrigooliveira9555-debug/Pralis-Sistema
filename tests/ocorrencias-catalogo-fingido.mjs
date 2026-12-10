// Catálogo DES - Tipos de Ocorrência e escada FINGIDOS (DP bloco 08c), com o contrato de servidor/shared/src/dp/ocorrencias.ts
// (banco em servidor/tests/integracao/dp-ocorrencias-catalogo.test.ts). A escada padrão e a conferência vêm das mesmas regras da tela.
import { createRequire } from 'node:module';

const K = createRequire(import.meta.url)('../dist/dp/ocorrencias-catalogo-regras.js');

export function catalogoFingido({ hoje, podeEditar = true, podeEditarEscala = true, periodos = { leve: 6, medio: 12, grave: 12 }, imediatidadeDias = 30, avisoFaltaMin = 30, atestadoPrazoH = 48 } = {}) {
  const linhas = [];
  const escala = Object.fromEntries(K.NIVEIS_COM_PUNICAO.map((n) => [n, { passos: K.ESCALA_PADRAO[n], versao: 0, padrao: true }]));
  const pedidos = [];
  let proximo = 1;
  const agora = () => new Date().toISOString();
  const estado = () => ({ linhas, escala, periodos, imediatidadeDias, avisoFaltaMin, atestadoPrazoH, hoje, podeEditar, podeEditarEscala });
  const gravada = (id, c, versao) => ({ id, tipo: c.tipo, grupo: c.grupo, nivel: c.nivel, categoriaId: c.categoriaId, categoriaNome: c.categoriaNome, subcategoriaId: c.subcategoriaId, subcategoriaNome: c.subcategoriaNome, documentoId: c.documentoId, exigeDp: c.exigeDp, exigeJuridico: c.exigeJuridico, orientacao: c.orientacao, ativo: c.ativo, versao, atualizadoEm: agora() });
  function atender(metodo, caminho, corpo) {
    const p = caminho.replace('/api/dp/ocorrencias-catalogo', '').split('/').filter(Boolean);
    if (metodo !== 'GET') pedidos.push({ metodo, caminho, corpo });
    if (metodo === 'GET' && !p.length) return [200, { ok: true, data: estado() }];
    if (p[0] === 'importacao') {
      let recebidos = 0, jaExistiam = 0, recusados = 0;
      for (const { id, ...l } of corpo.linhas) {
        if (linhas.some((x) => x.id === id)) { jaExistiam++; continue; }
        if (K.errosDaLinha(l).length) { recusados++; continue; }
        linhas.push(gravada(id, l, 1)); recebidos++;
      }
      return [200, { ok: true, data: { ...estado(), recebidos, jaExistiam, recusados } }];
    }
    if (p[0] === 'escala') {
      const atual = escala[p[1]];
      if (atual.versao !== corpo.versao) return [409, { title: 'Mudou.', status: 409, code: 'CATALOGO_VERSAO' }];
      escala[p[1]] = { passos: corpo.passos, versao: atual.versao + 1, padrao: false };
      return [200, { ok: true, data: estado() }];
    }
    const erros = K.errosDaLinha(corpo);
    if (erros.length) return [400, { title: erros[0], status: 400, code: 'CATALOGO_INVALIDO' }];
    if (metodo === 'POST' && !p.length) {
      const id = 'cat' + proximo++;
      linhas.push(gravada(id, corpo, 1));
      return [201, { ok: true, data: { ...estado(), id } }];
    }
    if (metodo === 'PUT' && p.length === 1) {
      const i = linhas.findIndex((x) => x.id === p[0]);
      if (i < 0) return [404, { title: 'Cadastro não encontrado.', status: 404, code: 'CATALOGO_NAO_ENCONTRADO' }];
      if (linhas[i].versao !== corpo.versao) return [409, { title: 'Mudou.', status: 409, code: 'CATALOGO_VERSAO' }];
      linhas[i] = gravada(p[0], corpo, linhas[i].versao + 1);
      return [200, { ok: true, data: { ...estado(), id: p[0] } }];
    }
    return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
  }
  return { atender, linhas, escala, pedidos, ultimo: (trecho) => [...pedidos].reverse().find((x) => x.caminho.includes(trecho)) };
}
