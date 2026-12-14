import type { ChaveSincronizada } from "@cicluz/shared";
import type { TransacaoBanco } from "../banco/conexao.ts";
import catalogoCargosReferencia from "@cicluz/db/dados/cargos-referencia.json" with { type: "json" };
import { lerCargos, lerContas, lerIdentidade, lerLocais, lerOrganograma, lerPerfis, lerSalarios } from "./estrutura.leitura.ts";
import {
  substituirCargos,
  substituirContas,
  substituirIdentidade,
  substituirLocais,
  substituirOrganograma,
  substituirPerfis,
  substituirSalarios
} from "./estrutura.repository.ts";
import { lerFinanceiro } from "./financeiro.leitura.ts";
import { lerHorarios } from "./horarios.leitura.ts";
import { substituirHorarios } from "./horarios.repository.ts";
import { substituirFinanceiro } from "./financeiro.repository.ts";
import { ErroProjecao } from "./leitura.ts";
import { acertarSituacaoPelasFichasTecnicas } from "../producao/fichas-tecnicas.service.ts";

// Um projetor por assunto: de quais documentos ele depende e como reconstrói as tabelas.
export type Projetor = {
  assunto: string;
  // Suba quando a regra de leitura mudar: o próximo boot reconstrói o assunto em todas as empresas.
  versaoRegra: number;
  chaves: ChaveSincronizada[];
  // O assunto tem dado no próprio código (catálogo de cargos de referência): monta a tabela mesmo sem
  // documento salvo pela tela. Sem isso, a empresa que nunca salvou um cargo fica sem os de referência.
  semDocumento?: true;
  projetar(tx: TransacaoBanco, empresaId: string, valores: Map<string, string>): Promise<void>;
};

export function lerJson(valor: string | undefined, assunto: string): unknown {
  if (valor === undefined) return null;
  try {
    return JSON.parse(valor);
  } catch {
    throw new ErroProjecao(`${assunto}: o dado salvo não é um JSON válido`);
  }
}

const financeiro: Projetor = {
  assunto: "financeiro",
  versaoRegra: 1,
  chaves: ["cicluz-financial-hierarchy-v1"],
  async projetar(tx, empresaId, valores) {
    const documento = lerJson(valores.get("cicluz-financial-hierarchy-v1"), "Financeiro");
    await substituirFinanceiro(tx, empresaId, documento === null ? null : lerFinanceiro(documento));
  }
};

const contas: Projetor = {
  assunto: "contas",
  versaoRegra: 1,
  chaves: ["cicluz-ti-groups-v1", "cicluz-ti-account-details-v1"],
  async projetar(tx, empresaId, valores) {
    const grupos = lerJson(valores.get("cicluz-ti-groups-v1"), "Contas");
    const detalhes = lerJson(valores.get("cicluz-ti-account-details-v1"), "Detalhes das contas");
    await substituirContas(tx, empresaId, lerContas(grupos, detalhes));
  }
};

// O catálogo de referência não é salvo pela tela (está no código dela): a cópia do servidor vem de
// db/dados/cargos-referencia.json, conferida contra o index.html por teste.
const cargos: Projetor = {
  assunto: "cargos",
  // 2 (Bloco E1, 0080): nível profissional e o id do cargo (o dos postos). Refaz a tabela na subida.
  versaoRegra: 2,
  semDocumento: true,
  chaves: ["cicluz-cargos-v1", "cicluz-cargos-referencia-v1"],
  async projetar(tx, empresaId, valores) {
    const locais = lerJson(valores.get("cicluz-cargos-v1"), "Cargos");
    const alteracoes = lerJson(valores.get("cicluz-cargos-referencia-v1"), "Cargos de referência");
    await substituirCargos(tx, empresaId, lerCargos(catalogoCargosReferencia, locais, alteracoes));
  }
};

const salarios: Projetor = {
  assunto: "salarios",
  versaoRegra: 1,
  chaves: ["cicluz-salarios-vigencias-v1"],
  async projetar(tx, empresaId, valores) {
    await substituirSalarios(tx, empresaId, lerSalarios(lerJson(valores.get("cicluz-salarios-vigencias-v1"), "Salários")));
  }
};

const perfis: Projetor = {
  assunto: "ficha-de-cargos",
  versaoRegra: 1,
  chaves: ["cicluz-job-profiles-v1"],
  async projetar(tx, empresaId, valores) {
    await substituirPerfis(tx, empresaId, lerPerfis(lerJson(valores.get("cicluz-job-profiles-v1"), "Ficha de cargos")));
  }
};

// versaoRegra 2 (03/12/2026, DP bloco 03b): a leitura passou a montar também os postos com as vagas previstas.
const locais: Projetor = {
  assunto: "locais",
  versaoRegra: 2,
  chaves: ["cicluz-location-tree-v1"],
  async projetar(tx, empresaId, valores) {
    await substituirLocais(tx, empresaId, lerLocais(lerJson(valores.get("cicluz-location-tree-v1"), "Locais")));
  }
};

const organograma: Projetor = {
  assunto: "organograma",
  versaoRegra: 1,
  chaves: ["cicluz-organogram-positions-v1"],
  async projetar(tx, empresaId, valores) {
    await substituirOrganograma(tx, empresaId, lerOrganograma(lerJson(valores.get("cicluz-organogram-positions-v1"), "Organograma")));
  }
};

const identidade: Projetor = {
  assunto: "identidade",
  versaoRegra: 1,
  chaves: ["cicluz-icon-library-v1", "cicluz-custom-colors-v1"],
  async projetar(tx, empresaId, valores) {
    const biblioteca = lerJson(valores.get("cicluz-icon-library-v1"), "Biblioteca de ícones");
    const cores = lerJson(valores.get("cicluz-custom-colors-v1"), "Cores");
    await substituirIdentidade(tx, empresaId, lerIdentidade(biblioteca, cores));
  }
};

// Ficha do Produto (passo 5; Zé, 02/12/2026): a ficha fica COMPLETA quando o fabricado tem a Etapa 1 e uma ficha técnica ativa (a ficha
// técnica de hoje é o conteúdo da futura Etapa 5). Recalcula a cada gravação do documento da Produção e na subida da API.
const situacaoFicha: Projetor = {
  assunto: "situacao-ficha",
  // Versão 2 (Bloco C, C2, 11/12/2026): a ficha técnica saiu do documento para a tabela; a situação segue as fichas que valem agora (as da
  // tabela depois da cópia; antes dela, as do documento). Recalcula na subida da API e a cada gravação do documento.
  versaoRegra: 2,
  chaves: ["cicluz-producao-v1"],
  async projetar(tx, empresaId) {
    await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
  }
};

// DES - Horários e Escalas de trabalho (DP bloco 03a, 03/12/2026): os modelos que o posto e o cargo usam pelo id.
const horarios: Projetor = {
  assunto: "horarios",
  versaoRegra: 1,
  chaves: ["cicluz-horarios-v1"],
  async projetar(tx, empresaId, valores) {
    await substituirHorarios(tx, empresaId, lerHorarios(lerJson(valores.get("cicluz-horarios-v1"), "Horários")));
  }
};

export const PROJETORES: Projetor[] = [financeiro, contas, cargos, salarios, perfis, locais, organograma, identidade, situacaoFicha, horarios];
