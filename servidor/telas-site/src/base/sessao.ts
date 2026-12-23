// Base do site, sessão: a primeira coisa que o index.html carrega, no <head>, antes de qualquer tela. Vira dist/react/base-sessao.js
// (servidor/scripts/gerar-telas-dp.mjs), no lugar de cicluz-sync.js, cicluz-sessao.js e rotas-cedo.js (23/12/2026).
import { esconderAteReabrir, marcarCliqueCedo } from "./sessao/clique-cedo.ts";
import { ligarPorteiro } from "./sessao/porteiro.ts";
import { publicarSincronizacao } from "./sessao/sincronizacao.ts";

publicarSincronizacao();
ligarPorteiro();
marcarCliqueCedo();
esconderAteReabrir();
