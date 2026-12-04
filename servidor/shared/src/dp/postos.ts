import type { SituacaoProjecaoDp } from "./horarios.ts";

// DES - Quadro de Lotação (DP bloco 03b): os lugares (área › setor › local › sublocal) e os postos de cada um, com as vagas previstas,
// como o servidor devolve em GET /api/dp/postos. O "ocupado" ainda vem do aparelho (as pessoas sobem ao servidor no bloco 04).

export type LugarDp = {
  id: string;
  paiId: string | null;
  // 1 = área, 2 = setor, 3 = local, 4 = sublocal.
  nivel: number;
  ordem: number;
  nome: string;
  sigla: string | null;
  cor: string | null;
};

export type PostoDp = {
  id: string;
  localId: string;
  // Id do cargo na tela: "ref:N" (referência) ou o id próprio (cadastrado). As pessoas do aparelho guardam o mesmo id (jobKey).
  cargoId: string;
  cargoNome: string | null;
  horarioId: string | null;
  horarioNome: string | null;
  contratacao: string;
  pagamento: string;
  vagasPrevistas: number;
};

export type PostosDpResposta = { lugares: LugarDp[]; postos: PostoDp[]; situacao: SituacaoProjecaoDp };
