import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "vinculacao-rapida",
  nome: "DES - Vinculação Rápida",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/quick-link",
  vistas: [{ id: "quick-link-view" }],
  serve:
    "Aqui o DP liga cada cargo ao uniforme, ao EPI, aos riscos e aos exames dele, numa tabela com os cargos nas linhas e os itens nas colunas. O que é salvo aqui aparece na hora em Tipos de Uniforme, PGR / Riscos e Tipos de Exame.",
  passos: [
    "Escolha a aba: Cargo × Uniforme, Cargo × EPI, Cargo × Risco ou Cargo × Exame.",
    "Busque o cargo ou escolha a área e o grupo para diminuir a tabela.",
    "Preencha a célula: a quantidade de 0 a 3 no uniforme e no EPI, o nível no risco e a marca no exame.",
    "Para vários cargos de uma vez, toque no nome da coluna, escolha o valor e aplique aos cargos que estão à mostra.",
    "Toque em “Salvar”: grava as mudanças das quatro abas.",
  ],
  dicas: [
    "Nada é gravado antes do “Salvar”. A célula mudada fica com um canto colorido e a aba mostra quantas mudaram.",
    "Na aba de EPI, a célula amarela é o EPI que um risco do cargo pede no PGR e que ainda está sem quantidade.",
    "Na aba de risco, o cargo novo recebe as medidas e o EPI que o perigo já tem, quando são iguais em todos os cargos; senão, complete em DES - PGR / Riscos.",
    "Tirar um risco do cargo apaga as medidas escritas nele: o sistema mostra a lista e pede a confirmação antes.",
    "Peça, perigo e exame novos são cadastrados nas telas deles; aqui só se liga o que já existe.",
    "Se outro aparelho salvou o mesmo cargo antes, o sistema relê os dados e mantém o que você marcou, para conferir e salvar de novo.",
  ],
  ligadas: ["tipos-uniforme", "pgr", "tipos-exame", "ficha-cargos"],
};
