import { z } from "zod";
import { COMPRAS_GRAVAR, type ChavePermissao } from "./acessos.ts";
import type { PerfilSessao } from "./sessao.ts";

// Chaves do localStorage do site que são DADO DE NEGÓCIO da empresa: vão para o banco e valem em
// todos os aparelhos. Lista fechada de propósito: a API recusa qualquer outra chave. É a fonte
// única: o navegador recebe esta lista em GET /api/sessao, não tem cópia própria.
//
// Ficam FORA, de propósito:
// - preferências de tela de cada aparelho (tema, ordem e visibilidade de menus, ordenação, barra
//   de busca): são do aparelho, não da empresa;
// - "cicluz-cadastro-completo-v1": era o rascunho do Cadastro Completo, com CPF. Desde o DP bloco 04b o
//   Completo vai cifrado para a tabela colaborador_completo e o site apaga essa chave do aparelho.
export const CHAVES_SINCRONIZADAS = [
  // Financeiro: grupos (VND/DES/MER/RET), tipos de venda, bandeiras, operadoras e taxas.
  "cicluz-financial-hierarchy-v1",
  // Contas (CNT).
  "cicluz-ti-groups-v1",
  "cicluz-ti-account-details-v1",
  // Pessoas: cargos, salários por vigência, ficha de cargos, organograma.
  "cicluz-cargos-v1",
  "cicluz-cargos-referencia-v1",
  "cicluz-salarios-vigencias-v1",
  "cicluz-job-profiles-v1",
  "cicluz-organogram-positions-v1",
  // Estrutura física: área, setor, local e sublocal.
  "cicluz-location-tree-v1",
  "cicluz-location-custom-colors-v1",
  // Identidade cadastrada: biblioteca de ícones e cores próprias.
  "cicluz-icon-library-v1",
  "cicluz-custom-colors-v1",
  // Compras (fornecedores, produtos, agendas, cotações, pedidos, estoque, conferências), num documento
  // só. Tem CPF/CNPJ, WhatsApp, e-mail e (pessoa física) data de nascimento de fornecedor: contato comercial,
  // necessário para cotar. Entrou por decisão do Zé (04/11/2026; e-mail e nascimento confirmados em 30/11/2026, P-28),
  // registrada em PROJECT_BRAIN/11 como exceção ao P-11. Quem lê: só quem tem permissão de compras (P-68).
  "cicluz-compras-v1",
  // Agenda (listas e compromissos com subtarefas), num documento só. O responsável é gravado pelo id.
  "cicluz-agenda-v1",
  // Produção (produtos da produção, fichas técnicas, agendamentos, pedidos e ordens), num documento só,
  // e Patrimônio (bens). Vínculos pelo id (produto do Compras, bem, local, responsável). Sem dado pessoal.
  "cicluz-producao-v1",
  "cicluz-patrimonio-v1",
  // Cadastros novos de 11 a 19/11/2026 que ficavam só no aparelho (incluídos em 23/11/2026, Zé). Sem dado pessoal: tabela TACO e
  // ingredientes ligados a ela (Produção), prestadores de serviço (clínicas: nome, telefone, endereço), configuração da comunicação
  // da Gestão de Pessoas (WhatsApp oficial e antecedências), lista de exames complementares, categorias da matriz disciplinar (só o
  // catálogo; as ocorrências e o áudio não vão) e tipos de uniforme. Ponto (cicluz-ponto-v1) e custos da folha
  // (cicluz-folha-custos-v1) ficam FORA: têm dado de colaborador e dependem da regra de LGPD (P-11).
  "cicluz-taco-v1",
  "cicluz-prestadores-v1",
  "cicluz-gp-config-v1",
  "cicluz-exames-complementares-v1",
  "cicluz-ocorrencias-matriz-v1",
  "cicluz-uniformes-tipos-v1",
  // VND - Horário de Funcionamento (29/11/2026, Rodrigo, P-64 E1): o subgrupo de VND - Grupos de Vendas passa a se ligar a um horário
  // pelo id, então o horário precisa valer em todos os aparelhos. Sem dado pessoal (nome, sigla/ícone e faixas de dias e horas).
  // A versão 1 (cicluz-horarios-funcionamento-v1) fica só no aparelho, como cópia de segurança da conversão.
  "cicluz-horarios-funcionamento-v2",
  // DES - Horários e Escalas de trabalho (03/12/2026, DP bloco 03a): os modelos de horário/escala (jornadas, turnos e escalas antigas).
  // O posto (cicluz-location-tree-v1) e o cargo (cicluz-job-profiles-v1) apontam para eles pelo id, então valem em todos os aparelhos.
  // Sem dado pessoal: quem trabalha em qual horário, exceções e anotações do dia ficam em cicluz-jornadas-v1, só no aparelho (P-11).
  "cicluz-horarios-v1",
  // DES - Mapa da Loja com a planta (21/12/2026, Marco): vínculos do desenho da loja com o organograma e o Patrimônio, pelo id (setor da
  // planta → lugar de cicluz-location-tree-v1; peça da planta → bem). Sem dado pessoal.
  "cicluz-planta-loja-v1",
  // Marcas de importação dos seeds. Precisam acompanhar os dados (e ir no mesmo lote): sem elas,
  // um aparelho novo reimportaria o seed por cima do que veio do servidor.
  "cicluz-financial-import-complete-v3-ret",
  "cicluz-financial-legacy-import-v1",
  "cicluz-bandeiras-import-v1",
  "cicluz-operadoras-import-v1",
  "cicluz-ti-contas-seed-v1",
  "cicluz-icon-pilot-migrated-v1",
  "cicluz-job-icon-pilot-v1"
] as const;

export type ChaveSincronizada = (typeof CHAVES_SINCRONIZADAS)[number];

// Chaves que entraram na lista depois da importação inicial. Na entrada, se o servidor ainda não tem o
// documento e o aparelho (da mesma empresa) tem, o aparelho envia o dele em vez de apagá-lo. Só vale
// para chave que a tela nunca apaga: para as outras, "sem documento" pode ser uma remoção feita em
// outro aparelho, e reenviar ressuscitaria o dado apagado.
export const CHAVES_ADOTADAS_DO_APARELHO = [
  "cicluz-compras-v1", "cicluz-agenda-v1", "cicluz-producao-v1", "cicluz-patrimonio-v1",
  // 23/11/2026: as telas destas chaves nunca apagam a chave; o que já foi digitado no aparelho sobe na primeira entrada.
  "cicluz-taco-v1", "cicluz-prestadores-v1", "cicluz-gp-config-v1", "cicluz-exames-complementares-v1", "cicluz-ocorrencias-matriz-v1", "cicluz-uniformes-tipos-v1",
  // 29/11/2026: a tela de horários nunca apaga a chave; o que já foi cadastrado no aparelho sobe na primeira entrada.
  "cicluz-horarios-funcionamento-v2",
  // 03/12/2026: os modelos de horário/escala nunca são apagados (só desativados); os do aparelho sobem na primeira entrada.
  "cicluz-horarios-v1",
  // 21/12/2026: a planta da loja nunca apaga a chave (desligar um vínculo grava o documento sem ele).
  "cicluz-planta-loja-v1"
] as const satisfies readonly ChaveSincronizada[];

export function chaveSincronizada(chave: string): chave is ChaveSincronizada {
  return (CHAVES_SINCRONIZADAS as readonly string[]).includes(chave);
}

// Quem lê e quem grava cada documento (B1 e Q14 do plano de 26/11/2026). Negado por padrão só onde há
// dado sensível; as outras chaves seguem como antes (qualquer conta ativa lê e grava).
// - Salários: administrador e quem edita cargos e salários do DP.
// - Compras (CPF/CNPJ e WhatsApp de fornecedor): quem tem alguma permissão de compras; só ver não grava.
// - Conta de posto do caixa: lê o que puder, nunca grava documento.
const GUARDA_DOCUMENTO: Partial<Record<ChaveSincronizada, { ler: readonly ChavePermissao[]; gravar: readonly ChavePermissao[] }>> = {
  "cicluz-salarios-vigencias-v1": { ler: ["cargos_salarios_editar"], gravar: ["cargos_salarios_editar"] },
  "cicluz-compras-v1": { ler: ["compras_visualizar", ...COMPRAS_GRAVAR], gravar: COMPRAS_GRAVAR }
};

type QuemAcessa = Pick<PerfilSessao, "papel" | "permissoes" | "posto" | "legado">;
const temAlguma = (perfil: QuemAcessa, chaves: readonly ChavePermissao[]) => chaves.some((chave) => perfil.permissoes.includes(chave));

// Documento guardado pede cargo: a conta de antes ainda não configurada não o recebe, mesmo com o acesso
// de antes (que inclui compras e salários). O administrador configura a conta em Usuários.
export function podeLerDocumento(perfil: QuemAcessa, chave: ChaveSincronizada): boolean {
  if (perfil.papel === "administrador") return true;
  const guarda = GUARDA_DOCUMENTO[chave];
  return !guarda || (!perfil.legado && temAlguma(perfil, guarda.ler));
}

export function podeGravarDocumento(perfil: QuemAcessa, chave: ChaveSincronizada): boolean {
  if (perfil.papel === "administrador") return true;
  if (perfil.posto) return false;
  const guarda = GUARDA_DOCUMENTO[chave];
  return !guarda || (!perfil.legado && temAlguma(perfil, guarda.gravar));
}

// O que vai para o navegador em GET /api/sessao: as chaves que a pessoa recebe, as que só lê (a tela não
// envia edição delas) e as que não pode ver (o aparelho apaga a cópia que tiver baixado antes).
export function chavesDoPerfil(perfil: QuemAcessa) {
  const liberadas = CHAVES_SINCRONIZADAS.filter((chave) => podeLerDocumento(perfil, chave));
  return {
    chavesSincronizadas: liberadas,
    chavesSomenteLeitura: liberadas.filter((chave) => !podeGravarDocumento(perfil, chave)),
    chavesBloqueadas: CHAVES_SINCRONIZADAS.filter((chave) => !podeLerDocumento(perfil, chave)),
    chavesAdotadas: CHAVES_ADOTADAS_DO_APARELHO.filter((chave) => podeGravarDocumento(perfil, chave))
  };
}

// Teto por documento, em bytes UTF-8 (o mesmo que o corpo HTTP mede). O teto existe para um bug de
// tela não encher o banco; o corpo do lote aceita até LIMITE_CORPO_LOTE.
export const TAMANHO_MAXIMO_DOCUMENTO = 4 * 1024 * 1024;
export const LIMITE_CORPO_LOTE = 16 * 1024 * 1024;

const codificador = new TextEncoder();

export function bytesUtf8(texto: string): number {
  return codificador.encode(texto).length;
}

const chaveSchema = z.string().refine(chaveSincronizada, "Chave não sincronizada");
const valorSchema = z
  .string()
  .refine((valor) => bytesUtf8(valor) <= TAMANHO_MAXIMO_DOCUMENTO, "Documento grande demais");

function chavesUnicas(itens: Array<{ chave: string }>) {
  return new Set(itens.map((item) => item.chave)).size === itens.length;
}

// Gravação em lote, tudo ou nada: a tela grava dado e marca de seed (ou contas e detalhes das
// contas) juntos; se um item não puder entrar, nenhum entra.
export const gravarLoteSchema = z.object({
  itens: z
    .array(
      z.object({
        chave: chaveSchema,
        // A string exata do localStorage (JSON ou marca "1"). null = a tela apagou a chave.
        valor: valorSchema.nullable(),
        // Versão que esta aba tinha quando editou. 0 = a aba acha que o documento não existe.
        versaoBase: z.number().int().min(0)
      })
    )
    .min(1)
    .max(CHAVES_SINCRONIZADAS.length)
    .refine(chavesUnicas, "Chave repetida no lote")
});

// Importação inicial: os dados do aparelho escolhido pelo administrador viram a versão 1. Uma vez
// por empresa. Lista vazia = começar do zero (as telas criam os dados padrão depois).
export const importacaoSchema = z.object({
  itens: z
    .array(z.object({ chave: chaveSchema, valor: valorSchema }))
    .max(CHAVES_SINCRONIZADAS.length)
    .refine(chavesUnicas, "Chave repetida na importação")
});

// O que o aparelho tinha antes de receber a versão do servidor. Só vai para o histórico.
export const copiasSchema = z.object({
  itens: z
    .array(z.object({ chave: chaveSchema, valor: valorSchema }))
    .min(1)
    .max(CHAVES_SINCRONIZADAS.length)
});

export type GravarLote = z.infer<typeof gravarLoteSchema>;
export type Importacao = z.infer<typeof importacaoSchema>;
export type Copias = z.infer<typeof copiasSchema>;

export type DocumentoResposta = {
  chave: ChaveSincronizada;
  valor: string;
  versao: number;
  atualizadoEm: string;
};

export type VersaoDocumento = { chave: ChaveSincronizada; versao: number };
