import { z } from "zod";

// RET - Tipos de Patrimônio (migração para React, entrega 3, 09/12/2026; tabela da 0056). Notebook, Masseira, Freezer...: o bem guarda só
// o id do tipo (vínculo por id: renomear não mexe nos bens). Cada tipo pertence a um GRUPO, que é um subgrupo de RET - Grupos de
// Retiradas › INVESTIMENTO (P-65, 29/11/2026, Rodrigo), cadastrado lá com "Usa no patrimônio?". Tipo em uso não se apaga: inativa-se
// (sai das escolhas novas e continua no bem que já o tinha). Antes estas regras moravam em dist/producao/patrimonio-dominio.js.

/** Grupo de patrimônio = INVESTIMENTO (id fixo do cadastro de grupos de retiradas; decisão do Rodrigo, 19/11/2026). */
export const GRUPO_INVESTIMENTO = "ret-g0";
/** Os tipos que a lista trazia na primeira vez (27/11/2026, Washington). */
export const TIPOS_INICIAIS = ["Notebook", "Computador", "Celular"] as const;
/**
 * Grupos e tipos do Anexo A do "Formulário de Cadastro de Patrimônio" (P-65 F1, 29/11/2026, Rodrigo): [id do subgrupo, nome, usa no
 * patrimônio, tipos]. Os tipos entram uma vez só (depois quem manda é o cadastro). Detalhes como pia, porta de vidro ou nº de portas
 * vão na descrição/modelo do bem, não no tipo.
 */
export const GRUPOS_ANEXO_A: readonly (readonly [string, string, boolean, readonly string[]])[] = [
  ["ret-g0s3", "Máquinas", true, ["Masseira", "Batedeira", "Cilindro", "Divisora", "Boleadora", "Modeladora", "Misturadora de massa / recheio", "Processador de alimentos", "Máquina de salgado",
    "Máquina de gelo", "Câmara de fermentação / refrigeração", "Forno turbo", "Forno lastro", "Fogão", "Micro-ondas", "Fatiadora de frios", "Fritadeira", "Extratora de laranja", "Cafeteira"]],
  ["ret-g0s6", "Equipamentos", true, ["Freezer horizontal", "Freezer vertical", "Geladeira", "Balança", "Seladora", "Embaladora a vácuo", "Lava-louça", "Máquina de lavar", "Lavadora de alta pressão",
    "Ar-condicionado", "Televisão", "Leitor de código de barras", "Câmera de segurança", "DVR"]],
  ["ret-g0s7", "Informática", true, ["Celular", "Computador", "Impressora", "Monitor", "Mouse", "Nobreak", "Notebook", "PDV / terminal de caixa", "Roteador / switch", "Servidor", "Tablet", "Teclado"]],
  ["ret-g0s8", "Vitrines / Balcões", true, ["Balcão de apoio refrigerado", "Balcão de apoio seco", "Balcão de atendimento refrigerado", "Balcão de atendimento seco", "Balcão de cocção",
    "Buffet expositor aquecido", "Buffet expositor refrigerado", "Buffet expositor seco", "Freezer expositor", "Geladeira expositora", "Mesa expositora estufa", "Mesa expositora mista",
    "Mesa expositora refrigerada", "Mesa expositora seca", "Prateleira expositora seca", "Vitrine / balcão caixa", "Vitrine / balcão estufa", "Vitrine / balcão refrigerado",
    "Vitrine / balcão seco", "Vitrine / vasca de pão"]],
  ["ret-g0s4", "Mobiliário", true, ["Mesa", "Cadeira", "Bancada", "Armário", "Estante", "Prateleira", "Arquivo", "Carrinho / armário esqueleto", "Carrinho / armário fechado"]],
  ["ret-g0s5", "Utensílios", true, ["Garfo", "Faca", "Colher", "Concha", "Pegador", "Espátula", "Espumadeira", "Frigideira", "Panela", "Forma", "Assadeira 60x70", "Assadeira 70x30", "Bandeja",
    "Tábua de corte", "Pote", "Recipiente", "Copo", "Xícara", "Taça", "Prato", "Pires", "Pasta", "Grampeador", "Porta-clips"]],
  ["ret-g0s9", "Ferramentas", true, ["Ferramentas manuais", "Ferramentas elétricas", "Escada", "Carrinho de carga / paleteira"]],
  ["ret-g0s10", "Veículos", true, ["Carro", "Caminhonete", "Caminhão", "Moto", "Micro-ônibus", "Ônibus"]],
  ["ret-g0s2", "Benfeitoria Estrutura Física", true, ["Reforma de piso", "Reforma de parede", "Reforma de forro", "Pintura de obra"]],
  ["ret-g0s0", "Benfeitoria Elétrica", true, ["Reforma da instalação elétrica"]],
  ["ret-g0s1", "Benfeitoria Hidráulica", true, ["Reforma da instalação hidráulica"]],
  ["ret-g0s11", "Material Elétrico", false, ["Fio / cabo", "Disjuntor", "Quadro de distribuição", "Padrão de energia", "Tomada / interruptor", "Lâmpada", "Luminária"]],
  ["ret-g0s12", "Material Hidráulico", false, ["Cano", "Conexão", "Registro", "Torneira", "Caixa d'água", "Bomba d'água", "Tampa de esgoto", "Caixa de gordura", "Louça sanitária"]],
  ["ret-g0s13", "Material de Construção", false, ["Piso", "Azulejo", "Rejunte", "Argamassa", "Cimento", "Areia", "Tijolo / bloco", "Tinta", "Telha", "Forro", "Porta", "Janela", "Vidro"]]
];

/** Nome do tipo como é guardado: espaços a mais saem. */
export const nomeDoTipo = (s: string) => String(s ?? "").replace(/\s+/g, " ").trim();
/** Chave de comparação do nome (maiúscula, acento e espaço a mais não contam): é a coluna nome_chave, única por empresa. */
export const chaveDoNomeTipo = (s: string) =>
  nomeDoTipo(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");

export const tipoPatrimonioSchema = z.object({
  nome: z
    .string()
    .transform(nomeDoTipo)
    .pipe(z.string().min(1, "Informe o nome do tipo.").max(60, "O nome do tipo tem no máximo 60 letras.")),
  grupoId: z.string().trim().min(1, "Escolha o grupo do tipo.").max(60),
  ativo: z.boolean()
});
export type TipoPatrimonioEntrada = z.infer<typeof tipoPatrimonioSchema>;

export type GrupoPatrimonio = { id: string; nome: string; ativo: boolean; usaPatrimonio: boolean };
export type TipoPatrimonio = { id: string; nome: string; grupoId: string | null; ativo: boolean; usos: number };
export type TiposPatrimonioResposta = { tipos: TipoPatrimonio[]; grupos: GrupoPatrimonio[]; podeEditar: boolean };

/**
 * Os subgrupos de RET › INVESTIMENTO, lidos do cadastro de grupos (documento cicluz-financial-hierarchy-v1, como a tela de grupos grava:
 * { retiradas: [{ id, name, active, children: [{ id, name, active, usaPatrimonio }] }] }). Investimento inativo deixa todos inativos.
 */
export function gruposDoPatrimonio(arvore: unknown): GrupoPatrimonio[] {
  const retiradas = (arvore as { retiradas?: unknown } | null)?.retiradas;
  if (!Array.isArray(retiradas)) return [];
  const inv = (retiradas as { id?: unknown; active?: unknown; children?: unknown }[]).find((g) => g?.id === GRUPO_INVESTIMENTO);
  if (!inv || !Array.isArray(inv.children)) return [];
  return (inv.children as { id?: unknown; name?: unknown; active?: unknown; usaPatrimonio?: unknown }[])
    .filter((s) => typeof s?.id === "string" && typeof s.name === "string" && s.name.trim())
    .map((s) => ({ id: String(s.id), nome: String(s.name).trim(), ativo: inv.active !== false && s.active !== false, usaPatrimonio: s.usaPatrimonio !== false }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

type TipoDoDocumento = { id: string; nome: string; ativo: boolean; grupoId: string | null };
/**
 * A lista que a tela antiga tinha (documento cicluz-patrimonio-v1 › tipos), com as duas sementes que ela aplicava uma vez:
 * - sem tipo nenhum e sem a marca tiposIniciais: Notebook, Computador e Celular;
 * - sem a marca tiposAnexoA: os tipos do Anexo A, SÓ ACRESCENTANDO (tipo com o mesmo nome ganha o grupo se ainda não tem).
 * Nome vazio, longo demais ou repetido (pela chave) fica de fora. novoId cria o id dos tipos que nascem aqui.
 */
export function tiposVindosDoDocumento(doc: unknown, novoId: () => string): TipoDoDocumento[] {
  const d = (doc ?? {}) as { tipos?: unknown; tiposIniciais?: unknown; tiposAnexoA?: unknown };
  const lista: TipoDoDocumento[] = [];
  const chaves = new Set<string>();
  const entrar = (t: TipoDoDocumento) => {
    const k = chaveDoNomeTipo(t.nome);
    if (!t.id || !t.nome || t.nome.length > 60 || chaves.has(k)) return;
    chaves.add(k);
    lista.push(t);
  };
  for (const t of Array.isArray(d.tipos) ? (d.tipos as { id?: unknown; nome?: unknown; ativo?: unknown; grupoId?: unknown }[]) : []) {
    const grupo = typeof t?.grupoId === "string" && t.grupoId.trim() ? t.grupoId.trim().slice(0, 60) : null;
    entrar({ id: typeof t?.id === "string" ? t.id.trim() : "", nome: nomeDoTipo(typeof t?.nome === "string" ? t.nome : ""), ativo: t?.ativo !== false, grupoId: grupo });
  }
  if (!d.tiposIniciais && !d.tiposAnexoA && !lista.length) TIPOS_INICIAIS.forEach((nome) => entrar({ id: novoId(), nome, ativo: true, grupoId: null }));
  if (!d.tiposAnexoA) {
    for (const [grupoId, , , tipos] of GRUPOS_ANEXO_A) {
      for (const nome of tipos) {
        const ja = lista.find((x) => chaveDoNomeTipo(x.nome) === chaveDoNomeTipo(nome));
        if (ja) ja.grupoId ??= grupoId;
        else entrar({ id: novoId(), nome, ativo: true, grupoId });
      }
    }
  }
  return lista;
}
