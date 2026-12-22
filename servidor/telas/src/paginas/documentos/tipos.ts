// Documentos do menu Desenvolvimento do Sistema (leitura): o texto em blocos, o mesmo formato que o site antigo usava em
// dist/documentacao/ (h2, h3, rotulo, p, ul, ol, tabela, codigo). Todo texto entra na tela como texto, nunca como HTML.

export type Bloco =
  | { t: "h2" | "h3" | "rotulo" | "p"; x: string }
  | { t: "ul" | "ol"; x: string[] }
  | { t: "codigo"; x: string[]; rotulo?: string }
  | { t: "tabela"; cab: string[]; linhas: string[][] };

export type Documento = { titulo: string; fonte: string; blocos: Bloco[] };
