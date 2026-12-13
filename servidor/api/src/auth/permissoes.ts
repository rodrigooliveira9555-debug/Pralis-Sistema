import { PERMISSOES_DADOS_PESSOAIS, type ChavePermissao, type PerfilSessao } from "@cicluz/shared";
import { proibido } from "../erros.ts";

export const tem = (perfil: PerfilSessao, chave: ChavePermissao) => perfil.permissoes.includes(chave);

export function exigirPermissao(perfil: PerfilSessao, chaves: ChavePermissao | ChavePermissao[], mensagem: string) {
  const lista = Array.isArray(chaves) ? chaves : [chaves];
  if (!lista.some((chave) => tem(perfil, chave))) throw proibido(mensagem, "INSUFFICIENT_PERMISSION");
}

// Ninguém além do administrador entrega uma permissão que não tem: quem monta acessos não consegue
// subir o próprio nível por um cargo ou por uma exceção.
export function exigirQuePossaConceder(perfil: PerfilSessao, chaves: readonly string[]) {
  if (perfil.papel === "administrador") return;
  // Rodrigo (13/12/2026): ver dados pessoais de clientes e fornecedores "só com o administrador autorizando". Nem quem monta
  // permissões e já tem a chave repassa (por cargo ou por pessoa).
  if (chaves.some((chave) => PERMISSOES_DADOS_PESSOAIS.includes(chave as ChavePermissao))) {
    throw proibido("Só o administrador libera o acesso aos dados pessoais de clientes e fornecedores.", "ONLY_ADMIN_GRANTS_PERSONAL_DATA");
  }
  const faltam = chaves.filter((chave) => !perfil.permissoes.includes(chave as ChavePermissao));
  if (faltam.length) {
    throw proibido("Você só pode liberar permissões que você mesmo tem.", "CANNOT_GRANT");
  }
}
