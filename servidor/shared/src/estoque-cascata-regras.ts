// Estoque em cascata — regras PURAS (sem zod, sem banco, sem tela), escritas uma vez. O servidor e as telas React importam daqui; o
// site antigo (Produção) usa a cópia gerada dist/producao/estoque-cascata-regras.js (servidor/scripts/gerar-regras-cascata.mjs).
// Bloco D do plano docs/ficha-produto/estrutura-e-processos.md; PDF "Ficha do Produto - Estrutura e Processos", seção 6.2 (09/12/2026):
// - cada nível tem ordem, nome (congelado, resfriado…), mínimo e máximo, o bem do Patrimônio onde fica, o setor e o tempo de alimentação
//   (as horas para passar do nível anterior para este: o descongelamento);
// - nível abaixo do mínimo pede transferência do nível anterior; o primeiro nível abaixo do mínimo pede a ordem de produção;
// - a transferência dispara antes de faltar, pelo tempo de alimentação e pelo consumo por hora. O consumo por hora é a RN14 (P-75), ainda
//   sem regra: até ela, o consumo é zero e a transferência sai quando o nível fica abaixo do mínimo (contando o que já está chegando);
// - avisa quando o máximo do nível não cabe na capacidade do bem.
// O último nível é o estoque de sempre do produto: o mínimo e o máximo dele são os do cadastro (estoqueMin/estoqueMax, fonte única da
// P-71 b) e o saldo é o total do produto menos os níveis de cima.

export type UnidadeNivel = "un" | "kg";

export type NivelCascata = {
  id: string;
  ordem: number;
  nome: string;
  minimo: number | null;
  maximo: number | null;
  bemId: string | null;
  setorId: string | null;
  tempoAlimentacaoH: number | null;
};

/** O que o banco soma por nível: os movimentos (soma) e as entradas de transferência ainda em alimentação (chegando). */
export type SaldoBrutoNivel = { nivelId: string; soma: number; chegando: { quantidade: number; disponivelEm: string }[] };

export type SaldoNivel = {
  nivelId: string;
  /** Tudo o que está no nível, inclusive o que ainda está chegando (descongelando). */
  saldo: number;
  /** Entrou por transferência e ainda não terminou o tempo de alimentação. */
  chegando: number;
  /** Pode ser usado ou transferido agora: saldo − chegando. */
  disponivel: number;
  /** Quando termina a alimentação do que está chegando (o último), ou null. */
  prontoEm: string | null;
};

export type TransferenciaSugerida = {
  deNivelId: string;
  paraNivelId: string;
  /** Quanto transferir (até o máximo do nível, ou o mínimo sem máximo), limitado ao disponível no nível anterior. */
  quantidade: number;
  /** O que falta para o alvo e o nível anterior não tem (pede produção ou transferência lá em cima). */
  falta: number;
  /** Horas até ficar pronto no nível (o tempo de alimentação). */
  horas: number | null;
};

export type AcoesDaCascata = {
  transferencias: TransferenciaSugerida[];
  /** O primeiro nível abaixo do mínimo: a ordem de produção (quantidade sem arredondar; quem cria a ordem arredonda ao pedido). */
  producao: { nivelId: string; quantidade: number } | null;
};

const arred = (n: number) => Math.round(n * 1000) / 1000;
const num = (v: unknown): number | null => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const temNumero = (v: number | null): v is number => v != null && Number.isFinite(v);

/** Níveis em ordem, com o último lendo o mínimo e o máximo do produto. Sem níveis (ou um só), não há cascata: devolve []. */
export function niveisDoProduto(niveis: readonly NivelCascata[], produto: { estoqueMin?: unknown; estoqueMax?: unknown }): NivelCascata[] {
  const ordenados = [...niveis].sort((a, b) => a.ordem - b.ordem);
  if (ordenados.length < 2) return [];
  const ultimo = ordenados[ordenados.length - 1]!;
  ordenados[ordenados.length - 1] = { ...ultimo, minimo: num(produto.estoqueMin), maximo: num(produto.estoqueMax) };
  return ordenados;
}

export const MAX_NIVEIS = 9;

export type NivelParaConferir = { id?: string | null; nome?: unknown; minimo?: unknown; maximo?: unknown; tempoAlimentacaoH?: unknown };
export type ErroDoNivel = { indice: number | null; campo: "nome" | "minimo" | "maximo" | "tempoAlimentacaoH" | "niveis"; mensagem: string };

const chaveNome = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/**
 * Confere a lista de níveis na ordem (o último é o estoque do produto: o mínimo e o máximo dele não vêm aqui). Lista vazia = sem cascata.
 * Mensagens para a pessoa, na ordem dos níveis.
 */
export function conferirNiveis(niveis: readonly NivelParaConferir[]): ErroDoNivel[] {
  const erros: ErroDoNivel[] = [];
  if (!niveis.length) return erros;
  if (niveis.length < 2) erros.push({ indice: null, campo: "niveis", mensagem: "A cascata tem 2 níveis ou mais. Um nível só é o estoque de sempre, com o mínimo e o máximo do produto." });
  if (niveis.length > MAX_NIVEIS) erros.push({ indice: null, campo: "niveis", mensagem: `A cascata vai até ${MAX_NIVEIS} níveis.` });
  const vistos = new Set<string>();
  niveis.forEach((n, i) => {
    const rotulo = `Nível ${i + 1}`;
    const nome = typeof n.nome === "string" ? n.nome.trim() : "";
    if (!nome) erros.push({ indice: i, campo: "nome", mensagem: `${rotulo}: dê um nome (ex.: congelado, resfriado).` });
    else if (nome.length > 40) erros.push({ indice: i, campo: "nome", mensagem: `${rotulo}: nome com até 40 letras.` });
    else if (vistos.has(chaveNome(nome))) erros.push({ indice: i, campo: "nome", mensagem: `${rotulo}: o nome ${nome} já está em outro nível.` });
    else vistos.add(chaveNome(nome));
    const ultimo = i === niveis.length - 1;
    if (!ultimo) {
      const min = num(n.minimo);
      const max = num(n.maximo);
      if (n.minimo != null && n.minimo !== "" && (min == null || min < 0)) erros.push({ indice: i, campo: "minimo", mensagem: `${rotulo}: o mínimo é um número de 0 para cima.` });
      if (n.maximo != null && n.maximo !== "" && (max == null || !(max > 0))) erros.push({ indice: i, campo: "maximo", mensagem: `${rotulo}: o máximo é maior que zero.` });
      if (min != null && max != null && max < min) erros.push({ indice: i, campo: "maximo", mensagem: `${rotulo}: o máximo não pode ser menor que o mínimo.` });
    }
    const tempo = num(n.tempoAlimentacaoH);
    if (i === 0 && n.tempoAlimentacaoH != null && n.tempoAlimentacaoH !== "") {
      erros.push({ indice: i, campo: "tempoAlimentacaoH", mensagem: `${rotulo}: o primeiro nível é alimentado pela produção (sem tempo de alimentação).` });
    } else if (n.tempoAlimentacaoH != null && n.tempoAlimentacaoH !== "" && (tempo == null || !(tempo > 0) || tempo > 720)) {
      erros.push({ indice: i, campo: "tempoAlimentacaoH", mensagem: `${rotulo}: o tempo de alimentação é em horas, de mais de 0 até 720.` });
    }
  });
  return erros;
}

/**
 * Saldo de cada nível. Os de cima são a soma dos movimentos deles; o último é o total do produto (o saldo do Compras) menos os de cima.
 * "Chegando" = entrada de transferência cujo tempo de alimentação ainda não acabou.
 */
export function saldosDosNiveis(niveis: readonly NivelCascata[], brutos: readonly SaldoBrutoNivel[], saldoTotal: number, agora: Date): SaldoNivel[] {
  const ordenados = [...niveis].sort((a, b) => a.ordem - b.ordem);
  const porNivel = new Map(brutos.map((b) => [b.nivelId, b]));
  const agoraMs = agora.getTime();
  const chegandoDe = (id: string) => {
    const futuros = (porNivel.get(id)?.chegando ?? []).filter((c) => Date.parse(c.disponivelEm) > agoraMs);
    const ultimo = futuros.map((c) => c.disponivelEm).sort().pop() ?? null;
    return { chegando: arred(futuros.reduce((s, c) => s + c.quantidade, 0)), prontoEm: ultimo };
  };
  let deCima = 0;
  return ordenados.map((n, i) => {
    const { chegando, prontoEm } = chegandoDe(n.id);
    const ultimo = i === ordenados.length - 1;
    const saldo = ultimo ? arred(saldoTotal - deCima) : arred(porNivel.get(n.id)?.soma ?? 0);
    if (!ultimo) deCima += saldo;
    return { nivelId: n.id, saldo, chegando, disponivel: arred(saldo - chegando), prontoEm };
  });
}

/**
 * O que a cascata pede agora, de baixo para cima:
 * - nível 2 em diante: o saldo projetado (saldo, já contando o que está chegando, menos o consumo por hora × o tempo de alimentação)
 *   abaixo do mínimo → transferência do nível anterior, até o máximo (sem máximo, até o mínimo), no máximo o disponível lá;
 * - nível 1 abaixo do mínimo (contando o que já está em produção) → ordem de produção, até o máximo (sem máximo, até o mínimo).
 * consumoHora: RN14 (P-75), ainda sem regra; ausente = 0 (só o mínimo dispara). Nível sem mínimo não pede nada.
 */
export function acoesDaCascata(
  niveis: readonly NivelCascata[],
  saldos: readonly SaldoNivel[],
  opcoes: { emProducao?: number; consumoHora?: (nivelId: string) => number | null } = {}
): AcoesDaCascata {
  const ordenados = [...niveis].sort((a, b) => a.ordem - b.ordem);
  const saldoDe = new Map(saldos.map((s) => [s.nivelId, s]));
  const transferencias: TransferenciaSugerida[] = [];
  for (let i = ordenados.length - 1; i >= 1; i--) {
    const n = ordenados[i]!;
    const anterior = ordenados[i - 1]!;
    if (!temNumero(n.minimo)) continue;
    const s = saldoDe.get(n.id);
    const consumo = Math.max(0, opcoes.consumoHora?.(n.id) ?? 0);
    const projetado = arred((s?.saldo ?? 0) - consumo * (n.tempoAlimentacaoH ?? 0));
    if (projetado >= n.minimo) continue;
    const alvo = temNumero(n.maximo) && n.maximo > 0 ? n.maximo : n.minimo;
    const precisa = arred(alvo - projetado);
    if (!(precisa > 0)) continue;
    const temLa = Math.max(0, saldoDe.get(anterior.id)?.disponivel ?? 0);
    const quantidade = arred(Math.min(precisa, temLa));
    transferencias.push({ deNivelId: anterior.id, paraNivelId: n.id, quantidade, falta: arred(precisa - quantidade), horas: n.tempoAlimentacaoH });
  }
  let producao: AcoesDaCascata["producao"] = null;
  const primeiro = ordenados[0];
  if (primeiro && temNumero(primeiro.minimo)) {
    const tem = arred((saldoDe.get(primeiro.id)?.saldo ?? 0) + (opcoes.emProducao ?? 0));
    if (tem < primeiro.minimo) {
      const alvo = temNumero(primeiro.maximo) && primeiro.maximo > 0 ? primeiro.maximo : primeiro.minimo;
      const quantidade = arred(alvo - tem);
      if (quantidade > 0) producao = { nivelId: primeiro.id, quantidade };
    }
  }
  return { transferencias, producao };
}

/** Quando a transferência feita agora fica pronta no nível de destino (o fim do tempo de alimentação). */
export function prontoEmDaTransferencia(agora: Date, tempoAlimentacaoH: number | null): string | null {
  if (!temNumero(tempoAlimentacaoH) || !(tempoAlimentacaoH > 0)) return null;
  return new Date(agora.getTime() + tempoAlimentacaoH * 3_600_000).toISOString();
}

/* ---------- D4: o máximo cabe no bem? ---------- */
export type CicloParaCapacidade = { unidade?: unknown; maximo?: unknown; utensilioId?: unknown };
export type BemParaCapacidade = { nome?: unknown; ciclos?: readonly CicloParaCapacidade[] | null };

const escrever = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/**
 * Quanto do produto cabe no bem, na unidade do produto, pelo maior ciclo que dá para converter:
 * kg e g → kg; unidade → un; utensílio → quanto do produto cabe nele (porUtensilio). un ↔ kg pelo peso da unidade, quando há.
 * Litro não converte (falta a densidade). null = não deu para saber (motivo diz por quê).
 */
export function capacidadeNoBem(
  bem: BemParaCapacidade,
  unidade: UnidadeNivel,
  conversao: { porUtensilio?: (utensilioId: string) => number | null; pesoUnidadeKg?: number | null } = {}
): { capacidade: number | null; motivo: string } {
  const ciclos = (bem.ciclos ?? []).filter((c) => num(c.maximo) != null && (num(c.maximo) as number) > 0);
  if (!ciclos.length) return { capacidade: null, motivo: "sem capacidade cadastrada no Patrimônio" };
  const peso = temNumero(conversao.pesoUnidadeKg ?? null) && (conversao.pesoUnidadeKg as number) > 0 ? (conversao.pesoUnidadeKg as number) : null;
  const naUnidade = (valor: number, em: "kg" | "un"): number | null => {
    if (em === unidade) return valor;
    if (!peso) return null;
    return em === "kg" ? valor / peso : valor * peso;
  };
  const motivos: string[] = [];
  const capacidades: number[] = [];
  for (const c of ciclos) {
    const max = num(c.maximo) as number;
    const u = String(c.unidade ?? "");
    let v: number | null = null;
    if (u === "KG") v = naUnidade(max, "kg");
    else if (u === "G") v = naUnidade(max / 1000, "kg");
    else if (u === "UN") v = naUnidade(max, "un");
    else if (u === "UTS") {
      const por = typeof c.utensilioId === "string" && c.utensilioId ? conversao.porUtensilio?.(c.utensilioId) ?? null : null;
      v = temNumero(por) && por > 0 ? max * por : null;
      if (v == null) motivos.push("não diz quanto deste produto cabe no utensílio do bem");
    } else if (u === "LT") motivos.push("a capacidade está em litro");
    if (v == null && u !== "UTS" && u !== "LT") motivos.push(`a capacidade está em ${u.toLowerCase() || "outra unidade"} e falta o peso da unidade do produto`);
    if (v != null) capacidades.push(arred(v));
  }
  if (capacidades.length) return { capacidade: Math.max(...capacidades), motivo: "" };
  return { capacidade: null, motivo: motivos[0] ?? "a capacidade não converte para a unidade do produto" };
}

/** D4: aviso (não trava) quando o máximo do nível passa da capacidade do bem. '' = cabe ou não há o que conferir. */
export function avisoDeCapacidade(
  nivel: { nome: string; maximo: number | null },
  bem: BemParaCapacidade | null,
  unidade: UnidadeNivel,
  conversao: { porUtensilio?: (utensilioId: string) => number | null; pesoUnidadeKg?: number | null } = {}
): string {
  if (!bem || !temNumero(nivel.maximo) || !(nivel.maximo > 0)) return "";
  const nomeBem = String(bem.nome ?? "o bem");
  const { capacidade, motivo } = capacidadeNoBem(bem, unidade, conversao);
  if (capacidade == null) return `Não deu para conferir se o máximo do ${nivel.nome} cabe em ${nomeBem}: ${motivo}.`;
  if (nivel.maximo > capacidade + 1e-9) {
    return `O máximo do ${nivel.nome} (${escrever(nivel.maximo)} ${unidade}) não cabe em ${nomeBem}, que comporta ${escrever(capacidade)} ${unidade}.`;
  }
  return "";
}
