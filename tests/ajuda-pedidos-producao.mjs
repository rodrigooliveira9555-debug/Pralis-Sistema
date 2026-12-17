// Ajudante dos testes da Produção no site antigo SEM servidor (tests/producao-telas.mjs, tests/demo-producao.js). Desde a P-97 (entrega 6,
// partes 4 e 5; entrega 8) o envio do pedido, o pedido extra, o cancelamento, a reposição, o pedido do estoque de horário, o Abastecimento e a etapa do Mapa (com a baixa da ordem pronta) são feitos no SERVIDOR, com o
// planejamento de servidor/shared/src/producao/pedido-planejamento.ts. Sem servidor, este ajudante põe na página o mesmo planejamento
// (gerado aqui, na hora, com o esbuild do servidor) e o expõe como window.PedidosTeste, gravando o resultado no documento do aparelho —
// é o que o servidor faria. Só para teste: não vai para o site.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url));

let codigo = null;
/** O planejamento (window.PPTeste) e o ajudante (window.PedidosTeste), num script só, para addInitScript. */
export async function scriptDosPedidos() {
  if (codigo) return codigo;
  // O esbuild da raiz (devDependencies, o mesmo do servidor): a CI das telas só instala a raiz.
  const { build } = createRequire(raiz + 'package.json')('esbuild');
  const r = await build({
    // O planejamento do pedido (parte 4) e o Abastecimento (parte 5), as mesmas regras do servidor.
    stdin: { contents: "export * as PP from './producao/pedido-planejamento.ts'; export * as AB from './producao/abastecimento.ts'; export * as EX from './producao/execucao-ordem.ts';", resolveDir: raiz + 'servidor/shared/src', loader: 'ts' },
    bundle: true, write: false, format: 'iife', globalName: 'RegrasTeste', target: 'es2020', charset: 'utf8', logLevel: 'silent',
    footer: { js: 'window.PPTeste = RegrasTeste.PP; window.ABTeste = RegrasTeste.AB; window.EXTeste = RegrasTeste.EX;' },
  });
  codigo = r.outputFiles[0].text + '\n(' + ajudante.toString() + ')();\n';
  return codigo;
}
/** Põe o ajudante em todas as páginas do contexto. */
export async function instalarPedidos(contexto) {
  await contexto.addInitScript({ content: await scriptDosPedidos() });
}

// Roda na página: monta o contexto com o que o site tem (o mesmo que o servidor monta das tabelas) e grava pelo armazém.
function ajudante() {
  window.addEventListener('load', () => {
    const espera = setInterval(() => {
      const S = window.CicluzProducaoDados, C = window.CicluzComprasDados, PP = window.PPTeste, AB = window.ABTeste, EX = window.EXTeste;
      if (!S || !C || !PP || !AB || !EX || !window.CicluzProducaoServico) return;
      clearInterval(espera);
      const P = S.producao;
      const clone = (x) => JSON.parse(JSON.stringify(x));
      let seq = 0;
      const ctx = () => {
        const regras = clone(window.CicluzFichasApi ? window.CicluzFichasApi.regras() : []);
        const locIds = [...new Set(regras.map((r) => r.producao && r.producao.localProducaoId).filter(Boolean))];
        return {
          hoje: S.hojeIso(), agoraIso: S.agoraIso(), horaDaLoja: new Date().getHours(), regras,
          produtos: C.dados.produtos.map((p) => ({ id: p.id, nome: p.descricao, unidade: p.unidade, saldo: Number(p.saldo) || 0, estoqueMin: p.estoqueMin, estoqueMax: p.estoqueMax })),
          empresas: S.empresas().map((e) => ({ id: e.id, nome: e.nomeFantasia || e.razaoSocial || 'Empresa', vinculo: e.vinculo || '' })),
          locais: locIds.map((id) => S.localProducao(id)).filter(Boolean).map((l) => ({ id: l.id, nome: l.nome, empresaId: l.empresaId || l.unidadeId || null, modelo: l.modelo, atende: l.atende || [], ativo: l.ativo !== false })),
          regrasVinculo: window.CicluzProducaoServico.regrasVinculo(), fichas: clone(S.fichas()), bens: clone(S.patrimonio.dados.bens), processos: clone(S.processos()),
          cascatas: window.CicluzEstoqueCascataApi ? clone(window.CicluzEstoqueCascataApi.produtos()) : [],
          pedidos: clone(P.dados.pedidos), ordens: clone(P.dados.ordens), novoId: (p) => p + '-t' + Date.now().toString(36) + (++seq),
        };
      };
      const aplicar = (r) => P.transacao((d) => {
        for (const p of r.pedidos || []) { const i = d.pedidos.findIndex((x) => x.id === p.id); if (i >= 0) d.pedidos[i] = p; else d.pedidos.push(p); }
        for (const o of r.ordens || []) { const i = d.ordens.findIndex((x) => x.id === o.id); if (i >= 0) d.ordens[i] = o; else d.ordens.push(o); }
      });
      const naoSalvou = () => ({ erro: P.motivoFalha || 'Não foi possível salvar neste navegador.' });
      const horaLocal = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
      // Abastecimento (parte 5): o pedido e o movimento no Compras do aparelho (no servidor, os dois numa transação).
      const ctxAB = () => ({ agoraIso: S.agoraIso(), regras: clone(window.CicluzFichasApi ? window.CicluzFichasApi.regras() : []), curvaA: C.bolinhas().vende, nome: (id) => S.nomeProduto(id) });
      const pedido = (id) => clone(P.dados.pedidos.find((x) => x.id === id) || null);
      const gravarAB = (r) => {
        if (r.erro) return r;
        if (r.movimentos.length && !C.transacao((d) => { const m = AB.movimentarCompras(d, r.movimentos, { pedidoId: r.pedido.id, numero: r.pedido.numero, agoraIso: S.agoraIso(), novoId: S.novoId }); d.produtos = m.doc.produtos || d.produtos; d.movimentos = m.doc.movimentos || d.movimentos; })) return { erro: 'Não foi possível baixar o estoque neste navegador.' };
        return aplicar({ pedidos: [r.pedido] }) ? { ok: true, status: r.pedido.status } : naoSalvou();
      };
      const semPedido = { erro: 'Pedido não encontrado.' };
      window.PedidosTeste = {
        // Mapa (entrega 8): a etapa e, com a ordem pronta, a baixa no Compras do aparelho (no servidor, numa transação).
        marcarEtapa(ordemId, numero, acao, responsavelId) {
          const o = clone(P.dados.ordens.find((x) => x.id === ordemId) || null);
          if (!o) return { erro: 'Ordem não encontrada.' };
          const ped = o.pedidoId ? clone(P.dados.pedidos.find((x) => x.id === o.pedidoId) || null) : null;
          const ctx = { agoraIso: S.agoraIso(), regras: clone(window.CicluzFichasApi ? window.CicluzFichasApi.regras() : []), produto: (id) => { const p = C.produto(id); return p ? { nome: p.descricao, unidade: p.unidade, quantidadeIndividual: p.quantidadeIndividual, unidadeIndividual: p.unidadeIndividual, transformacao: p.transformacao || null } : null; } };
          const r = EX.marcarEtapa(ctx, o, ped, ped ? clone(P.dados.ordens.filter((x) => x.pedidoId === ped.id)) : [], numero, acao, responsavelId || null);
          if (r.erro) return r;
          if (r.lancamento && r.lancamento.movimentos.length && !C.transacao((d) => { const m = EX.lancarNoCompras(d, r.ordem, r.lancamento.movimentos, S.agoraIso(), S.novoId); d.produtos = m.doc.produtos || d.produtos; d.movimentos = m.doc.movimentos || d.movimentos; })) return { erro: 'Não foi possível baixar o estoque neste navegador.' };
          return aplicar({ ordens: [r.ordem], pedidos: r.pedidoMudou && r.pedido ? [r.pedido] : [] }) ? { ok: true, pronta: Boolean(r.lancamento) } : naoSalvou();
        },
        abastecer(id, reais, conferenteId, conferirSo) { const p = pedido(id); return p ? gravarAB(AB.abastecer(ctxAB(), p, reais, conferenteId, conferirSo)) : semPedido; },
        conferirNaLoja(id, recebidos, conferenteId) { const p = pedido(id); return p ? gravarAB(AB.conferirNaLoja(ctxAB(), p, recebidos, conferenteId)) : semPedido; },
        fecharFolha(id, valores) { const p = pedido(id); return p ? gravarAB(AB.fecharFolha(ctxAB(), p, valores)) : semPedido; },
        enviarPedido(id, itens, responsavelId, op = {}) { const r = PP.enviarPedido(ctx(), id, itens, responsavelId, op.unidadeId); return r.erro ? r : aplicar(r) ? { ok: true } : naoSalvou(); },
        pedidoExtra(e) { const r = PP.pedidoExtra(ctx(), e); return r.erro ? r : aplicar(r) ? { ok: true, id: r.pedidos[0].id } : naoSalvou(); },
        cancelarPedido(id) { const r = PP.cancelarPedido(ctx(), id); return r.erro ? r : aplicar(r) ? { ok: true } : naoSalvou(); },
        aprovarReposicao(e) { const r = PP.aprovarReposicao(ctx(), e); return r.erro ? r : aplicar({ ordens: [r] }) ? { ok: true } : naoSalvou(); },
        reporAutomatico() { const ordens = PP.reposicaoAutomatica(ctx(), new Date()); return ordens.length && aplicar({ ordens }) ? ordens.length : 0; },
        processarEstoquesHorario() { const r = PP.pedidosDoEstoqueHorario(ctx()); return r.pedidos.length && aplicar(r) ? r.pedidos.length : 0; },
        sugestoesReposicao: () => PP.abaixoDoMinimo(ctx(), 'aval', new Date()),
        estoqueLivre: (id) => PP.estoqueLivre(ctx(), id),
        previaDoMotor: (itens, op) => PP.previaDoMotor(ctx(), itens, op || {}),
        motorDosItens: (itens) => PP.motorDosItens(ctx(), itens),
        motivoSemPedido: (id) => PP.motivoSemPedido(ctx(), id),
        motivoSemOrdemAutomatica: (id) => PP.motivoSemOrdemAutomatica(ctx(), id),
        avisoFichaIncompleta: (id) => PP.avisoFichaIncompleta(ctx(), id),
        passouDoLimite: (p) => Boolean(p.origem === 'estoque_horario' && p.status === 'rascunho' && p.horarioLimite && p.dataEntrega === S.hojeIso() && horaLocal() > p.horarioLimite),
      };
    }, 20);
  });
}
