import type { PerfilSessao, TransferenciaEntrada, TransferenciasResposta } from "@cicluz/shared";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { ErroDominio } from "../erros.ts";
import { contasPorNome, inserirTransferencia, listarTransferencias } from "./transferencias.repository.ts";

// CNT - Transferências (0110). Quem vê: transferencias_visualizar ou transferencias_lancar (o administrador tem todas). Quem grava:
// transferencias_lancar. As permissões já estavam no catálogo (acessos.ts) desde o esboço; a tela agora grava (P-48).
// As contas liberadas por lado para cada pessoa (Acesso por Tela, Rodrigo 16/12/2026) moram só no aparelho: a tela filtra; o servidor
// confere que as contas existem e estão ativas (decisões D3 e D6 em docs/migracao-typescript/decisoes-cnt-lancamentos.md).

const podeVer = (perfil: PerfilSessao) => tem(perfil, "transferencias_visualizar") || tem(perfil, "transferencias_lancar");

export async function listar(perfil: PerfilSessao): Promise<TransferenciasResposta> {
  if (!podeVer(perfil)) exigirPermissao(perfil, "transferencias_visualizar", "Você não tem permissão para ver as transferências.");
  return { transferencias: await listarTransferencias(perfil.empresa.id), podeLancar: tem(perfil, "transferencias_lancar") };
}

export async function obter(perfil: PerfilSessao, id: string) {
  if (!podeVer(perfil)) exigirPermissao(perfil, "transferencias_visualizar", "Você não tem permissão para ver as transferências.");
  const [t] = await listarTransferencias(perfil.empresa.id, { id, limite: 1 });
  if (!t) throw new ErroDominio("Transferência não encontrada", 404, "NOT_FOUND");
  return t;
}

export async function criar(perfil: PerfilSessao, entrada: TransferenciaEntrada) {
  exigirPermissao(perfil, "transferencias_lancar", "Você não tem permissão para lançar transferência.");
  const nomes = [entrada.origem, ...entrada.destinos];
  const achadas = await contasPorNome(perfil.empresa.id, nomes);
  for (const nome of nomes) {
    const conta = achadas.find((c) => c.nome.toLowerCase() === nome.toLowerCase());
    if (!conta) throw new ErroDominio(`Conta "${nome}" não existe no cadastro CNT - Grupos de Contas.`, 400, "CONTA_DESCONHECIDA");
    if (conta.situacao !== "ATIVA") throw new ErroDominio(`A conta "${conta.nome}" está inativa.`, 400, "CONTA_INATIVA");
  }
  // O nome guardado é o do cadastro (a mesma grafia).
  const doCadastro = (n: string) => achadas.find((c) => c.nome.toLowerCase() === n.toLowerCase())!.nome;
  const id = await inserirTransferencia(perfil.empresa.id, perfil.usuarioId, {
    ...entrada,
    origem: doCadastro(entrada.origem),
    destinos: entrada.destinos.map(doCadastro)
  });
  return obter(perfil, id);
}
