import { Senhas, type UsuarioResposta } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { useSessao } from "../sessao/sessao";
import { Secao, Select } from "./produto/Partes";

// Configurações › Senhas (migração para React, entrega 18, 21/12/2026): Minha Senha (pede a senha atual e tira os outros aparelhos da conta)
// e Senha de Outra Pessoa (só o administrador; a pessoa sai de todos os aparelhos). Era dist/acessos/senhas.js, com os mesmos textos.
const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";

/** A senha mínima que o servidor exige (a mesma que ele confere). */
function useSenhaMinima() {
  const [minimo, setMinimo] = useState(Senhas.SENHA_MINIMA_PADRAO);
  useEffect(() => {
    chamarApi<{ senhaMinima?: number }>("/acessos/catalogo").then(
      (c) => setMinimo(c.senhaMinima || Senhas.SENHA_MINIMA_PADRAO),
      () => undefined,
    );
  }, []);
  return minimo;
}

/** Campo de senha com "Mostrar" (conferir o que foi digitado antes de entregar a senha a alguém). */
function CampoSenha(props: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  autoComplete: string;
  aviso?: string | undefined;
  entrada?: RefObject<HTMLInputElement | null>;
}) {
  const [ver, setVer] = useState(false);
  return (
    <Campo rotulo={props.rotulo} aviso={props.aviso}>
      {(a) => (
        <div className="campo-com-botao">
          <input
            {...a}
            ref={props.entrada}
            type={ver ? "text" : "password"}
            autoComplete={props.autoComplete}
            maxLength={128}
            value={props.valor}
            onChange={(e) => props.aoMudar(e.target.value)}
          />
          <button
            type="button"
            className="botao"
            aria-pressed={ver}
            aria-label={(ver ? "Ocultar " : "Mostrar ") + props.rotulo.toLocaleLowerCase("pt-BR")}
            onClick={() => setVer(!ver)}
          >
            {ver ? "Ocultar" : "Mostrar"}
          </button>
        </div>
      )}
    </Campo>
  );
}

type Aviso = { tipo: "erro" | "ok"; texto: string } | null;
function Mensagem({ aviso }: { aviso: Aviso }) {
  if (!aviso) return null;
  return (
    <p
      className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
      role={aviso.tipo === "erro" ? "alert" : "status"}
    >
      {aviso.texto}
    </p>
  );
}

export function MinhaSenha() {
  const minimo = useSenhaMinima();
  const [d, setD] = useState({ atual: "", nova: "", repetir: "" });
  const [erro, setErro] = useState<Senhas.ErroDoCampo<"atual" | "nova" | "repetir">>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [ocupado, setOcupado] = useState(false);
  const refs = {
    atual: useRef<HTMLInputElement>(null),
    nova: useRef<HTMLInputElement>(null),
    repetir: useRef<HTMLInputElement>(null),
  };
  const mudar = (campo: keyof typeof d) => (v: string) => setD({ ...d, [campo]: v });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setAviso(null);
    const falta = Senhas.conferirTroca(d, minimo);
    setErro(falta);
    if (falta) return refs[falta.campo].current?.focus();
    setOcupado(true);
    try {
      await chamarApi("/auth/change-password", {
        metodo: "POST",
        corpo: { currentPassword: d.atual, newPassword: d.nova, revokeOtherSessions: true },
        ficarNoErro401: true,
      });
      setD({ atual: "", nova: "", repetir: "" });
      setAviso({ tipo: "ok", texto: "Senha trocada. Os outros aparelhos precisam entrar de novo." });
    } catch (falha) {
      setAviso({
        tipo: "erro",
        texto: falha instanceof ErroApi ? Senhas.mensagemDaTroca(falha.status, falha.message) : mensagemDe(falha),
      });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela origem="configuracoes" titulo="Minha Senha" subtitulo="Trocar a sua senha">
      <form noValidate onSubmit={(e) => void enviar(e)}>
        <Secao
          titulo="Trocar a senha"
          sub={"Pelo menos " + minimo + " caracteres. Ao trocar, os outros aparelhos saem da conta."}
        >
          <CampoSenha
            rotulo="Senha atual"
            autoComplete="current-password"
            valor={d.atual}
            aoMudar={mudar("atual")}
            entrada={refs.atual}
            aviso={erro?.campo === "atual" ? erro.mensagem : undefined}
          />
          <CampoSenha
            rotulo="Nova senha"
            autoComplete="new-password"
            valor={d.nova}
            aoMudar={mudar("nova")}
            entrada={refs.nova}
            aviso={erro?.campo === "nova" ? erro.mensagem : undefined}
          />
          <CampoSenha
            rotulo="Repita a nova senha"
            autoComplete="new-password"
            valor={d.repetir}
            aoMudar={mudar("repetir")}
            entrada={refs.repetir}
            aviso={erro?.campo === "repetir" ? erro.mensagem : undefined}
          />
          <Mensagem aviso={aviso} />
          <div className="item-acoes">
            <button type="submit" className="botao botao-cheio" disabled={ocupado}>
              {ocupado ? "Trocando…" : "Trocar senha"}
            </button>
          </div>
        </Secao>
      </form>
    </Tela>
  );
}

type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; usuarios: UsuarioResposta[] };

export function SenhaOutraPessoa() {
  const perfil = useSessao();
  const admin = perfil.papel === "administrador";
  const minimo = useSenhaMinima();
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [pessoaId, setPessoaId] = useState("");
  const [nova, setNova] = useState("");
  const [erro, setErro] = useState<Senhas.ErroDoCampo<"pessoa" | "nova">>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [ocupado, setOcupado] = useState(false);
  const refNova = useRef<HTMLInputElement>(null);

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      setCarga({
        situacao: "pronta",
        usuarios: (await chamarApi<{ usuarios: UsuarioResposta[] }>("/usuarios")).usuarios,
      });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    if (admin) void ler();
  }, [admin, ler]);

  const opcoes = carga.situacao === "pronta" ? Senhas.pessoasParaEscolher(carga.usuarios, perfil.usuarioId) : [];

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setAviso(null);
    const falta = Senhas.conferirDefinir({ pessoaId, nova }, minimo);
    setErro(falta);
    if (falta) {
      if (falta.campo === "nova") refNova.current?.focus();
      return;
    }
    const u = carga.situacao === "pronta" ? carga.usuarios.find((x) => x.id === pessoaId) : undefined;
    setOcupado(true);
    try {
      await chamarApi(`/usuarios/${encodeURIComponent(pessoaId)}/senha`, { metodo: "POST", corpo: { senha: nova } });
      setNova("");
      setAviso({
        tipo: "ok",
        texto: "Senha de " + (u?.nome ?? "a pessoa") + " definida. A pessoa sai de todos os aparelhos.",
      });
    } catch (falha) {
      setAviso({ tipo: "erro", texto: mensagemDe(falha) });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela origem="configuracoes" titulo="Senha de Outra Pessoa" subtitulo="Quando alguém esqueceu a senha">
      {!admin ? (
        <Secao titulo="Só o administrador">
          <p className="texto-suave">
            Definir a senha de outra pessoa é ato do administrador. Peça a ele, ou troque a sua em Minha Senha.
          </p>
        </Secao>
      ) : carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <Secao titulo="Não deu para carregar">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : (
        <form noValidate onSubmit={(e) => void enviar(e)}>
          <Secao
            titulo="Nova senha de outra pessoa"
            sub="Use quando alguém esqueceu a senha. A sua própria senha se troca em Minha Senha, que pede a senha atual."
          >
            <Campo rotulo="Pessoa" aviso={erro?.campo === "pessoa" ? erro.mensagem : undefined}>
              {(a) => (
                <Select extra={a} valor={pessoaId} vazio="Escolha a pessoa" opcoes={opcoes} aoMudar={setPessoaId} />
              )}
            </Campo>
            <CampoSenha
              rotulo="Nova senha"
              autoComplete="new-password"
              valor={nova}
              aoMudar={setNova}
              entrada={refNova}
              aviso={erro?.campo === "nova" ? erro.mensagem : undefined}
            />
            <p className="texto-suave">
              A pessoa sai de todos os aparelhos e entra com esta senha. Depois ela troca em Minha Senha.
            </p>
            <Mensagem aviso={aviso} />
            <div className="item-acoes">
              <button type="submit" className="botao botao-cheio" disabled={ocupado}>
                {ocupado ? "Definindo…" : "Definir senha"}
              </button>
            </div>
          </Secao>
        </form>
      )}
    </Tela>
  );
}
