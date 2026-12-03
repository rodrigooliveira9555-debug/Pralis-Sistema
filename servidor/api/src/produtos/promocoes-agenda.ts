import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { agendaGrupos } from "@cicluz/db/schema";
import { compromissoCriacaoSchema, grupoCriacaoSchema, ProdutoRegras, repeticaoSchema, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { atualizarPeloCadastro, criar, excluirPeloCadastro } from "../agenda/compromissos.service.ts";
import { criarGrupo } from "../agenda/grupos.service.ts";

/*
 * Promoção agendada entra na Agenda (pedido do Rodrigo, 17/11/2026), agora feito AQUI no servidor (antes a tela fazia, passo a
 * passo): depois de gravar o produto, cada promoção agendada e com data de início tem os seus compromissos criados ou atualizados
 * na lista "Promoções" da Agenda; o vínculo é pelo id do compromisso, guardado na promoção (agendaItemIds). Promoção removida,
 * desligada, encerrada ou de produto inativo tem os compromissos tirados. A regra de quando a promoção vale é a mesma da tela
 * (ProdutoRegras.compromissosDaPromocao). Falha na Agenda não desfaz o produto: volta como aviso.
 */
type ProdutoDaAgenda = { codigoInterno: string; nome: string; status: string; promocoes: ProdutoRegras.Promocao[] };
export type ResultadoAgenda = { promocoes: ProdutoRegras.Promocao[]; total: number; falhas: string[] };

const LISTA = "Promoções";
const mensagem = (e: unknown) => (e instanceof Error ? e.message : "erro na Agenda");
const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
const numero = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

async function listaDasPromocoes(perfil: PerfilSessao): Promise<string> {
  const [ja] = await banco
    .select({ id: agendaGrupos.id })
    .from(agendaGrupos)
    .where(and(eq(agendaGrupos.empresaId, perfil.empresa.id), isNull(agendaGrupos.excluidoEm), sql`lower(btrim(${agendaGrupos.nome})) = ${LISTA.toLocaleLowerCase("pt-BR")}`))
    .limit(1);
  if (ja) return ja.id;
  const r = await criarGrupo(perfil, grupoCriacaoSchema.parse({ id: "lista-" + randomUUID(), nome: LISTA, cor: "#16a34a" }));
  return r.grupo.id;
}

export async function sincronizarPromocoesNaAgenda(perfil: PerfilSessao, produto: ProdutoDaAgenda, antes: readonly ProdutoRegras.Promocao[]): Promise<ResultadoAgenda> {
  const falhas: string[] = [];
  const sobram = new Set(antes.flatMap((pr) => pr.agendaItemIds ?? []));
  let listaId = "";
  const lista = async () => (listaId ||= await listaDasPromocoes(perfil));
  const idsPorPromocao: string[][] = [];
  for (const pr of produto.promocoes) {
    const quer = produto.status === "ativo" ? ProdutoRegras.compromissosDaPromocao(pr) : [];
    const tem = pr.agendaItemIds ?? [];
    tem.forEach((id) => sobram.delete(id));
    const oferta = pr.tipo === "desconto" ? "desconto de " + numero((pr.descontoFracao || 0) * 100) + "%" : "por " + moeda(pr.valor || 0);
    const campos = (c: ProdutoRegras.CompromissoDaPromocao) => ({
      titulo: ("Promoção: " + produto.nome + " " + oferta).slice(0, 200),
      notas: ProdutoRegras.resumoRepeticaoPromocao(pr) + " Criado pelo cadastro do produto (MER - Produtos, código " + (produto.codigoInterno || "sem código") + "). Para mudar, altere a promoção no produto.",
      data: c.data, hora: c.hora, horaFim: c.horaFim, repeticao: c.repeticao ? repeticaoSchema.parse(c.repeticao) : null
    });
    const ids: string[] = [];
    for (const [k, c] of quer.entries()) {
      try {
        const existente = tem[k];
        const atualizado = existente ? await atualizarPeloCadastro(perfil, existente, campos(c)) : null;
        if (atualizado && existente) ids.push(existente);
        else {
          const id = "ag-" + randomUUID();
          await criar(perfil, compromissoCriacaoSchema.parse({ id, grupoId: await lista(), etiquetas: ["promoção"], ...campos(c) }));
          ids.push(id);
        }
      } catch (e) {
        falhas.push(mensagem(e));
      }
    }
    for (const id of tem.slice(quer.length)) {
      try { await excluirPeloCadastro(perfil, id); } catch (e) { falhas.push(mensagem(e)); }
    }
    idsPorPromocao.push(ids);
  }
  for (const id of sobram) {
    try { await excluirPeloCadastro(perfil, id); } catch (e) { falhas.push(mensagem(e)); }
  }
  const promocoes = produto.promocoes.map((pr, i) => {
    const resto: ProdutoRegras.Promocao = { ...pr };
    delete resto.agendaItemIds;
    const ids = idsPorPromocao[i] ?? [];
    return ids.length ? { ...resto, agendaItemIds: ids } : resto;
  });
  return { promocoes, total: idsPorPromocao.reduce((n, ids) => n + ids.length, 0), falhas };
}
