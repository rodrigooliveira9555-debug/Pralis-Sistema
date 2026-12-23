// Base do site, área financeira, porta dos Lançamentos e peças de formulário: vira dist/react/base-financeiro-lancamentos.js (ver
// financeiro.ts).
import { ligarPecas } from "./financeiro/pecas/index.ts";
import { ligarPortaDosLancamentos } from "./financeiro/porta-lancamentos.ts";

ligarPortaDosLancamentos();
ligarPecas();
