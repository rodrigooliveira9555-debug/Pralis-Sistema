import { z } from "zod";

// Patrimônio no servidor (passo 2 do plano da Ficha do Produto; docs/ficha-produto/PLANO_PASSOS_1_A_3.md).
// Mesmo padrão de Produtos: em coluna o que busca, filtra ou garante unicidade; o resto do bem vai em `dados`,
// no formato que a tela já usa. Os vínculos com processos e utensílios ficam em tabela (a chave estrangeira
// impede apagar o que está em uso, RI03) e NÃO se repetem dentro de `dados`.
//
// Quem pode (sem regra nova): como no documento de antes, qualquer conta ativa vê e grava; a conta de posto
// do caixa só vê; a transferência dos bens do aparelho é do administrador (como em Produtos).

export const SITUACOES_BEM = ["ativo", "inativo", "manutencao", "estoque", "emprestado", "baixado"] as const;
export type SituacaoBem = (typeof SITUACOES_BEM)[number];

const texto = (max: number) => z.string().trim().max(max);
const id = texto(80).min(1);
const LIMITE_DADOS = 400_000; // a foto das peças vai em data URL de 320 px (até umas dezenas de KB cada)

const dadosSchema = z
  .record(z.string(), z.unknown())
  .refine((d) => JSON.stringify(d).length <= LIMITE_DADOS, "Cadastro do bem grande demais (as fotos das peças podem estar grandes demais)");

const camposBem = {
  numero: texto(40).nullable(),
  nome: texto(200).min(1, "Informe o nome do bem"),
  categoria: texto(40).nullable(),
  situacao: z.enum(SITUACOES_BEM),
  localId: texto(80).nullable(),
  // PT.01: quais processos o equipamento faz (catálogo de processos da empresa: 19 na carga inicial, mais os que ela acrescentar).
  processoIds: z.array(id).max(60).default([]),
  // UT.03 / PT.04: utensílios que entram no equipamento.
  utensilioIds: z.array(id).max(100).default([]),
  dados: dadosSchema.default({})
};
export const bemCriacaoSchema = z.object({ id: id.regex(/^bem-[\w-]+$/, "Id do bem inválido"), ...camposBem });
export const bemEdicaoSchema = z.object({ ...camposBem, versao: z.number().int().positive() });
// Vai na query (?versao=N) do DELETE.
export const bemExclusaoSchema = z.object({ versao: z.coerce.number().int().positive() });
/** Baixa patrimonial (motivo da lista MOTIVOS_BAIXA, data ISO não futura; as regras em patrimonio-dominio.ts › aplicarBaixa). */
export const bemBaixaSchema = z.object({ motivo: z.string().trim().max(40), data: z.string().trim().max(10), observacao: z.string().max(500).optional(), versao: z.number().int().positive() });
export type BemBaixa = z.infer<typeof bemBaixaSchema>;
/** UT.03: em quais equipamentos o utensílio entra. */
export const equipamentosDoUtensilioSchema = z.object({ equipamentoIds: z.array(z.string().trim().min(1).max(80)).max(100) });
export type BemCriacao = z.infer<typeof bemCriacaoSchema>;
export type BemEdicao = z.infer<typeof bemEdicaoSchema>;

export type BemResposta = {
  id: string;
  numero: string | null;
  nome: string;
  categoria: string | null;
  situacao: SituacaoBem;
  localId: string | null;
  processoIds: string[];
  utensilioIds: string[];
  dados: Record<string, unknown>;
  versao: number;
  atualizadoEm: string;
  /** RI05: o que falta ao equipamento de produção para a Ficha poder escolhê-lo (vazio = completo ou não é equipamento). */
  faltas: string[];
  /**
   * A6 (só na resposta de editar): o ciclo ou a capacidade mudou e estas fichas usam o bem (direto: equipamento principal ou utensílio da
   * Ficha do Produto, ou equipamento de uma etapa da Ficha Técnica). A tela avisa para conferir. Ausente = a capacidade não mudou.
   */
  fichasAfetadas?: FichaQueUsaBem[];
};
/** Ficha que usa o bem. tipo "produto" = Ficha do Produto (Etapa 1); "tecnica" = Ficha Técnica (site antigo, documento da Produção). */
export type FichaQueUsaBem = { tipo: "produto" | "tecnica"; id: string; nome: string };

/**
 * A3 (Ficha do Produto — Estrutura e Processos, 10/12/2026): os utensílios do equipamento, para a etapa da Ficha Técnica nova listar só os
 * do equipamento escolhido. São os ligados ao equipamento (PT.04) e os que os ciclos dele contam (ex.: forno de 8 assadeiras 60x70), com
 * a situação (o inativo continua aparecendo para a ficha que já o usa) e os ciclos do equipamento naquele utensílio (a capacidade).
 */
export type UtensilioDoEquipamento = {
  id: string;
  nome: string;
  situacao: SituacaoBem;
  /** Ciclos do equipamento contados neste utensílio, no formato do Patrimônio (patrimonio-dominio.ts › Ciclo). */
  ciclos: { tipo: string; minimo: number | null; maximo: number | null; tempoMin: number | null; tempoPor: string }[];
};
export type UtensiliosDoEquipamento = {
  equipamento: { id: string; nome: string; situacao: SituacaoBem; processoIds: string[] };
  utensilios: UtensilioDoEquipamento[];
};

// Transferência dos bens que estavam no aparelho (documento cicluz-patrimonio-v1) para a tabela, uma vez por
// empresa, em lotes. Mesmo id; NUNCA sobrescreve o que já está no servidor. Os vínculos com utensílios só são
// montados na conclusão, quando todos os bens já chegaram (o utensílio pode estar num lote depois do equipamento).
export const transferenciaPatrimonioSchema = z.object({
  bens: z.array(z.object({ ...camposBem, id })).max(200, "Mande no máximo 200 bens por lote"),
  concluir: z.boolean().default(false),
  // Primeiro lote: apaga o que ficou de uma tentativa que não concluiu (nunca o que já foi concluído).
  recomecar: z.boolean().default(false)
});
export type TransferenciaPatrimonio = z.infer<typeof transferenciaPatrimonioSchema>;

/* ---------- Catálogo de processos (pré-pesar, misturar, assar, embalar...) ---------- */
// Uma lista só desde 10/12/2026 (Ficha do Produto — Estrutura e Processos, A1): a da empresa, com a carga inicial dos 19 do PDF
// (patrimonio-dominio.ts › PROCESSOS_INICIAIS). A Ficha Técnica antiga lê daqui (as 9 etapas fixas saíram; PROCESSOS_ANTIGOS faz o par).
export const tipoProcessoSchema = z.object({
  nome: texto(60)
    .min(1, "Informe o nome do processo")
    .transform((v) => v.replace(/\s+/g, " ")),
  ativo: z.boolean().default(true)
});
export type TipoProcessoEntrada = z.infer<typeof tipoProcessoSchema>;
/**
 * usos = equipamentos que fazem o processo; fichas = produtos cuja Ficha do Produto diz que fica pronto por ele (RI03);
 * fichasTecnicas = fichas técnicas (site antigo) com alguma etapa nele: só na lista /tipos-processo, que lê o documento da Produção.
 */
export type TipoProcesso = { id: string; nome: string; ativo: boolean; usos: number; fichas: number; fichasTecnicas?: number };

export type ResumoPatrimonio = { bens: BemResposta[]; tiposProcesso: TipoProcesso[] };

// A tela passa a ler e gravar os bens pela API quando o documento cicluz-patrimonio-v1 tem esta marca (data da
// conclusão da transferência). Vai para todos os aparelhos pela sincronização; antes dela, tudo segue como era.
export const MARCA_BENS_NO_SERVIDOR = "bensNoServidor";

/**
 * P-92 (chamada com o Rodrigo, 11/12/2026): "este equipamento entra na matriz de seleção da ficha técnica (Como se pede)?". Só o
 * equipamento chave (o que determina o mínimo e o máximo por ciclo) aparece em "Qual é o equipamento principal?". Fica em `dados`
 * (sem coluna nova). Sem a resposta (bem de antes), vale Sim: nada que já funciona some do Como se pede.
 */
export const CHAVE_DA_FICHA = "chaveFicha";
export const ehEquipamentoChave = (dados: Record<string, unknown> | null | undefined): boolean => dados?.[CHAVE_DA_FICHA] !== false;

/* ---------- RI05: equipamento de produção pendente ---------- */
// Equipamento de produção que ainda não tem o que a Ficha precisa fica PENDENTE e não aparece na escolha do equipamento da Ficha.
// Não bloqueia salvar.
const CATEGORIAS_UTENSILIO = ["UTS", "utensilio"];
/** Móveis (a categoria MOB do grupo de investimento e a antiga "mobiliario"): podem não consumir energia nenhuma. */
const CATEGORIAS_MOVEL = ["MOB", "mobiliario"];
/**
 * P-76 (resposta 10 do Rodrigo): é equipamento de produção o bem marcado "É utilizado na produção?" no Patrimônio, ou com o local num
 * setor da área de produção. Deixou de valer a categoria MAC. Utensílio nunca é equipamento.
 * Bem de antes da pergunta (sem a resposta) com ciclo ou capacidade conta como "Sim": é o que a tela do Patrimônio já mostra marcado.
 */
export function ehEquipamentoDeProducao(b: { categoria?: string | null; usadoNaProducao?: unknown; localNaProducao?: unknown; ciclos?: unknown; capacidade?: unknown }): boolean {
  if (b.categoria && CATEGORIAS_UTENSILIO.includes(b.categoria)) return false;
  if (b.usadoNaProducao === true || b.localNaProducao === true) return true;
  return b.usadoNaProducao == null && ((Array.isArray(b.ciclos) && b.ciclos.length > 0) || Boolean(b.capacidade));
}
/**
 * P-76 (resposta 10): os locais da produção. É da produção o local cujo nome, ou o de algum acima dele na árvore, começa por "PROD"
 * (ex.: a área "PRODUÇÃO", o setor "PROD. - PANIFICAÇÃO"), sem contar acento nem maiúscula.
 */
export function locaisDaProducaoNaArvore(linhas: readonly { id: string; paiId: string | null; nome: string }[]): Set<string> {
  const porId = new Map(linhas.map((l) => [l.id, l]));
  const ehProducao = (nome: string) => /^PROD/.test(nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase());
  const resultado = new Set<string>();
  for (const l of linhas) {
    let atual: (typeof linhas)[number] | undefined = l;
    // O limite de passos protege de uma árvore com laço.
    for (let passos = 0; atual && passos < 20; passos++) {
      if (ehProducao(atual.nome)) {
        resultado.add(l.id);
        break;
      }
      atual = atual.paiId ? porId.get(atual.paiId) : undefined;
    }
  }
  return resultado;
}
/** P-76: só o ciclo contado em utensílios (ex.: 8 assadeiras) exige utensílio; o ciclo em peso ou volume (masseira 40 kg) dispensa. */
function precisaUtensilio(b: { ciclos?: unknown }) {
  const ciclos = Array.isArray(b.ciclos) ? (b.ciclos as { tipo?: unknown; unidade?: unknown }[]) : [];
  return ciclos.some((c) => c.tipo === "discreto" && c.unidade === "UTS");
}

type BemParaConferir = {
  categoria?: string | null;
  usadoNaProducao?: unknown;
  localNaProducao?: unknown;
  processoIds?: readonly string[];
  energia?: unknown;
  potenciaW?: unknown;
  consumoGas?: unknown;
  ciclos?: unknown;
  capacidade?: unknown;
  /** Utensílios ativos ligados ao equipamento (PT.04). Sem a lista, não confere. */
  utensilioIds?: readonly string[];
};

const numeroPositivo = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
function ciclosValidos(b: BemParaConferir) {
  const ciclos = Array.isArray(b.ciclos) ? (b.ciclos as { tipo?: unknown; maximo?: unknown }[]) : [];
  // Bem antigo, de antes dos ciclos: a capacidade { valor, unidade } vale como um ciclo por batida.
  const capacidade = b.capacidade && typeof b.capacidade === "object" ? Number((b.capacidade as { valor?: unknown }).valor) : NaN;
  return ciclos.some((c) => (c.tipo === "discreto" || c.tipo === "continuo") && numeroPositivo(c.maximo)) || numeroPositivo(capacidade);
}

/** O que falta ao equipamento de produção para ser escolhido na Ficha (PT.01 a PT.05); vazio = completo ou não é equipamento. */
export function faltasDoEquipamento(b: BemParaConferir): string[] {
  if (!ehEquipamentoDeProducao(b)) return [];
  const faltas: string[] = [];
  if (!b.processoIds || b.processoIds.length === 0) faltas.push("processos que ele faz");
  // PT.02: potência obrigatória (documento da Ficha). Elétrico: em watts; a gás: o consumo de gás (kg/h ou m³/h), que é como a tela do
  // Patrimônio registra a potência dele. Sem dizer a energia, falta a potência. Móvel que "Não consome" energia (armário de assadeiras,
  // mesa de panificação) dispensa a potência (Zé, 11/12/2026, P-86); máquina continua precisando dizer a energia.
  const consumoGas = b.consumoGas && typeof b.consumoGas === "object" ? Number((b.consumoGas as { valor?: unknown }).valor) : NaN;
  const movelSemEnergia = b.energia === "nenhuma" && Boolean(b.categoria && CATEGORIAS_MOVEL.includes(b.categoria));
  const temPotencia = movelSemEnergia || (b.energia === "eletrica" ? numeroPositivo(b.potenciaW) : b.energia === "gas" ? numeroPositivo(consumoGas) : false);
  if (!temPotencia) faltas.push(b.energia === "gas" ? "potência (consumo de gás)" : "potência");
  if (!ciclosValidos(b)) faltas.push("ciclo (por batida/fornada ou contínuo, com a capacidade)");
  // PT.04: o ciclo contado em utensílios exige ao menos um utensílio; contínuo e ciclo em peso ou volume dispensam (P-76).
  else if (b.utensilioIds && b.utensilioIds.length === 0 && precisaUtensilio(b)) faltas.push("utensílios que entram nele");
  return faltas;
}
export const equipamentoPendente = (b: BemParaConferir) => faltasDoEquipamento(b).length > 0;
