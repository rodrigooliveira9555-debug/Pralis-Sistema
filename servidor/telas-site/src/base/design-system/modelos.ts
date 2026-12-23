/*
 * Design System › Modelos de Tela (Rodrigo, 15/12/2026): dois modelos de referência, na cor roxa, montados SÓ com as peças reais do sistema
 * (nada desenhado à parte), para o Rodrigo conferir e, depois de aprovados, virarem a regra do Design System: o lançamento financeiro
 * (modelos/financeiro.ts) e o preenchimento em etapas (modelos/preenchimento.ts). Era dist/acessos/ds-modelos.js; TypeScript em 23/12/2026.
 * Só leitura: nada é gravado. O Salvar só avisa.
 */
import { modeloFinanceiro } from "./modelos/financeiro.ts";
import { modeloPreenchimento } from "./modelos/preenchimento.ts";
import { A, U, janela, type Tela } from "./site.ts";

// Modelo de Avaliações (Rodrigo, 17/12/2026): o cartão já existe; o conteúdo espera a definição dele (nada inventado).
let telaAvaliacoes: Tela | null = null;
function modeloAvaliacoes() {
  telaAvaliacoes =
    telaAvaliacoes ||
    A.criarTela({ id: "acessos-ds-modelo-avaliacoes", titulo: "Modelo de Avaliações", tela: "ds-modelo-avaliacoes" });
  telaAvaliacoes.ativar();
  telaAvaliacoes.body.replaceChildren(
    U.nota("O Modelo de Avaliações ainda não foi montado: falta definir o que ele mostra."),
  );
}

/** Cada modelo é um cartão do menu Modelos de Tela (Rodrigo, 17/12/2026); a tela com os dois botões saiu. */
export function ligarModelos() {
  A.registrar("ds-modelo-financeiro", modeloFinanceiro);
  A.registrar("ds-modelo-preenchimento", modeloPreenchimento);
  A.registrar("ds-modelo-avaliacoes", modeloAvaliacoes);
  janela().CicluzDsModelos = { modeloFinanceiro, modeloPreenchimento };
}
