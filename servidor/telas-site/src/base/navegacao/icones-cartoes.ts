// Os desenhos das linhas (cartões) do menu: por alvo (pessoasIcone), por pasta (pastaIcone) e por menu + submenu + nome da linha (iconeLinha).
import { site } from "./site.ts";

/** "sigla" usa as três primeiras letras do nome; "sigla:XXX" usa a sigla escrita; a função devolve o desenho (miolo do svg). */
export type IconeDaLinha = "sigla" | `sigla:${string}` | (() => string);

export const pastaIcone = {
  imagens:
    '<path d="M4 7h3l1.5-2h7L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.2"/>',
  contratos:
    '<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M13 3l5 5v2M9 9h3M9 13h1"/><path d="m21 13-6.5 6.5L12 20l.5-2.5L19 11a1.4 1.4 0 0 1 2 2Z"/>',
  documentos:
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
};
export const pessoasIcone: Record<string, string> = {
  "compras:organograma-multifuncional":
    '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v2"/>',
  simple: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a6 6 0 0 1 14 0v1"/>',
  form: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M16 5.2a3 3 0 0 1 0 5.6M18 14.3a5 5 0 0 1 3 4.7v1"/>',
  "config-area": '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
  jobs: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  "salary-update": '<path d="M12 3v18M16.5 6H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7"/>',
  "plano-cargos": '<path d="M4 20h5v-5h5v-5h6"/><path d="M15 4h5v5M20 4l-6 6"/>',
  "job-profiles":
    '<path d="M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2"/><path d="M9 3h6v3H9zM9 12h6M9 16h4"/>',
  "uniform-types": '<path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
  "quick-link": '<path d="M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14"/><path d="m13 12.2 1.2 1.2 2.6-2.6"/>',
  pgr: '<path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6z"/><path d="M12 8v5M12 16h.01"/>',
  "parametros-dp":
    '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
};
export const telaIcone = {
  admissao: "M3 21V4h10v17M1.5 21h13M6 8h4M6 12h4M6 16h4M23 12.5h-7M18.5 10l-2.5 2.5 2.5 2.5",
  capacitacao: "M3 21V4h10v17M1.5 21h13M6 8h4M6 12h4M6 16h4M19.5 18V8M16.8 10.7l2.7-2.7 2.7 2.7",
  demissao: "M3 21V4h10v17M1.5 21h13M6 8h4M6 12h4M6 16h4M16 12.5h7M20.5 10l2.5 2.5-2.5 2.5",
  uniformes: "M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z",
  colaborador: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  ocorrencias: "M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6",
  exame: "M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  compra:
    "M6.08 2.28 2.28 4.56l1.52 3.8 2.28-.76v8.36h6.08V7.6l2.28.76 1.52-3.8-3.8-2.28a3.04 3.04 0 0 1-6.08 0zM13.2 14.8h1.8l1.1 5h5l1.3-3.7h-6.9M16.8 22h.01M21.2 22h.01",
  periodo: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9",
  tipoVenda:
    "M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4zM7.5 7.5h.01",
  bandeira: "M5 21V4M5 4h13l-2.5 4 2.5 4H5",
  maquininha:
    "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM9 5.5h6v3H9zM9.5 12.5h.01M12 12.5h.01M14.5 12.5h.01M9.5 15.5h.01M12 15.5h.01M14.5 15.5h.01M9.5 18.5h5",
  produto: "M12 2.5 3.5 6.8v10.4l8.5 4.3 8.5-4.3V6.8zM3.5 6.8 12 11.1l8.5-4.3M12 11.1v10.4M7.7 4.7l8.5 4.3v3.4",
  tipoPatrimonio: "M3 21V4h10v17M1.5 21h13M6 8h4M6 12h4M6 16h4M16 8h5M16 12h5M16 16h5",
  patrimonio:
    "M3 21V4h10v17M1.5 21h13M6 8h4M6 12h4M6 16h4M19.5 12v9M21.7 14.2h-3.4a1.7 1.7 0 0 0 0 3.4h2.4a1.7 1.7 0 0 1 0 3.4h-3.8",
  fichaTecnica:
    "M6 13.9A4 4 0 0 1 7.4 6a5.1 5.1 0 0 1 1.05-1.55 5 5 0 0 1 7.1 0A5.1 5.1 0 0 1 16.6 6 4 4 0 0 1 18 13.9V21H6zM6 17h12",
  computador:
    "M4.5 3h15A1.5 1.5 0 0 1 21 4.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3zM3 18h18M7 21h10",
};
export const iconeP = (d: string) => () => '<path d="' + d + '"/>';
const pessoaIcone = {
  cliente:
    '<circle cx="8.5" cy="7" r="3"/><path d="M2.5 20v-1a6 6 0 0 1 12 0v1M14 10h1.5l1 6h4.5l1-4H16M16.8 19h.01M20.2 19h.01"/>',
  fornecedor: '<circle cx="8.5" cy="7" r="3"/><path d="M2.5 20v-1a6 6 0 0 1 12 0v1M16 12h6M19.2 9l3 3-3 3"/>',
};
const fornecedorIcone = () => pessoaIcone.fornecedor;
const clienteIcone = () => pessoaIcone.cliente;

export const iconeLinha: Record<string, Record<string, IconeDaLinha>> = {
  "3:Cadastros Geral Produção": { "MER - Ficha Técnica de Produtos": iconeP(telaIcone.fichaTecnica) },
  "2:Lançamentos": {
    "DES - Despesas Colaboradores": "sigla",
    "DES - Folha de Pagamento Importação Contabilidade": "sigla",
  },
  "2:Relatórios": { "DES - Folha de Pagamento": "sigla" },
  "8:Relatórios": {
    "DES - Quadro de Lotação": () =>
      '<circle cx="8" cy="7" r="3"/><path d="M2 20v-1a6 6 0 0 1 12 0v1M16 9h5M16 13h5M16 17h3"/>',
    "DES - Mapa da Loja": () => '<path d="M3 10 12 4l9 6v10H3V10Z"/><path d="M9 20v-6h6v6"/>',
    "DES - Uniformes": iconeP(telaIcone.uniformes),
    "DES - Ocorrências": iconeP(telaIcone.ocorrencias),
    "DES - Cadastro Colaborador": iconeP(telaIcone.colaborador),
  },
  "0:Relatórios": {
    "VND - Fechamentos de Caixa": () =>
      site()
        .CicluzCaixa.icone()
        .replace(/^<svg[^>]*>/, "")
        .replace("</svg>", ""),
  },
  "2:Estoque": { "DES - Grupo Despesas": "sigla", "DES - Uniformes": iconeP(telaIcone.uniformes) },
  "3:Estoques": { "MER - Grupo Mercadorias": "sigla" },
  "4:Estoque": { "RET - Grupo Patrimônio": "sigla" },
  "0:Cadastros Geral": {
    "VND - Clientes": clienteIcone,
    "VND - Grupos de Vendas": "sigla",
    "VND - Tipos de Venda": iconeP(telaIcone.tipoVenda),
    "VND - Tipos de Bandeiras Cartões": iconeP(telaIcone.bandeira),
    "VND - Tipos de Operadoras Cartões": iconeP(telaIcone.maquininha),
    "VND - Computadores": iconeP(telaIcone.computador),
    "VND - Horário de Funcionamento": iconeP("M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"),
  },
  "1:Cadastros Geral": { "CNT - Grupos de Contas": "sigla" },
  "2:Cadastros Geral": { "DES - Grupos de Despesas": "sigla", "DES - Fornecedores": fornecedorIcone },
  "3:Cadastros Geral": {
    "MER - Grupos de Mercadorias": "sigla",
    "MER - Fornecedores": fornecedorIcone,
    "MER - Produtos": iconeP(telaIcone.produto),
  },
  "4:Cadastros Geral": {
    "RET - Grupos de Retiradas": "sigla",
    "RET - Tipos de Patrimônio": iconeP(telaIcone.tipoPatrimonio),
    "RET - Patrimônios": iconeP(telaIcone.patrimonio),
  },
  "8:Ponto Eletrônico": { "DES - Ponto Eletrônico Importação": "sigla" },
  "8:Processos": {
    "DES - Período de Teste": iconeP(telaIcone.periodo),
    "DES - Admissão / Contratação": iconeP(telaIcone.admissao),
    "DES - Demissão / Desligamento": iconeP(telaIcone.demissao),
    "DES - Capacitação / Desenvolvimento": iconeP(telaIcone.capacitacao),
  },
  "8:Lançamentos": {
    "DES - Contrato de Trabalho": () => pastaIcone.contratos,
    "DES - Emissão da Guia": iconeP(telaIcone.exame),
    "DES - Resultado de Exames": iconeP(telaIcone.exame),
    "DES - Uniformes Entrega (-) Recebimento (+)": iconeP(telaIcone.uniformes),
    "DES - Ocorrências": iconeP(telaIcone.ocorrencias),
  },
  "3:Relatórios": { "MER - Pedidos": () => site().CicluzComprasUI.ICONES.compras },
  "3:Lançamentos": {
    "MER - Pedido de Compra": () => site().CicluzComprasUI.ICONES.compras,
    "MER - Contagem de Estoque": () => site().CicluzComprasUI.ICONES.estoque,
  },
  "5:Lançamentos": {
    "CAR - Cartões Relatórios": iconeP(telaIcone.maquininha),
    "PDV - PDV Relatório": iconeP(telaIcone.computador),
  },
  "5:Relatórios": {
    "CAR - Cartões Relatórios": iconeP(telaIcone.maquininha),
    "PDV - PDV Relatório": iconeP(telaIcone.computador),
  },
};
