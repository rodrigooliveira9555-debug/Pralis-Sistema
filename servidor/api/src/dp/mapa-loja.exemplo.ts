import type { HorarioDp, LugarDp, MapaLoja as M, PostoDp } from "@cicluz/shared";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): a padaria de EXEMPLO, usada só quando a empresa ainda não tem nenhum posto no
// Organograma (pedido do Marco, 10/12/2026: "um mapa provisório, simulando todas as partes da padaria + caixa etc."). Tudo aqui é
// fictício (lugares, cargos, horários e pessoas); a resposta sai com exemplo = true e a tela mostra o selo.

type Horario = Pick<HorarioDp, "diasSemana" | "entrada" | "saida" | "porDia" | "ativo"> & { id: string; nome: string };
const TODO_DIA = [0, 1, 2, 3, 4, 5, 6];
const H = (id: string, nome: string, entrada: string, saida: string, diasSemana = TODO_DIA): Horario => ({
  id,
  nome,
  entrada,
  saida,
  diasSemana,
  porDia: {},
  ativo: true
});
const HORARIOS: Horario[] = [
  H("ex-h-madrugada", "Madrugada · 04:00 às 12:00", "04:00", "12:00"),
  H("ex-h-manha", "Manhã · 06:00 às 14:00", "06:00", "14:00"),
  H("ex-h-tarde", "Tarde · 14:00 às 22:00", "14:00", "22:00"),
  H("ex-h-comercial", "Comercial · 08:00 às 17:00", "08:00", "17:00", [1, 2, 3, 4, 5, 6]),
  H("ex-h-fds", "Fim de semana · 10:00 às 18:00", "10:00", "18:00", [0, 5, 6])
];

const L = (id: string, paiId: string | null, nivel: number, ordem: number, nome: string): LugarDp => ({
  id,
  paiId,
  nivel,
  ordem,
  nome,
  sigla: null,
  cor: null
});
const LUGARES: LugarDp[] = [
  L("ex-producao", null, 1, 0, "Produção"),
  L("ex-padaria", "ex-producao", 2, 0, "Padaria"),
  L("ex-confeitaria", "ex-producao", 2, 1, "Confeitaria"),
  L("ex-cozinha", "ex-producao", 2, 2, "Cozinha"),
  L("ex-copa", "ex-producao", 2, 3, "Copa"),
  L("ex-atendimento", null, 1, 1, "Atendimento"),
  L("ex-balcao", "ex-atendimento", 2, 0, "Balcão"),
  L("ex-salao", "ex-atendimento", 2, 1, "Salão"),
  L("ex-caixa", null, 1, 2, "Caixa"),
  L("ex-pdv1", "ex-caixa", 2, 0, "PDV 1"),
  L("ex-pdv2", "ex-caixa", 2, 1, "PDV 2"),
  L("ex-pdv3", "ex-caixa", 2, 2, "PDV 3"),
  L("ex-apoio", null, 1, 3, "Estoque e limpeza"),
  L("ex-estoque", "ex-apoio", 2, 0, "Estoque"),
  L("ex-limpeza", "ex-apoio", 2, 1, "Limpeza"),
  L("ex-gerencia", null, 1, 4, "Gerência")
];

// [id do posto, lugar, cargo, horário, vagas, pessoas no posto]. Duas vagas ficam sem ninguém de propósito (Cozinha e Salão).
const POSTOS: [string, string, string, string, number, string[]][] = [
  ["ex-p-padeiro", "ex-padaria", "Padeiro", "ex-h-madrugada", 2, ["Antônio S.", "Bruna L."]],
  ["ex-p-aux-padeiro", "ex-padaria", "Auxiliar de Padeiro", "ex-h-tarde", 1, ["Caio M."]],
  ["ex-p-confeiteiro", "ex-confeitaria", "Confeiteiro", "ex-h-manha", 1, ["Daniela R."]],
  ["ex-p-cozinheiro", "ex-cozinha", "Cozinheiro", "ex-h-manha", 2, ["Eduardo F."]],
  ["ex-p-copeiro", "ex-copa", "Copeiro", "ex-h-manha", 2, ["Fernanda A.", "Gustavo P."]],
  ["ex-p-balcao-m", "ex-balcao", "Atendente de Balcão", "ex-h-manha", 3, ["Helena C.", "Igor B.", "Juliana T."]],
  ["ex-p-balcao-t", "ex-balcao", "Atendente de Balcão", "ex-h-tarde", 2, ["Kauã D.", "Larissa N."]],
  ["ex-p-garcom", "ex-salao", "Garçom", "ex-h-comercial", 2, ["Marcos V."]],
  ["ex-p-pdv1-m", "ex-pdv1", "Operador de Caixa", "ex-h-manha", 1, ["Natália G."]],
  ["ex-p-pdv1-t", "ex-pdv1", "Operador de Caixa", "ex-h-tarde", 1, ["Otávio H."]],
  ["ex-p-pdv2-m", "ex-pdv2", "Operador de Caixa", "ex-h-manha", 1, ["Paula E."]],
  ["ex-p-pdv2-t", "ex-pdv2", "Operador de Caixa", "ex-h-tarde", 1, ["Rafael O."]],
  ["ex-p-pdv3", "ex-pdv3", "Operador de Caixa", "ex-h-fds", 1, ["Sabrina I."]],
  ["ex-p-estoquista", "ex-estoque", "Estoquista", "ex-h-comercial", 1, ["Tiago U."]],
  ["ex-p-limpeza-m", "ex-limpeza", "Auxiliar de Limpeza", "ex-h-manha", 1, ["Úrsula K."]],
  ["ex-p-limpeza-t", "ex-limpeza", "Auxiliar de Limpeza", "ex-h-tarde", 1, ["Vítor J."]],
  ["ex-p-gerente", "ex-gerencia", "Gerente de Loja", "ex-h-comercial", 1, ["Wanda Q."]]
];

// Uma pessoa do exemplo "avisou que não vem" (no real, isso vem das Ocorrências).
export const AVISOU_NO_EXEMPLO = "ex-c-ex-p-copeiro-1";

const RESERVAS: M.ReservaDoMapa[] = [
  { id: "ex-r-1", nome: "Xavier Y. (exemplo)", situacao: "candidato", turno: "Manhã", whatsapp: null },
  { id: "ex-r-2", nome: "Yasmin Z. (exemplo)", situacao: "candidato", turno: "Tarde", whatsapp: null },
  { id: "ex-r-3", nome: "Zeca W. (exemplo)", situacao: "ativo", turno: "Integral", whatsapp: null },
  { id: "ex-r-4", nome: "Alice X. (exemplo)", situacao: "candidato", turno: null, whatsapp: null }
];

export function padariaDeExemplo() {
  const horarios = new Map(HORARIOS.map((h) => [h.id, h]));
  const postos: PostoDp[] = POSTOS.map(([id, localId, cargo, horarioId, vagasPrevistas]) => ({
    id,
    localId,
    cargoId: "ex:" + cargo,
    cargoNome: cargo,
    horarioId,
    horarioNome: horarios.get(horarioId)!.nome,
    contratacao: "clt",
    pagamento: "mensalista",
    vagasPrevistas
  }));
  const pessoas = POSTOS.flatMap(([postoId, , , , , nomes]) => nomes.map((nome, i) => ({ id: `ex-c-${postoId}-${i}`, nome, postoId })));
  return { lugares: LUGARES, postos, horarios, pessoas, reservas: RESERVAS };
}
