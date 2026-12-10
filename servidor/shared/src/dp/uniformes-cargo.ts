import { held, WITHDRAWN, type Movimento, type Peca } from "./uniformes-saldo.ts";

// Uniformes × cargo (DP bloco 07b, 07/12/2026). Fonte única: o servidor confere a trava com estas funções e o site usa a cópia gerada
// dist/dp/uniformes-cargo-regras.js (window.CicluzUniformCargo), que também dá o catálogo base de peças a dist/uniforms-data.js.
// Pedido (ESP §4.3; conversa de 03/12 §46): o bonequinho mostra "Boné 1 de 3 — pendente entregar 2", o % entregue e a última entrega,
// e a entrega normal não passa do máximo do vínculo cargo × peça; acima disso, só com exceção autorizada.
// Decisões (Marco, 07/12/2026, pelo recomendado): a trava vale só na ENTREGA (venda é compra do colaborador); conta o que está com
// ele (entregue + vendido − devolvido), juntando os tamanhos da mesma peça (CAMISA P/M/G); cargo sem vínculo configurado não trava;
// peça fora do vínculo de um cargo configurado tem máximo 0. Quem autoriza a exceção é o administrador (no serviço).

// Catálogo base (56 peças, uni-01..uni-56 na ordem desta lista; nunca renumerar). Vale até o primeiro salvamento do cadastro DES -
// Tipos de Uniforme (cicluz-uniformes-tipos-v1); antes ficava só em dist/uniforms-data.js, e o servidor não sabia o nome das peças.
export const CATALOGO_BASE: readonly string[] = [
  "LOJA/ATENDIMENTO - BONÉ UC", "LOJA/ATENDIMENTO - TOUCA UC",
  "LOJA/ATENDIMENTO - CAMISA PP", "LOJA/ATENDIMENTO - CAMISA P", "LOJA/ATENDIMENTO - CAMISA M", "LOJA/ATENDIMENTO - CAMISA G", "LOJA/ATENDIMENTO - CAMISA GG",
  "LOJA/ATENDIMENTO - CALÇA TACTEL PP", "LOJA/ATENDIMENTO - CALÇA TACTEL P", "LOJA/ATENDIMENTO - CALÇA TACTEL M", "LOJA/ATENDIMENTO - CALÇA TACTEL G", "LOJA/ATENDIMENTO - CALÇA TACTEL GG",
  "LOJA/ATENDIMENTO - AVENTAL",
  "MISTA/GERÊNCIA - CAMISA PP", "MISTA/GERÊNCIA - CAMISA P", "MISTA/GERÊNCIA - CAMISA M", "MISTA/GERÊNCIA - CAMISA G", "MISTA/GERÊNCIA - CAMISA GG",
  "MISTA/SUPERVISÃO - CAMISA PP", "MISTA/SUPERVISÃO - CAMISA P", "MISTA/SUPERVISÃO - CAMISA M", "MISTA/SUPERVISÃO - CAMISA G", "MISTA/SUPERVISÃO - CAMISA GG",
  "MISTA/ADM - CALÇA SOCIAL PP", "MISTA/ADM - CALÇA SOCIAL P", "MISTA/ADM - CALÇA SOCIAL M", "MISTA/ADM - CALÇA SOCIAL G", "MISTA/ADM - CALÇA SOCIAL GG",
  "PRODUÇÃO/SEG + QUI - CAMISA PP", "PRODUÇÃO/TER + SEX - CAMISA PP", "PRODUÇÃO/QUA + SÁB - CAMISA PP",
  "PRODUÇÃO/SEG + QUI - CAMISA P", "PRODUÇÃO/TER + SEX - CAMISA P", "PRODUÇÃO/QUA + SÁB - CAMISA P",
  "PRODUÇÃO/SEG + QUI - CAMISA M", "PRODUÇÃO/TER + SEX - CAMISA M", "PRODUÇÃO/QUA + SÁB - CAMISA M",
  "PRODUÇÃO/SEG + QUI - CAMISA G", "PRODUÇÃO/TER + SEX - CAMISA G", "PRODUÇÃO/QUA + SÁB - CAMISA G",
  "PRODUÇÃO/SEG + QUI - CAMISA GG", "PRODUÇÃO/TER + SEX - CAMISA GG", "PRODUÇÃO/QUA + SÁB - CAMISA GG",
  "PRODUÇÃO - CALÇA XADREZ PP", "PRODUÇÃO - CALÇA XADREZ P", "PRODUÇÃO - CALÇA XADREZ M", "PRODUÇÃO - CALÇA XADREZ G", "PRODUÇÃO - CALÇA XADREZ GG",
  "GERAL - CALÇADO 35", "GERAL - CALÇADO 36", "GERAL - CALÇADO 37", "GERAL - CALÇADO 38", "GERAL - CALÇADO 39", "GERAL - CALÇADO 40", "GERAL - CALÇADO 41", "GERAL - CALÇADO 42"
];
export const idDoCatalogo = (indice: number) => "uni-" + String(indice + 1).padStart(2, "0");
export const pecasDoCatalogoBase = (): Peca[] => CATALOGO_BASE.map((name, i) => ({ id: idDoCatalogo(i), name }));

// Tamanho no fim do nome: letras (PP..GG, UC) ou numeração de calçado (33 a 46). A peça "sem tamanho" junta as variações.
const TAMANHO = /\s+(PP|P|M|G|GG|XG|XGG|EG|EGG|UC|3[3-9]|4[0-6])$/i;
export const semTamanho = (nome: string) => String(nome || "").replace(TAMANHO, "").trim();
export const tamanhoDe = (nome: string) => (String(nome || "").match(TAMANHO)?.[1] ?? "").toUpperCase();
export const dobrar = (v: string) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("pt-BR");

export type ItemVinculo = { uniformId: string; quantity: number };
export type Vinculo = { key: string; jobName: string; items: ItemVinculo[] };
type Referencias = Record<string, { jobName?: string; items: ItemVinculo[] } | undefined>;
// Vínculo do cargo da pessoa: pela chave do cargo ("ref:3" ou o id do cadastrado) e, se não achar, pelo nome (o vínculo de cargo
// cadastrado é guardado com a chave "custom:[nome,cbo]"). null = cargo sem vínculo configurado (nada é inventado; não trava).
export function vinculoDoCargo(referencias: Referencias, chave: string | null, nome: string | null): Vinculo | null {
  const achar = (key: string) => {
    const r = referencias[key];
    return r && r.items.length ? { key, jobName: r.jobName || key, items: r.items } : null;
  };
  if (chave) {
    const direto = achar(chave);
    if (direto) return direto;
  }
  const alvo = nome ? dobrar(nome) : "";
  if (!alvo) return null;
  for (const [key, r] of Object.entries(referencias)) if (r && dobrar(r.jobName || "") === alvo) return achar(key);
  return null;
}

type ReferenciasDasVagas = Record<string, { cargoChave: string; items: ItemVinculo[] } | undefined>;
/**
 * Vínculo da pessoa (ficha da vaga, 0071; P-81 D3): o kit da vaga em que ela está substitui o do cargo, enquanto o posto for do
 * cargo para o qual o kit foi gravado; senão, o do cargo (vinculoDoCargo).
 */
export function vinculoDaPessoa(
  referencias: Referencias,
  vagas: ReferenciasDasVagas,
  postoId: string | null | undefined,
  chave: string | null,
  nome: string | null
): Vinculo | null {
  const vaga = postoId ? vagas[postoId] : undefined;
  if (vaga && vaga.items.length && chave && vaga.cargoChave === chave) {
    return { key: "vaga:" + postoId, jobName: referencias[chave]?.jobName || nome || chave, items: vaga.items };
  }
  return vinculoDoCargo(referencias, chave, nome);
}

const dataBR = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);
const nomeDe = (pecas: Peca[], id: string) => pecas.find((p) => p.id === id)?.name ?? id;
// Grupo de uma peça = nome sem tamanho; sem nome conhecido, o próprio código (nunca junta com outra).
const grupoDe = (pecas: Peca[], id: string) => semTamanho(nomeDe(pecas, id)) || id;
export const grupoDaPeca = grupoDe;
const idsDoGrupo = (pecas: Peca[], grupo: string, extras: string[]) =>
  [...new Set([...pecas.map((p) => p.id), ...extras])].filter((id) => grupoDe(pecas, id) === grupo);

export type UltimaEntrega = { data: string; quantidade: number } | null;
export type LinhaDoCargo = { grupo: string; ids: string[]; previsto: number; comEle: number; pendente: number; ultima: UltimaEntrega };
export type SituacaoDoCargo = { linhas: LinhaDoCargo[]; previsto: number; atendido: number; percentual: number };

const comElePorGrupo = (movements: Movimento[], pessoa: string, ids: string[], skipId?: string | null) =>
  ids.reduce((n, id) => n + Math.max(held(movements, pessoa, id, skipId), 0), 0);

function ultimaEntrega(movements: Movimento[], pessoa: string, ids: string[], skipId?: string | null): UltimaEntrega {
  let achada: UltimaEntrega = null;
  for (const m of movements) {
    if (m.id === skipId || m.status === "CANCELADO" || m.collaboratorId !== pessoa || !WITHDRAWN.has(m.type)) continue;
    const q = m.items.filter((i) => ids.includes(i.uniformId)).reduce((n, i) => n + i.quantity, 0);
    if (q && (!achada || m.date > achada.data)) achada = { data: m.date, quantidade: q };
  }
  return achada;
}

// Previsto × com o colaborador por peça (tamanhos juntos), na ordem do vínculo, e o % entregue do cargo (o que passa do previsto
// numa peça não compensa a falta de outra).
export function situacaoDoCargo(movements: Movimento[], pessoa: string, vinculo: Vinculo | null, pecas: Peca[], skipId?: string | null): SituacaoDoCargo {
  const linhas: LinhaDoCargo[] = [];
  for (const item of vinculo?.items ?? []) {
    const grupo = grupoDe(pecas, item.uniformId);
    const linha = linhas.find((l) => l.grupo === grupo);
    if (linha) {
      linha.previsto += item.quantity;
      if (!linha.ids.includes(item.uniformId)) linha.ids.push(item.uniformId);
      continue;
    }
    const ids = idsDoGrupo(pecas, grupo, [item.uniformId]);
    linhas.push({ grupo, ids, previsto: item.quantity, comEle: comElePorGrupo(movements, pessoa, ids, skipId), pendente: 0, ultima: ultimaEntrega(movements, pessoa, ids, skipId) });
  }
  for (const l of linhas) l.pendente = Math.max(l.previsto - l.comEle, 0);
  const previsto = linhas.reduce((n, l) => n + l.previsto, 0);
  const atendido = linhas.reduce((n, l) => n + Math.min(l.comEle, l.previsto), 0);
  return { linhas, previsto, atendido, percentual: previsto ? Math.round((atendido * 100) / previsto) : 0 };
}

export type Excesso = { grupo: string; maximo: number; comEle: number; pedido: number; message: string };
// Peças de uma ENTREGA que passam do máximo do cargo. Vazio = pode gravar sem exceção. Cancelado, outros tipos e cargo sem vínculo
// não travam. O próprio lançamento (na correção) não conta no que já está com a pessoa. Na correção (anterior = a versão gravada),
// só trava a peça cuja quantidade aumentou: corrigir a data de uma entrega antiga não pede exceção por causa de entregas posteriores.
export function excessos(movimento: Movimento, movements: Movimento[], vinculo: Vinculo | null, pecas: Peca[], anterior?: Movimento | null): Excesso[] {
  if (movimento.type !== "ENTREGUE" || movimento.status === "CANCELADO" || !vinculo?.items.length) return [];
  const situacao = situacaoDoCargo(movements, movimento.collaboratorId, vinculo, pecas, movimento.id);
  const pedidos = new Map<string, number>();
  for (const i of movimento.items) {
    const grupo = grupoDe(pecas, i.uniformId);
    pedidos.set(grupo, (pedidos.get(grupo) ?? 0) + i.quantity);
  }
  const antes = new Map<string, number>();
  if (anterior && anterior.type === "ENTREGUE" && anterior.status !== "CANCELADO")
    for (const i of anterior.items) antes.set(grupoDe(pecas, i.uniformId), (antes.get(grupoDe(pecas, i.uniformId)) ?? 0) + i.quantity);
  const lista: Excesso[] = [];
  for (const [grupo, pedido] of pedidos) {
    if (pedido <= (antes.get(grupo) ?? 0)) continue;
    const linha = situacao.linhas.find((l) => l.grupo === grupo);
    const maximo = linha?.previsto ?? 0;
    const ids = linha?.ids ?? idsDoGrupo(pecas, grupo, movimento.items.map((i) => i.uniformId));
    const comEle = linha ? linha.comEle : comElePorGrupo(movements, movimento.collaboratorId, ids, movimento.id);
    if (comEle + pedido <= maximo) continue;
    const ultima = linha ? linha.ultima : ultimaEntrega(movements, movimento.collaboratorId, ids, movimento.id);
    const message = maximo
      ? `Máximo ${maximo} de ${grupo} para o cargo; já ${comEle === 1 ? "está" : "estão"} com o colaborador ${comEle}${ultima ? ` (última entrega em ${dataBR(ultima.data)})` : ""}.`
      : `${grupo} não está no vínculo do cargo.`;
    lista.push({ grupo, maximo, comEle, pedido, message });
  }
  return lista;
}

// Quem aparece nos Uniformes (Marco, 07/12/2026): o uniforme é entregue no primeiro dia do período de teste, quando a pessoa ainda é
// candidata. Entram o ativo, o inativo (devolução de quem saiu) e quem já tem período de teste registrado no servidor. Período
// cancelado ou reprovado, ou admissão cancelada, continuam na lista para a devolução, marcados como não ativos.
// Candidato sem período de teste (antes do exame APTO) não aparece. null = fora dos Uniformes.
export type PessoaUniformes = { situacao: string; periodo: { cancelado: boolean; decisao: string | null } | null };
export function situacaoNosUniformes(p: PessoaUniformes): { ativo: boolean; texto: string } | null {
  if (p.situacao === "ativo") return { ativo: true, texto: "Ativo" };
  if (p.situacao === "inativo") return { ativo: false, texto: "Inativo" };
  if (!p.periodo) return null;
  if (p.situacao === "cancelado") return { ativo: false, texto: "Admissão cancelada" };
  if (p.situacao !== "candidato") return null;
  if (p.periodo.cancelado || p.periodo.decisao === "reprovado") return { ativo: false, texto: "Período de teste encerrado" };
  return { ativo: true, texto: "Em período de teste" };
}
