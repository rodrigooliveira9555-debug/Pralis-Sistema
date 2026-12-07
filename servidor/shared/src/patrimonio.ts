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
  // PT.01: quais processos o equipamento faz (tipos de processo da empresa).
  processoIds: z.array(id).max(30).default([]),
  // UT.03 / PT.04: utensílios que entram no equipamento.
  utensilioIds: z.array(id).max(100).default([]),
  dados: dadosSchema.default({})
};
export const bemCriacaoSchema = z.object({ id: id.regex(/^bem-[\w-]+$/, "Id do bem inválido"), ...camposBem });
export const bemEdicaoSchema = z.object({ ...camposBem, versao: z.number().int().positive() });
// Vai na query (?versao=N) do DELETE.
export const bemExclusaoSchema = z.object({ versao: z.coerce.number().int().positive() });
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

/* ---------- Tipos de processo ("como fica pronto": assa, frita, cozinha, refoga, modela...) ---------- */
// P-72, resposta 7: lista da empresa, diferente das 9 ETAPAS fixas da ficha técnica.
export const tipoProcessoSchema = z.object({
  nome: texto(60)
    .min(1, "Informe o nome do processo")
    .transform((v) => v.replace(/\s+/g, " ")),
  ativo: z.boolean().default(true)
});
export type TipoProcessoEntrada = z.infer<typeof tipoProcessoSchema>;
/** usos = equipamentos que fazem o processo; fichas = produtos cuja Ficha diz que fica pronto por ele (RI03). */
export type TipoProcesso = { id: string; nome: string; ativo: boolean; usos: number; fichas: number };

export type ResumoPatrimonio = { bens: BemResposta[]; tiposProcesso: TipoProcesso[] };

// A tela passa a ler e gravar os bens pela API quando o documento cicluz-patrimonio-v1 tem esta marca (data da
// conclusão da transferência). Vai para todos os aparelhos pela sincronização; antes dela, tudo segue como era.
export const MARCA_BENS_NO_SERVIDOR = "bensNoServidor";

/* ---------- RI05: equipamento de produção pendente ---------- */
// Equipamento de produção (grupo "Equipamentos" do Patrimônio, P-72 resposta 10: hoje a categoria MAC) que ainda
// não tem o que a Ficha precisa fica PENDENTE e não aparece na escolha do equipamento da Ficha. Não bloqueia salvar.
export const CATEGORIA_EQUIPAMENTO = "MAC";

type BemParaConferir = {
  categoria?: string | null;
  processoIds?: readonly string[];
  energia?: unknown;
  potenciaW?: unknown;
  consumoGas?: unknown;
  ciclos?: unknown;
  capacidade?: unknown;
  /** Utensílios ativos ligados ao equipamento (PT.04). Sem a lista, não confere. */
  utensilioIds?: readonly string[];
};
function soContinuo(b: BemParaConferir) {
  const ciclos = Array.isArray(b.ciclos) ? (b.ciclos as { tipo?: unknown }[]) : [];
  return ciclos.length > 0 && ciclos.every((c) => c.tipo === "continuo");
}

const numeroPositivo = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
function ciclosValidos(b: BemParaConferir) {
  const ciclos = Array.isArray(b.ciclos) ? (b.ciclos as { tipo?: unknown; maximo?: unknown }[]) : [];
  // Bem antigo, de antes dos ciclos: a capacidade { valor, unidade } vale como um ciclo por batida.
  const capacidade = b.capacidade && typeof b.capacidade === "object" ? Number((b.capacidade as { valor?: unknown }).valor) : NaN;
  return ciclos.some((c) => (c.tipo === "discreto" || c.tipo === "continuo") && numeroPositivo(c.maximo)) || numeroPositivo(capacidade);
}

/** O que falta ao equipamento de produção para ser escolhido na Ficha (PT.01 a PT.05); vazio = completo ou não é equipamento. */
export function faltasDoEquipamento(b: BemParaConferir): string[] {
  if (b.categoria !== CATEGORIA_EQUIPAMENTO) return [];
  const faltas: string[] = [];
  if (!b.processoIds || b.processoIds.length === 0) faltas.push("processos que ele faz");
  // PT.02: potência obrigatória (documento da Ficha). Elétrico: em watts; a gás: o consumo de gás (kg/h ou m³/h), que é como a tela do
  // Patrimônio registra a potência dele. Sem dizer a energia, falta a potência.
  const consumoGas = b.consumoGas && typeof b.consumoGas === "object" ? Number((b.consumoGas as { valor?: unknown }).valor) : NaN;
  const temPotencia = b.energia === "eletrica" ? numeroPositivo(b.potenciaW) : b.energia === "gas" ? numeroPositivo(consumoGas) : false;
  if (!temPotencia) faltas.push(b.energia === "gas" ? "potência (consumo de gás)" : "potência");
  if (!ciclosValidos(b)) faltas.push("ciclo (por batida/fornada ou contínuo, com a capacidade)");
  // PT.04: equipamento por ciclo tem ao menos um utensílio (a Ficha pede o que cabe em cada um). Só o contínuo dispensa.
  else if (b.utensilioIds && b.utensilioIds.length === 0 && !soContinuo(b)) faltas.push("utensílios que entram nele");
  return faltas;
}
export const equipamentoPendente = (b: BemParaConferir) => faltasDoEquipamento(b).length > 0;
