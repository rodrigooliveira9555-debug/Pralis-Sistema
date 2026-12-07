import { CadastroCompleto as C, mascararCpf, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, hashBusca, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { conflito, ErroDominio } from "../erros.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { CTX, exigirEditar, inserirCandidato, naoEncontrado } from "./colaboradores.service.ts";
import * as repo from "./completo.repository.ts";

// DES - Completo Colaborador C/Dependente (DP bloco 04b). Ler e gravar é de quem edita pessoas (ou do administrador): o Completo
// tem filiação, endereço e dependentes. Tudo num documento cifrado (D-02); o banco só vê o número de dependentes.
// Promoção pelo CPF (decisão do Marco, 04/12/2026): sem pessoa escolhida, o CPF acha o cadastro que já existe (a tela pergunta e
// completa esse) ou cria o candidato. Nunca dois cadastros para o mesmo CPF.

const CTX_COMPLETO = "colaboradores.completo";
type Linha = NonNullable<Awaited<ReturnType<typeof repo.completo>>>;

const mudouAntes = () =>
  conflito("Outro aparelho gravou este Cadastro Completo agora. Recarregue e confira antes de gravar.", "COMPLETO_VERSAO");

function gravado(chaves: ChavesDadosPessoais, linha: Linha): C.CompletoGravado {
  return {
    colaboradorId: linha.colaboradorId,
    dados: JSON.parse(decifrar(chaves, linha.dadosCifrados, CTX_COMPLETO)) as C.CadastroCompleto,
    dependentes: linha.dependentes,
    versao: linha.versao,
    concluidoEm: linha.concluidoEm.toISOString(),
    atualizadoEm: linha.atualizadoEm.toISOString()
  };
}

export async function ler(perfil: PerfilSessao, id: string): Promise<C.CompletoResposta> {
  exigirEditar(perfil);
  const empresaId = perfil.empresa.id;
  if (!(await pessoas.colaborador(banco, empresaId, id))) throw naoEncontrado();
  const linha = await repo.completo(banco, empresaId, id);
  return { completo: linha ? gravado(chavesDadosPessoais(), linha) : null };
}

async function gravarNaPessoa(
  tx: TransacaoBanco,
  perfil: PerfilSessao,
  chaves: ChavesDadosPessoais,
  id: string,
  dados: C.CadastroCompleto,
  versao: number | null
) {
  const empresaId = perfil.empresa.id;
  const pessoa = await pessoas.colaborador(tx, empresaId, id, true);
  if (!pessoa) throw naoEncontrado();
  // O Completo é da pessoa do CPF: CPF diferente seria o cadastro de outra pessoa (o Simples corrige o CPF do candidato).
  if (decifrar(chaves, pessoa.cpfCifrado, CTX.cpf) !== dados.pessoais.cpf) {
    throw new ErroDominio(
      `O CPF do Cadastro Completo é diferente do cadastro de ${pessoa.nome}. Confira o número ou corrija no Cadastro Simples.`,
      400,
      "COMPLETO_CPF_DIFERENTE"
    );
  }
  const campos = { dadosCifrados: cifrar(chaves, JSON.stringify(dados), CTX_COMPLETO), dependentes: dados.dependentes.length };
  const antes = await repo.completo(tx, empresaId, id);
  if (!antes) {
    if (versao !== null) throw mudouAntes();
    if (!(await repo.inserir(tx, { empresaId, colaboradorId: id, ...campos, concluidoPor: perfil.usuarioId }))) throw mudouAntes();
  } else if (versao === null || !(await repo.atualizar(tx, empresaId, id, versao, campos))) throw mudouAntes();
  // A data de nascimento do Completo vale para a pessoa (aniversariantes e exames leem dela).
  if (pessoa.nascimento !== dados.pessoais.nascimento) {
    await pessoas.atualizar(tx, empresaId, id, pessoa.versao, { nascimento: dados.pessoais.nascimento });
  }
  await registrarAuditoria(tx, {
    empresaId,
    atorId: perfil.usuarioId,
    entidade: "colaborador_completo",
    entidadeId: id,
    acao: antes ? "alterou" : "criou",
    antes: antes ? { dependentes: antes.dependentes } : null,
    depois: { cpf: mascararCpf(dados.pessoais.cpf), dependentes: campos.dependentes }
  });
}

export async function gravar(perfil: PerfilSessao, id: string, corpo: unknown): Promise<C.CompletoResposta> {
  exigirEditar(perfil);
  const envio = C.gravacaoCompletoSchema.parse(corpo);
  const chaves = chavesDadosPessoais();
  await banco.transaction((tx) => gravarNaPessoa(tx, perfil, chaves, id, envio.dados, envio.versao));
  return ler(perfil, id);
}

// Sem pessoa escolhida. CPF que já existe: 409 COLABORADOR_CPF_REPETIDO com o id e o nome (a tela pergunta se completa esse).
// CPF novo: cria o candidato (nome, CPF, nascimento, telefone e e-mail do Completo; sem turno e sem posto) e grava o Completo nele.
export async function gravarSemVinculo(perfil: PerfilSessao, corpo: unknown): Promise<C.CompletoResposta & { id: string }> {
  exigirEditar(perfil);
  const { dados } = C.completoSemVinculoSchema.parse(corpo);
  const chaves = chavesDadosPessoais();
  const empresaId = perfil.empresa.id;
  const id = await banco.transaction(async (tx) => {
    const ja = await pessoas.porCpf(tx, empresaId, hashBusca(chaves, "cpf", dados.pessoais.cpf));
    if (ja) {
      throw conflito(`Já existe cadastro com este CPF: ${ja.nome}.`, "COLABORADOR_CPF_REPETIDO", { id: ja.id, nome: ja.nome });
    }
    const novo = await inserirCandidato(
      tx,
      perfil,
      chaves,
      {
        nome: dados.pessoais.nomeCompleto,
        cpf: dados.pessoais.cpf,
        whatsapp: dados.endereco.telefone,
        email: dados.endereco.email ? dados.endereco.email.toLowerCase() : null,
        nascimento: dados.pessoais.nascimento,
        turno: null,
        postoId: null
      },
      "Cadastro Completo sem cadastro antes"
    );
    await gravarNaPessoa(tx, perfil, chaves, novo, dados, null);
    return novo;
  });
  return { id, ...(await ler(perfil, id)) };
}
