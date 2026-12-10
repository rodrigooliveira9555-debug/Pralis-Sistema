import { atividadesSugeridas, ETAPAS, type SetorEtapasResposta } from "@cicluz/shared/dp/setor-etapas.ts";
import { dobrar, listaDa } from "./regras.ts";
import type { Ficha } from "./tipos.ts";

// Atividades sugeridas pelas etapas dos lugares do cargo (DP bloco 14b; 14a: DES - Área / Setor / Local › Etapas do ciclo do produto).
// Só sugere: o DP inclui uma a uma nas atividades primárias, porque nem todo cargo do lugar faz todas as etapas (conversa de 03/12).

export type Sugestao = { texto: string; onde: string; etapa: string };

/** As sugestões dos lugares, sem repetir (sem acento nem caixa) e sem o que a ficha já tem nas atividades primárias ou secundárias. */
export function sugestoesParaFicha(lugares: readonly SetorEtapasResposta[], ficha: Ficha): Sugestao[] {
  const visto = new Set([...listaDa(ficha, "primary"), ...listaDa(ficha, "secondary")].map(dobrar));
  const saida: Sugestao[] = [];
  for (const l of lugares) {
    for (const a of atividadesSugeridas(l.etapas, l.produtos)) {
      const chave = dobrar(a.texto);
      if (visto.has(chave)) continue;
      visto.add(chave);
      saida.push({ texto: a.texto, onde: l.nome, etapa: ETAPAS[a.etapa - 1]?.rotulo || "" });
    }
  }
  return saida;
}

/** A ficha com a atividade no fim das primárias e a versão anterior no histórico (como ao salvar a ficha pela janela). */
export function incluirNaPrimaria(atual: Ficha, texto: string, agora: string): Ficha {
  const anterior: Ficha = { ...atual };
  delete anterior.history;
  return {
    ...atual,
    primary: [...listaDa(atual, "primary"), texto],
    updatedAt: agora,
    history: [...(atual.history || []), { at: agora, before: anterior }],
  };
}
