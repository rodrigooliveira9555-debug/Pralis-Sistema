import { z } from "zod";

// Vendas de cartão das maquininhas Stone (Stone Connect / Pagar.me). O S2 não guarda venda: pergunta ao painel Stone
// de cada negócio (GET /api/v1/dados, D:\Stone-HORA-Teste) e repassa só o que a tela usa. Um painel por negócio:
// Padaria TNP (Tudo no Pão), HORA Restaurante e Padaria Lisboa. Dinheiro em CENTAVOS inteiros.

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u, "Data inválida");

export const fonteCartoesSchema = z.enum(["tnp", "hora", "lisboa"]);
export type FonteCartoes = z.infer<typeof fonteCartoesSchema>;

export const consultaCartoesSchema = z
  .object({ fonte: fonteCartoesSchema, desde: dia, ate: dia })
  .refine((c) => c.desde <= c.ate, { message: "A data inicial é depois da final", path: ["ate"] })
  .refine(
    (c) => (Date.parse(`${c.ate}T00:00:00Z`) - Date.parse(`${c.desde}T00:00:00Z`)) / 86_400_000 <= 30,
    { message: "Período máximo de 31 dias", path: ["ate"] },
  );
export type ConsultaCartoes = z.infer<typeof consultaCartoesSchema>;

export type FormaCartao = "credito" | "debito" | "pix" | "voucher" | "outro";
// aprovada = paga; cancelada = desfeita na maquininha (estorno); contestada = chargeback do cliente; recusada = negada.
export type SituacaoCartao = "aprovada" | "cancelada" | "contestada" | "recusada";

export type VendaCartao = {
  id: string;
  serie: string;
  maquininha: string;
  situacao: SituacaoCartao;
  valor: number;
  // Cancelamento parcial: a venda segue aprovada e só esta parte voltou.
  valorCancelado: number;
  forma: FormaCartao;
  bandeira: string | null;
  parcelas: number | null;
  nsu: string | null;
  autorizacao: string | null;
  // Como o cartão foi lido (aproximação, chip, tarja) e o tipo (crédito, débito, pré-pago).
  leitura: string | null;
  tipoCartao: string | null;
  motivoRecusa: string | null;
  pagoEm: string;
  estornadoEm: string | null;
  // Só quando a Stone devolve os recebíveis (hoje dependem da API de Conciliação): null = ainda sem taxa.
  taxa: number | null;
  liquido: number | null;
  caiEm: string[];
};

export type ContestacaoCartao = {
  id: string;
  vendaId: string;
  valor: number;
  motivo: string | null;
  codigoMotivo: string | null;
  situacao: string | null;
  prazo: string | null;
  atualizadaEm: string;
};

export type AlertaCartao = { tipo: string; mensagem: string; criadoEm: string; vendaId: string | null };

export type DadosCartoes = {
  loja: string;
  desde: string;
  ate: string;
  // "ok" = a Stone já devolve taxa e recebível; outro valor = ainda não (a tela avisa).
  financeiro: string;
  maquininhas: { serie: string; nome: string }[];
  vendas: VendaCartao[];
  contestacoes: ContestacaoCartao[];
  alertas: AlertaCartao[];
};
