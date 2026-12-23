// Os documentos de cada colaborador, com o nome dado pelo DP, e os modelos oficiais (dist/modelos, cópia fiel; o DOCX é mostrado pelo PDF
// exportado do Word). Outras telas leem as duas listas por window.CicluzDocuments (CATS e MODELS).

export type Categoria = {
  id: string;
  name: string;
  /** Aceita mais de um registro ao longo do vínculo: o título da janela do registro novo. */
  multi?: string;
  note?: string;
  /** Dado de saúde: abrir pede confirmação e o nome do arquivo não aparece. */
  sensitive?: boolean;
};

export const CATEGORIAS: Categoria[] = [
  { id: "armario", name: "Termo de Responsabilidade pelo Uso do Armário e Guarda de Pertences Pessoais" },
  {
    id: "uniforme",
    name: "Termo de Recebimento e Responsabilidade de Uniforme",
    multi: "Nova entrega de uniforme",
  },
  { id: "aliciamento", name: "Termo de Não Aliciamento" },
  { id: "compromisso", name: "Termo de Compromisso" },
  { id: "whatsapp", name: "Termo de Ciência sobre Comunicação Interna por WhatsApp" },
  { id: "horario", name: "Registro de Alterações de Horário de Trabalho", multi: "Nova alteração de horário" },
  {
    id: "saude",
    name: "Formulário de Autodeclaração de Condição de Saúde do Colaborador",
    sensitive: true,
  },
  {
    id: "conduta",
    name: "Código de Conduta — PRALIS",
    note: "Inclui os termos de ciência, confidencialidade e autorização de uso de imagem do próprio Código: anexe todas as páginas assinadas neste registro.",
  },
  { id: "regimento", name: "Regimento Interno — Termo de Ciência" },
  { id: "imagem", name: "Termo de Autorização de Uso de Imagem" },
  {
    id: "experiencia",
    name: "Avaliação do Período de Experiência",
    multi: "Nova avaliação (ex.: 30 ou 60 dias)",
  },
  { id: "intervalo", name: "Acordo Individual de Redução do Intervalo Intrajornada" },
  {
    id: "contrato",
    name: "Contrato de Trabalho",
    multi: "Novo contrato de trabalho",
    note: "Cada versão gerada em Lançamentos Colaboradores → DES - Contrato de Trabalho entra aqui; anexe o contrato físico assinado e confira. Nenhuma cláusula é gerada pelo sistema.",
  },
];
export const categoriaPorId = (id: string) => CATEGORIAS.find((c) => c.id === id);

export type Modelo = { pdf: string; original?: string; file: string };
export const MODELOS: Record<string, Modelo> = {
  armario: {
    pdf: "armario.pdf",
    original: "armario.docx",
    file: "Termo de Responsabilidade pelo Uso do Armário e Guarda de Pertences Pessoais",
  },
  uniforme: { pdf: "uniforme.pdf", file: "Termo de Recebimento e Responsabilidade de Uniforme" },
  aliciamento: { pdf: "aliciamento.pdf", file: "Termo de Não Aliciamento" },
  compromisso: { pdf: "compromisso.pdf", original: "compromisso.docx", file: "Termo de Compromisso Pralis" },
  whatsapp: { pdf: "whatsapp.pdf", file: "Termo de Ciência sobre Uso de Grupos de WhatsApp" },
  horario: { pdf: "horario.pdf", file: "Registro de Alterações de Horário de Trabalho" },
  saude: { pdf: "saude.pdf", file: "Formulário de Autodeclaração de Condição de Saúde do Colaborador" },
  conduta: { pdf: "conduta.pdf", original: "conduta.docx", file: "Código de Conduta" },
  experiencia: {
    pdf: "experiencia.pdf",
    original: "experiencia.docx",
    file: "Avaliação do Período de Experiência Modelo",
  },
  intervalo: {
    pdf: "intervalo.pdf",
    original: "intervalo.docx",
    file: "Acordo Individual de Redução do Intervalo Intrajornada",
  },
};
export const enderecoDoModelo = (arquivo: string) => new URL("modelos/" + arquivo, document.baseURI).href;

export const ORIGENS = ["Entrega física", "WhatsApp", "E-mail", "Outro"];

/** As duas listas que não são documento da empresa e abrem pela mesma tela. */
export const PESSOAIS = { id: "pessoais", nome: "Documentos pessoais e cadastrais" };
export const COMPROVANTES = { id: "comprovantes", nome: "Comprovantes de uniformes" };
