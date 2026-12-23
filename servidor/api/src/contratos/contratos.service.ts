import { eq } from "drizzle-orm";
import { patrimonioBens, produtos } from "@cicluz/db/schema";
import { Clientes, ContratoDocumento as CD, ProducaoDominio, podeLerDocumento, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { listarContratos } from "../clientes/clientes.service.ts";
import { empresasParaContrato } from "../empresa/empresa.service.ts";
import { fornecedoresParaContrato } from "../fornecedores/fornecedores.service.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { CHAVE_COMPRAS } from "../producao/compras-documento.ts";

// Pastas Documentos › DES/MER - Contratos Fornecedores e VND - Contratos Clientes (19/11/2026, Rodrigo; migração para React, 22/12/2026; sem
// migration). A pasta não guarda cópia: lista quem tem contrato no cadastro e monta o documento na hora. Só leitura. DES = fornecedores de
// serviço, MER = de produto (sem categoria aparece nas duas, para nenhum contrato ficar escondido), VND = clientes.
// Quem vê: as de fornecedor, quem lê o Compras; a de clientes, quem vê clientes. O documento, só para quem o administrador liberou para os
// dados pessoais deles (P-71; P-107). A lista nunca leva dado pessoal além do nome.
type Obj = Record<string, unknown>;
type Registro = { f: Obj; ocultos: boolean };

async function registrosDaPasta(perfil: PerfilSessao, pasta: CD.PastaDeContratos): Promise<Registro[]> {
  if (pasta === "vnd-clientes")
    return (await listarContratos(perfil)).map((r) => ({ f: r.cliente as unknown as Obj, ocultos: r.ocultos.length > 0 }));
  if (!podeLerDocumento(perfil, CHAVE_COMPRAS)) throw proibido("Você não pode ver os contratos de fornecedores.", "CONTRATOS_SEM_ACESSO");
  const todos = new Map((await fornecedoresParaContrato(perfil)).map((r) => [r.f["id"], r]));
  return CD.fornecedoresDaPasta([...todos.values()].map((r) => r.f), pasta).map((f) => ({ f, ocultos: todos.get(f["id"])?.ocultos ?? false }));
}
const faltasDe = (f: Obj, papel: CD.Papel) => Clientes.faltasDoContrato(f as Clientes.ClienteRegra, papel);

export async function listarPasta(perfil: PerfilSessao, pasta: CD.PastaDeContratos): Promise<CD.PastaResposta> {
  const papel = CD.PASTAS[pasta].papel;
  const contratos = (await registrosDaPasta(perfil, pasta)).map(({ f, ocultos }) => CD.linhaDaPasta(f, papel, ocultos, ocultos ? [] : faltasDe(f, papel)));
  return { contratos: contratos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) };
}

export async function documentoDoContrato(perfil: PerfilSessao, pasta: CD.PastaDeContratos, id: string): Promise<CD.DocumentoResposta> {
  const papel = CD.PASTAS[pasta].papel;
  const r = (await registrosDaPasta(perfil, pasta)).find((x) => x.f["id"] === id);
  if (!r) throw new ErroDominio("Contrato não encontrado; atualize a tela.", 404, "CONTRATO_NAO_ENCONTRADO");
  if (r.ocultos) throw proibido(CD.AVISO_OCULTO, "CONTRATO_DADOS_OCULTOS");
  const faltas = faltasDe(r.f, papel);
  if (faltas.length) throw new ErroDominio(CD.avisoDeFaltas(faltas), 409, "CONTRATO_INCOMPLETO");
  const empresaId = perfil.empresa.id;
  const [empresas, hierarquia, dosProdutos, dosBens] = await Promise.all([
    empresasParaContrato(perfil),
    documento(empresaId, "cicluz-financial-hierarchy-v1"),
    banco.select({ id: produtos.id, nome: produtos.descricao }).from(produtos).where(eq(produtos.empresaId, empresaId)),
    banco.select({ id: patrimonioBens.id, nome: patrimonioBens.nome }).from(patrimonioBens).where(eq(patrimonioBens.empresaId, empresaId))
  ]);
  return CD.montarDocumento(r.f, papel, {
    empresas,
    hierarquia,
    produtos: new Map(dosProdutos.map((p) => [p.id, p.nome])),
    bens: new Map(dosBens.map((b) => [b.id, b.nome])),
    categoriasPatrimonio: ProducaoDominio.CATEGORIAS as unknown as readonly (readonly [string, string])[]
  });
}
