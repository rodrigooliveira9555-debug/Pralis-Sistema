// EPI com CA (DP bloco 07d, migration 0048; Marco aprovou em 08/12/2026). Fonte única: o servidor confere com estas regras e o site
// usa a cópia gerada dist/dp/uniformes-epi-regras.js (window.CicluzUniformEpi).
// Pedido: plano GP-5 ("CA e validade do CA para EPI"). A peça vira EPI pela categoria "EPI" do cadastro DES - Tipos de Uniforme; o nº e
// a validade do CA ficam na peça, no servidor (uniforme_pecas), junto com custo e venda.
// Decisão do Marco (08/12/2026): CA vencido só AVISA, nunca bloqueia a entrega. O EPI comprado com o CA válido pode continuar em uso
// depois que o CA vence (conferir com o contador/SST); quem entrega decide olhando o aviso.

export const CATEGORIA_EPI = "EPI";
// O CA é um número de até 6 dígitos (o MTE numera em sequência). A validade é a data impressa no certificado.
export const CA_REGEX = /^[0-9]{1,6}$/;
// "Vence em breve": a partir de quantos dias antes do vencimento a tela começa a avisar.
export const DIAS_AVISO = 30;

export type SituacaoCa = "sem_ca" | "vencido" | "vence_em_breve" | "valido";
export type Ca = { caNumero: string | null; caValidade: string | null };

export const ehEpi = (categoria: string | null | undefined) => categoria === CATEGORIA_EPI;

const dia = (iso: string) => {
  const [a = 0, m = 1, d = 1] = iso.split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86_400_000;
};
export const dataBr = (iso: string) => iso.split("-").reverse().join("/");

// Nº e validade andam juntos (o CHECK da 0048 diz o mesmo): os dois preenchidos ou os dois vazios. As mensagens são as mesmas do
// pecaSchema (uniformes.ts), que as importa daqui.
export const MSG_NUMERO = "O nº do CA tem só números, até 6 dígitos.";
export const MSG_JUNTOS = "Informe o nº do CA e a validade juntos, ou deixe os dois vazios.";
export function errosDoCa(ca: Ca): string[] {
  const erros: string[] = [];
  if (ca.caNumero !== null && !CA_REGEX.test(ca.caNumero)) erros.push(MSG_NUMERO);
  if ((ca.caNumero === null) !== (ca.caValidade === null)) erros.push(MSG_JUNTOS);
  return erros;
}

// Situação do CA numa data (a da entrega ou hoje). Sem CA cadastrado = "sem_ca".
export function situacaoDoCa(ca: Ca | null | undefined, data: string): SituacaoCa {
  if (!ca?.caNumero || !ca.caValidade) return "sem_ca";
  const faltam = dia(ca.caValidade) - dia(data);
  if (faltam < 0) return "vencido";
  return faltam <= DIAS_AVISO ? "vence_em_breve" : "valido";
}

// Texto curto da peça (lista do estoque): "CA 12345 · válido até 10/01/2027".
export function textoDoCa(ca: Ca | null | undefined, data: string): string {
  const s = situacaoDoCa(ca, data);
  if (s === "sem_ca" || !ca?.caNumero || !ca.caValidade) return "Sem CA cadastrado";
  const validade = dataBr(ca.caValidade);
  if (s === "vencido") return `CA ${ca.caNumero} · vencido em ${validade}`;
  // "Vence em" no texto, não só na cor (WCAG 1.4.1; revisão de design 07d).
  if (s === "vence_em_breve") return `CA ${ca.caNumero} · vence em ${validade}`;
  return `CA ${ca.caNumero} · válido até ${validade}`;
}

// Aviso na entrega/venda de EPI (nunca bloqueia). null quando não há o que avisar.
export function avisoDaEntrega(nome: string, ca: Ca | null | undefined, data: string): string | null {
  const s = situacaoDoCa(ca, data);
  if (s === "sem_ca") return `${nome} é EPI e está sem CA cadastrado. Falta cadastrar o nº e a validade em Controle de estoque.`;
  if (s === "vencido") return `${nome}: o CA ${ca!.caNumero} venceu em ${dataBr(ca!.caValidade!)}. A entrega não é bloqueada; confira se a peça foi comprada com o CA válido.`;
  if (s === "vence_em_breve") return `${nome}: o CA ${ca!.caNumero} vence em ${dataBr(ca!.caValidade!)}.`;
  return null;
}

// Linha do comprovante da entrega de EPI (o registro de entrega de EPI leva o nº do CA). O CA é o do cadastro da peça HOJE (não fica
// gravado na entrega), e o texto diz isso para a reimpressão de um termo antigo não parecer o CA da data da entrega.
export const linhaDoComprovante = (ca: Ca | null | undefined) =>
  ca?.caNumero ? `◦ EPI · CA nº ${ca.caNumero} (cadastro atual da peça)` : "◦ EPI · sem CA cadastrado";
