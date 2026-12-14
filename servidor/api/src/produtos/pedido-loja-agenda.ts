import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { agendaGrupos, produtos } from "@cicluz/db/schema";
import { compromissoCriacaoSchema, grupoCriacaoSchema, repeticaoSchema, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { atualizarPeloCadastro, criar, excluirPeloCadastro } from "../agenda/compromissos.service.ts";
import { criarGrupo } from "../agenda/grupos.service.ts";

/*
 * P-96 (recomendação para a chamada de 11/12/2026): os dias e o horário em que a loja pede ao estoque (2º bloco do pede ao estoque, P-92)
 * viram um compromisso que se repete na Agenda, na lista "Pedidos ao estoque", no mesmo molde das promoções (promocoes-agenda.ts).
 * Na hora marcada, a pessoa lembra de pedir. O vínculo é pelo id do compromisso, guardado no produto (dados.pedidoLojaAgendaId).
 * Sem dias, fora do pede ao estoque ou com o produto inativo, o compromisso sai. Falha na Agenda não desfaz o produto: volta como aviso.
 */
export type PedidoDaLoja = { modelo: string | null; diasLoja: number[] | null; horarioLoja: string | null; pedidoLoja: number | null };
type ProdutoDoPedido = { id: string; codigoInterno: string; nome: string; status: string; agendaId: string | null };
export type ResultadoPedidoLoja = { total: number; falhas: string[] };

const LISTA = "Pedidos ao estoque";
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const mensagem = (e: unknown) => (e instanceof Error ? e.message : "erro na Agenda");
const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

async function listaDosPedidos(perfil: PerfilSessao): Promise<string> {
  const [ja] = await banco
    .select({ id: agendaGrupos.id })
    .from(agendaGrupos)
    .where(and(eq(agendaGrupos.empresaId, perfil.empresa.id), isNull(agendaGrupos.excluidoEm), sql`lower(btrim(${agendaGrupos.nome})) = ${LISTA.toLocaleLowerCase("pt-BR")}`))
    .limit(1);
  if (ja) return ja.id;
  const r = await criarGrupo(perfil, grupoCriacaoSchema.parse({ id: "lista-" + randomUUID(), nome: LISTA, cor: "#0f766e" }));
  return r.grupo.id;
}

/** O compromisso que o pedido da loja pede (null = nenhum). Puro, para testar. */
export function compromissoDoPedidoLoja(produto: Pick<ProdutoDoPedido, "codigoInterno" | "nome" | "status">, regra: PedidoDaLoja | null, data = hoje()) {
  const dias = [...new Set(regra?.diasLoja ?? [])].sort((a, b) => a - b);
  if (produto.status !== "ativo" || regra?.modelo !== "estoque" || !dias.length || !regra.horarioLoja) return null;
  const n = regra.pedidoLoja != null && regra.pedidoLoja > 1 ? ` (de ${numero(regra.pedidoLoja)} em ${numero(regra.pedidoLoja)})` : "";
  return {
    titulo: ("Pedir ao estoque: " + produto.nome + n).slice(0, 300),
    notas:
      `A loja pede ao estoque (${dias.map((d) => DIAS[d]).join(", ")}, às ${regra.horarioLoja}). Criado pelo Como se pede do produto ` +
      `(MER - Produtos, código ${produto.codigoInterno || "sem código"}). Para mudar, altere o Como se pede.`,
    data,
    hora: regra.horarioLoja.slice(0, 5),
    horaFim: "",
    repeticao: repeticaoSchema.parse({ tipo: "personalizada", intervalo: 1, unidade: "semana", diasSemana: dias })
  };
}

async function gravarVinculo(empresaId: string, produtoId: string, agendaId: string | null) {
  await banco
    .update(produtos)
    .set({
      dados: agendaId
        ? sql`jsonb_set(${produtos.dados}, '{pedidoLojaAgendaId}', ${JSON.stringify(agendaId)}::jsonb)`
        : sql`${produtos.dados} - 'pedidoLojaAgendaId'`,
      versao: sql`${produtos.versao} + 1`,
      atualizadoEm: new Date()
    })
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, produtoId)));
}

export async function sincronizarPedidoLojaNaAgenda(perfil: PerfilSessao, produto: ProdutoDoPedido, regra: PedidoDaLoja | null): Promise<ResultadoPedidoLoja> {
  const quer = compromissoDoPedidoLoja(produto, regra);
  if (!quer && !produto.agendaId) return { total: 0, falhas: [] };
  try {
    if (!quer) {
      await excluirPeloCadastro(perfil, produto.agendaId!);
      await gravarVinculo(perfil.empresa.id, produto.id, null);
      return { total: 0, falhas: [] };
    }
    const atualizado = produto.agendaId ? await atualizarPeloCadastro(perfil, produto.agendaId, quer) : null;
    if (atualizado) return { total: 1, falhas: [] };
    const id = "ag-" + randomUUID();
    await criar(perfil, compromissoCriacaoSchema.parse({ id, grupoId: await listaDosPedidos(perfil), etiquetas: ["pedido ao estoque"], ...quer }));
    await gravarVinculo(perfil.empresa.id, produto.id, id);
    return { total: 1, falhas: [] };
  } catch (e) {
    return { total: 0, falhas: [mensagem(e)] };
  }
}
