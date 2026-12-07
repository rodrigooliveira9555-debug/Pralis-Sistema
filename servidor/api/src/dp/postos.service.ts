import type { PerfilSessao, PostoDp, PostosDpResposta } from "@cicluz/shared";
import { tem } from "../auth/permissoes.ts";
import { proibido } from "../erros.ts";
import { listarSituacoes } from "../projecoes/projecoes.repository.ts";
import * as repo from "./postos.repository.ts";

// DES - Quadro de Lotação (DP bloco 03b): lugares e postos com as vagas previstas. Vê quem cuida de pessoas (mesma regra de
// DES - Parâmetros do DP e dos horários) e, desde o bloco 04a, quem edita pessoas (escolhe o posto no cadastro).
const podeVer = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" ||
  tem(perfil, "pessoas_visualizar") ||
  tem(perfil, "pessoas_editar") ||
  tem(perfil, "dp_parametros_editar");

// Id → nome dos cargos cadastrados, lido do documento da tela ([{ id, nome, ... }]). Documento ilegível = sem nomes (o quadro mostra o id).
function nomesDosCadastrados(valor: string | null) {
  const nomes = new Map<string, string>();
  if (!valor) return nomes;
  try {
    const lista: unknown = JSON.parse(valor);
    if (!Array.isArray(lista)) return nomes;
    for (const item of lista) {
      if (item && typeof item === "object" && "id" in item && "nome" in item && item.id && typeof item.nome === "string") {
        nomes.set(String(item.id), item.nome.trim());
      }
    }
  } catch {
    return nomes;
  }
  return nomes;
}

// Chave → nome de todos os cargos da empresa (de referência e cadastrados), sem conferir permissão. Usado também pelos exames por cargo.
export async function nomesDosCargos(empresaId: string) {
  const [referencia, documento] = await Promise.all([repo.cargosDeReferencia(empresaId), repo.documentoDeCargos(empresaId)]);
  const nomes = nomesDosCadastrados(documento);
  for (const cargo of referencia) nomes.set(cargo.chave, cargo.nome);
  return nomes;
}

// Lugares e postos com o nome do cargo, sem conferir permissão (quem chama confere). Usado aqui e no cadastro de colaboradores.
export async function postosComNomes(empresaId: string) {
  const [lugares, linhas, nomes] = await Promise.all([repo.lugaresDaEmpresa(empresaId), repo.postosDaEmpresa(empresaId), nomesDosCargos(empresaId)]);
  const postos: PostoDp[] = linhas.map((linha) => ({ ...linha, cargoNome: nomes.get(linha.cargoId) ?? null }));
  return { lugares, postos };
}

export async function listar(perfil: PerfilSessao): Promise<PostosDpResposta> {
  if (!podeVer(perfil)) throw proibido("Você não tem acesso ao quadro de lotação.", "DP_POSTOS_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  const [{ lugares, postos }, situacoes] = await Promise.all([postosComNomes(empresaId), listarSituacoes(empresaId)]);
  const registro = situacoes.find((s) => s.assunto === "locais");
  return {
    lugares,
    postos,
    situacao: { assunto: "locais", situacao: registro?.situacao ?? "sem_dados", mensagem: registro?.mensagem ?? null }
  };
}
