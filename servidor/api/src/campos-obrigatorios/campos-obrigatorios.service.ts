import { CamposObrigatorios as C, type PerfilSessao } from "@cicluz/shared";
import { ErroDominio, proibido } from "../erros.ts";
import { gravarConfiguracao, listarConfiguracao } from "./campos-obrigatorios.repository.ts";

// Campo obrigatório configurável em cada cadastro (P-108, Rodrigo, 25/12/2026; 0111). A marcação vale igual para a empresa inteira.
// Quem vê: qualquer pessoa logada da empresa (a tela precisa saber o que é obrigatório). Quem grava: SÓ o administrador, por enquanto.
// PROVISÓRIO: quem mais pode configurar é pergunta em aberto para o Rodrigo (P-108); quando ele decidir, vira permissão do catálogo
// (acessos.ts) e a troca é só em podeConfigurar.
const podeConfigurar = (perfil: PerfilSessao) => perfil.papel === "administrador";

function formularioDoCatalogo(formulario: string) {
  const f = C.CATALOGO_CAMPOS_OBRIGATORIOS[formulario];
  if (!f) throw new ErroDominio(`O formulário "${formulario}" não tem campos configuráveis.`, 404, "FORMULARIO_DESCONHECIDO");
  return f;
}

export async function obter(perfil: PerfilSessao, formulario: string): Promise<C.CamposObrigatoriosResposta> {
  const f = formularioDoCatalogo(formulario);
  const configuracao = await listarConfiguracao(perfil.empresa.id, f.id);
  return {
    formulario: { id: f.id, nome: f.nome, campos: [...f.campos] },
    configuracao,
    regras: C.regrasDoFormulario(C.CATALOGO_CAMPOS_OBRIGATORIOS, configuracao, f.id),
    podeConfigurar: podeConfigurar(perfil)
  };
}

export async function gravar(perfil: PerfilSessao, formulario: string, entrada: C.GravarCamposObrigatorios) {
  if (!podeConfigurar(perfil)) throw proibido("Só o administrador configura os campos obrigatórios.", "INSUFFICIENT_PERMISSION");
  const f = formularioDoCatalogo(formulario);
  const problemas = C.problemasDaConfiguracao(C.CATALOGO_CAMPOS_OBRIGATORIOS, f.id, entrada.campos);
  if (problemas.length)
    throw new ErroDominio(problemas[0]!, 400, "CONFIGURACAO_INVALIDA", problemas.map((mensagem) => ({ mensagem })));
  await gravarConfiguracao(perfil.empresa.id, f.id, perfil.usuarioId, C.camposParaGravar(C.CATALOGO_CAMPOS_OBRIGATORIOS, f.id, entrada.campos));
  return obter(perfil, f.id);
}
