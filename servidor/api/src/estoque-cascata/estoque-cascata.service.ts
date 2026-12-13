import { randomUUID } from "node:crypto";
import {
  conferirNiveis,
  niveisDoProduto,
  prontoEmDaTransferencia,
  type CascataDoProduto,
  type ContagemNivel,
  type EntradaNivel,
  type EstoqueCascataResposta,
  type NivelCascata,
  type NivelCascataEntrada,
  type PerfilSessao,
  type SaldoBrutoNivel,
  type TransferenciaNivel,
  type UnidadeNivel
} from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { exigirVer } from "../fichas/fichas.service.ts";
import { localExiste } from "../fichas/producao-produto.repository.ts";
import {
  bensExistentes,
  brutosDe,
  inserirMovimentosNivel,
  niveisDaEmpresa,
  niveisDe,
  produtosDaCascata,
  travarProduto,
  trocarNiveis,
  type LinhaNivel,
  type NovoMovimentoNivel
} from "./estoque-cascata.repository.ts";

// Estoque em cascata (Bloco D do plano docs/ficha-produto/estrutura-e-processos.md; 0073). Os níveis são gravados com o produto (POST e
// PUT /api/produtos, na mesma transação). A Produção e a tela de operação leem o estado, registram a transferência feita, a contagem de um
// nível de cima e a entrada da ordem pronta no nível 1. Quem pode: ver = quem vê as fichas; lançar = qualquer conta ativa menos a de posto
// do caixa (como o estoque de horário do dia).
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "ESTOQUE_CASCATA_INVALIDO", { campo });
const arred = (n: number) => Math.round(n * 1000) / 1000;
const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const num = (v: string | null) => (v == null ? null : Number(v));

function exigirLancar(perfil: PerfilSessao) {
  exigirVer(perfil);
  if (perfil.posto && perfil.papel !== "administrador") throw proibido("A conta do caixa não lança no estoque.", "POSTO_SO_LE");
}

const paraNivel = (l: LinhaNivel): NivelCascata => ({
  id: l.id,
  ordem: l.ordem,
  nome: l.nome,
  minimo: num(l.minimo),
  maximo: num(l.maximo),
  bemId: l.bemId,
  setorId: l.setorId,
  tempoAlimentacaoH: num(l.tempoAlimentacaoH)
});

/* ---------- Gravar os níveis (com o produto) ---------- */

/**
 * Antes da transação do produto: a lista confere (regras do shared), a cascata é do produto base (PDF, seção 6: "estoque da base") e o bem
 * e o setor existem. Lista vazia = sem cascata.
 */
export async function conferirNiveisDoProduto(empresaId: string, papel: string | null, niveis: NivelCascataEntrada[], modelo?: string | null) {
  if (!niveis.length) return;
  if (papel !== "base") throw invalido("O estoque em cascata é do produto base (ex.: congelado → resfriado).", "estoqueNiveis");
  // D1: a base produzida direto sai junto do pedido dos finais; estoque em cascata é da base que trabalha com estoque.
  if (modelo === "direto") throw invalido("A base produzida direto não usa estoque em cascata: tire a cascata ou marque que ela trabalha com estoque.", "estoqueNiveis");
  const erro = conferirNiveis(niveis)[0];
  if (erro) throw invalido(erro.mensagem, "estoqueNiveis");
  const bens = [...new Set(niveis.map((n) => n.bemId).filter((x): x is string => Boolean(x)))];
  const existem = await bensExistentes(empresaId, bens);
  const semBem = niveis.find((n) => n.bemId && !existem.has(n.bemId));
  if (semBem) throw invalido(`${semBem.nome}: o bem escolhido não existe mais no Patrimônio.`, "estoqueNiveis");
  for (const n of niveis) {
    if (n.setorId && !(await localExiste(empresaId, n.setorId))) throw invalido(`${n.nome}: o setor escolhido não existe mais na árvore de áreas e setores.`, "estoqueNiveis");
  }
}

/** Soma dos movimentos de cada nível do produto (o saldo dos níveis de cima). */
async function somasDe(empresaId: string, produtoId: string, executor: typeof banco | TransacaoBanco) {
  const { somas, chegando } = await brutosDe(empresaId, [produtoId], new Date(), executor);
  return {
    soma: (nivelId: string) => arred(Number(somas.find((s) => s.nivelId === nivelId)?.soma ?? 0)),
    chegando: (nivelId: string) => arred(chegando.filter((c) => c.nivelId === nivelId).reduce((s, c) => s + Number(c.quantidade), 0))
  };
}

/**
 * Na transação do produto: troca os níveis. O último nível é o estoque do produto (mínimo e máximo do cadastro): um nível novo entra antes
 * dele. Nível de cima que sai da cascata precisa estar com saldo zero (transferir ou contar zero antes): nada some calado.
 */
export async function gravarNiveis(tx: TransacaoBanco, perfil: PerfilSessao, produtoId: string, niveis: NivelCascataEntrada[]) {
  const empresaId = perfil.empresa.id;
  await travarProduto(tx, empresaId, produtoId);
  const atuais = await niveisDe(empresaId, produtoId, tx);
  if (niveis.length) {
    // O último nível é o saldo do Compras menos os de cima: todos os níveis contam na unidade de estoque do produto.
    const [p] = await produtosDaCascata(empresaId, [produtoId], tx);
    const motivo = p ? motivoDaUnidade(p.unidadeRegra, p.dados) : "o produto não foi encontrado";
    if (motivo) throw invalido("Não dá para usar o estoque em cascata: " + motivo + ".", "estoqueNiveis");
  }
  const idsAtuais = new Set(atuais.map((n) => n.id));
  const estranho = niveis.find((n) => n.id && !idsAtuais.has(n.id));
  if (estranho) throw invalido(`${estranho.nome}: este nível não é deste produto. Feche e abra o cadastro de novo.`, "estoqueNiveis");
  const novos = niveis.map((n) => ({ ...n, id: n.id ?? "niv-" + randomUUID() }));
  const ultimoAntes = atuais.length >= 2 ? atuais[atuais.length - 1]! : null;
  const deCimaDepois = new Set(novos.slice(0, -1).map((n) => n.id));
  if (ultimoAntes && deCimaDepois.has(ultimoAntes.id)) {
    throw invalido(`${ultimoAntes.nome} é o estoque do produto e continua sendo o último nível: um nível novo entra antes dele.`, "estoqueNiveis");
  }
  const saindo = atuais.slice(0, -1).filter((n) => !novos.some((x) => x.id === n.id));
  if (saindo.length) {
    const s = await somasDe(empresaId, produtoId, tx);
    const comSaldo = saindo.find((n) => s.soma(n.id) !== 0);
    if (comSaldo) throw conflito(`${comSaldo.nome} ainda tem ${numero(s.soma(comSaldo.id))} no estoque: transfira ou conte zero antes de tirar o nível.`, "NIVEL_COM_SALDO");
  }
  await trocarNiveis(
    tx,
    empresaId,
    produtoId,
    novos.map((n, i) => {
      const ultimo = i === novos.length - 1;
      return {
        empresaId,
        produtoId,
        id: n.id,
        ordem: i + 1,
        nome: n.nome.trim(),
        // O último nível é o estoque do produto: mínimo e máximo são os do cadastro (fonte única).
        minimo: ultimo || n.minimo == null ? null : String(n.minimo),
        maximo: ultimo || n.maximo == null ? null : String(n.maximo),
        bemId: n.bemId,
        setorId: n.setorId,
        tempoAlimentacaoH: i === 0 || n.tempoAlimentacaoH == null ? null : String(n.tempoAlimentacaoH),
        atualizadoPor: perfil.usuarioId
      };
    })
  );
}

/** O produto deixou de ser base (ou não é): com cascata gravada, pede para tirar a cascata junto (nada some calado). */
export async function exigirSemCascata(tx: TransacaoBanco, empresaId: string, produtoId: string) {
  if ((await niveisDe(empresaId, produtoId, tx)).length) {
    throw invalido("O estoque em cascata é do produto base: tire os níveis da cascata junto com a troca.", "estoqueNiveis");
  }
}

/* ---------- Ler o estado ---------- */

/** A unidade da cascata é a de estoque do produto (a do saldo do Compras): KG → kg, UN → un. */
const unidadeDe = (dados: unknown): UnidadeNivel | null => {
  const u = String((dados as Record<string, unknown> | null)?.["unidade"] ?? "").toUpperCase();
  return u === "KG" ? "kg" : u === "UN" ? "un" : null;
};
/** '' se a cascata pode contar neste produto; senão, o motivo (unidade de estoque fora de KG/UN, ou o Como se pede em outra unidade). */
function motivoDaUnidade(unidadeRegra: string | null, dados: unknown): string {
  const u = unidadeDe(dados);
  if (!u) return "a unidade de estoque do produto tem de ser KG ou UN";
  if (unidadeRegra && unidadeRegra !== u) return `o Como se pede é em ${unidadeRegra} e o estoque em ${u === "kg" ? "KG" : "UN"} (têm de ser a mesma)`;
  return "";
}

async function montar(empresaId: string, linhas: LinhaNivel[], agora: Date, executor: typeof banco | TransacaoBanco = banco): Promise<CascataDoProduto[]> {
  const ids = [...new Set(linhas.map((l) => l.produtoId))];
  const [produtos, { somas, chegando }] = await Promise.all([produtosDaCascata(empresaId, ids, executor), brutosDe(empresaId, ids, agora, executor)]);
  return produtos
    .map((p): CascataDoProduto => {
      const dados = (p.dados ?? {}) as Record<string, unknown>;
      const niveis = niveisDoProduto(linhas.filter((l) => l.produtoId === p.id).map(paraNivel), dados);
      const brutos: SaldoBrutoNivel[] = niveis.map((n) => ({
        nivelId: n.id,
        soma: arred(Number(somas.find((s) => s.produtoId === p.id && s.nivelId === n.id)?.soma ?? 0)),
        chegando: chegando
          .filter((c) => c.produtoId === p.id && c.nivelId === n.id && c.disponivelEm)
          .map((c) => ({ quantidade: Number(c.quantidade), disponivelEm: c.disponivelEm!.toISOString() }))
      }));
      return { produtoId: p.id, nome: p.nome, papel: p.papel === "final" || p.papel === "base" ? p.papel : null, unidade: unidadeDe(dados) ?? "un", niveis, brutos };
    })
    // Só o base com cascata (o que deixou de ser base, ex.: pelo Revincular, sai daqui e do site igual).
    .filter((c) => c.niveis.length >= 2 && c.papel === "base")
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** GET /api/estoque-cascata: todos os produtos com cascata (a Produção guarda no aparelho; a tela de operação mostra). */
export async function listar(perfil: PerfilSessao): Promise<EstoqueCascataResposta> {
  exigirVer(perfil);
  const agora = new Date();
  return { produtos: await montar(perfil.empresa.id, await niveisDaEmpresa(perfil.empresa.id), agora), agora: agora.toISOString() };
}

/** Os níveis de um produto, para o cadastro (vazio = sem cascata). */
export async function niveisParaCadastro(perfil: PerfilSessao, produtoId: string): Promise<NivelCascata[]> {
  exigirVer(perfil);
  return (await niveisDe(perfil.empresa.id, produtoId)).map(paraNivel);
}

/* ---------- Operação: transferência, contagem e entrada da produção ---------- */

const movimento = (empresaId: string, produtoId: string, nivelId: string, tipo: string, quantidade: number, extra: Partial<NovoMovimentoNivel>, por: string): NovoMovimentoNivel => ({
  empresaId,
  id: "nvm-" + randomUUID(),
  produtoId,
  nivelId,
  tipo,
  quantidade: String(arred(quantidade)),
  por,
  ...extra
});

async function cascataDe(tx: TransacaoBanco, empresaId: string, produtoId: string) {
  await travarProduto(tx, empresaId, produtoId);
  const niveis = (await niveisDe(empresaId, produtoId, tx)).map(paraNivel);
  if (niveis.length < 2) throw invalido("Este produto não tem estoque em cascata.", "produtoId");
  return niveis;
}

/**
 * Alguém passou do nível anterior para o seguinte (ex.: tirou do freezer e pôs na geladeira). Sai do de cima e entra no de baixo, que fica
 * "chegando" até o fim do tempo de alimentação. No máximo o disponível do de cima. A mesma transferência (id do aparelho) não entra duas vezes.
 */
export async function transferir(perfil: PerfilSessao, t: TransferenciaNivel): Promise<{ feita: boolean }> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  let feita = false;
  await banco.transaction(async (tx) => {
    const niveis = await cascataDe(tx, empresaId, t.produtoId);
    const i = niveis.findIndex((n) => n.id === t.deNivelId);
    const de = niveis[i];
    const para = niveis[i + 1];
    if (!de || !para || para.id !== t.paraNivelId) throw invalido("A transferência vai de um nível para o seguinte da cascata.", "paraNivelId");
    const s = await somasDe(empresaId, t.produtoId, tx);
    const disponivel = arred(s.soma(de.id) - s.chegando(de.id));
    if (t.quantidade > disponivel + 1e-9) throw invalido(`Só há ${numero(Math.max(0, disponivel))} disponível em ${de.nome}.`, "quantidade");
    const agora = new Date();
    const pronto = prontoEmDaTransferencia(agora, para.tempoAlimentacaoH);
    feita =
      (await inserirMovimentosNivel(tx, [
        movimento(empresaId, t.produtoId, de.id, "transferencia_saida", -t.quantidade, { origemId: t.id }, perfil.usuarioId),
        movimento(empresaId, t.produtoId, para.id, "transferencia_entrada", t.quantidade, { origemId: t.id, disponivelEm: pronto ? new Date(pronto) : null }, perfil.usuarioId)
      ])) > 0;
  });
  return { feita };
}

/** Contagem de um nível de cima: a contagem vale e a diferença fica registrada. O último nível é o estoque do produto (conta-se no Compras). */
export async function contar(perfil: PerfilSessao, c: ContagemNivel): Promise<{ ajuste: number }> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  let ajuste = 0;
  await banco.transaction(async (tx) => {
    const niveis = await cascataDe(tx, empresaId, c.produtoId);
    const i = niveis.findIndex((n) => n.id === c.nivelId);
    if (i < 0) throw invalido("Este nível não é deste produto.", "nivelId");
    if (i === niveis.length - 1) {
      throw invalido(`${niveis[i]!.nome} é o estoque do produto: não se conta aqui. A contagem do estoque (Compras) é a do total da base, todos os níveis juntos.`, "nivelId");
    }
    const s = await somasDe(empresaId, c.produtoId, tx);
    ajuste = arred(c.contado - s.soma(c.nivelId));
    if (ajuste !== 0) await inserirMovimentosNivel(tx, [movimento(empresaId, c.produtoId, c.nivelId, "ajuste_contagem", ajuste, { origemId: null }, perfil.usuarioId)]);
  });
  return { ajuste };
}

/** A ordem pronta da base entrou no estoque (Produção): entra no nível 1. A mesma ordem não entra duas vezes. */
export async function entrar(perfil: PerfilSessao, e: EntradaNivel): Promise<{ entrou: boolean }> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  let entrou = false;
  await banco.transaction(async (tx) => {
    const niveis = await cascataDe(tx, empresaId, e.produtoId);
    entrou = (await inserirMovimentosNivel(tx, [movimento(empresaId, e.produtoId, niveis[0]!.id, "entrada_producao", e.quantidade, { origemId: e.origemId }, perfil.usuarioId)])) > 0;
  });
  return { entrou };
}
