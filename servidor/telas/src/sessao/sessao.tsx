import type { PerfilSessao } from "@cicluz/shared";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { chamarApi, ErroApi } from "../api/cliente";

// Toda tela nova exige sessão (negar por padrão, como o app Nuxt). Sem sessão, chamarApi já manda
// para a tela de entrada do site, que volta para cá depois do login.
type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; perfil: PerfilSessao } | { situacao: "erro"; mensagem: string };

const ContextoSessao = createContext<PerfilSessao | null>(null);

// Sem conexão: o perfil que a entrada do site guardou nesta aba (cicluz-sync-aba, o mesmo que o site usa sem internet). Serve só para
// mostrar a tela com o que está no aparelho; nada passa a valer no servidor por isso (cada rota confere a sessão ao gravar).
function perfilGuardadoNaAba(): PerfilSessao | null {
  try {
    const aba = JSON.parse(sessionStorage.getItem("cicluz-sync-aba") ?? "null") as {
      perfil?: Partial<PerfilSessao>;
    } | null;
    const p = aba?.perfil;
    return p && typeof p.usuarioId === "string" && typeof p.papel === "string" ? (p as PerfilSessao) : null;
  } catch {
    return null;
  }
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });

  useEffect(() => {
    let ativo = true;
    chamarApi<{ perfil: PerfilSessao }>("/sessao")
      .then((dados) => ativo && setEstado({ situacao: "pronta", perfil: dados.perfil }))
      .catch((erro: unknown) => {
        if (!ativo || (erro instanceof ErroApi && erro.status === 401)) return; // já foi para a entrada
        const guardado = erro instanceof ErroApi && erro.status === 0 ? perfilGuardadoNaAba() : null;
        if (guardado) {
          setEstado({ situacao: "pronta", perfil: guardado });
          return;
        }
        const mensagem = erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
        setEstado({ situacao: "erro", mensagem });
      });
    return () => {
      ativo = false;
    };
  }, []);

  if (estado.situacao === "carregando") {
    return (
      <p className="carregando" role="status">
        Carregando…
      </p>
    );
  }
  if (estado.situacao === "erro") {
    return (
      <main className="area">
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem} Tente de novo em instantes.
        </p>
      </main>
    );
  }
  return <ContextoSessao.Provider value={estado.perfil}>{children}</ContextoSessao.Provider>;
}

/** Perfil de quem está logado. Só existe dentro do ProvedorSessao, depois de a sessão carregar. */
export function useSessao(): PerfilSessao {
  const perfil = useContext(ContextoSessao);
  if (!perfil) throw new Error("useSessao fora do ProvedorSessao");
  return perfil;
}
