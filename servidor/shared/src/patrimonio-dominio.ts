// RET - Patrimônios — regras PURAS do cadastro (sem DOM, sem armazenamento, sem zod), escritas uma vez. O site antigo usa a cópia
// gerada dist/producao/patrimonio-dominio.js (window.CicluzPatrimonioDominio e module.exports), gerada por
// servidor/scripts/gerar-regras-patrimonio.mjs. Não edite o gerado; edite aqui e gere de novo. Testado em tests/patrimonio-dominio.cjs
// (contra a cópia gerada) e em servidor/tests/unidade/patrimonio-dominio.test.ts.
//
// Cadastro em seis etapas (17/11/2026). O registro do bem (cicluz-patrimonio-v1 → bens) ganha campos opcionais; os de hoje (nome,
// categoria, marca, modelo, numeroSerie, numeroPatrimonio, valor, localId, capacidade, medidas, energia, consumoHora, pecas,
// revisao, audio, ativo) continuam como estão, e a Produção segue lendo o mesmo dado. Só informação cadastral: nada aqui
// gera lançamento contábil, depreciação oficial, baixa contábil ou pagamento.
// Dinheiro em reais com 2 casas, como o valor do bem. Datas em ISO (AAAA-MM-DD) ou ''.
//
// Porte de JavaScript para TypeScript (09/12/2026) sem mudar regra: o dado salvo vem do aparelho e pode ter qualquer forma, então os
// campos de entrada são `unknown` (ou o tipo esperado) e as conversões implícitas do JavaScript foram mantidas de propósito
// (as asserções de tipo `as` somem no arquivo gerado; o código que roda é o mesmo de antes).

/** Opção de lista: [id, rótulo]. */
export type Opcao = [id: string, rotulo: string];
type Obj = { [chave: string]: unknown };

/** Capacidade de antes (um número e a unidade), lida como um ciclo por batida até o bem ser editado. */
export interface Capacidade { valor?: unknown; unidade?: unknown }
/** Ciclo de produção normalizado (P-71 F1). Número vazio = null; texto que não é número = NaN (a validação avisa). */
export interface Ciclo {
  id: string; tipo: string; unidade: string; utensilioId: string;
  minimo: number | null; maximo: number | null; tempoMin: number | null; tempoPor: string;
  pesoPecaMinG: number | null; pesoPecaMaxG: number | null;
}
/** "1 deste = quantidade daquele". */
export interface Equivalencia { utensilioId: string; quantidade: number | null }
export interface ResponsavelBem { colaboradorId: string; nome: string; cargo: string }
export interface Arquivo { id: string; name: string; type: string; size: number }
export interface Imagem extends Arquivo { tipo: string; principal: boolean }
export interface Documento extends Arquivo { tipo: string; data: string; descricao: string }
export interface Movimentacao { id: string; tipo: string; data: string; origem: string; destino: string; responsavel: string; motivo: string; obs: string }
export interface Manutencao {
  id: string; data: string; tipo: string; descricao: string; responsavel: string; pecas: string; custo: number | null;
  documento: Arquivo | null; documentoId: string; proxima: string; situacao: string;
}
/** Peça/componente: os campos de texto saem normalizados; o resto da linha (nome, valor…) fica como veio. */
export interface Peca {
  [chave: string]: unknown;
  nome?: unknown; valor?: unknown;
  codigo: string; tipo: string; serie: string; unidade: string; quantidade: number; situacao: string; obs: string; substituidaPor: string;
}
export interface Tecnicas { [chave: string]: unknown; anoFabricacao?: string | number | null }
export interface DimensoesFisicas { unidade?: unknown; altura?: unknown; largura?: unknown; profundidade?: unknown; peso?: unknown; pesoUnidade?: unknown }
export interface ConsumoGas { valor?: unknown; unidade?: unknown }
export interface Baixa { [chave: string]: unknown; motivo?: unknown; data?: unknown }
export interface Localizacao { [chave: string]: unknown; cnpj?: unknown }
export interface ResponsavelAtribuido { [chave: string]: unknown; tipo?: unknown; dataAtribuicao?: unknown }
export interface Financeiro {
  [chave: string]: unknown;
  tipoAquisicao?: unknown; dataAquisicao?: string; dataRecebimento?: string; dataOperacao?: string;
  valorAquisicao?: unknown; frete?: unknown; instalacao?: unknown; custosAdicionais?: unknown; descontos?: unknown;
}
export interface Contabil { [chave: string]: unknown; metodo?: unknown; valorResidual?: unknown; valorContabil?: unknown; vidaUtilMeses?: unknown; inicioDepreciacao?: unknown }
export interface Vigencia { [chave: string]: unknown; possui?: unknown; inicio?: string; fim?: string; valorSegurado?: unknown }
export interface ManutencaoPlano { [chave: string]: unknown; tipo?: unknown; custoEstimado?: unknown }
export interface Revisao { [chave: string]: unknown; ultima?: string; proxima?: string; intervaloMeses?: unknown }
export interface Inspecao { [chave: string]: unknown; resultado?: unknown; ultima?: string; proxima?: string }

/** Bem como está salvo (ou como a tela montou): todos os campos opcionais e de forma livre. */
export interface Bem {
  [chave: string]: unknown;
  id?: unknown; nome?: unknown; categoria?: unknown; numeroPatrimonio?: unknown; valor?: unknown;
  grupoRetId?: unknown; subgrupoRetId?: unknown; tipoId?: unknown; nomeMaquina?: unknown; descricao?: unknown;
  conservacao?: unknown; situacaoPatrimonial?: unknown; tipoBem?: unknown; natureza?: unknown; dataCadastro?: unknown;
  quantidade?: unknown; unidade?: unknown; energia?: unknown; potenciaW?: unknown;
  capacidade?: Capacidade | null; ciclos?: unknown; equivalencias?: unknown; utensiliosIds?: unknown; vinculados?: unknown;
  responsaveis?: unknown; materiais?: unknown; imagens?: unknown; documentos?: unknown; movimentacoes?: unknown; manutencoes?: unknown; pecas?: unknown;
  composto?: unknown; tecnicas?: Tecnicas | null; dimensoesFisicas?: DimensoesFisicas | null; consumoGas?: ConsumoGas | null;
  baixa?: Baixa | null; localizacao?: Localizacao | null; responsavel?: ResponsavelAtribuido | null;
  financeiro?: Financeiro | null; contabil?: Contabil | null; garantia?: Vigencia | null; seguro?: Vigencia | null;
  manutencao?: ManutencaoPlano | null; revisao?: Revisao | null; inspecao?: Inspecao | null;
  ativo?: unknown; consumoHora?: unknown; medidas?: { largura?: unknown; comprimento?: unknown } | null; audio?: { id?: unknown; type?: unknown; size?: unknown; seconds?: unknown } | null;
}
/** Bem depois de `normalizar`: as listas existem e os textos estão aparados. */
export interface BemNormalizado extends Bem {
  nomeMaquina: string; tipoId: string; nomeTecnico: string; descricao: string; codigoInterno: string; observacoes: string;
  unidade: string; quantidade: number | null; usadoNaProducao: boolean; informarEspecificacao: boolean;
  utensiliosIds: unknown[]; ciclos: Ciclo[]; equivalencias: Equivalencia[]; responsaveis: ResponsavelBem[]; materiais: string[];
  conjunto: boolean; composto: boolean; vinculados: unknown[]; imagens: Imagem[]; documentos: Documento[];
  movimentacoes: Movimentacao[]; manutencoes: Manutencao[]; pecas: Peca[];
}

/* ---------- Listas ---------- */
/** Categorias acrescentadas às 4 de hoje (Utensílio, Máquina, Equipamento, Mobiliário, que ficam como estão). */
/**
 * Categorias oferecidas no cadastro (18/11/2026). São as únicas que o seletor mostra; as antigas (abaixo) continuam
 * valendo para o que já foi cadastrado, sem conversão automática.
 */
export const CATEGORIAS_PATRIMONIO: Opcao[] = [['CIS', 'CIS - Estrutura Física'], ['UTS', 'UTS - Utensílios e Ferramentas'], ['MAC', 'MAC - Máquinas e Equipamentos'], ['MOB', 'MOB - Mobiliários / Balcões'], ['VE', 'VE - Veículos']];
/** Categorias em que se pergunta se o item é usado na produção (as novas MAC e MOB e as antigas equivalentes). */
export const CATEGORIAS_PRODUCAO: string[] = ['MAC', 'MOB', 'maquina', 'equipamento', 'mobiliario', 'industrial', 'cozinha', 'refrigeracao', 'eletrico', 'eletronico'];
/** Categorias de onde saem os utensílios que um equipamento usa. */
export const CATEGORIAS_UTENSILIO: string[] = ['UTS', 'utensilio'];
/** Unidade de medida do patrimônio e da capacidade de produção (um só conjunto, dois campos diferentes). */
export const UNIDADES_MEDIDA: Opcao[] = [['UN', 'UN - Unidade'], ['KG', 'KG - Quilo'], ['LT', 'LT - Litro'], ['MT', 'MT - Metro']];
export const UNIDADES_DIMENSAO: Opcao[] = [['m', 'm'], ['cm', 'cm']];
export const UNIDADES_PESO: Opcao[] = [['kg', 'kg'], ['g', 'g']];
/**
 * Voltagens oferecidas (19/11/2026). Os exemplos da reunião (110 V, 220 V, 220 V bifásico, 220 V trifásico, 380 V) mais 127 V e Bivolt,
 * comuns em equipamentos. A lista é de escolha: o que já estava digitado em cadastro antigo continua aparecendo como "(cadastro anterior)".
 * Não se presume que toda combinação de tensão e fases valha para todo equipamento: **a lista deve ser validada com o responsável técnico**.
 */
export const VOLTAGENS: string[] = ['110 V', '127 V', '220 V', '220 V bifásico', '220 V trifásico', '380 V', 'Bivolt (110/220 V)'];
export const TIPOS_ENERGIA: Opcao[] = [['gas', 'Gás'], ['eletrica', 'Elétrica'], ['solar', 'Solar']];
export const UNIDADES_GAS: Opcao[] = [['kg/h', 'kg/h'], ['m3/h', 'm³/h']];
/** Materiais oferecidos na especificação técnica (escolha múltipla; "Outro material" aceita texto livre). */
export const MATERIAIS: [grupo: string, materiais: string[]][] = [
  ['Metais', ['Aço inox 304', 'Aço inox 316', 'Aço carbono', 'Aço galvanizado', 'Alumínio', 'Ferro fundido', 'Cobre', 'Latão']],
  ['Plásticos e polímeros', ['Polipropileno', 'Polietileno', 'PVC', 'ABS', 'Acrílico', 'Policarbonato', 'Nylon']],
  ['Madeiras', ['MDF', 'MDP', 'Madeira maciça', 'Compensado', 'Madeira laminada']],
  ['Outros materiais', ['Vidro', 'Vidro temperado', 'Borracha', 'Silicone', 'Cerâmica', 'Porcelana', 'Concreto', 'Granito', 'Mármore', 'Couro', 'Tecido']],
];
export const CATEGORIAS_NOVAS: Opcao[] = [['informatica', 'Equipamentos de informática'], ['veiculo', 'Veículos'], ['imovel', 'Imóveis'], ['instalacao', 'Instalações'], ['ferramenta', 'Ferramentas'],
  ['industrial', 'Equipamentos industriais'], ['cozinha', 'Equipamentos de cozinha'], ['seguranca', 'Equipamentos de segurança'], ['refrigeracao', 'Equipamentos de refrigeração'],
  ['eletrico', 'Equipamentos elétricos'], ['eletronico', 'Equipamentos eletrônicos'], ['outros', 'Outros']];
export const TIPOS_BEM: Opcao[] = [['movel', 'Bem móvel'], ['imovel', 'Bem imóvel'], ['outro', 'Outro']];
export const NATUREZAS: Opcao[] = [['tangivel', 'Tangível'], ['intangivel', 'Intangível']];
export const SITUACOES: Opcao[] = [['ativo', 'Ativo'], ['inativo', 'Inativo'], ['manutencao', 'Em manutenção'], ['estoque', 'Em estoque'], ['emprestado', 'Emprestado'], ['baixado', 'Baixado']];
export const CONSERVACAO: Opcao[] = [['novo', 'Novo'], ['excelente', 'Excelente'], ['bom', 'Bom'], ['regular', 'Regular'], ['ruim', 'Ruim'], ['inutilizavel', 'Inutilizável']];
export const TIPOS_IMAGEM: Opcao[] = [['frontal', 'Foto frontal'], ['traseira', 'Foto traseira'], ['lateral', 'Foto lateral'], ['etiqueta', 'Etiqueta patrimonial'], ['serie', 'Número de série'],
  ['placa', 'Placa de identificação'], ['componentes', 'Foto de componentes'], ['avarias', 'Foto de avarias'], ['outra', 'Outras imagens']];
export const TIPOS_DOCUMENTO: Opcao[] = [['nota-fiscal', 'Nota fiscal'], ['comprovante', 'Comprovante de compra'], ['garantia', 'Certificado de garantia'], ['manual', 'Manual técnico'], ['contrato', 'Contrato'],
  ['laudo', 'Laudo'], ['inspecao', 'Certificado de inspeção'], ['propriedade', 'Documento de propriedade'], ['manutencao', 'Documento de manutenção'], ['outro', 'Outros documentos']];
export const TIPOS_RESPONSABILIDADE: Opcao[] = [['uso', 'Responsável pelo uso'], ['guarda', 'Responsável pela guarda'], ['tecnico', 'Responsável técnico'], ['administrativo', 'Responsável administrativo']];
export const TIPOS_MOVIMENTACAO: Opcao[] = [['transf-unidade', 'Transferência entre unidades'], ['transf-setor', 'Transferência entre setores'], ['responsavel', 'Mudança de responsável'], ['emprestimo', 'Empréstimo'],
  ['devolucao', 'Devolução'], ['envio-manutencao', 'Envio para manutenção'], ['retorno-manutencao', 'Retorno da manutenção']];
export const TIPOS_AQUISICAO: Opcao[] = [['compra', 'Compra'], ['doacao', 'Doação'], ['transferencia', 'Transferência'], ['producao', 'Produção própria'], ['permuta', 'Permuta'], ['arrendamento', 'Arrendamento'], ['outros', 'Outros']];
export const METODOS_DEPRECIACAO: Opcao[] = [['linear', 'Linear'], ['outro', 'Outro método'], ['nao', 'Não depreciável']];
export const TIPOS_MANUTENCAO: Opcao[] = [['preventiva', 'Preventiva'], ['corretiva', 'Corretiva'], ['preditiva', 'Preditiva'], ['inspecao', 'Inspeção'], ['calibracao', 'Calibração'], ['limpeza', 'Limpeza técnica'], ['outros', 'Outros']];
export const SITUACOES_MANUTENCAO: Opcao[] = [['agendada', 'Agendada'], ['realizada', 'Realizada'], ['cancelada', 'Cancelada']];
export const SITUACOES_PECA: Opcao[] = [['ativo', 'Ativa'], ['substituido', 'Substituída'], ['baixado', 'Baixada']];
export const MOTIVOS_BAIXA: Opcao[] = [['venda', 'Venda'], ['doacao', 'Doação'], ['descarte', 'Descarte'], ['perda', 'Perda'], ['furto', 'Roubo ou furto'], ['sinistro', 'Sinistro'], ['obsolescencia', 'Obsolescência'],
  ['sucateamento', 'Sucateamento'], ['outros', 'Outras baixas']];
export const RESULTADOS_INSPECAO: Opcao[] = [['aprovado', 'Aprovado'], ['ressalvas', 'Aprovado com ressalvas'], ['reprovado', 'Reprovado'], ['pendente', 'Pendente']];
export const TIPOS_ARQUIVO_IMAGEM: string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const TIPOS_ARQUIVO_DOCUMENTO: string[] = ['application/pdf', ...TIPOS_ARQUIVO_IMAGEM];
export const LIMITES = { imagens: 20, documentos: 30, tamanhoArquivo: 10 * 1024 * 1024 };

/** Características técnicas que fazem sentido por categoria (as demais ficam fora da tela). */
export const TECNICAS: Opcao[] = [
  ['fabricante', 'Fabricante'], ['modeloTecnico', 'Modelo técnico'], ['serieTecnica', 'Número de série'], ['anoFabricacao', 'Ano de fabricação'], ['capacidade', 'Capacidade nominal'],
  ['potencia', 'Potência'], ['voltagem', 'Voltagem'], ['frequencia', 'Frequência elétrica'], ['dimensoes', 'Dimensões'], ['peso', 'Peso'], ['material', 'Material'], ['cor', 'Cor'],
  ['consumo', 'Consumo energético'], ['especificacoes', 'Especificações técnicas'], ['observacoes', 'Observações técnicas'],
];
const BASE_TECNICA = ['fabricante', 'modeloTecnico', 'especificacoes', 'observacoes'];
/**
 * Campos que saíram da tela (18/11/2026): Modelo técnico e Capacidade nominal foram retirados, e Dimensões, Material,
 * Consumo energético e Potência passaram a ter campos próprios (altura/largura/profundidade, materiais, tipo de energia).
 * O que já estava salvo continua no cadastro e aparece na ficha; só não é mais editado aqui.
 */
export const TECNICAS_OCULTAS: string[] = ['modeloTecnico', 'capacidade', 'dimensoes', 'material', 'consumo', 'potencia', 'serieTecnica', 'peso'];
// Objeto literal comum (como no JavaScript de antes): a busca por categoria passa pelo protótipo do objeto.
const POR_CATEGORIA: Record<string, string[]> = {
  informatica: ['serieTecnica', 'anoFabricacao', 'voltagem', 'potencia', 'consumo', 'cor', 'peso', 'dimensoes'],
  eletronico: ['serieTecnica', 'anoFabricacao', 'voltagem', 'potencia', 'consumo', 'cor', 'peso', 'dimensoes'],
  veiculo: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'peso', 'cor', 'dimensoes'],
  imovel: ['anoFabricacao', 'dimensoes', 'material', 'capacidade'],
  instalacao: ['anoFabricacao', 'dimensoes', 'material', 'capacidade', 'potencia', 'voltagem'],
  mobiliario: ['dimensoes', 'peso', 'material', 'cor'],
  utensilio: ['dimensoes', 'peso', 'material', 'cor', 'capacidade'],
  ferramenta: ['serieTecnica', 'peso', 'material', 'potencia', 'voltagem', 'dimensoes'],
  seguranca: ['serieTecnica', 'anoFabricacao', 'voltagem', 'potencia', 'dimensoes'],
  CIS: ['anoFabricacao', 'dimensoes', 'material', 'capacidade'],
  UTS: ['dimensoes', 'peso', 'material', 'cor', 'capacidade'],
  MAC: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso', 'material'],
  MOB: ['dimensoes', 'peso', 'material', 'cor'],
  VE: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'peso', 'cor', 'dimensoes'],
  maquina: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso', 'material'],
  equipamento: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso', 'material'],
  industrial: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso', 'material'],
  cozinha: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso', 'material'],
  refrigeracao: ['serieTecnica', 'anoFabricacao', 'capacidade', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso'],
  eletrico: ['serieTecnica', 'anoFabricacao', 'potencia', 'voltagem', 'frequencia', 'consumo', 'dimensoes', 'peso'],
};
/** Chaves das características técnicas relevantes para a categoria; categoria desconhecida ou "Outros" mostra todas. */
export function camposTecnicos(categoria: unknown): string[] {
  const extra = POR_CATEGORIA[categoria as string];
  if (!extra) return TECNICAS.map(([k]) => k);
  return TECNICAS.map(([k]) => k).filter((k) => BASE_TECNICA.includes(k) || extra.includes(k));
}

/* ---------- Utilidades ---------- */
const txt = (v: unknown): string => String(v == null ? '' : v).trim();
export const r2 = (n: unknown): number => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const centavos = (n: unknown): number => Math.round(Number(n) * 100);
export const dataValida = (iso: unknown): boolean => {
  // `exec` converte o valor em texto sozinho (como antes); a asserção só informa o tipo.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '') as string); if (!m) return false;
  const a = Number(m[1]); const me = Number(m[2]); const d = Number(m[3]);
  const dt = new Date(a, me - 1, d); return dt.getFullYear() === a && dt.getMonth() === me - 1 && dt.getDate() === d;
};
const naLista = (opcoes: readonly Opcao[], v: unknown): boolean => opcoes.some(([id]) => id === v);
/** `lista.includes(v)` com v de qualquer tipo (só compara; a asserção só informa o tipo). */
const inclui = (l: readonly string[], v: unknown): boolean => l.includes(v as string);
/** `v > 0` do JavaScript, com a mesma conversão de antes (null → 0, texto numérico → número, o resto → NaN). */
const pos = (v: unknown): boolean => (v as number) > 0;
const inteiroPositivo = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1;
const dinheiroRuim = (n: unknown): boolean => n != null && !(typeof n === 'number' && Number.isFinite(n) && n >= 0);
const diasEntre = (a: string, b: string): number => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);

/* ---------- Totais ---------- */
/** Total da linha de peça: quantidade × valor unitário, em centavos exatos (sem erro de ponto flutuante). */
export const totalPeca = (p: { valor?: unknown; quantidade?: unknown } | null | undefined): number | null =>
  (p && p.valor != null ? r2((centavos(p.valor) * (Number(p.quantidade) || 1)) / 100) : null);
/** Indicadores: tipos de componentes (linhas) ≠ unidades físicas (soma das quantidades). Situação vazia vale como ativa. */
export function totaisComponentes(pecas: unknown): { tipos: number; unidades: number; ativos: number; substituidos: number; valor: number } {
  const l = (Array.isArray(pecas) ? pecas : []) as Obj[];
  const sit = (p: Obj): unknown => p['situacao'] || 'ativo';
  return {
    tipos: l.length,
    unidades: l.reduce((s, p) => s + (inteiroPositivo(Number(p['quantidade'])) ? Number(p['quantidade']) : 1), 0),
    ativos: l.filter((p) => sit(p) === 'ativo').length,
    substituidos: l.filter((p) => sit(p) === 'substituido').length,
    valor: r2(l.reduce((s, p) => s + (totalPeca(p) || 0), 0)),
  };
}
/** Valor total de aquisição = aquisição + frete + instalação + custos adicionais − descontos (informativo; não lança nada). */
export function valorTotalAquisicao(f: Financeiro | null | undefined): number {
  const x: Financeiro = f || {};
  return r2(((centavos(x.valorAquisicao || 0) + centavos(x.frete || 0) + centavos(x.instalacao || 0) + centavos(x.custosAdicionais || 0)) - centavos(x.descontos || 0)) / 100);
}
/** Prazo restante de garantia ou seguro: { dias, texto } ou null sem datas válidas. */
export function prazoRestante(inicio: string | null | undefined, fim: string | null | undefined, hoje: string | null | undefined): { dias: number; texto: string } | null {
  if (!dataValida(fim) || !dataValida(hoje)) return null;
  const f = fim as string; const h = hoje as string;
  if (inicio && dataValida(inicio) && h < inicio) return { dias: diasEntre(h, inicio), texto: 'Começa em ' + diasEntre(h, inicio) + ' dia(s)' };
  const d = diasEntre(h, f);
  if (d < 0) return { dias: d, texto: 'Vencida há ' + Math.abs(d) + ' dia(s)' };
  if (d === 0) return { dias: 0, texto: 'Vence hoje' };
  return { dias: d, texto: 'Vence em ' + d + ' dia(s)' };
}
/** Próximo número de patrimônio livre (PAT-000001…), a partir dos já existentes: nunca repete. */
export function proximoNumero(bens: readonly Bem[] | null | undefined, prefixo = 'PAT-'): string {
  const usados = new Set((bens || []).map((b) => txt(b.numeroPatrimonio)));
  let maior = 0;
  (bens || []).forEach((b) => { const m = new RegExp('^' + prefixo + '(\\d+)$').exec(txt(b.numeroPatrimonio)); if (m) maior = Math.max(maior, Number(m[1])); });
  let n = maior + 1; let s = prefixo + String(n).padStart(6, '0');
  while (usados.has(s)) { n++; s = prefixo + String(n).padStart(6, '0'); }
  return s;
}

/* ---------- Composição por outros bens ---------- */
/** true se vincular `filhos` ao bem `id` criaria um ciclo (o bem se alcança por seus vinculados) ou vínculo consigo mesmo. */
export function criaCiclo(bens: readonly Bem[] | null | undefined, id: unknown, filhos: readonly unknown[] | null | undefined): boolean {
  const por = new Map<unknown, Bem>((bens || []).map((b) => [b.id, b]));
  const visto = new Set<unknown>();
  const pilha: unknown[] = [...(filhos || [])];
  while (pilha.length) {
    const x = pilha.pop();
    if (x === id) return true;
    if (visto.has(x)) continue;
    visto.add(x);
    const b = por.get(x);
    if (b && Array.isArray(b.vinculados)) pilha.push(...(b.vinculados as unknown[]));
  }
  return false;
}
/** Valor de um conjunto sem dupla contagem: o valor dos bens vinculados é só informativo; não entra no valor do bem. */
export const valorDoConjunto = (b: Bem | null | undefined): number => (b && b.valor != null ? r2(b.valor) : 0);

/* ---------- Normalização (formato salvo) ---------- */
/** O valor se for lista; senão, lista vazia. O tipo dos itens é o esperado: a forma real de cada item é conferida por quem usa. */
const lista = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? v : []) as T[];

/* ---------- Ciclos de produção e equivalência de utensílios (Produção Inteligente, P-71 F1, 01/12/2026) ----------
 * Equipamento é o que transforma; utensílio (assadeira, bacia) é suporte e serve de unidade de capacidade. Um equipamento pode ter
 * vários ciclos: por batida/fornada (discreto) ou contínuo (por tempo); unidade kg, g, litro, unidade ou um utensílio cadastrado;
 * mínimo e máximo por ciclo; tempo por ciclo ou por unidade. Ex.: masseira 3 a 40 kg; forno turbo até 8 assadeiras 60x70 (ou 16 de
 * 35x70, pela equivalência); divisora 30 pedaços de 20 a 100 g. O bem gravado antes com uma "capacidade" é lido como um ciclo por
 * batida (máximo = a capacidade) até ser editado; ao salvar, a tela grava só os ciclos. */
export const TIPOS_CICLO: Opcao[] = [['discreto', 'Batida/fornada'], ['continuo', 'Contínuo']];
export const UNIDADES_CICLO: Opcao[] = [['KG', 'kg'], ['G', 'g'], ['LT', 'litro'], ['UN', 'unidade'], ['UTS', 'utensílio']];
export const TEMPO_POR: Opcao[] = [['ciclo', 'por ciclo'], ['unidade', 'por unidade']];
// Vazio = null; texto que não é número fica NaN para a validação avisar (não some em silêncio).
const numOuNulo = (v: unknown): number | null => (v == null || txt(v) === '' ? null : Number(v));
type CicloBruto = { [K in keyof Ciclo]?: unknown };
export function normalizarCiclo(c: unknown): Ciclo {
  const o = (c && typeof c === 'object' ? c : {}) as CicloBruto;
  const unidade = (naLista(UNIDADES_CICLO, o.unidade) ? o.unidade : '') as string;
  return {
    id: txt(o.id), tipo: (naLista(TIPOS_CICLO, o.tipo) ? o.tipo : 'discreto') as string, unidade, utensilioId: unidade === 'UTS' ? txt(o.utensilioId) : '',
    minimo: numOuNulo(o.minimo), maximo: numOuNulo(o.maximo), tempoMin: numOuNulo(o.tempoMin), tempoPor: (naLista(TEMPO_POR, o.tempoPor) ? o.tempoPor : 'ciclo') as string,
    pesoPecaMinG: unidade === 'UN' ? numOuNulo(o.pesoPecaMinG) : null, pesoPecaMaxG: unidade === 'UN' ? numOuNulo(o.pesoPecaMaxG) : null,
  };
}
/** Ciclos do bem; o de antes (uma capacidade, sem ciclos) vira um ciclo por batida com máximo = a capacidade. */
export function ciclosDoBem(b: Bem | null | undefined): Ciclo[] {
  if (!b) return [];
  const proprios = lista(b.ciclos).map(normalizarCiclo);
  if (proprios.length) return proprios;
  const cap = b.capacidade;
  if (cap && Number(cap.valor) > 0 && naLista(UNIDADES_CICLO, cap.unidade)) return [normalizarCiclo({ id: 'capacidade', tipo: 'discreto', unidade: cap.unidade, maximo: cap.valor })];
  return [];
}
/** Mensagem do primeiro problema do ciclo ('' = em ordem). n = posição (1, 2…) para a mensagem. */
export function validarCiclo(c: Ciclo, { bens = [], n = 1 }: { bens?: readonly Bem[]; n?: number } = {}): string {
  const q = 'Ciclo ' + n + ': ';
  if ((['minimo', 'maximo', 'tempoMin', 'pesoPecaMinG', 'pesoPecaMaxG'] as const).some((k) => Number.isNaN(c[k]))) return q + 'confira os números (use vírgula para decimais).';
  if (!naLista(TIPOS_CICLO, c.tipo)) return q + 'escolha o tipo.';
  if (!c.unidade) return q + 'escolha a unidade.';
  if (c.unidade === 'UTS') {
    if (!c.utensilioId) return q + 'escolha o utensílio.';
    const u = bens.find((x) => x.id === c.utensilioId);
    if (!u) return q + 'o utensílio escolhido não existe mais.';
    if (!inclui(CATEGORIAS_UTENSILIO, u.categoria)) return q + 'o item escolhido não é um utensílio.';
  }
  if (!pos(c.maximo)) return q + (c.tipo === 'continuo' ? 'informe quanto produz no tempo do ciclo.' : 'informe a capacidade máxima.');
  if (c.minimo != null && (c.minimo < 0 || c.minimo > (c.maximo as number))) return q + 'o mínimo deve ficar entre zero e o máximo.';
  if (c.tempoMin != null && !(c.tempoMin > 0)) return q + 'o tempo deve ser maior que zero.';
  if (c.tipo === 'continuo' && !pos(c.tempoMin)) return q + 'no contínuo, informe o tempo em que produz o máximo.';
  if (c.pesoPecaMinG != null || c.pesoPecaMaxG != null) {
    if (!pos(c.pesoPecaMinG) || !pos(c.pesoPecaMaxG)) return q + 'informe o peso do pedaço de e até (g).';
    if ((c.pesoPecaMinG as number) > (c.pesoPecaMaxG as number)) return q + 'o peso do pedaço "de" não pode passar do "até".';
  }
  return '';
}
/** Equivalência do utensílio: "1 deste = quantidade daquele" (ex.: 1 assadeira 60x70 = 2 de 35x70). */
const normalizarEquivalencias = (v: unknown): Equivalencia[] =>
  lista<Obj | null>(v).filter((e) => e && txt(e['utensilioId'])).map((e) => ({ utensilioId: txt((e as Obj)['utensilioId']), quantidade: numOuNulo((e as Obj)['quantidade']) }));
export function validarEquivalencias(b: Bem, bens: readonly Bem[] = []): string {
  const vistos = new Set<unknown>();
  for (const e of lista<Equivalencia>(b.equivalencias)) {
    if (e.utensilioId === b.id) return 'Um utensílio não equivale a ele mesmo.';
    const u = bens.find((x) => x.id === e.utensilioId);
    if (!u) return 'Um utensílio da equivalência não existe mais.';
    if (!inclui(CATEGORIAS_UTENSILIO, u.categoria)) return 'A equivalência só vale entre utensílios.';
    if (vistos.has(e.utensilioId)) return 'O mesmo utensílio aparece duas vezes na equivalência.';
    vistos.add(e.utensilioId);
    if (!pos(e.quantidade)) return 'Na equivalência, informe quantos daquele utensílio valem um deste.';
  }
  return '';
}
/** Quantos "para" valem 1 "de" (direto ou pelo caminho inverso); null se não há equivalência cadastrada. */
export function fatorUtensilio(deId: unknown, paraId: unknown, bens: readonly Bem[] = []): number | null {
  if (!deId || !paraId) return null;
  if (deId === paraId) return 1;
  const por = (id: unknown): Bem | undefined => bens.find((x) => x.id === id);
  const de = por(deId);
  const direto = lista<Equivalencia>(de && de.equivalencias).find((e) => e.utensilioId === paraId);
  if (direto && pos(direto.quantidade)) return direto.quantidade;
  const para = por(paraId);
  const inverso = lista<Equivalencia>(para && para.equivalencias).find((e) => e.utensilioId === deId);
  if (inverso && pos(inverso.quantidade)) return 1 / (inverso.quantidade as number);
  return null;
}
const numBR = (v: unknown): string => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
/** O ciclo em uma linha (lista, resumo, ficha): "Por batida: 3 a 40 kg · 12 min por ciclo". nomeBem(id) dá o nome do utensílio. */
export function textoCiclo(c: Ciclo | null | undefined, nomeBem: (id: string) => string = () => ''): string {
  if (!c || !pos(c.maximo)) return '';
  const un = c.unidade === 'UTS' ? (nomeBem(c.utensilioId) || 'utensílio') : (UNIDADES_CICLO.find(([k]) => k === c.unidade) || [undefined, ''])[1];
  const faixa = c.minimo != null && c.minimo > 0 ? numBR(c.minimo) + ' a ' + numBR(c.maximo) : 'até ' + numBR(c.maximo);
  const peca = c.pesoPecaMinG != null && c.pesoPecaMaxG != null ? ' (pedaço de ' + numBR(c.pesoPecaMinG) + ' a ' + numBR(c.pesoPecaMaxG) + ' g)' : '';
  if (c.tipo === 'continuo') return 'Contínuo: ' + faixa + ' ' + un + ' a cada ' + numBR(c.tempoMin) + ' min' + peca;
  const tempo = c.tempoMin != null ? ' · ' + numBR(c.tempoMin) + ' min ' + (c.tempoPor === 'unidade' ? 'por unidade' : 'por ciclo') : '';
  return 'Por batida/fornada: ' + faixa + ' ' + un + peca + tempo;
}
/** Máximo do ciclo em outro utensílio (ex.: forno de 8 assadeiras 60x70 = 16 de 35x70); null se não converte. */
export function maximoNoUtensilio(ciclo: Ciclo | null | undefined, utensilioId: unknown, bens: readonly Bem[] = []): number | null {
  if (!ciclo || ciclo.unidade !== 'UTS' || !pos(ciclo.maximo)) return null;
  const f = fatorUtensilio(ciclo.utensilioId, utensilioId, bens);
  return f == null ? null : r2((ciclo.maximo as number) * f);
}
export function normalizar(b: Bem): BemNormalizado {
  const o = { ...b } as BemNormalizado;
  const inteiro = (v: unknown): number | null => (txt(v) === '' ? null : Number(v));
  const din = (v: unknown): number | null => (v == null || txt(v) === '' ? null : r2(Number(v)));
  o.nomeMaquina = txt(o.nomeMaquina); // Nome da máquina (P-64 E2, 29/11/2026): o nome configurado no computador, o mesmo que chega no histórico de vendas
  o.tipoId = txt(o.tipoId); // Tipo do bem (Notebook, Computador, Celular…): id de um item da lista editável do cadastro, opcional
  o.nomeTecnico = txt(o.nomeTecnico); o.descricao = txt(o.descricao); o.codigoInterno = txt(o.codigoInterno); o.observacoes = txt(o.observacoes);
  o.unidade = txt(o.unidade); o.quantidade = inteiro(o.quantidade);
  // Dados do cadastro de 18/11/2026 (todos opcionais; cadastro antigo abre e salva igual).
  o.usadoNaProducao = Boolean(o.usadoNaProducao); o.informarEspecificacao = Boolean(o.informarEspecificacao);
  o.utensiliosIds = [...new Set(lista(o.utensiliosIds).filter(Boolean))];
  // Ciclos de produção e equivalência (P-71 F1): campos novos, opcionais; o bem antigo continua com `capacidade` até ser editado.
  o.ciclos = lista(o.ciclos).map(normalizarCiclo);
  o.equivalencias = normalizarEquivalencias(o.equivalencias);
  // Responsáveis (19/11/2026): colaboradores vinculados ao local, por id; o campo antigo "responsavel" continua sendo o primeiro.
  o.responsaveis = lista<Obj | null>(o.responsaveis).filter((r) => r && (r['colaboradorId'] || txt(r['nome'])))
    .map((r) => { const x = r as Obj; return { colaboradorId: (x['colaboradorId'] || '') as string, nome: txt(x['nome']), cargo: txt(x['cargo']) }; });
  o.materiais = lista(o.materiais).map(txt).filter((m, i, a) => m && a.findIndex((x) => x.toLowerCase() === m.toLowerCase()) === i);
  o.conjunto = Boolean(o.conjunto); o.composto = Boolean(o.composto);
  o.vinculados = [...new Set(lista(o.vinculados).filter(Boolean))];
  o.imagens = lista<Obj>(o.imagens).map((i) => ({ id: i['id'] as string, name: txt(i['name']), type: (i['type'] || '') as string, size: (i['size'] || 0) as number, tipo: (i['tipo'] || '') as string, principal: Boolean(i['principal']) })).filter((i) => i.id);
  if (o.imagens.length && !o.imagens.some((i) => i.principal)) (o.imagens[0] as Imagem).principal = true;
  if (o.imagens.filter((i) => i.principal).length > 1) { let achou = false; o.imagens.forEach((i) => { if (i.principal && achou) i.principal = false; else if (i.principal) achou = true; }); }
  o.documentos = lista<Obj>(o.documentos).map((d) => ({ id: d['id'] as string, name: txt(d['name']), type: (d['type'] || '') as string, size: (d['size'] || 0) as number, tipo: (d['tipo'] || '') as string, data: txt(d['data']), descricao: txt(d['descricao']) })).filter((d) => d.id);
  o.movimentacoes = lista<Obj>(o.movimentacoes).map((m) => ({ id: m['id'] as string, tipo: (m['tipo'] || '') as string, data: txt(m['data']), origem: txt(m['origem']), destino: txt(m['destino']), responsavel: txt(m['responsavel']), motivo: txt(m['motivo']), obs: txt(m['obs']) }));
  o.manutencoes = lista<Obj>(o.manutencoes).map((m) => {
    const doc = m['documento'] as Obj | null | undefined;
    return { id: m['id'] as string, data: txt(m['data']), tipo: (m['tipo'] || '') as string, descricao: txt(m['descricao']), responsavel: txt(m['responsavel']), pecas: txt(m['pecas']), custo: din(m['custo']),
      documento: doc && doc['id'] ? { id: doc['id'] as string, name: txt(doc['name']), type: (doc['type'] || '') as string, size: (doc['size'] || 0) as number } : null,
      // O documento escolhido na manutenção (um dos anexados em Aquisição › Documentos), pelo id. Antes a limpeza o perdia (achado de 09/12/2026).
      documentoId: txt(m['documentoId']) || (doc && doc['id'] ? String(doc['id']) : ''), proxima: txt(m['proxima']), situacao: (m['situacao'] || 'realizada') as string };
  });
  o.pecas = lista<Obj>(o.pecas).map((p) => ({ ...p, codigo: txt(p['codigo']), tipo: txt(p['tipo']), serie: txt(p['serie']), unidade: txt(p['unidade']), quantidade: p['quantidade'] == null || txt(p['quantidade']) === '' ? 1 : Number(p['quantidade']),
    situacao: (p['situacao'] || 'ativo') as string, obs: txt(p['obs']), substituidaPor: txt(p['substituidaPor']) }));
  return o;
}

/* ---------- Validação por etapa ---------- */
/** Contexto da validação. cnpjValid: a conferência de CNPJ do site (validacao-de-campos.ts); hoje em ISO. */
export interface ContextoValidacao {
  bens?: readonly Bem[];
  cnpjValid?: (cnpj: string) => boolean;
  hoje?: string;
  /** false no Cadastro Simples (27/11/2026): a categoria só é pedida quando o Cadastro completo está ligado. */
  categoriaObrigatoria?: boolean;
  /** Bloco 1 do Formulário de Cadastro de Patrimônio (P-65): grupo, tipo, plaqueta, descrição, conservação e situação. */
  dadosObrigatorios?: boolean;
}
/**
 * Uma mensagem por etapa ('' = em ordem). Obrigatórios: nome simplificado e categoria; o resto depende do que for
 * preenchido (um imóvel não precisa de marca nem série). ctx = { bens, cnpjValid, hoje }.
 */
/** categoriaObrigatoria: false no Cadastro Simples (27/11/2026): a categoria só é pedida quando o Cadastro completo está ligado. */
export function validar(b: BemNormalizado, { bens = [], cnpjValid = () => true, hoje = new Date().toISOString().slice(0, 10), categoriaObrigatoria = true, dadosObrigatorios = false }: ContextoValidacao = {}): string[] {
  const o = b;
  const etapa1 = (): string => {
    if (!txt(o.nome)) return 'Informe o nome simplificado.';
    // Bloco 1 do Formulário de Cadastro de Patrimônio (P-65, 29/11/2026, Rodrigo): sempre aberto e obrigatório.
    if (dadosObrigatorios) {
      if (!txt(o.grupoRetId) || !txt(o.subgrupoRetId)) return 'Escolha o grupo.';
      if (!txt(o.tipoId)) return 'Escolha o tipo.';
      if (!txt(o.numeroPatrimonio)) return 'Informe o número do patrimônio (plaqueta).';
      if (!txt(o.descricao)) return 'Informe a descrição.';
      if (!txt(o.conservacao)) return 'Escolha o estado de conservação.';
      if (!txt(o.situacaoPatrimonial)) return 'Escolha a situação patrimonial.';
      if (txt(o.subgrupoRetId) === SUBGRUPO_INFORMATICA && !txt(o.nomeMaquina)) return 'Informe o nome da máquina: é obrigatório para bem de Informática.';
    }
    if (!o.categoria && categoriaObrigatoria) return 'Escolha a categoria.';
    if (o.capacidade && o.capacidade.valor != null && !pos(o.capacidade.valor)) return 'A capacidade de produção deve ser maior que zero.';
    for (const [i, c] of lista<Ciclo>(o.ciclos).entries()) { const erro = validarCiclo(c, { bens, n: i + 1 }); if (erro) return erro; }
    const erroEq = validarEquivalencias(o, bens); if (erroEq) return erroEq;
    for (const u of lista(o.utensiliosIds)) {
      if (u === o.id) return 'Um patrimônio não pode usar a si mesmo como utensílio.';
      if (!bens.some((x) => x.id === u)) return 'Um utensílio selecionado não existe mais.';
    }
    // Especificação técnica (fica na etapa 1 desde 19/11/2026)
    const t: Tecnicas = o.tecnicas || {};
    const dm = o.dimensoesFisicas;
    if (dm) {
      if (dm.unidade && !naLista(UNIDADES_DIMENSAO, dm.unidade)) return 'Unidade das dimensões inválida.';
      for (const [k, rot] of [['altura', 'A altura'], ['largura', 'A largura'], ['profundidade', 'A profundidade'], ['peso', 'O peso']] as const) if (dm[k] != null && !(typeof dm[k] === 'number' && pos(dm[k]))) return rot + ' deve ser um número maior que zero.';
      if (dm.pesoUnidade && !naLista(UNIDADES_PESO, dm.pesoUnidade)) return 'Unidade do peso inválida.';
    }
    if (lista<string>(o.materiais).some((m) => m.length > 80)) return 'O nome de cada material deve ter no máximo 80 caracteres.';
    if (o.energia && !inclui(['nenhuma', 'gas', 'eletrica', 'solar'], o.energia)) return 'Tipo de energia inválido.';
    const g = o.consumoGas;
    if (g && g.valor != null) { if (!(typeof g.valor === 'number' && g.valor > 0)) return 'O consumo de gás por hora deve ser um número maior que zero.'; if (!naLista(UNIDADES_GAS, g.unidade)) return 'Escolha a unidade do consumo de gás (kg/h ou m³/h).'; }
    if (o.potenciaW != null && !(typeof o.potenciaW === 'number' && o.potenciaW > 0)) return 'A potência elétrica deve ser um número maior que zero.';
    if (t.anoFabricacao && !(Number.isInteger(Number(t.anoFabricacao)) && +t.anoFabricacao >= 1800 && +t.anoFabricacao <= +hoje.slice(0, 4) + 1)) return 'Ano de fabricação inválido.';
    const np = txt(o.numeroPatrimonio);
    if (np && bens.some((x) => x.id !== o.id && txt(x.numeroPatrimonio).toLowerCase() === np.toLowerCase())) return 'Já existe um bem com o número de patrimônio ' + np + '.';
    if (dinheiroRuim(o.valor)) return 'O valor do patrimônio não pode ser negativo.';
    if (o.quantidade != null && !inteiroPositivo(o.quantidade)) return 'A quantidade deve ser um número inteiro a partir de 1.';
    if (o.quantidade != null && !txt(o.unidade)) return 'Informe a unidade de medida da quantidade.';
    if (o.tipoBem && !naLista(TIPOS_BEM, o.tipoBem)) return 'Tipo de bem inválido.';
    if (o.natureza && !naLista(NATUREZAS, o.natureza)) return 'Natureza inválida.';
    if (o.situacaoPatrimonial && !naLista(SITUACOES, o.situacaoPatrimonial)) return 'Situação patrimonial inválida.';
    if (o.conservacao && !naLista(CONSERVACAO, o.conservacao)) return 'Estado de conservação inválido.';
    if (o.dataCadastro && !dataValida(o.dataCadastro)) return 'Data de cadastro inválida.';
    if (o.situacaoPatrimonial === 'baixado' && !(o.baixa && o.baixa.motivo && dataValida(o.baixa.data))) return 'Para marcar como baixado, registre a baixa patrimonial (motivo e data) pelo botão Baixar da lista ou da ficha.';
    return '';
  };
  const etapa2 = (): string => {
    if (o.imagens.length > LIMITES.imagens) return 'No máximo ' + LIMITES.imagens + ' imagens por patrimônio.';
    for (const i of o.imagens) {
      if (i.tipo && !naLista(TIPOS_IMAGEM, i.tipo)) return 'Tipo de imagem inválido.';
      if (i.type && !TIPOS_ARQUIVO_IMAGEM.includes(i.type)) return 'A imagem ' + i.name + ' não está em um formato aceito (JPEG, PNG ou WebP).';
      if (i.size > LIMITES.tamanhoArquivo) return 'A imagem ' + i.name + ' passa de 10 MB.';
    }
    if (o.documentos.length > LIMITES.documentos) return 'No máximo ' + LIMITES.documentos + ' documentos por patrimônio.';
    for (const d of o.documentos) {
      if (d.tipo && !naLista(TIPOS_DOCUMENTO, d.tipo)) return 'Tipo de documento inválido.';
      if (d.type && !TIPOS_ARQUIVO_DOCUMENTO.includes(d.type)) return 'O documento ' + d.name + ' não está em um formato aceito (PDF, JPEG, PNG ou WebP).';
      if (d.size > LIMITES.tamanhoArquivo) return 'O documento ' + d.name + ' passa de 10 MB.';
      if (d.data && !dataValida(d.data)) return 'Data inválida no documento ' + d.name + '.';
    }
    return '';
  };
  const etapa3 = (): string => {
    const l: Localizacao = o.localizacao || {};
    if (txt(l.cnpj) && !cnpjValid(l.cnpj as string)) return 'O CNPJ da empresa proprietária é inválido.';
    const r: ResponsavelAtribuido = o.responsavel || {};
    const idsResp = new Set<unknown>();
    for (const x of o.responsaveis || []) {
      if (!txt(x.nome)) return 'Há um responsável sem nome.';
      if (x.colaboradorId) { if (idsResp.has(x.colaboradorId)) return 'O responsável ' + x.nome + ' está repetido.'; idsResp.add(x.colaboradorId); }
    }
    if (r.tipo && !naLista(TIPOS_RESPONSABILIDADE, r.tipo)) return 'Tipo de responsabilidade inválido.';
    if (r.dataAtribuicao && !dataValida(r.dataAtribuicao)) return 'Data de atribuição do responsável inválida.';
    let anterior = '';
    for (const m of o.movimentacoes) {
      if (!naLista(TIPOS_MOVIMENTACAO, m.tipo)) return 'Escolha o tipo de cada movimentação.';
      if (!dataValida(m.data)) return 'Data inválida em uma movimentação.';
      if (m.data > hoje) return 'A data de uma movimentação não pode ser futura.';
      if (anterior && m.data < anterior) return 'As movimentações precisam estar em ordem cronológica.';
      anterior = m.data;
    }
    return '';
  };
  const etapa4 = (): string => {
    const ids = new Set<string>();
    for (const p of o.pecas) {
      if (!txt(p.nome)) return 'Informe o nome de cada peça (ou remova a linha).';
      if (!inteiroPositivo(p.quantidade)) return 'Na peça ' + p.nome + ', a quantidade deve ser um número inteiro a partir de 1.';
      if (p.quantidade > 1 && !txt(p.unidade)) return 'Na peça ' + p.nome + ', informe a unidade de medida.';
      if (!naLista(SITUACOES_PECA, p.situacao || 'ativo')) return 'Situação inválida na peça ' + p.nome + '.';
      if (txt(p.codigo)) { const k = p.codigo.toLowerCase(); if (ids.has(k)) return 'O código ' + p.codigo + ' está repetido nas peças.'; ids.add(k); }
    }
    if (o.composto && !o.vinculados.length) return ''; // composto sem vínculo ainda é permitido (pode vincular depois)
    for (const v of o.vinculados) {
      if (v === o.id) return 'Um patrimônio não pode ser vinculado a ele mesmo.';
      if (!bens.some((x) => x.id === v)) return 'Um patrimônio vinculado não existe mais.';
    }
    if (o.id && criaCiclo(bens, o.id, o.vinculados)) return 'Vínculo circular: um dos patrimônios vinculados já contém este.';
    return '';
  };
  const etapa5 = (): string => {
    const f: Financeiro = o.financeiro || {}; const c: Contabil = o.contabil || {}; const g: Vigencia = o.garantia || {}; const s: Vigencia = o.seguro || {};
    if (f.tipoAquisicao && !naLista(TIPOS_AQUISICAO, f.tipoAquisicao)) return 'Tipo de aquisição inválido.';
    for (const [k, rot] of [['dataAquisicao', 'aquisição'], ['dataRecebimento', 'recebimento'], ['dataOperacao', 'entrada em operação']] as const) if (f[k] && !dataValida(f[k])) return 'Data de ' + rot + ' inválida.';
    if (f.dataAquisicao && f.dataRecebimento && f.dataRecebimento < f.dataAquisicao) return 'A data de recebimento não pode ser anterior à de aquisição.';
    if (f.dataRecebimento && f.dataOperacao && f.dataOperacao < f.dataRecebimento) return 'A entrada em operação não pode ser anterior ao recebimento.';
    for (const [k, rot] of [['valorAquisicao', 'valor de aquisição'], ['frete', 'frete'], ['instalacao', 'instalação'], ['custosAdicionais', 'custos adicionais'], ['descontos', 'descontos']] as const) if (dinheiroRuim(f[k])) return 'O ' + rot + ' não pode ser negativo.';
    if (valorTotalAquisicao(f) < 0) return 'Os descontos não podem passar da soma dos valores de aquisição.';
    if (c.metodo && !naLista(METODOS_DEPRECIACAO, c.metodo)) return 'Método de depreciação inválido.';
    if (dinheiroRuim(c.valorResidual)) return 'O valor residual não pode ser negativo.';
    if (dinheiroRuim(c.valorContabil)) return 'O valor contábil não pode ser negativo.';
    if (c.vidaUtilMeses != null && !inteiroPositivo(c.vidaUtilMeses)) return 'A vida útil estimada deve ser um número inteiro de meses, a partir de 1.';
    if (c.inicioDepreciacao && !dataValida(c.inicioDepreciacao)) return 'Data de início de depreciação inválida.';
    if (g.possui) {
      for (const [k, rot] of [['inicio', 'início'], ['fim', 'término']] as const) if (g[k] && !dataValida(g[k])) return 'Data de ' + rot + ' da garantia inválida.';
      if (g.inicio && g.fim && g.fim < g.inicio) return 'O término da garantia não pode ser anterior ao início.';
    }
    if (s.possui) {
      for (const [k, rot] of [['inicio', 'início'], ['fim', 'término']] as const) if (s[k] && !dataValida(s[k])) return 'Data de ' + rot + ' do seguro inválida.';
      if (s.inicio && s.fim && s.fim < s.inicio) return 'O término da cobertura do seguro não pode ser anterior ao início.';
      if (dinheiroRuim(s.valorSegurado)) return 'O valor segurado não pode ser negativo.';
    }
    return '';
  };
  const etapa6 = (): string => {
    const m: ManutencaoPlano = o.manutencao || {};
    if (m.tipo && !naLista(TIPOS_MANUTENCAO, m.tipo)) return 'Tipo de manutenção inválido.';
    if (dinheiroRuim(m.custoEstimado)) return 'O custo estimado de manutenção não pode ser negativo.';
    if (o.revisao && o.revisao.ultima && o.revisao.proxima && o.revisao.proxima < o.revisao.ultima) return 'A próxima manutenção não pode ser anterior à última.';
    for (const x of o.manutencoes) {
      if (!dataValida(x.data)) return 'Data inválida em uma manutenção do histórico.';
      if (!naLista(TIPOS_MANUTENCAO, x.tipo)) return 'Escolha o tipo de cada manutenção do histórico.';
      if (!txt(x.descricao)) return 'Descreva o serviço de cada manutenção do histórico.';
      if (dinheiroRuim(x.custo)) return 'O custo de uma manutenção não pode ser negativo.';
      if (x.proxima && !dataValida(x.proxima)) return 'Data da próxima manutenção inválida no histórico.';
      if (!naLista(SITUACOES_MANUTENCAO, x.situacao)) return 'Situação inválida em uma manutenção do histórico.';
    }
    const i: Inspecao = o.inspecao || {};
    if (i.resultado && !naLista(RESULTADOS_INSPECAO, i.resultado)) return 'Resultado de inspeção inválido.';
    for (const [k, rot] of [['ultima', 'última'], ['proxima', 'próxima']] as const) if (i[k] && !dataValida(i[k])) return 'Data da ' + rot + ' inspeção inválida.';
    if (i.ultima && i.proxima && i.proxima < i.ultima) return 'A próxima inspeção não pode ser anterior à última.';
    if (o.baixa) {
      if (!naLista(MOTIVOS_BAIXA, o.baixa.motivo)) return 'Motivo de baixa inválido.';
      if (!dataValida(o.baixa.data)) return 'Data da baixa inválida.';
    }
    return '';
  };
  return [etapa1(), etapa2(), etapa3(), etapa4(), etapa5(), etapa6()];
}

/* ---------- Manutenção: próxima data e aviso (antes em dist/producao/dominio.js, que agora usa estes) ---------- */
/** Dias de antecedência do aviso "próxima" na lista de bens (provisório, a confirmar com o Rodrigo: P-25). */
export const AVISO_MANUTENCAO_DIAS = 30;
const doisDigitos = (n: number): string => String(n).padStart(2, '0');
/**
 * Próxima data = última feita + N meses (decisão do Rodrigo, 15/11/2026). Mês sem o dia
 * (31/01 + 1 mês) cai no último dia do mês. Sem última data ou sem intervalo, devolve ''.
 */
export function proximaData(ultimaIso: unknown, meses: unknown): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof ultimaIso === 'string' ? ultimaIso : '');
  const n = Number(meses);
  if (!m || !Number.isInteger(n) || n < 1) return '';
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
  const ano = Math.floor(total / 12);
  const mes = total % 12;
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return ano + '-' + doisDigitos(mes + 1) + '-' + doisDigitos(Math.min(Number(m[3]), ultimoDia));
}
/** 'vencida' (antes de hoje), 'proxima' (de hoje até o aviso) ou '' para a data ISO de uma manutenção. */
export function situacaoManutencao(iso: unknown, hojeIso: unknown, dias = AVISO_MANUTENCAO_DIAS): '' | 'vencida' | 'proxima' {
  if (!iso || !hojeIso) return '';
  const data = String(iso);
  const hoje = String(hojeIso);
  if (data < hoje) return 'vencida';
  const limite = new Date(hoje + 'T12:00:00Z');
  limite.setUTCDate(limite.getUTCDate() + dias);
  return data <= limite.toISOString().slice(0, 10) ? 'proxima' : '';
}

/* ---------- Gravar o bem (antes só em dist/producao/servico.js: prepararBem e validarBem) ---------- */
/**
 * Todas as categorias aceitas no bem: as cinco do cadastro (18/11/2026), as 4 decididas pelo Rodrigo [06:50] e as antigas do
 * patrimônio completo (17/11/2026). As antigas ficam para o que já foi cadastrado; o seletor só oferece as cinco.
 */
export const CATEGORIAS_TODAS: Opcao[] = [...CATEGORIAS_PATRIMONIO, ['utensilio', 'Utensílio'], ['maquina', 'Máquina'], ['equipamento', 'Equipamento'], ['mobiliario', 'Mobiliário'], ...CATEGORIAS_NOVAS];

const numeroOuNulo = (v: unknown): number | null => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const intervaloOuNulo = (v: unknown): number | null => (txt(v) === '' ? null : Number(v));
const intervaloValido = (n: unknown): boolean => n == null || (Number.isInteger(n) && (n as number) >= 1);
/** Data ISO de verdade (a conferência das peças e da revisão: o dia precisa existir). */
const dataIsoValida = (iso: unknown): boolean => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(iso + 'T12:00:00'));
const maior = (v: unknown, n: number): boolean => (v as number) > n;
/** Linha de peça como a tela manda (qualquer forma). */
interface PecaEntrada {
  id?: unknown; nome?: unknown; marca?: unknown; modelo?: unknown; fornecedorId?: unknown; grupoDespesaId?: unknown; subgrupoDespesaId?: unknown;
  valor?: unknown; foto?: unknown; ultimaTroca?: unknown; intervaloMeses?: unknown; proximaTroca?: unknown; codigo?: unknown; tipo?: unknown;
  serie?: unknown; quantidade?: unknown; unidade?: unknown; situacao?: unknown; obs?: unknown; substituidaPor?: unknown;
}
const naoNegativo = (v: unknown): boolean => (v as number) >= 0;

/**
 * Deixa o bem no formato salvo. Peças: [{ id, nome, marca, modelo, fornecedorId, grupoDespesaId, subgrupoDespesaId, valor, foto, ultimaTroca,
 * intervaloMeses, proximaTroca, ... }] (valor em reais com 2 casas; foto reduzida em data URL); revisão periódica: { ultima, intervaloMeses,
 * proxima } ou null. Com a última data e o intervalo, a próxima é sempre última + N meses; sem um dos dois, vale a próxima digitada. Áudio:
 * referência { id, type, size, seconds } do arquivo guardado no aparelho, ou null. Linha de peça toda em branco é descartada. O nome do bem e
 * o da peça ficam em MAIÚSCULAS. A situação "ativo" (usada pela Produção, Organograma e Avaliações) acompanha a situação patrimonial.
 * novoId: cria o id das peças novas.
 */
export function prepararBem(entrada: Bem, novoId: (prefixo: string) => string): BemNormalizado {
  const b: Bem = { ...entrada, nome: txt(entrada.nome).toLocaleUpperCase('pt-BR') };
  if (b.energia === 'nenhuma' || !b.energia) { b.energia = 'nenhuma'; b.consumoHora = null; b.consumoGas = null; b.potenciaW = null; }
  if (b.energia === 'solar') b.consumoHora = null; // sem cálculo de geração nem de consumo solar
  b.pecas = (Array.isArray(entrada.pecas) ? (entrada.pecas as PecaEntrada[]) : [])
    .map((p) => {
      const ultimaTroca = txt(p.ultimaTroca);
      const intervaloMeses = intervaloOuNulo(p.intervaloMeses);
      const valor = numeroOuNulo(p.valor);
      return {
        id: p.id || novoId('peca'), nome: txt(p.nome).toLocaleUpperCase('pt-BR'), marca: txt(p.marca), modelo: txt(p.modelo),
        fornecedorId: txt(p.fornecedorId), grupoDespesaId: txt(p.grupoDespesaId), subgrupoDespesaId: txt(p.subgrupoDespesaId),
        valor: valor == null ? null : r2(valor), foto: p.foto || null,
        ultimaTroca, intervaloMeses, proximaTroca: proximaData(ultimaTroca, intervaloMeses) || txt(p.proximaTroca),
        codigo: p.codigo, tipo: p.tipo, serie: p.serie, quantidade: p.quantidade, unidade: p.unidade, situacao: p.situacao, obs: p.obs, substituidaPor: p.substituidaPor,
      };
    })
    .filter((p) => p.nome || p.marca || p.modelo || p.fornecedorId || p.grupoDespesaId || p.valor != null || p.foto || p.ultimaTroca || p.intervaloMeses != null || p.proximaTroca);
  const rv: Revisao = entrada.revisao || {};
  const ultima = txt(rv.ultima);
  const meses = intervaloOuNulo(rv.intervaloMeses);
  const proxima = proximaData(ultima, meses) || txt(rv.proxima);
  b.revisao = ultima || meses != null || proxima ? { ultima, intervaloMeses: meses, proxima } : null;
  const audio = entrada.audio;
  b.audio = audio && audio.id ? { id: audio.id, type: audio.type || '', size: audio.size || 0, seconds: audio.seconds || 0 } : null;
  const n = normalizar(b);
  if (n.situacaoPatrimonial) n.ativo = !['inativo', 'baixado'].includes(String(n.situacaoPatrimonial));
  return n;
}

/** Bem como a API guarda: colunas + o resto em `dados` (servidor/shared/src/patrimonio.ts). */
export interface BemDaApi {
  id: string; numero?: string | null; nome: string; categoria?: string | null; situacao: string; localId?: string | null;
  processoIds?: readonly string[]; utensilioIds?: readonly string[]; dados?: unknown;
}
/** O bem da API no formato da tela (o mesmo que producao/patrimonio-api.js monta em deApi), para as regras acima. */
export function bemDaApi(r: BemDaApi): Bem {
  const dados = r.dados && typeof r.dados === 'object' && !Array.isArray(r.dados) ? (r.dados as Obj) : {};
  return {
    ...dados, id: r.id, numeroPatrimonio: r.numero || '', nome: r.nome, categoria: r.categoria || '',
    situacaoPatrimonial: r.situacao, localId: r.localId || '', processoIds: [...(r.processoIds ?? [])], utensiliosIds: [...(r.utensilioIds ?? [])],
  };
}

/** Campos que a API guarda em coluna (ou que são controle da tela) e por isso não vão em `dados` (o mesmo de producao/patrimonio-api.js). */
export const FORA_DE_DADOS = ['id', 'numeroPatrimonio', 'nome', 'categoria', 'situacaoPatrimonial', 'localId', 'processoIds', 'utensiliosIds', 'versaoServidor', 'pendenciasFicha'];
const SITUACOES_API = ['ativo', 'inativo', 'manutencao', 'estoque', 'emprestado', 'baixado'];
/** O bem da tela no formato da API (colunas + `dados`), o inverso de bemDaApi (o mesmo que producao/patrimonio-api.js monta em paraApi). */
export function bemParaApi(b: Bem): { numero: string | null; nome: string; categoria: string | null; situacao: string; localId: string | null; processoIds: string[]; utensilioIds: string[]; dados: Obj } {
  const dados: Obj = {};
  for (const [k, v] of Object.entries(b)) if (!FORA_DE_DADOS.includes(k) && v !== undefined) dados[k] = v;
  // Bem antigo sem situação patrimonial: vale o "ativo" da Produção (como a tela já fazia).
  const situacao = SITUACOES_API.includes(String(b.situacaoPatrimonial)) ? String(b.situacaoPatrimonial) : b.ativo === false ? 'inativo' : 'ativo';
  const lista = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
  return {
    numero: txt(b.numeroPatrimonio) || null, nome: txt(b.nome) || 'SEM NOME', categoria: txt(b.categoria) || null, situacao,
    localId: txt(b['localId']) || null, processoIds: lista(b['processoIds']), utensilioIds: lista(b.utensiliosIds), dados,
  };
}

/** Baixa patrimonial pedida pela tela. */
export interface PedidoBaixa { motivo: unknown; data: unknown; observacao?: unknown }
/**
 * Registra a baixa no bem: marca Baixado e o tira das escolhas da Produção. Não apaga nada, não executa baixa contábil nem lançamento: o
 * histórico e a localização continuam. Devolve o bem novo ou a mensagem do que impede (motivo da lista, data válida e não futura).
 */
export function aplicarBaixa(b: Bem, pedido: PedidoBaixa, hojeIso: string, agoraIso: string): { erro: string } | { bem: Bem } {
  if (!MOTIVOS_BAIXA.some(([k]) => k === pedido.motivo)) return { erro: 'Escolha o motivo da baixa.' };
  if (!dataValida(pedido.data)) return { erro: 'Informe a data da baixa.' };
  const data = String(pedido.data);
  if (data > hojeIso) return { erro: 'A data da baixa não pode ser futura.' };
  const historico = Array.isArray(b['historico']) ? (b['historico'] as unknown[]) : [];
  return {
    bem: {
      ...b,
      baixa: { motivo: pedido.motivo, data, observacao: txt(pedido.observacao), registradaEm: agoraIso },
      situacaoPatrimonial: 'baixado', ativo: false,
      historico: [...historico, { em: agoraIso, campos: ['baixa', 'situacaoPatrimonial'] }].slice(-100),
      atualizadoEm: agoraIso,
    },
  };
}

/** Chave do nome da máquina: maiúscula, minúscula e espaços não contam (P-64 E2, 29/11/2026, Rodrigo). */
export const chaveMaquina = (v: unknown): string => txt(v).replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
/** Dois bens não podem ter o mesmo nome de máquina: a venda não saberia de qual equipamento é. Mensagem ou ''. */
export function maquinaRepetida(bens: readonly Bem[], id: unknown, nome: unknown): string {
  const k = chaveMaquina(nome);
  if (!k) return '';
  const outro = bens.find((x) => x.id !== id && chaveMaquina(x.nomeMaquina) === k);
  return outro ? 'O nome da máquina ' + txt(nome) + ' já está no bem "' + txt(outro.nome) + '". Cada máquina tem um nome só.' : '';
}

/** Opções da conferência do bem inteiro (a tela e o servidor chamam com as mesmas). */
export interface OpcoesBem {
  /** false: Cadastro Simples (a categoria é opcional; se vier preenchida, tem de ser válida). */
  categoriaObrigatoria?: boolean;
  /** Bloco 1 do cadastro (P-65): grupo, tipo, plaqueta, descrição, conservação e situação. */
  dadosObrigatorios?: boolean;
}
/**
 * Todos os problemas do bem já preparado (prepararBem), na ordem em que o cadastro os mostra: primeiro as regras de gravação (nome,
 * categoria, valores, plaqueta e nome da máquina únicos, o primeiro problema de cada peça, revisão); depois o de cada uma das seis etapas
 * do cadastro (validar). Lista vazia = pode salvar. O servidor compara a lista de antes e a de depois para só recusar o que piora o bem.
 */
export function problemasDoBem(b: BemNormalizado, ctx: Omit<ContextoValidacao, 'categoriaObrigatoria' | 'dadosObrigatorios'> & OpcoesBem = {}): string[] {
  const bens = ctx.bens ?? [];
  const lista: string[] = [];
  if (!txt(b.nome)) lista.push('Informe o nome do bem.');
  if (b.categoria ? !CATEGORIAS_TODAS.some((c) => c[0] === b.categoria) : ctx.categoriaObrigatoria !== false) lista.push('Escolha a categoria.');
  if (b.valor != null && !naoNegativo(b.valor)) lista.push('O valor não pode ser negativo.');
  const medidas = b.medidas;
  if (medidas && (!maior(medidas.largura, 0) || !maior(medidas.comprimento, 0))) lista.push('Preencha largura e comprimento, ou deixe os dois em branco.');
  if (b.consumoHora != null && !maior(b.consumoHora, 0)) lista.push('O consumo por hora deve ser maior que zero (ou deixe em branco).');
  const np = txt(b.numeroPatrimonio);
  if (np && bens.some((x) => x.id !== b.id && txt(x.numeroPatrimonio) === np)) lista.push('Já existe um bem com o número de patrimônio ' + np + '.');
  const nm = maquinaRepetida(bens, b.id, b.nomeMaquina);
  if (nm) lista.push(nm);
  const daPeca = (p: PecaEntrada): string => {
    const nome = txt(p.nome);
    if (!p.nome) return 'Informe o nome da peça (ou remova a linha).';
    if ([p.ultimaTroca, p.proximaTroca].some((d) => d && !dataIsoValida(d))) return 'Data inválida na peça ' + nome + '.';
    if (!intervaloValido(p.intervaloMeses)) return 'Na peça ' + nome + ', "A cada (meses)" deve ser um número inteiro a partir de 1.';
    if (p.valor != null && !naoNegativo(p.valor)) return 'Na peça ' + nome + ', o valor não pode ser negativo.';
    if (p.foto && !/^data:image\/(jpeg|png|webp);base64,/.test(String(p.foto))) return 'Na peça ' + nome + ', a imagem não é válida.';
    if (p.subgrupoDespesaId && !p.grupoDespesaId) return 'Na peça ' + nome + ', escolha o grupo de despesas.';
    return '';
  };
  for (const p of b.pecas as PecaEntrada[]) { const m = daPeca(p); if (m) lista.push(m); }
  const rv = b.revisao;
  if (rv) {
    if ([rv.ultima, rv.proxima].some((d) => d && !dataIsoValida(d))) lista.push('Data da revisão inválida.');
    else if (!intervaloValido(rv.intervaloMeses)) lista.push('Na revisão, "A cada (meses)" deve ser um número inteiro a partir de 1.');
  }
  for (const m of validar(b, { ...ctx, categoriaObrigatoria: ctx.categoriaObrigatoria !== false, dadosObrigatorios: Boolean(ctx.dadosObrigatorios) })) if (m) lista.push(m);
  return lista;
}
/** O que impede salvar o bem já preparado (prepararBem), ou '': o primeiro problema (o que a tela mostra). */
export const validarBem = (b: BemNormalizado, ctx: Omit<ContextoValidacao, 'categoriaObrigatoria' | 'dadosObrigatorios'> & OpcoesBem = {}): string =>
  problemasDoBem(b, ctx)[0] ?? '';
/* ---------- Histórico de alterações ---------- */
const IGNORAR = new Set(['historico', 'atualizadoEm', 'criadoEm', 'id', 'baixasAnteriores']);
/** Nomes dos campos que mudaram entre o salvo e o novo (comparação por conteúdo). */
export function mudancas(antes: Obj | null | undefined, depois: Obj | null | undefined): string[] {
  const chaves = new Set([...Object.keys(antes || {}), ...Object.keys(depois || {})]);
  return [...chaves].filter((k) => !IGNORAR.has(k) && JSON.stringify((antes || {})[k] ?? null) !== JSON.stringify((depois || {})[k] ?? null)).sort();
}

/* ---------- Capacidade mudou (Ficha do Produto — Estrutura e Processos, A6, 10/12/2026) ---------- */
/** A forma da capacidade do bem: os ciclos (sem o id, que muda quando a capacidade de antes vira ciclo) e a equivalência dos utensílios. */
const formaDaCapacidade = (b: Bem | null | undefined): string =>
  JSON.stringify({
    ciclos: ciclosDoBem(b).map((c) => [c.tipo, c.unidade, c.utensilioId, c.minimo, c.maximo, c.tempoMin, c.tempoPor, c.pesoPecaMinG, c.pesoPecaMaxG]),
    equivalencias: normalizarEquivalencias(b && b.equivalencias).map((e) => [e.utensilioId, e.quantidade]),
  });
/** O ciclo ou a capacidade do bem mudou entre o salvo e o novo? (as fichas que usam o bem precisam ser conferidas). */
export const capacidadeMudou = (antes: Bem | null | undefined, depois: Bem | null | undefined): boolean => formaDaCapacidade(antes) !== formaDaCapacidade(depois);

/* ---------- Catálogo único de processos (Ficha do Produto — Estrutura e Processos, PDF de 09/12/2026; Bloco A, 10/12/2026) ----------
 * Uma lista só: a tabela tipos_processo, por empresa. O Patrimônio diz quais processos cada equipamento faz e as fichas escolhem daqui
 * (substitui a resposta 7 da P-72, que mantinha as 9 etapas fixas da Ficha Técnica como uma segunda lista). A carga inicial (migration
 * 0067 e toda empresa nova) traz os 19 processos do PDF com estes ids fixos; a empresa renomeia, inativa ou acrescenta. Ordem: a da
 * produção (a do PDF); os acrescentados pela empresa vêm depois, por nome. */
export const PROCESSOS_INICIAIS: readonly Opcao[] = [
  ['proc-pre-pesar', 'Pré-pesar'], ['proc-separar-bases', 'Separar bases'], ['proc-picar', 'Picar'], ['proc-temperar', 'Temperar'],
  ['proc-misturar', 'Misturar'], ['proc-dividir', 'Dividir'], ['proc-modelar', 'Modelar'], ['proc-fermentar', 'Fermentar'],
  ['proc-refogar', 'Refogar'], ['proc-cozinhar', 'Cozinhar'], ['proc-assar', 'Assar'], ['proc-fritar', 'Fritar'],
  ['proc-aquecer', 'Aquecer'], ['proc-resfriar', 'Resfriar'], ['proc-porcionar', 'Porcionar'], ['proc-montar', 'Montar'],
  ['proc-decorar', 'Decorar'], ['proc-embalar', 'Embalar'], ['proc-armazenar', 'Armazenar'],
];
/**
 * Os 9 grupos fixos da Ficha Técnica antiga (dist/producao/dominio.js até 10/12/2026), o nome de antes e o processo do catálogo que fica
 * no lugar (o primeiro nome de cada grupo). A etapa salva continua com o valor antigo (nada é regravado em massa) e é lida por
 * processoDaEtapa. Receber e Higienizar não têm par no catálogo (pergunta para o Rodrigo, plano da Ficha, seção 3): a etapa guarda o valor
 * e mostra o nome antigo até alguém escolher um processo do catálogo.
 */
export const PROCESSOS_ANTIGOS: readonly (readonly [chave: string, nome: string, catalogoId: string | null])[] = [
  ['receber', 'Receber / conferir / garantir', null],
  ['pre-pesar', 'Pré-pesar / separar / adiantar', 'proc-pre-pesar'],
  ['higienizar', 'Higienizar / preparar / organizar', null],
  ['picar', 'Picar / cortar / descascar / temperar', 'proc-picar'],
  ['misturar', 'Misturar / montar / juntar / modelar', 'proc-misturar'],
  ['assar', 'Assar / fritar / cozinhar / refogar', 'proc-assar'],
  ['finalizar', 'Finalizar / decorar / acabar', 'proc-decorar'],
  ['armazenar', 'Armazenar / resfriar / aquecer', 'proc-armazenar'],
  ['embalar', 'Embalar / empacotar / etiquetar', 'proc-embalar'],
];
/** Um processo do catálogo da empresa (o que a API devolve; ativo ausente = ativo). */
export interface ProcessoCatalogo { id: string; nome: string; ativo?: boolean }
const chaveDoNome = (s: unknown): string => txt(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/**
 * O id do catálogo para o processo guardado na etapa: o id do catálogo fica como está; a chave antiga vira o id do par. Se a empresa já
 * tinha um processo com o mesmo nome antes da carga inicial (a carga não duplica nomes), o par é o dela. Sem par (receber, higienizar), o
 * valor antigo volta como veio.
 */
export function processoDaEtapa(valor: unknown, catalogo: readonly ProcessoCatalogo[] = []): string {
  const v = txt(valor);
  const antigo = PROCESSOS_ANTIGOS.find(([k]) => k === v);
  const par = antigo ? antigo[2] : null;
  if (!par) return v;
  if (!catalogo.length || catalogo.some((p) => p.id === par)) return par;
  const nome = chaveDoNome((PROCESSOS_INICIAIS.find(([k]) => k === par) || ['', ''])[1]);
  const daEmpresa = catalogo.find((p) => chaveDoNome(p.nome) === nome);
  return daEmpresa ? daEmpresa.id : par;
}
/** O nome do processo da etapa para mostrar ('' se a etapa não tem processo). Inativo e lista antiga aparecem escritos. */
export function nomeDoProcesso(valor: unknown, catalogo: readonly ProcessoCatalogo[] = []): string {
  const id = processoDaEtapa(valor, catalogo);
  if (!id) return '';
  const p = catalogo.find((x) => x.id === id);
  if (p) return p.nome + (p.ativo === false ? ' (inativo)' : '');
  const antigo = PROCESSOS_ANTIGOS.find(([k]) => k === id);
  if (antigo) return antigo[1] + ' (lista antiga)';
  const inicial = PROCESSOS_INICIAIS.find(([k]) => k === id); // catálogo ainda não carregado (sem internet): o nome da carga inicial
  return inicial ? inicial[1] : 'Processo não encontrado';
}
/** O catálogo na ordem da produção: os 19 iniciais na ordem do PDF; depois os da empresa, por nome. */
export function ordenarProcessos<T extends ProcessoCatalogo>(lista: readonly T[]): T[] {
  const ordem = (id: string): number => { const i = PROCESSOS_INICIAIS.findIndex(([k]) => k === id); return i < 0 ? PROCESSOS_INICIAIS.length : i; };
  return [...lista].sort((a, b) => ordem(a.id) - ordem(b.id) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Subgrupo INFORMÁTICA de RET › INVESTIMENTO (id fixo do Anexo A, P-65). Bem deste grupo precisa do nome da máquina (Especificação do Módulo de Vendas, item 3, P-66).
 * Os tipos de patrimônio (lista inicial, Anexo A e a regra do nome) moram no servidor desde 09/12/2026: servidor/shared/src/patrimonio-tipos.ts.
 * Fica repetido aqui de propósito: importar de patrimonio-tipos.ts levaria o zod para o arquivo gerado do site. */
export const SUBGRUPO_INFORMATICA = 'ret-g0s7';
