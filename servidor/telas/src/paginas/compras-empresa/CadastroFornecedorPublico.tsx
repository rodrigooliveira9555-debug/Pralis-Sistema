import { cnpjValido, cpfValido, Empresa as E } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { ErroApi } from "../../api/cliente";
import { EscolhaUnica, EscolhaVarias } from "../../componentes/Campos";
import { CampoLista, CampoTexto } from "../patrimonio/campos";
import { Secao } from "../produto/Partes";
import { CampoMascara, digitosDe, mascaraCnpj, mascaraCpf, mascaraTelefone } from "./campos";
import { cepMask, UFS } from "./consultas";
import { quando } from "./fornecedor/EnviarConvite";
import "../../tema/compras.css";

// Página pública do link de cadastro do fornecedor (P-29, 30/11/2026; migração para React, 22/12/2026). Quem abre não tem login: o token no
// fim do endereço (#) é a autorização, vale uma vez só e até o prazo. O que é enviado fica cifrado no servidor até alguém do Compras aprovar
// (vira fornecedor) ou recusar (é apagado). Era dist/cadastro-fornecedor.html + .js + .css.
type Info = { empresa: string; expiraEm: string };
type Carga =
  { situacao: "carregando" } | { situacao: "fim"; texto: string; nota?: string } | { situacao: "aberto"; info: Info };

async function pedir<T>(token: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    // O token vai no cabeçalho, nunca no endereço (o endereço fica nos registros do servidor).
    r = await fetch("/api/publico/convite", {
      method: corpo === undefined ? "GET" : "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "x-convite-token": token, ...(corpo === undefined ? {} : { "content-type": "application/json" }) },
      body: corpo === undefined ? null : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi("Sem conexão. Confira a internet e tente de novo.", 0, "NETWORK");
  }
  const j = (await r.json().catch(() => null)) as { data?: T; title?: string } | null;
  if (r.status === 429) throw new ErroApi("Muitas tentativas. Espere um minuto e tente de novo.", 429);
  if (!r.ok || !j) throw new ErroApi(j?.title ?? "Não foi possível concluir. Tente de novo.", r.status);
  return j.data as T;
}
// O token sai do endereço assim que é lido (não fica no histórico de um aparelho dividido); recarregar pede abrir o link de novo.
let tokenLido = "";
function lerToken(): string {
  const t = window.location.hash.slice(1);
  if (t) {
    tokenLido = t;
    window.history.replaceState(null, "", window.location.pathname);
  }
  return tokenLido;
}
const LINK_RUIM =
  "Este link de cadastro não está completo. Abra o link exatamente como recebeu, ou peça um novo a quem enviou.";

export function CadastroFornecedorPublico() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [token] = useState(lerToken);
  useEffect(() => {
    const titulo = document.title;
    document.title = "Cadastro de fornecedor · CICLUZ";
    const robos = document.createElement("meta");
    robos.name = "robots";
    robos.content = "noindex";
    document.head.append(robos);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) setCarga({ situacao: "fim", texto: LINK_RUIM });
    else
      pedir<Info>(token).then(
        (info) => setCarga({ situacao: "aberto", info }),
        (e: unknown) => setCarga({ situacao: "fim", texto: e instanceof Error ? e.message : LINK_RUIM }),
      );
    return () => {
      document.title = titulo;
      robos.remove();
    };
  }, [token]);
  return (
    <div className="pagina-fornecedor">
      <header className="pagina-fornecedor-topo">
        <h1>Cadastro de fornecedor</h1>
        <p>
          {carga.situacao === "carregando"
            ? "Carregando…"
            : carga.situacao === "aberto"
              ? carga.info.empresa + " · preencha até " + quando(carga.info.expiraEm)
              : ""}
        </p>
      </header>
      <main aria-live="polite">
        {carga.situacao === "fim" ? (
          <section className="bloco">
            <p>{carga.texto}</p>
            {carga.nota ? <p className="texto-suave">{carga.nota}</p> : null}
          </section>
        ) : carga.situacao === "aberto" ? (
          <Formulario
            info={carga.info}
            token={token}
            aoTerminar={(texto, nota) => setCarga({ situacao: "fim", texto, ...(nota ? { nota } : {}) })}
          />
        ) : null}
      </main>
    </div>
  );
}

const VAZIO = {
  tipoPessoa: "juridica" as "juridica" | "fisica",
  categorias: [] as string[],
  nome: "",
  razaoSocial: "",
  documento: "",
  contatoNome: "",
  whatsapp: "",
  email: "",
  endereco: E.enderecoVazio(),
};
function faltaEm(f: typeof VAZIO): string {
  const pf = f.tipoPessoa === "fisica";
  if (!f.categorias.length) return "Marque se vende produtos, presta serviços ou os dois.";
  if (f.nome.trim().length < 2) return pf ? "Escreva o nome completo." : "Escreva o nome fantasia.";
  if (!pf && f.razaoSocial.trim().length < 2) return "Escreva a razão social.";
  if (pf ? !cpfValido(f.documento) : !cnpjValido(f.documento)) return pf ? "Confira o CPF." : "Confira o CNPJ.";
  if (f.contatoNome.trim().length < 2) return "Escreva o nome de quem atende.";
  if (![10, 11].includes(digitosDe(f.whatsapp).length)) return "Escreva o WhatsApp com DDD.";
  return f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? "Confira o e-mail." : "";
}
function Formulario(p: { info: Info; token: string; aoTerminar: (texto: string, nota?: string) => void }) {
  const [f, setF] = useState(VAZIO);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { empresa } = p.info;
  const pf = f.tipoPessoa === "fisica";
  const mudar = (x: Partial<typeof VAZIO>) => setF((a) => ({ ...a, ...x }));
  const mudarEnd = (x: Partial<typeof f.endereco>) => mudar({ endereco: { ...f.endereco, ...x } });
  async function enviar() {
    const falta = faltaEm(f);
    if (falta) return setErro(falta);
    setErro("");
    setEnviando(true);
    try {
      await pedir(p.token, { ...f, razaoSocial: pf ? "" : f.razaoSocial });
      p.aoTerminar(
        "Recebemos o seu cadastro. Obrigado!",
        empresa + " vai conferir os dados antes de ativar. Você já pode fechar esta página.",
      );
    } catch (e) {
      const texto = e instanceof Error ? e.message : "Não foi possível concluir. Tente de novo.";
      if (e instanceof ErroApi && (e.status === 410 || e.status === 404)) return p.aoTerminar(texto);
      setErro(texto);
    } finally {
      setEnviando(false);
    }
  }
  return (
    <>
      <section className="bloco">
        <p>
          {empresa} convidou você para se cadastrar como fornecedor. Preencha os dados abaixo e toque em Enviar
          cadastro.
        </p>
        <p className="texto-suave">
          O link vale para um envio só. O cadastro será conferido antes de ser ativado. Os campos com * são
          obrigatórios.
        </p>
        <p className="texto-suave">
          Os dados servem só para {empresa} cadastrar você como fornecedor e pedir cotações. Ficam guardados à espera da
          conferência e, depois dela, só no cadastro de fornecedores (ou são apagados, se o cadastro for recusado).
        </p>
      </section>
      <Secao titulo="Dados da empresa">
        <EscolhaUnica
          rotulo="Tipo *"
          opcoes={[
            { valor: "juridica", titulo: "Empresa (CNPJ)" },
            { valor: "fisica", titulo: "Pessoa física (CPF)" },
          ]}
          valor={f.tipoPessoa}
          aoEscolher={(tipoPessoa) =>
            mudar({ tipoPessoa, documento: (tipoPessoa === "fisica" ? mascaraCpf : mascaraCnpj)(f.documento) })
          }
        />
        <EscolhaVarias
          rotulo="O que você oferece *"
          opcoes={[
            { valor: "produto", titulo: "Vendo produtos" },
            { valor: "servico", titulo: "Presto serviços" },
          ]}
          marcados={f.categorias}
          aoMudar={(categorias) => mudar({ categorias })}
        />
        <div className="pagina-fornecedor-campos">
          <CampoTexto
            rotulo={pf ? "Nome completo *" : "Nome fantasia *"}
            valor={f.nome}
            max={120}
            aoMudar={(nome) => mudar({ nome })}
          />
          {pf ? null : (
            <CampoTexto
              rotulo="Razão social *"
              valor={f.razaoSocial}
              max={160}
              aoMudar={(razaoSocial) => mudar({ razaoSocial })}
            />
          )}
          <CampoMascara
            rotulo={pf ? "CPF *" : "CNPJ *"}
            valor={f.documento}
            mascara={pf ? mascaraCpf : mascaraCnpj}
            max={pf ? 14 : 18}
            aoMudar={(documento) => mudar({ documento })}
          />
        </div>
      </Secao>
      <Secao titulo="Contato para pedidos">
        <div className="pagina-fornecedor-campos">
          <CampoTexto
            rotulo="Nome de quem atende *"
            valor={f.contatoNome}
            max={120}
            aoMudar={(contatoNome) => mudar({ contatoNome })}
          />
          <CampoMascara
            rotulo="WhatsApp com DDD *"
            tipo="tel"
            valor={f.whatsapp}
            mascara={mascaraTelefone}
            max={15}
            placeholder="(00) 00000-0000"
            dica="É por ele que chegam as cotações."
            aoMudar={(whatsapp) => mudar({ whatsapp })}
          />
          <CampoTexto rotulo="E-mail" valor={f.email} max={160} aoMudar={(email) => mudar({ email })} />
        </div>
      </Secao>
      <Secao titulo="Endereço">
        <div className="pagina-fornecedor-campos">
          <CampoMascara
            rotulo="CEP"
            valor={f.endereco.cep}
            mascara={cepMask}
            max={9}
            placeholder="00000-000"
            aoMudar={(cep) => mudarEnd({ cep })}
          />
          <CampoTexto
            rotulo="Rua"
            valor={f.endereco.logradouro}
            max={160}
            aoMudar={(logradouro) => mudarEnd({ logradouro })}
          />
          <CampoTexto rotulo="Número" valor={f.endereco.numero} max={20} aoMudar={(numero) => mudarEnd({ numero })} />
          <CampoTexto
            rotulo="Complemento"
            valor={f.endereco.complemento}
            max={80}
            aoMudar={(complemento) => mudarEnd({ complemento })}
          />
          <CampoTexto rotulo="Bairro" valor={f.endereco.bairro} max={80} aoMudar={(bairro) => mudarEnd({ bairro })} />
          <CampoTexto rotulo="Cidade" valor={f.endereco.cidade} max={80} aoMudar={(cidade) => mudarEnd({ cidade })} />
          <CampoLista
            rotulo="UF"
            valor={f.endereco.uf}
            vazio="—"
            opcoes={UFS.map((u) => [u, u] as const)}
            aoMudar={(uf) => mudarEnd({ uf })}
          />
        </div>
      </Secao>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      <button type="button" className="botao botao-cheio" disabled={enviando} onClick={() => void enviar()}>
        {enviando ? "Enviando…" : "Enviar cadastro"}
      </button>
    </>
  );
}
