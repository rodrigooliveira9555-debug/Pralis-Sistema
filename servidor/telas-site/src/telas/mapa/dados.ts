import {
  CHAVE_PLANTA,
  lerVinculos,
  type BemDaPlanta,
  type PlantaDaLoja,
  type VinculosPlanta,
} from "@cicluz/shared/dp/planta-loja.ts";
import type { Lido } from "../../api/dp.ts";

// Dados da planta da loja: o desenho (arquivo estático dist/dp/plantas/<loja>.json, baixado só quando a tela abre), os bens do
// Patrimônio (GET /api/patrimonio/resumo, o mesmo da tela de Patrimônio) e os vínculos (documento sincronizado cicluz-planta-loja-v1:
// a tela grava no localStorage e o porteiro do site, dist/cicluz-sync.js, leva ao servidor, como o organograma).

const SEM_CONEXAO = "Sem conexão com o servidor.";

export async function lerPlanta(arquivo: string): Promise<Lido<PlantaDaLoja>> {
  try {
    const r = await fetch(arquivo, { credentials: "same-origin" });
    if (!r.ok) return { erro: "Não foi possível abrir o desenho da loja." };
    return { dados: (await r.json()) as PlantaDaLoja };
  } catch {
    return { erro: SEM_CONEXAO };
  }
}

type BemDoServidor = {
  id: string;
  numero?: string | null;
  nome: string;
  categoria?: string | null;
  situacao: string;
  localId?: string | null;
};

/** Bens do Patrimônio. Sem acesso ou sem conexão, a planta abre sem eles (a falha aparece no painel, não derruba a tela). */
export async function lerBens(): Promise<Lido<BemDaPlanta[]>> {
  try {
    const r = await fetch("/api/patrimonio/resumo", { credentials: "same-origin" });
    if (!r.ok) return { erro: "Não foi possível ler o Patrimônio." };
    const j = (await r.json()) as { data?: { bens?: BemDoServidor[] } };
    const bens = (j.data?.bens ?? []).map((b) => ({
      id: b.id,
      numero: b.numero ?? null,
      nome: b.nome,
      categoria: b.categoria ?? null,
      situacao: b.situacao,
      localId: b.localId ?? null,
    }));
    return { dados: bens };
  } catch {
    return { erro: SEM_CONEXAO };
  }
}

export const lerVinculosDoAparelho = (): VinculosPlanta => lerVinculos(localStorage.getItem(CHAVE_PLANTA));

/** Grava no aparelho; o porteiro do site envia ao servidor (a conta de posto do caixa só lê e o servidor recusa a gravação). */
export function gravarVinculos(v: VinculosPlanta): string | null {
  try {
    localStorage.setItem(CHAVE_PLANTA, JSON.stringify(v));
    return null;
  } catch {
    return "Não foi possível gravar o vínculo neste aparelho.";
  }
}
