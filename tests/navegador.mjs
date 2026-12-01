// Motor dos testes de tela. Padrão: Chromium (Chrome/Edge do notebook, o uso principal). Com NAVEGADOR=webkit, roda no motor do
// Safari (o iPad, que é um dos aparelhos) — precisa do WebKit do Playwright instalado: npx playwright install webkit.
import { chromium, webkit } from 'playwright';

export const ehWebkit = process.env.NAVEGADOR === 'webkit';
/** Abre o navegador do teste. argsChromium: opções que só o Chromium entende (ex.: câmera e microfone falsos). */
export const abrirNavegador = (argsChromium = []) => (ehWebkit ? webkit.launch() : chromium.launch(argsChromium.length ? { args: argsChromium } : {}));
