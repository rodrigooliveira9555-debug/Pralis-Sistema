// Liga a API de verdade (Postgres limpo + site de dist/) para os testes de tela que precisam do servidor.
// Usa servidor/tests/ambiente-e2e.ts (tsx). Devolve { url, email, senha, entrar(contexto), parar() }.
// Com a máquina cheia: ESPERA_API_MS aumenta a espera; e API_DE_TESTE (a linha JSON que o ambiente-e2e.ts escreve) usa uma API de teste já
// ligada, sem subir outra (só para conferir no PC; o banco fica com o que os testes anteriores gravaram). Só aceita este computador.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const pastaServidor = fileURLToPath(new URL('../servidor', import.meta.url));

const ESPERA = Number(process.env.ESPERA_API_MS) || 180000;
/** A API de teste já ligada, se houver. */
function jaLigada() {
  if (!process.env.API_DE_TESTE) return null;
  const dados = JSON.parse(process.env.API_DE_TESTE);
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(dados.url)) throw new Error('API_DE_TESTE só aceita um endereço deste computador.');
  return dados;
}

export async function iniciarApi() {
  const ligada = jaLigada();
  const filho = ligada ? null : spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['tsx', 'tests/ambiente-e2e.ts'], {
    cwd: pastaServidor, stdio: ['pipe', 'pipe', 'pipe'], shell: process.platform === 'win32',
  });
  let saidaErro = '';
  if (filho) filho.stderr.on('data', (b) => { saidaErro += b; });
  const dados = ligada || await new Promise((ok, falha) => {
    let acumulado = '';
    const tempo = setTimeout(() => falha(new Error('API de teste não subiu em ' + Math.round(ESPERA / 60000) + ' min. ' + saidaErro.slice(-800))), ESPERA);
    filho.stdout.on('data', (b) => {
      acumulado += b;
      const linha = acumulado.split('\n').find((l) => l.startsWith('{"url"'));
      if (linha) { clearTimeout(tempo); ok(JSON.parse(linha)); }
    });
    filho.on('exit', (c) => { clearTimeout(tempo); falha(new Error('API de teste saiu (' + c + '). ' + saidaErro.slice(-800))); });
  });
  let importado = false;
  /**
   * Entra pela rota real de login e deixa o cookie de sessão no contexto do navegador. Na primeira vez faz a
   * importação inicial da empresa (como o administrador faz na tela de entrada) com os documentos dados.
   */
  async function entrar(contexto, documentos = {}) {
    const r = await contexto.request.post(dados.url + '/api/auth/sign-in/email', { data: { email: dados.email, password: dados.senha }, headers: { origin: dados.url } });
    if (!r.ok()) throw new Error('Login de teste falhou: ' + r.status() + ' ' + (await r.text()));
    if (importado) return;
    const itens = Object.entries(documentos).map(([chave, valor]) => ({ chave, valor: typeof valor === 'string' ? valor : JSON.stringify(valor) }));
    const i = await contexto.request.post(dados.url + '/api/documentos/importacao', { data: { itens }, headers: { origin: dados.url } });
    // Na API já ligada, a importação inicial pode ter sido feita pelo teste anterior.
    if (!i.ok() && !ligada) throw new Error('Importação inicial de teste falhou: ' + i.status() + ' ' + (await i.text()));
    importado = true;
  }
  function parar() {
    if (!filho) return;
    filho.stdin.end();
    setTimeout(() => { try { filho.kill(); } catch (e) { /* já saiu */ } }, 15000).unref();
  }
  return { ...dados, entrar, parar };
}
