import { z } from "zod";
import type { LugarDp } from "./postos.ts";
import type { MapaLojaResposta, PessoaDoMapa, PostoDoMapa } from "./mapa-loja.ts";

// Planta da loja no DES - Mapa da Loja (Marco, 21/12/2026: "o organograma da empresa vai ser o mapa da loja", "coloca tudo como
// clicável"). O desenho vem das plantas de levantamento do arquiteto (PDF vetorial, folhas A3 1:50) convertidas para
// dist/dp/plantas/<loja>.json: paredes, móveis, setores (polígonos) e peças (caixas). A planta NÃO é cadastro: o setor da planta aponta
// para o lugar do organograma (cicluz-location-tree-v1) e a peça aponta para o bem do Patrimônio, pelo id. Os vínculos moram no
// documento sincronizado cicluz-planta-loja-v1 (sem migration). Referência: TNP - Catedral; a Lisboa entra no mesmo molde.

export const CHAVE_PLANTA = "cicluz-planta-loja-v1";

// ---------- Desenho (arquivo estático, gerado das plantas) ----------
/** Tipo do setor na planta: dá a cor da marca Pralis no desenho (atendimento laranja, produção mostarda, estoque areia, administrativo
 * marrom, apoio neutro). Não é regra de negócio: só pintura. */
export type TipoDeSetor = "atendimento" | "producao" | "estoque" | "administrativo" | "apoio";
export const TIPOS_DE_SETOR: readonly { id: TipoDeSetor; nome: string }[] = [
  { id: "atendimento", nome: "Atendimento" },
  { id: "producao", nome: "Produção" },
  { id: "estoque", nome: "Estoque" },
  { id: "administrativo", nome: "Administrativo" },
  { id: "apoio", nome: "Apoio" },
];
export type SetorDaPlanta = { id: string; nome: string; tipo?: TipoDeSetor; poligono: [number, number][] };
export type PecaDaPlanta = { id: string; nome: string; caixa: [number, number, number, number]; setorId: string | null };
export type AndarDaPlanta = {
  id: string;
  nome: string;
  /** x, y, largura, altura em pontos da folha. */
  vista: [number, number, number, number];
  paredes: string;
  linhasParedes: string;
  desenho: string;
  setores: SetorDaPlanta[];
  pecas: PecaDaPlanta[];
};
export type PlantaDaLoja = { loja: string; andares: AndarDaPlanta[] };

/** Lojas com planta. A Catedral é a referência; a Lisboa (Parque Halfeld) entra quando o desenho dela for convertido. */
export const LOJAS_COM_PLANTA = [{ id: "catedral", nome: "TNP - Catedral", arquivo: "dp/plantas/catedral.json?v=20261221" }] as const;

// ---------- Vínculos (documento sincronizado) ----------
const vinculosSchema = z.object({
  versao: z.literal(1),
  lojas: z.record(
    z.string(),
    z.object({
      setores: z.record(z.string(), z.string()).default({}),
      pecas: z.record(z.string(), z.object({ bemId: z.string().min(1) })).default({}),
    }),
  ),
});
export type VinculosPlanta = z.infer<typeof vinculosSchema>;
export const VINCULOS_VAZIOS: VinculosPlanta = { versao: 1, lojas: {} };

/** Lê o documento; texto ausente ou fora do formato vira "sem vínculo" (nunca derruba a tela). */
export function lerVinculos(texto: string | null | undefined): VinculosPlanta {
  if (!texto) return VINCULOS_VAZIOS;
  try {
    const r = vinculosSchema.safeParse(JSON.parse(texto));
    return r.success ? r.data : VINCULOS_VAZIOS;
  } catch {
    return VINCULOS_VAZIOS;
  }
}

const daLoja = (v: VinculosPlanta, loja: string) => v.lojas[loja] ?? { setores: {}, pecas: {} };

/** Liga (ou, com null, desliga) o setor da planta a um lugar do organograma. Devolve um documento novo. */
export function vincularSetor(v: VinculosPlanta, loja: string, setorId: string, lugarId: string | null): VinculosPlanta {
  const atual = daLoja(v, loja);
  const setores = { ...atual.setores };
  if (lugarId) setores[setorId] = lugarId;
  else delete setores[setorId];
  return { versao: 1, lojas: { ...v.lojas, [loja]: { ...atual, setores } } };
}

/** Liga (ou desliga) a peça da planta a um bem do Patrimônio. Um bem fica em uma peça só: ligar tira o bem da peça anterior. */
export function vincularPeca(v: VinculosPlanta, loja: string, pecaId: string, bemId: string | null): VinculosPlanta {
  const atual = daLoja(v, loja);
  const pecas = Object.fromEntries(Object.entries(atual.pecas).filter(([id, p]) => id !== pecaId && p.bemId !== bemId));
  if (bemId) pecas[pecaId] = { bemId };
  return { versao: 1, lojas: { ...v.lojas, [loja]: { ...atual, pecas } } };
}

// ---------- Setor da planta × lugar do organograma ----------
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export type LugarDoSetor =
  | { tipo: "vinculado"; lugar: LugarDp }
  | { tipo: "sugerido"; lugar: LugarDp }
  | { tipo: "sem-vinculo"; perdido: boolean };

/**
 * O lugar do organograma de um setor da planta: o vinculado; sem vínculo, o lugar ativo de mesmo nome (sem acento e sem caixa) como
 * SUGESTÃO, que só vale depois de confirmada. "perdido": o vínculo aponta para um lugar que saiu do organograma.
 */
export function lugarDoSetor(v: VinculosPlanta, loja: string, setor: SetorDaPlanta, lugares: LugarDp[]): LugarDoSetor {
  const id = daLoja(v, loja).setores[setor.id];
  if (id) {
    const lugar = lugares.find((l) => l.id === id);
    return lugar ? { tipo: "vinculado", lugar } : { tipo: "sem-vinculo", perdido: true };
  }
  const nome = normalizar(setor.nome);
  const iguais = lugares.filter((l) => l.nivel >= 2 && normalizar(l.nome) === nome);
  return iguais.length === 1 ? { tipo: "sugerido", lugar: iguais[0]! } : { tipo: "sem-vinculo", perdido: false };
}

/** O lugar e todos os de baixo dele (setor → subsetores): o que está num subsetor também está no setor. */
export function lugarEDescendentes(lugarId: string, lugares: LugarDp[]): Set<string> {
  const ids = new Set([lugarId]);
  let cresceu = true;
  while (cresceu) {
    cresceu = false;
    for (const l of lugares)
      if (l.paiId && ids.has(l.paiId) && !ids.has(l.id)) {
        ids.add(l.id);
        cresceu = true;
      }
  }
  return ids;
}

/** "Área › Setor › Subsetor" do lugar. */
export function caminhoDoLugar(lugarId: string, lugares: LugarDp[]): string {
  const nomes: string[] = [];
  let atual = lugares.find((l) => l.id === lugarId);
  for (let i = 0; atual && i < 6; i++) {
    nomes.unshift(atual.nome);
    atual = atual.paiId ? lugares.find((l) => l.id === atual!.paiId) : undefined;
  }
  return nomes.join(" › ");
}

// ---------- Resumo do setor: postos, pessoas e bens ----------
export type BemDaPlanta = { id: string; numero: string | null; nome: string; categoria: string | null; situacao: string; localId: string | null };

export type ResumoDoSetor = {
  postos: PostoDoMapa[];
  pessoas: PessoaDoMapa[];
  vagasPrevistas: number;
  /** Quem está trabalhando agora: presente ou atrasado (já bateu). */
  presentes: number;
  bens: BemDaPlanta[];
};

const NO_LUGAR = new Set(["presente", "atrasado"]);

export function resumoDoSetor(lugarIds: Set<string>, mapa: Pick<MapaLojaResposta, "postos" | "pessoas">, bens: BemDaPlanta[]): ResumoDoSetor {
  const postos = mapa.postos.filter((p) => lugarIds.has(p.localId));
  const doSetor = new Set(postos.map((p) => p.id));
  const pessoas = mapa.pessoas.filter((p) => doSetor.has(p.postoId));
  return {
    postos,
    pessoas,
    vagasPrevistas: postos.reduce((s, p) => s + (p.hoje ? p.vagasPrevistas : 0), 0),
    presentes: pessoas.filter((p) => NO_LUGAR.has(p.marca)).length,
    bens: bens.filter((b) => b.localId !== null && lugarIds.has(b.localId) && b.situacao !== "baixado"),
  };
}

// ---------- Câmera (zoom até o setor) ----------
export type Vista = [number, number, number, number];

/** Vista que enquadra a caixa com folga, sem sair da vista do andar e mantendo a proporção do andar. */
export function enquadrar(caixa: [number, number, number, number], andar: Vista, folga = 0.25): Vista {
  const [ax, ay, aw, ah] = andar;
  const razao = aw / ah;
  let w = (caixa[2] - caixa[0]) * (1 + folga * 2);
  let h = (caixa[3] - caixa[1]) * (1 + folga * 2);
  if (w / h > razao) h = w / razao;
  else w = h * razao;
  w = Math.min(Math.max(w, aw / 6), aw);
  h = w / razao;
  const cx = (caixa[0] + caixa[2]) / 2,
    cy = (caixa[1] + caixa[3]) / 2;
  const x = Math.min(Math.max(cx - w / 2, ax), ax + aw - w);
  const y = Math.min(Math.max(cy - h / 2, ay), ay + ah - h);
  return [x, y, w, h];
}

export const caixaDoPoligono = (p: [number, number][]): [number, number, number, number] => [
  Math.min(...p.map((q) => q[0])),
  Math.min(...p.map((q) => q[1])),
  Math.max(...p.map((q) => q[0])),
  Math.max(...p.map((q) => q[1])),
];

/** Centro visual do setor para o rótulo: o centro da caixa, ou o meio do maior retângulo do polígono quando o centro cai fora. */
export function pontoDoRotulo(p: [number, number][]): [number, number] {
  const c = caixaDoPoligono(p);
  const centro: [number, number] = [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2];
  if (dentroDoPoligono(centro, p)) return centro;
  // varre uma grade e fica com o ponto mais longe da borda
  let melhor = centro,
    dist = -1;
  for (let i = 1; i < 12; i++)
    for (let j = 1; j < 12; j++) {
      const q: [number, number] = [c[0] + ((c[2] - c[0]) * i) / 12, c[1] + ((c[3] - c[1]) * j) / 12];
      if (!dentroDoPoligono(q, p)) continue;
      const d = distanciaDaBorda(q, p);
      if (d > dist) {
        dist = d;
        melhor = q;
      }
    }
  return melhor;
}

export function dentroDoPoligono([x, y]: [number, number], p: [number, number][]): boolean {
  let dentro = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]!,
      [xj, yj] = p[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

function distanciaDaBorda([x, y]: [number, number], p: [number, number][]): number {
  let m = Infinity;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [x1, y1] = p[j]!,
      [x2, y2] = p[i]!;
    const dx = x2 - x1,
      dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)));
  }
  return m;
}
