// Matriz setor × 11 etapas do ciclo do produto (DP bloco 14a, 0059; SQL aprovado pelo Marco em 09/12/2026). Fonte: conversa de 03/12,
// §16–18 e Fase 8: "quadro único com as 11 etapas", marcado uma vez por setor; as atividades das fichas nascem dessa configuração,
// cruzada com os produtos e os bens do setor. Aqui só SUGERE: nada entra sozinho em ficha nenhuma (nem todo cargo do setor faz tudo).
// Sem zod: o site usa a cópia gerada (dist/dp/setor-etapas-regras.js, gerar-regras-dp.mjs).

export type Etapa = { numero: number; chave: string; rotulo: string; ajuda: string; atividade: string };

// A ordem é a da conversa. "Transferir" foi discutido e retirado; os três "receber" ficam separados de propósito.
export const ETAPAS: readonly Etapa[] = [
  { numero: 1, chave: "solicitacao_externa", rotulo: "Solicitação externa", ajuda: "Solicitar mercadoria ao fornecedor.", atividade: "Solicitar mercadorias aos fornecedores" },
  { numero: 2, chave: "cotar", rotulo: "Cotar", ajuda: "Fazer as cotações de compra.", atividade: "Cotar as compras com os fornecedores" },
  { numero: 3, chave: "comprar", rotulo: "Comprar", ajuda: "Efetivar a aquisição.", atividade: "Efetivar as compras" },
  {
    numero: 4,
    chave: "receber_externa",
    rotulo: "Receber e conferir mercadoria externa",
    ajuda: "Registrar e conferir o que o fornecedor entregou.",
    atividade: "Receber e conferir as mercadorias dos fornecedores"
  },
  { numero: 5, chave: "estocar", rotulo: "Estocar", ajuda: "Guardar os itens no estoque.", atividade: "Guardar as mercadorias no estoque" },
  {
    numero: 6,
    chave: "solicitacao_interna",
    rotulo: "Solicitação interna",
    ajuda: "Pedir produto ou abastecimento dentro da operação (ex.: da loja para a produção).",
    atividade: "Solicitar produtos e abastecimento à produção ou ao estoque"
  },
  { numero: 7, chave: "transformar", rotulo: "Transformar", ajuda: "Preparar, produzir ou modificar o produto.", atividade: "Preparar os produtos do setor" },
  {
    numero: 8,
    chave: "receber_interna",
    rotulo: "Receber e conferir mercadoria interna",
    ajuda: "Conferir o que chegou da produção ou do estoque.",
    atividade: "Receber e conferir os produtos vindos da produção ou do estoque"
  },
  { numero: 9, chave: "expor_repor", rotulo: "Expor e repor", ajuda: "Disponibilizar e reabastecer os produtos.", atividade: "Expor e repor os produtos do setor" },
  { numero: 10, chave: "vender", rotulo: "Vender", ajuda: "Vender e atender.", atividade: "Vender e atender os clientes" },
  { numero: 11, chave: "receber_venda", rotulo: "Receber a venda", ajuda: "Receber o dinheiro da venda (não é a mercadoria).", atividade: "Receber o pagamento das vendas" }
];
export const TOTAL_ETAPAS = ETAPAS.length;
export const etapaValida = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= TOTAL_ETAPAS;
// Marcadas, sem repetição e na ordem do ciclo.
export const normalizarEtapas = (lista: readonly unknown[]) => [...new Set(lista.filter(etapaValida))].sort((a, b) => a - b);

// O que o servidor encontra no setor (e nos lugares abaixo dele).
export type ProdutosDoSetor = {
  // Produtos fabricados, ativos, cuja cozinha (Locais de Produção) fica no setor.
  transformar: { produto: string; cozinha: string }[];
  // Bens de venda (balcão, vitrine…) do setor com os produtos ligados a eles.
  venda: { bem: string; produtos: string[] }[];
};
export type AtividadeSugerida = { etapa: number; texto: string };

export const MAX_PREPARAR = 15;
export const MAX_NA_LISTA = 5;
const porNome = (a: string, b: string) => a.localeCompare(b, "pt-BR");
// "A", "A e B", "A, B e C", "A, B, C, D, E e mais 3".
export function juntar(nomes: readonly string[], max = MAX_NA_LISTA): string {
  const lista = [...new Set(nomes)].sort(porNome);
  if (lista.length > max) return `${lista.slice(0, max).join(", ")} e mais ${lista.length - max}`;
  if (lista.length <= 1) return lista[0] ?? "";
  return `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`;
}

export function atividadesSugeridas(etapas: readonly number[], p: ProdutosDoSetor): AtividadeSugerida[] {
  const saida: AtividadeSugerida[] = [];
  const vendas = p.venda.filter((v) => v.produtos.length).sort((a, b) => porNome(a.bem, b.bem));
  for (const numero of normalizarEtapas(etapas)) {
    const etapa = ETAPAS[numero - 1]!;
    if (numero === 7 && p.transformar.length) {
      const produtos = [...new Set(p.transformar.map((t) => t.produto))].sort(porNome);
      for (const nome of produtos.slice(0, MAX_PREPARAR)) saida.push({ etapa: numero, texto: `Preparar ${nome}` });
      if (produtos.length > MAX_PREPARAR) {
        const cozinhas = juntar(p.transformar.map((t) => t.cozinha));
        saida.push({ etapa: numero, texto: `Preparar os outros ${produtos.length - MAX_PREPARAR} produtos de ${cozinhas}` });
      }
    } else if (numero === 9 && vendas.length) {
      for (const v of vendas) saida.push({ etapa: numero, texto: `Expor e repor ${juntar(v.produtos)} em ${v.bem}` });
    } else if (numero === 10 && vendas.length) {
      for (const v of vendas) saida.push({ etapa: numero, texto: `Vender ${juntar(v.produtos)} em ${v.bem}` });
    } else {
      saida.push({ etapa: numero, texto: etapa.atividade });
    }
  }
  return saida;
}

// Resposta da API (GET/PUT /api/dp/setor-etapas/:localId).
export type SetorEtapasResposta = {
  localId: string;
  nome: string;
  etapas: number[];
  podeEditar: boolean;
  produtos: ProdutosDoSetor;
};
export type MatrizEtapasResposta = { podeEditar: boolean; setores: { localId: string; etapas: number[] }[] };
