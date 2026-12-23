// Ajuda das telas (o "?" do cabeçalho): o formato de um arquivo de ajuda. Um arquivo por tela em ./telas/, para cada entrega
// atualizar o texto da sua tela sem mexer no das outras. O registro (./registro.ts) junta todos; o botão e a janela (./botao.ts,
// ./JanelaAjuda.tsx) são uma peça só, para as telas em React e as antigas em JavaScript (dist/*.js).

/** Onde a tela aparece: o id da <section class="view"> e, quando a mesma view serve a mais de uma tela, o título (h2) dela. */
export type VistaDaAjuda = {
  id: string;
  /** O título do cabeçalho (h2), inteiro, sem diferença de maiúsculas e acentos: separa telas que dividem a mesma view. */
  titulo?: string;
};

export type AjudaDaTela = {
  /** Chave da tela (o nome do arquivo em ./telas/, sem ".ts"); usada em "Telas ligadas" das outras. */
  id: string;
  /** Nome como aparece no cartão do menu (ex.: "DES - PGR / Riscos"). */
  nome: string;
  /** Endereço da tela (base/enderecos): "#/saidas-despesas/<submenu>/<cartão>". */
  rota: string;
  vistas: VistaDaAjuda[];
  /** Para que serve: 2 a 3 frases leigas. */
  serve: string;
  /** Como usar: passos, na ordem em que a pessoa faz. */
  passos: string[];
  /** Dicas e regras importantes: só o que o sistema faz de verdade (código e PROJECT_BRAIN). */
  dicas: string[];
  /** Telas ligadas: ids de outras ajudas (o nome e o endereço vêm de lá). */
  ligadas: string[];
};
