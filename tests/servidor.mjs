// Servidor estático mínimo para revisar o S2 localmente (sem dependências).
// Uso: node tests/servidor.mjs [porta]  → http://localhost:8000/local.html
// /local.html existe só aqui (não está em dist/ nem no deploy): prepara uma sessão de aba de teste
// para o porteiro (dist/cicluz-sessao.js) liberar as telas sem o backend. Chamadas a /api/ respondem 503 (exceto GET /api/contas e GET /api/financeiro/grupos, com contas e grupos de demonstração para revisar a Nova Transferência e os Lançamentos de Saídas);
// nada é enviado a servidor nenhum.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scriptDosPedidos } from './ajuda-pedidos-producao.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

/** Sessão de aba de teste: sem chaves sincronizadas (nada entra na fila de envio). */
export const SESSAO_LOCAL = { perfil: { usuarioId: 'local', nome: 'Revisão local', empresa: { id: 'local', nome: 'Local' } }, chaves: [], versoes: {} };
// /local.html?posto=1M (PDV 1 a 4, M ou T) entra como a conta de posto desse caixa (papel usuário); sem o parâmetro, como a revisão local de sempre, agora com papel de ADMINISTRADOR (corrige e cancela lançamento do turno).
const paginaLocal = '<!doctype html><meta charset="utf-8"><title>Revisão local</title><script>var s=' + JSON.stringify(SESSAO_LOCAL)
  + ';s.perfil.papel="administrador";var q=/^([1-4])([MT])$/i.exec(new URLSearchParams(location.search).get("posto")||"");'
  + 'if(q){s.perfil.papel="usuario";s.perfil.nome="Posto "+q[1]+q[2].toUpperCase();s.perfil.posto={pdv:Number(q[1]),turno:q[2].toUpperCase()==="M"?"manha":"tarde"}}'
  + 'var c=new URLSearchParams(location.search).get("colab");if(c){try{var g=(JSON.parse(localStorage.getItem("cicluz-pessoas-v1")||"{}").people||[]).find(function(p){return String(p.id)===c||String(p.name||"").toLowerCase()===c.toLowerCase()});s.perfil.colaboradorId=g?String(g.id):c}catch(e){s.perfil.colaboradorId=c}}'
  + 'sessionStorage.setItem("cicluz-sync-aba",JSON.stringify(s));location.replace("index.html")</script>';

/*
 * Demonstração da Produção Inteligente (npm run demo): /demo-producao.html abre a sessão local como administrador e vai para o
 * index.html?demo=producao; neste endereço o servidor injeta tests/demo-producao.js, que grava dados FICTÍCIOS só neste navegador.
 * ?refazer=1 apaga os dados do localhost antes (recomeça a demonstração do zero). Nada disso existe no site publicado.
 */
const paginaDemo = '<!doctype html><meta charset="utf-8"><title>Demonstração</title><script>'
  + 'if(new URLSearchParams(location.search).get("refazer")){try{localStorage.clear();indexedDB.databases&&indexedDB.databases().then(function(l){l.forEach(function(b){indexedDB.deleteDatabase(b.name)})})}catch(e){}}'
  + 'var s=' + JSON.stringify(SESSAO_LOCAL) + ';s.perfil.papel="administrador";sessionStorage.setItem("cicluz-sync-aba",JSON.stringify(s));'
  + 'setTimeout(function(){location.replace("index.html?demo=producao")},300)</script>';
const arquivoDemo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'demo-producao.js');

export function iniciar(porta = 0) {
  const servidor = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/demo-producao.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(paginaDemo);
    }
    if (p === '/demo-producao.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(arquivoDemo));
    }
    // O pedido extra da demonstração: sem servidor, o mesmo planejamento do servidor no navegador (tests/ajuda-pedidos-producao.mjs).
    if (p === '/demo-pedidos.js') {
      return scriptDosPedidos().then((js) => { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(js); });
    }
    if ((p === '/' || p === '/index.html') && /[?&]demo=producao\b/.test(req.url)) {
      const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8').replace('</body>', '<script src="/demo-pedidos.js"></script><script src="/demo-producao.js"></script></body>');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    if (p === '/local.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(paginaLocal);
    }
    // Só para REVISAR telas que precisam da lista de contas (Nova Transferência): contas de demonstração, sem dado real; o resto da API segue 503.
    if (p === '/api/contas' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ contas: ['Cofre (demonstração)', 'Caixa 1M (demonstração)', 'Caixa 2T (demonstração)', 'Banco (demonstração)'].map((nome) => ({ nome, situacao: 'ATIVA' })) }));
    }
    // Só para REVISAR os Lançamentos de Saídas (Despesas, Mercadorias, Retiradas): dois grupos de demonstração (um pai e um filho), sem dado real.
    if (p === '/api/financeiro/grupos' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ grupos: [{ itemId: 'demo-1', nome: 'Grupo de demonstração', paiId: null, ativo: true }, { itemId: 'demo-2', nome: 'Subgrupo de demonstração', paiId: 'demo-1', ativo: true }] }));
    }
    if (p.startsWith('/api/')) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end('{"erro":"Sem backend na revisão local"}');
    }
    if (p.endsWith('/')) p += 'index.html';
    const arquivo = path.join(raiz, p);
    if (!arquivo.startsWith(raiz)) return res.writeHead(403).end();
    fs.readFile(arquivo, (erro, corpo) => {
      if (erro) return res.writeHead(404).end('404');
      res.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(corpo);
    });
  });
  return new Promise((ok) => servidor.listen(porta, () => ok({ servidor, url: 'http://localhost:' + servidor.address().port + '/' })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await iniciar(Number(process.argv[2]) || 8000);
  console.log('S2 em ' + url + 'local.html (revisão local, sem backend)');
  console.log('Demonstração da Produção Inteligente: ' + url + 'demo-producao.html  (recomeçar do zero: ' + url + 'demo-producao.html?refazer=1)');
}
