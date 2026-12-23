/** O nome de quem entrou neste aparelho (a sessão do site); sem login, vazio. */
export const nomeDaSessao = (): string => {
  try {
    return JSON.parse(sessionStorage.getItem("cicluz-sync-aba") || "null")?.perfil?.nome || "";
  } catch {
    return "";
  }
};
