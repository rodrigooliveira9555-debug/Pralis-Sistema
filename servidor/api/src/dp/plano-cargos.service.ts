import { randomUUID } from "node:crypto";
import { Cargos, diaNegocio, formatarNomeSistema, podeLerDocumento, PlanoCargos as P, type PerfilSessao } from "@cicluz/shared";
import { violouUnico } from "../acessos/acessos.service.ts";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { listarSalariosVigentes } from "../consultas/consultas.repository.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { postosAbertosDaEmpresa } from "./colaboradores.repository.ts";
import { podeEditar as podeEditarPessoas } from "./colaboradores.service.ts";
import { documentoDeCargos, postosDaEmpresa } from "./postos.repository.ts";
import * as repo from "./plano-cargos.repository.ts";

// DES - Plano de Cargos (DP item 3.8, 0069; opção A aprovada pelo Marco em 10/12/2026). Cada degrau é um cargo do cadastro; o salário
// de cada um vem da Atualização Salários (o plano só mostra, nunca grava). Ver e editar: quem vê salário (administrador ou "Editar
// cargos e salários do DP", a mesma regra do documento cicluz-salarios-vigencias-v1). A progressão só SUGERE: quem sobe é quem edita
// pessoas, trocando o posto no Cadastro Simples (o caminho de sempre); o salário passa a ser o do cargo novo.

const SALARIOS = "cicluz-salarios-vigencias-v1";
const semAcesso = () => proibido("O plano de cargos mostra salário: é de quem edita cargos e salários do DP.", "PLANO_CARGOS_SEM_ACESSO");
const invalido = (erros: string[]) => new ErroDominio(erros.join(" "), 400, "PLANO_CARGOS_INVALIDO");
const mudouAntes = () => conflito("Outro aparelho mudou esta carreira agora. Feche e abra de novo.", "PLANO_CARGOS_VERSAO");
const repetido = () => conflito("Já existe uma carreira ativa com este nome.", "PLANO_CARGOS_REPETIDO");
const naoEncontrada = () => new ErroDominio("Carreira não encontrada. Recarregue a lista.", 404, "PLANO_CARGOS_NAO_ENCONTRADA");

export const podeVer = (perfil: PerfilSessao) => podeLerDocumento(perfil, SALARIOS);
function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw semAcesso();
}

/** Ids dos cargos cadastrados pela posição ("local:i" → id próprio), como o site monta em jobsCurrent(). */
function idsDosCadastrados(documento: string | null): Map<string, string> {
  let locais: unknown = [];
  try {
    locais = documento ? JSON.parse(documento) : [];
  } catch {
    locais = [];
  }
  return new Map(Cargos.montarCargos([], Array.isArray(locais) ? locais : [], {}).map((c) => [c.chave, c.id]));
}

/** Cargos ativos com o salário vigente hoje (centavos), pelo id que o posto guarda. */
async function cargosDoPlano(executor: TransacaoBanco | typeof banco, empresaId: string, hoje: string): Promise<P.CargoDoPlano[]> {
  const [linhas, documento, salarios] = await Promise.all([
    repo.cargosAtivos(executor, empresaId),
    documentoDeCargos(empresaId),
    listarSalariosVigentes(empresaId, hoje)
  ]);
  const ids = idsDosCadastrados(documento);
  const salario = new Map(salarios.map((s) => [s.cargoChave, s]));
  return linhas.map((l) => {
    const s = salario.get(l.chave);
    return {
      id: l.chave.startsWith("local:") ? (ids.get(l.chave) ?? l.chave) : l.chave,
      nome: formatarNomeSistema(l.nome),
      salarioCentavos: s ? P.centavosDoBanco(String(s.valorReais)) : null,
      salarioDesde: s?.inicio ?? null
    };
  });
}

type Pessoa = { id: string; nome: string; cargoId: string; desde: string; localId: string | null };

/** Quem está ativo e num posto aberto com cargo, desde quando está no cargo (postos seguidos do mesmo cargo somam). */
async function pessoasNosCargos(empresaId: string): Promise<Pessoa[]> {
  const linhas = await repo.postosDosAtivos(empresaId);
  const porPessoa = new Map<string, typeof linhas>();
  for (const l of linhas) porPessoa.set(l.colaboradorId, [...(porPessoa.get(l.colaboradorId) ?? []), l]);
  return [...porPessoa.values()].flatMap((h) => {
    const atual = P.desdeNoCargo(h);
    const aberto = h.find((p) => p.fim === null);
    return atual && aberto ? [{ id: aberto.colaboradorId, nome: aberto.nome, cargoId: atual.cargoId, desde: atual.desde, localId: aberto.localId }] : [];
  });
}

export async function ler(perfil: PerfilSessao): Promise<P.PlanoResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const hoje = diaNegocio(new Date());
  const [lista, cargos, treinamentos, notas, pessoas, postos, abertos] = await Promise.all([
    repo.carreiras(banco, empresaId),
    cargosDoPlano(banco, empresaId, hoje),
    repo.treinamentosAtivos(banco, empresaId),
    repo.melhoresNotas(empresaId),
    pessoasNosCargos(empresaId),
    postosDaEmpresa(empresaId),
    postosAbertosDaEmpresa(empresaId)
  ]);
  const cargo = new Map(cargos.map((c) => [c.id, c]));
  const nomeDoCargo = (id: string) => cargo.get(id)?.nome ?? "Cargo fora do cadastro";
  const titulos = new Map(treinamentos.map((t) => [t.id, t.titulo]));
  const notasDe = new Map<string, Map<string, number>>();
  for (const n of notas) if (n.nota !== null) notasDe.set(n.colaboradorId, (notasDe.get(n.colaboradorId) ?? new Map()).set(n.treinamentoId, n.nota));
  const ocupados = new Map<string, number>();
  for (const a of abertos) ocupados.set(a.postoId, (ocupados.get(a.postoId) ?? 0) + 1);

  const carreiras: P.CarreiraLinha[] = lista.map(({ c, degraus }) => ({
    id: c.id,
    nome: c.nome,
    observacao: c.observacao,
    ativo: c.ativo,
    versao: c.versao,
    atualizadoEm: c.atualizadoEm.toISOString(),
    degraus: degraus.map((d) => {
      const s = cargo.get(d.cargoId);
      const salarioCentavos = s?.salarioCentavos ?? null;
      return {
        ordem: d.ordem,
        cargoId: d.cargoId,
        cargoNome: nomeDoCargo(d.cargoId),
        faixaMinimaCentavos: d.faixaMinimaCentavos,
        faixaMaximaCentavos: d.faixaMaximaCentavos,
        mesesMinimos: d.mesesMinimos,
        treinamentosExigidos: d.treinamentosExigidos,
        notaMinima: d.notaMinima,
        salarioCentavos,
        salarioDesde: s?.salarioDesde ?? null,
        foraDaFaixa: P.foraDaFaixa(salarioCentavos, d.faixaMinimaCentavos, d.faixaMaximaCentavos),
        pessoas: pessoas.filter((p) => p.cargoId === d.cargoId).length
      };
    })
  }));

  // Pergunta 10: subir pede um posto do próximo cargo no mesmo setor; sem posto ou sem vaga livre, só avisa.
  const avisoVaga = (p: Pessoa, proximo: { cargoId: string; cargoNome: string }) => {
    const doSetor = postos.filter((x) => x.cargoId === proximo.cargoId && x.localId === p.localId);
    if (!doSetor.length) return `Não há posto de ${proximo.cargoNome} no setor da pessoa: crie no Quadro de Lotação antes de trocar.`;
    const livres = doSetor.reduce((soma, x) => soma + x.vagasPrevistas - (ocupados.get(x.id) ?? 0), 0);
    return livres > 0 ? null : `Os postos de ${proximo.cargoNome} no setor da pessoa estão sem vaga livre.`;
  };
  const progressao: P.Progressao[] = carreiras
    .filter((c) => c.ativo)
    .flatMap((c) =>
      c.degraus.slice(0, -1).flatMap((d, i) => {
        const proximo = c.degraus[i + 1]!;
        return pessoas
          .filter((p) => p.cargoId === d.cargoId)
          .map((p) => ({
            colaboradorId: p.id,
            nome: p.nome,
            carreiraId: c.id,
            carreiraNome: c.nome,
            deCargoNome: d.cargoNome,
            paraOrdem: proximo.ordem,
            paraCargoNome: proximo.cargoNome,
            desde: p.desde,
            meses: P.mesesCompletos(p.desde, hoje),
            faltam: P.faltamParaSubir({ regra: proximo, desde: p.desde, hoje, notas: notasDe.get(p.id) ?? new Map(), titulos }),
            avisoVaga: avisoVaga(p, proximo)
          }));
      })
    )
    .sort((a, b) => Number(a.faltam.length > 0) - Number(b.faltam.length > 0) || a.nome.localeCompare(b.nome, "pt-BR"));

  return { carreiras, cargos, treinamentos, progressao, hoje, podeTrocarPosto: podeEditarPessoas(perfil) };
}

const auditado = (c: { nome: string; observacao: string | null; ativo: boolean }, degraus: repo.NovoDegrau[]) => ({
  nome: c.nome,
  observacao: c.observacao,
  ativo: c.ativo,
  degraus: degraus.map((d) => ({
    ordem: d.ordem,
    cargoId: d.cargoId,
    faixaMinimaCentavos: d.faixaMinimaCentavos,
    faixaMaximaCentavos: d.faixaMaximaCentavos,
    mesesMinimos: d.mesesMinimos,
    treinamentosExigidos: d.treinamentosExigidos,
    notaMinima: d.notaMinima
  }))
});

/** Cria (id null) ou troca a carreira inteira, com a versão lida. Desativar é gravar com ativo = false (o histórico fica). */
export async function gravar(perfil: PerfilSessao, id: string | null, corpo: unknown): Promise<{ id: string } & P.PlanoResposta> {
  exigirVer(perfil);
  const envio = P.carreiraEnvioSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const novoId = id ?? randomUUID();
  const degraus: repo.NovoDegrau[] = envio.degraus.map((d, i) => ({ ...d, ordem: i + 1 }));
  const campos = { nome: envio.nome.trim(), observacao: envio.observacao, ativo: envio.ativo, atualizadoPor: perfil.usuarioId };
  try {
    await banco.transaction(async (tx) => {
      await repo.travarPlano(tx, empresaId);
      const antes = id ? await repo.carreira(tx, empresaId, id) : null;
      if (id && !antes) throw naoEncontrada();
      if (!id && envio.versao !== null) throw invalido(["Carreira nova vai sem versão."]);
      if (antes && antes.c.versao !== envio.versao) throw mudouAntes();
      const [todas, cargos, treinamentos] = await Promise.all([
        repo.carreiras(tx, empresaId),
        cargosDoPlano(tx, empresaId, diaNegocio(new Date())),
        repo.treinamentosAtivos(tx, empresaId)
      ]);
      const outras = todas.filter((o) => o.c.ativo && o.c.id !== novoId);
      const erros = P.errosDaCarreira(envio, {
        cargos: new Map(cargos.map((c) => [c.id, c.nome])),
        treinamentos: new Set(treinamentos.map((t) => t.id)),
        emOutraCarreira: new Map(outras.flatMap((o) => o.degraus.map((d) => [d.cargoId, o.c.nome] as const))),
        outrosNomes: outras.map((o) => o.c.nome)
      });
      if (erros.length) throw invalido(erros);
      if (antes) {
        if (!(await repo.atualizar(tx, empresaId, novoId, antes.c.versao, campos, degraus))) throw mudouAntes();
      } else {
        await repo.inserir(tx, empresaId, novoId, campos, degraus);
      }
      await registrarAuditoria(tx, {
        empresaId,
        atorId: perfil.usuarioId,
        entidade: "dp_carreiras",
        entidadeId: novoId,
        acao: !antes ? "criou" : antes.c.ativo && !campos.ativo ? "desativou" : !antes.c.ativo && campos.ativo ? "reativou" : "alterou",
        antes: antes ? auditado(antes.c, antes.degraus) : null,
        depois: auditado(campos, degraus)
      });
    });
  } catch (e) {
    if (violouUnico(e, "dp_carreiras_nome_uq")) throw repetido();
    throw e;
  }
  return { id: novoId, ...(await ler(perfil)) };
}
