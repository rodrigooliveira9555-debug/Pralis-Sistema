import { randomUUID } from "node:crypto";
import type {
  EntradaHorario,
  EstoqueNoDia,
  FechamentoHorario,
  PainelDoDia,
  PerfilSessao,
  ProdutoDoEstoqueNoDia,
  PuxadaHorario,
  UnidadeFicha
} from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { exigirVer } from "./fichas.service.ts";
import { regrasDaEmpresa } from "./fichas.repository.ts";
import { estoquesDosProdutos, listarEstoquesHorario } from "./producao-produto.repository.ts";
import {
  fechamentosDoDia,
  inserirFechamento,
  inserirMovimentos,
  movimentosDoDia,
  nomesDosBens,
  travarEstoqueDoDia,
  type NovoMovimento
} from "./estoque-horario-dia.repository.ts";

// Estoque de horário no dia a dia (P-76, itens 1 a 5 da P-74; dados em tabela, 0045, decisão do Zé de 07/12/2026).
// Quem pode: ver = quem vê as fichas; lançar (entrada, puxada, sobra) = qualquer conta ativa, menos a conta de posto do caixa (como o
// Patrimônio): quem puxa é a loja, pelo celular do setor.
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "ESTOQUE_HORARIO_INVALIDO", { campo });
const hora = (v: string | null) => (v ? v.slice(0, 5) : null);
const arred = (n: number) => Math.round(n * 1000) / 1000;
const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

function exigirLancar(perfil: PerfilSessao) {
  exigirVer(perfil);
  if (perfil.posto && perfil.papel !== "administrador") throw proibido("A conta do caixa não lança no estoque de horário.", "POSTO_SO_LE");
}

/* ---------- O painel do dia ---------- */
type Contexto = Awaited<ReturnType<typeof carregar>>;
async function carregar(empresaId: string, data: string, executor: typeof banco | TransacaoBanco = banco) {
  const [estoques, ligacoes, { regras, utensilios }, movimentos, fechamentos] = await Promise.all([
    listarEstoquesHorario(empresaId),
    estoquesDosProdutos(empresaId),
    regrasDaEmpresa(empresaId),
    movimentosDoDia(empresaId, data, executor),
    fechamentosDoDia(empresaId, data, executor)
  ]);
  const nomesUtensilios = await nomesDosBens(empresaId, [...new Set(regras.map((r) => r.regra.utensilioPadraoId).filter((x): x is string => Boolean(x)))]);
  return { estoques: estoques.map((x) => x.estoque), ligacoes, regras, utensilios, movimentos, fechamentos, nomesUtensilios };
}

/** Saldo do produto no estoque, no dia (soma dos movimentos). */
function saldoDe(c: Contexto, estoqueId: string, produtoId: string) {
  return arred(c.movimentos.filter((m) => m.estoqueId === estoqueId && m.produtoId === produtoId).reduce((s, m) => s + Number(m.quantidade), 0));
}
/** O próximo estoque do dia que atende o produto: ativo, ligado a ele, começando quando este acaba ou depois, e ainda não fechado. */
function proximoDe(c: Contexto, estoqueId: string, produtoId: string) {
  const atual = c.estoques.find((e) => e.id === estoqueId);
  if (!atual) return null;
  const fim = hora(atual.janelaFim)!;
  const fechados = new Set(c.fechamentos.map((f) => f.estoqueId));
  const candidatos = c.ligacoes
    .filter((l) => l.ligacao.produtoId === produtoId && l.estoque.id !== estoqueId && l.estoque.ativo && !fechados.has(l.estoque.id) && hora(l.estoque.janelaInicio)! >= fim)
    .map((l) => l.estoque)
    .sort((a, b) => a.janelaInicio.localeCompare(b.janelaInicio));
  return candidatos[0] ?? null;
}

function montarPainel(c: Contexto, data: string): PainelDoDia {
  const regraDe = new Map(c.regras.map((r) => [r.produto.id, r]));
  const estoquesComMovimento = new Set(c.movimentos.map((m) => m.estoqueId));
  const visiveis = c.estoques
    .filter((e) => e.ativo || estoquesComMovimento.has(e.id))
    .sort((a, b) => a.janelaInicio.localeCompare(b.janelaInicio));
  const estoques = visiveis.map((e): EstoqueNoDia => {
    const ligados = c.ligacoes.filter((l) => l.estoque.id === e.id).map((l) => l.ligacao.produtoId);
    const comMovimento = c.movimentos.filter((m) => m.estoqueId === e.id).map((m) => m.produtoId);
    const produtos = [...new Set([...ligados, ...comMovimento])].map((produtoId): ProdutoDoEstoqueNoDia => {
      const r = regraDe.get(produtoId);
      const dele = c.movimentos.filter((m) => m.estoqueId === e.id && m.produtoId === produtoId);
      const soma = (tipos: string[]) => arred(dele.filter((m) => tipos.includes(m.tipo)).reduce((s, m) => s + Number(m.quantidade), 0));
      const padrao = r?.regra.utensilioPadraoId ? c.utensilios.find((u) => u.produtoId === produtoId && u.utensilioId === r.regra.utensilioPadraoId) : undefined;
      const proximo = proximoDe(c, e.id, produtoId);
      return {
        produtoId,
        nome: r?.produto.nome ?? produtoId,
        unidade: (r?.regra.unidade ?? "un") as UnidadeFicha,
        utensilio: padrao && r?.regra.utensilioPadraoId ? { nome: c.nomesUtensilios.get(r.regra.utensilioPadraoId) ?? "utensílio", quantidade: Number(padrao.quantidade) } : null,
        entrou: soma(["entrada_producao", "sobra_recebida"]),
        puxado: -soma(["puxada"]),
        saldo: saldoDe(c, e.id, produtoId),
        proximo: proximo ? { estoqueId: proximo.id, nome: proximo.nome } : null
      };
    });
    const f = c.fechamentos.find((x) => x.estoqueId === e.id);
    return {
      estoqueId: e.id,
      nome: e.nome,
      janelaInicio: hora(e.janelaInicio)!,
      janelaFim: hora(e.janelaFim)!,
      forma: e.forma as EstoqueNoDia["forma"],
      regraSobra: e.regraSobra as EstoqueNoDia["regraSobra"],
      fechado: f ? { em: f.em.toISOString(), por: f.por } : null,
      produtos: produtos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    };
  });
  return { data, estoques };
}

export async function painel(perfil: PerfilSessao, data: string): Promise<PainelDoDia> {
  exigirVer(perfil);
  return montarPainel(await carregar(perfil.empresa.id, data), data);
}

/* ---------- Entrada da produção (o pedido do estoque foi abastecido: entra o real) ---------- */
export async function entrada(perfil: PerfilSessao, e: EntradaHorario): Promise<{ entrou: boolean }> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  let entrou = false;
  await banco.transaction(async (tx) => {
    await travarEstoqueDoDia(tx, empresaId, e.data, e.estoqueId);
    const c = await carregar(empresaId, e.data, tx);
    if (!c.estoques.some((x) => x.id === e.estoqueId)) throw invalido("Este estoque de horário não existe.", "estoqueId");
    if (!c.regras.some((r) => r.produto.id === e.produtoId)) throw invalido("Este produto não tem a Etapa 1 da Ficha.", "produtoId");
    // O mesmo pedido e produto não entram duas vezes (a Produção tenta de novo quando a internet volta).
    entrou = (await inserirMovimentos(tx, [movimento(empresaId, e.data, e.estoqueId, e.produtoId, "entrada_producao", e.quantidade, e.origemId, perfil.usuarioId)])) > 0;
  });
  return { entrou };
}

function movimento(empresaId: string, data: string, estoqueId: string, produtoId: string, tipo: string, quantidade: number, origemId: string | null, por: string): NovoMovimento {
  return { empresaId, id: "ehm-" + randomUUID(), data, estoqueId, produtoId, tipo, quantidade: String(arred(quantidade)), origemId, por };
}
const jaFechado = (nome: string) => conflito(`A sobra de ${nome} já foi lançada hoje: a janela está fechada.`, "JANELA_FECHADA");

/* ---------- A loja puxa (no máximo o saldo) ---------- */
export async function puxar(perfil: PerfilSessao, p: PuxadaHorario): Promise<PainelDoDia> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await travarEstoqueDoDia(tx, empresaId, p.data, p.estoqueId);
    const c = await carregar(empresaId, p.data, tx);
    const estoque = c.estoques.find((x) => x.id === p.estoqueId);
    if (!estoque) throw invalido("Este estoque de horário não existe.", "estoqueId");
    if (c.fechamentos.some((f) => f.estoqueId === p.estoqueId)) throw jaFechado(estoque.nome);
    const saldo = saldoDe(c, p.estoqueId, p.produtoId);
    if (p.quantidade > saldo + 1e-9) throw invalido(`Só há ${numero(saldo)} no estoque ${estoque.nome}.`, "quantidade");
    await inserirMovimentos(tx, [movimento(empresaId, p.data, p.estoqueId, p.produtoId, "puxada", -p.quantidade, null, perfil.usuarioId)]);
  });
  return painel(perfil, p.data);
}

/* ---------- Fim da janela: a sobra contada e a regra do estoque ---------- */
export async function fechar(perfil: PerfilSessao, f: FechamentoHorario): Promise<PainelDoDia> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await travarEstoqueDoDia(tx, empresaId, f.data, f.estoqueId);
    const c = await carregar(empresaId, f.data, tx);
    const estoque = c.estoques.find((x) => x.id === f.estoqueId);
    if (!estoque) throw invalido("Este estoque de horário não existe.", "estoqueId");
    if (c.fechamentos.some((x) => x.estoqueId === f.estoqueId)) throw jaFechado(estoque.nome);
    const doEstoque = montarPainel(c, f.data).estoques.find((x) => x.estoqueId === f.estoqueId)?.produtos ?? [];
    const lancadas = new Map(f.sobras.map((s) => [s.produtoId, s]));
    if (lancadas.size !== f.sobras.length) throw invalido("Produto repetido na sobra.", "sobras");
    for (const s of f.sobras) if (!doEstoque.some((p) => p.produtoId === s.produtoId)) throw invalido("Um dos produtos não é deste estoque.", "sobras");
    // Todo produto com saldo precisa da contagem (mesmo que seja 0).
    const faltam = doEstoque.filter((p) => p.saldo !== 0 && !lancadas.has(p.produtoId));
    if (faltam.length) throw invalido(`Informe a sobra de: ${faltam.map((p) => p.nome).join(", ")}.`, "sobras");
    const fechamentoId = "ehf-" + randomUUID();
    const linhas: NovoMovimento[] = [];
    for (const p of doEstoque) {
      const s = lancadas.get(p.produtoId);
      if (!s) continue;
      // A contagem vale: a diferença para o saldo do sistema fica registrada (ajuste da contagem).
      const ajuste = arred(s.contado - p.saldo);
      if (ajuste !== 0) linhas.push(movimento(empresaId, f.data, f.estoqueId, p.produtoId, "ajuste_contagem", ajuste, fechamentoId, perfil.usuarioId));
      if (!(s.contado > 0)) continue;
      let destino: "proximo" | "reaproveitamento" | "perda" = estoque.regraSobra as "proximo" | "reaproveitamento" | "perda";
      if (destino === "proximo" && !p.proximo) {
        if (!s.semProximo) throw invalido(`Não há próximo estoque hoje para ${p.nome}: escolha reaproveitamento ou perda.`, "sobras");
        destino = s.semProximo;
      }
      if (destino === "proximo" && p.proximo) {
        linhas.push(movimento(empresaId, f.data, f.estoqueId, p.produtoId, "sobra_para_proximo", -s.contado, fechamentoId, perfil.usuarioId));
        linhas.push(movimento(empresaId, f.data, p.proximo.estoqueId, p.produtoId, "sobra_recebida", s.contado, fechamentoId, perfil.usuarioId));
      } else {
        linhas.push(movimento(empresaId, f.data, f.estoqueId, p.produtoId, destino, -s.contado, fechamentoId, perfil.usuarioId));
      }
    }
    if (!(await inserirFechamento(tx, { empresaId, id: fechamentoId, data: f.data, estoqueId: f.estoqueId, por: perfil.usuarioId }))) throw jaFechado(estoque.nome);
    await inserirMovimentos(tx, linhas);
  });
  return painel(perfil, f.data);
}
