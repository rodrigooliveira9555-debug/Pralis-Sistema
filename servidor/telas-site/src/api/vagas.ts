import type { ColaboradoresResposta, ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import type { PostosDpResposta } from "@cicluz/shared/dp/postos.ts";
import { pedir, type Lido } from "./dp.ts";

// As vagas (GET /api/dp/postos) e as pessoas (GET /api/dp/colaboradores) juntas, para as telas que mostram "quem está em cada cargo
// ou lugar" (DES - Cargos C/Salários, Plano de Cargos, Área / Setor). As mesmas rotas do Quadro de Lotação; nada fica no aparelho.

const SEM_ACESSO = 'Sem acesso às vagas e pessoas: peça a permissão "Ver colaboradores" ao administrador.';
const FALHOU = "Não foi possível ler as vagas no servidor. Confira a internet e abra a tela de novo.";

export async function lerPessoasEVagas(): Promise<
  Lido<{ postos: PostosDpResposta; colaboradores: ColaboradorResumo[] }> & { semAcesso?: boolean }
> {
  const [postos, pessoas] = await Promise.all([
    pedir<PostosDpResposta>("GET", "postos"),
    pedir<ColaboradoresResposta>("GET", "colaboradores"),
  ]);
  if (postos.ok && pessoas.ok && postos.data && pessoas.data)
    return { dados: { postos: postos.data, colaboradores: pessoas.data.colaboradores } };
  const falha = [postos, pessoas].find((r) => !r.ok);
  if (falha && !falha.ok && falha.status === 403) return { erro: SEM_ACESSO, semAcesso: true };
  return { erro: falha && !falha.ok && falha.status ? falha.erro : FALHOU };
}
