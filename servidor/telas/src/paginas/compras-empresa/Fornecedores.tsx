import { Fornecedores as F, type ConviteResposta, type Fornecedores } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { Secao } from "../produto/Partes";
import { ConvitesRecebidos } from "./fornecedor/ConvitesRecebidos";
import { EnviarConvite } from "./fornecedor/EnviarConvite";
import { abrirFicha, FichaFornecedor, paraEnviar, type Ficha } from "./fornecedor/FichaFornecedor";
import { JanelaTiposContrato } from "./fornecedor/TiposContrato";
import "../../tema/compras.css";

// MER e DES - Fornecedores (15/11/2026, Rodrigo; migração para React, 22/12/2026): um cadastro só, com duas entradas no menu; cada uma na cor de
// onde veio, e a ficha na cor da categoria (Produto = Mercadorias, Serviço = Despesas). Os dados pessoais ficam cifrados no servidor (migration
// 0102) e só aparecem para o administrador e quem ele liberou. Era dist/compras/cadastros.js, com os mesmos textos.
type Entrada = "mercadorias" | "despesas";
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: Fornecedores.FornecedoresResposta };
type Linha = Fornecedores.LinhaFornecedor;
type Modo = null | { tipo: "ficha"; x: Ficha } | { tipo: "excluir"; l: Linha; onde: string | null };

const mensagemDe = (e: unknown) =>
  e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.";
const caminhoDe = (id: string) => "/fornecedores/" + encodeURIComponent(id);

function TelaFornecedores({ entrada }: { entrada: Entrada }) {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [convites, setConvites] = useState<ConviteResposta[]>([]);
  const [apoio, setApoio] = useState<Fornecedores.ApoioFornecedor | null>(null);
  const [modo, setModo] = useState<Modo>(null);
  const [busca, setBusca] = useState("");
  const [janela, setJanela] = useState<"" | "convite" | "tipos">("");
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const lerConvites = useCallback(async () => {
    // Quem não pode ver a fila (403) segue com a lista normalmente.
    setConvites(await chamarApi<ConviteResposta[]>("/convites").catch(() => []));
  }, []);
  const ler = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<Fornecedores.FornecedoresResposta>("/fornecedores") });
      void lerConvites();
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, [lerConvites]);
  useEffect(() => {
    void ler();
  }, [ler]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const ficha = modo?.tipo === "ficha" ? modo.x : null;
  const subir = () => window.scrollTo({ top: 0 });
  const mudarFicha = (x: Partial<Ficha> | ((a: Ficha) => Ficha)) =>
    setModo((m) => (m?.tipo === "ficha" ? { ...m, x: typeof x === "function" ? x(m.x) : { ...m.x, ...x } } : m));
  /** Os dados pessoais guardados que esta pessoa não vê: os campos deles não aparecem, e o servidor os mantém. */
  const ocultos = Boolean(ficha?.original && d && !d.podeVerDadosPessoais);

  async function comApoio<T>(fazer: (a: Fornecedores.ApoioFornecedor) => Promise<T> | T): Promise<T | undefined> {
    setOcupado(true);
    setAviso(null);
    try {
      // Sempre de novo: produtos, grupos, empresas e salário mínimo podem ter mudado noutra tela.
      const a = await chamarApi<Fornecedores.ApoioFornecedor>("/fornecedores/apoio");
      setApoio(a);
      return await fazer(a);
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      return undefined;
    } finally {
      setOcupado(false);
    }
  }
  const abrir = (id: string | null) =>
    comApoio(async () => {
      const original = id ? await chamarApi<Fornecedores.FornecedorResposta>(caminhoDe(id)) : null;
      setModo({ tipo: "ficha", x: abrirFicha(original, entrada === "despesas" ? "servico" : "produto") });
      subir();
    });
  const fechar = () => {
    setModo(null);
    setAviso(null);
  };

  /* ---------- Etapas ---------- */
  const passos = ficha ? F.passosDoFornecedor(ficha.f) : [];
  const atual = Math.max(
    0,
    passos.findIndex((x) => x.id === ficha?.passo),
  );
  /** O que falta em cada passo de F.PASSOS. Com dados ocultos, só o contrato é conferido aqui; o resto o servidor confere. */
  const faltas = (x: Ficha) => {
    const { versao: _v, novosProdutos: _n, ...f } = paraEnviar(x);
    void _v;
    void _n;
    const todas = F.validarFornecedorEtapas(
      { ...f, id: x.f.id, ramo: x.f.ramo },
      { fornecedores: d?.fornecedores ?? [], funcoes: apoio?.funcoes ?? null },
    );
    return Object.fromEntries(F.PASSOS.map((p, i) => [p, ocultos && p !== "contrato" ? "" : todas[i]!])) as Record<
      Fornecedores.Passo,
      string
    >;
  };
  const ir = (passo: Fornecedores.Passo) => {
    setAviso(null);
    mudarFicha({ passo });
    subir();
  };
  const podeIr = (i: number) => {
    if (!ficha || ficha.original || i <= atual) return true;
    const f = faltas(ficha);
    return passos.slice(0, i).every((p) => !f[p.id]);
  };
  function avancar() {
    if (!ficha) return;
    const falta = faltas(ficha)[passos[atual]!.id];
    if (falta) return setAviso({ tipo: "erro", texto: falta });
    ir(passos[atual + 1]!.id);
  }
  /** Leva à etapa do problema (na pessoa física, a do vendedor é a primeira). */
  const mostrarFalta = (passo: Fornecedores.Passo, texto: string) => {
    mudarFicha({ passo: passos.some((x) => x.id === passo) ? passo : "dados" });
    setAviso({ tipo: "erro", texto });
    subir();
  };
  async function salvar() {
    if (!ficha) return;
    const f = faltas(ficha);
    const passo = F.PASSOS.find((x) => f[x]);
    if (passo) return mostrarFalta(passo, f[passo]);
    setOcupado(true);
    setAviso(null);
    try {
      const id = ficha.original?.fornecedor.id;
      await chamarApi(id ? caminhoDe(id) : "/fornecedores", {
        metodo: id ? "PUT" : "POST",
        corpo: paraEnviar(ficha),
      });
      setModo(null);
      setAviso({ tipo: "ok", texto: "Fornecedor salvo." });
      subir();
      await ler();
    } catch (e) {
      const onde = e instanceof ErroApi ? (e.detalhes as { passo?: Fornecedores.Passo } | null)?.passo : undefined;
      if (onde && F.PASSOS.includes(onde)) mostrarFalta(onde, mensagemDe(e));
      else setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  /* ---------- Excluir ou inativar ---------- */
  async function excluir(l: Linha) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await chamarApi<Fornecedores.ExclusaoResposta>(caminhoDe(l.id), { metodo: "DELETE" });
      if (r.situacao === "em-uso") return setModo({ tipo: "excluir", l, onde: r.onde });
      setModo(null);
      setAviso({ tipo: "ok", texto: "Fornecedor excluído." });
      await ler();
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }
  async function inativar(l: Linha) {
    setOcupado(true);
    try {
      const nova = await chamarApi<Fornecedores.FornecedoresResposta>(caminhoDe(l.id) + "/situacao", {
        metodo: "POST",
        corpo: { situacao: "inativo" },
      });
      setCarga({ situacao: "pronta", d: nova });
      setModo(null);
      setAviso({ tipo: "ok", texto: "Fornecedor inativado." });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }

  const botaoSalvar = (
    <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
      {ocupado ? "Salvando…" : "Salvar"}
    </button>
  );
  const ultima = atual === passos.length - 1;
  const acoes = ficha ? (
    d?.podeEditar ? (
      <>
        {atual > 0 ? (
          <button type="button" className="botao" onClick={() => ir(passos[atual - 1]!.id)}>
            Voltar
          </button>
        ) : null}
        <button type="button" className="botao" onClick={fechar}>
          Cancelar
        </button>
        {ficha.original || ultima ? botaoSalvar : null}
        {ultima ? null : (
          <button type="button" className="botao botao-cheio" onClick={avancar}>
            Avançar
          </button>
        )}
      </>
    ) : (
      <button type="button" className="botao botao-cheio" onClick={fechar}>
        Fechar
      </button>
    )
  ) : modo?.tipo === "excluir" ? (
    <>
      <button type="button" className="botao" onClick={fechar}>
        Voltar
      </button>
      {modo.onde === null ? (
        <button type="button" className="botao botao-perigo" disabled={ocupado} onClick={() => void excluir(modo.l)}>
          {ocupado ? "Excluindo…" : "Excluir"}
        </button>
      ) : modo.l.situacao === "ativo" ? (
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void inativar(modo.l)}>
          Inativar
        </button>
      ) : null}
    </>
  ) : d?.podeEditar ? (
    <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void abrir(null)}>
      Novo Fornecedor
    </button>
  ) : null;

  const sigla = entrada === "despesas" ? "DES" : "MER";
  const categoria = ficha ? F.categoriaDe(ficha.f) : "";
  const cor = categoria === "produto" ? "mercadorias" : categoria === "servico" ? "despesas" : entrada;
  const visiveis = useMemo(() => (d?.fornecedores ?? []).filter((l) => F.casaComBusca(l, busca.trim())), [d, busca]);
  return (
    <Tela
      origem={cor}
      titulo={
        ficha
          ? ficha.original
            ? "Editar fornecedor"
            : "Cadastro fornecedor"
          : modo?.tipo === "excluir"
            ? "Excluir fornecedor"
            : sigla + " - Fornecedores"
      }
      subtitulo={ficha?.original ? ficha.original.fornecedor.nome : "Um cadastro só, em Despesas e em Mercadorias"}
      acoes={acoes}
    >
      <div className="compras-quadros">
        {aviso ? (
          <p
            className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
            role={aviso.tipo === "erro" ? "alert" : "status"}
          >
            {aviso.texto}
          </p>
        ) : null}
        {carga.situacao === "carregando" ? (
          <p className="texto-suave" role="status">
            Carregando os fornecedores…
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
        ) : !d ? null : ficha && apoio ? (
          <FichaFornecedor
            ficha={ficha}
            apoio={apoio}
            podeEditar={d.podeEditar}
            ocultos={ocultos}
            aoMudar={mudarFicha}
            aoIr={ir}
            podeIr={podeIr}
            aoMudarApoio={(x) => setApoio((a) => (a ? { ...a, ...x } : a))}
          />
        ) : modo?.tipo === "excluir" ? (
          <Secao titulo={modo.l.nome}>
            <p>
              {modo.onde === null
                ? 'Excluir "' +
                  modo.l.nome +
                  '"? Se ele não tem cotação, pedido, compra nem peça vinculada, sai da lista e não dá para desfazer. Se tem, nada é apagado e você pode inativar.'
                : '"' +
                  modo.l.nome +
                  '" não pode ser excluído, para o histórico não ficar sem fornecedor. ' +
                  modo.onde +
                  (modo.l.situacao === "ativo"
                    ? " Inativar? Ele deixa de aparecer para novas cotações e peças."
                    : " Ele já está inativo.")}
            </p>
          </Secao>
        ) : (
          <>
            {d.semChave ? (
              <p className="aviso" role="note">
                O servidor está sem a chave dos dados pessoais: os dados dos fornecedores estão guardados, mas não
                aparecem e nada pode ser gravado. Avise o administrador.
              </p>
            ) : d.copiaPendente ? (
              <p className="aviso" role="note">
                Os dados pessoais de alguns fornecedores ainda não foram para a parte protegida do servidor. Nada foi
                perdido: isso é feito sozinho quando alguém que edita o Compras abre esta tela.
              </p>
            ) : null}
            <ConvitesRecebidos
              convites={convites}
              podeEditar={d.podeEditar}
              aoMudar={(texto) => {
                setAviso({ tipo: "ok", texto });
                void lerConvites();
              }}
              aoAprovar={(id) => {
                void ler();
                if (id)
                  void abrir(id).then(() =>
                    setAviso({ tipo: "ok", texto: "Fornecedor cadastrado. Confira e complete o cadastro." }),
                  );
              }}
            />
            <Secao titulo="Fornecedores">
              {d.podeEditar ? (
                <div className="item-acoes">
                  <button type="button" className="botao" onClick={() => setJanela("convite")}>
                    Enviar link para cadastro
                  </button>
                  <button
                    type="button"
                    className="botao"
                    disabled={ocupado}
                    onClick={() => void comApoio(() => setJanela("tipos"))}
                  >
                    Contratos
                  </button>
                </div>
              ) : null}
              <div className="campo lista-busca">
                <input
                  type="search"
                  aria-label="Buscar fornecedor"
                  placeholder="Buscar fornecedor"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>
              <p className="texto-suave" role="status">
                {d.fornecedores.length +
                  (d.fornecedores.length === 1 ? " fornecedor" : " fornecedores") +
                  ", os mesmos em Despesas e em Mercadorias."}
                {busca.trim() ? " Mostrando " + visiveis.length + "." : ""}
              </p>
              {visiveis.length ? (
                <ul className="lista" aria-label="Fornecedores cadastrados">
                  {visiveis.map((l) => (
                    <ItemFornecedor
                      key={l.id}
                      l={l}
                      podeEditar={d.podeEditar}
                      ocupado={ocupado}
                      aoAbrir={() => void abrir(l.id)}
                      aoExcluir={() => {
                        setAviso(null);
                        setModo({ tipo: "excluir", l, onde: null });
                        subir();
                      }}
                    />
                  ))}
                </ul>
              ) : (
                <p className="texto-suave">
                  {d.fornecedores.length
                    ? "Nenhum fornecedor encontrado."
                    : 'Nenhum fornecedor cadastrado. Use "Novo Fornecedor" para começar.'}
                </p>
              )}
            </Secao>
            {janela === "convite" ? (
              <EnviarConvite aoFechar={() => setJanela("")} aoGerar={() => void lerConvites()} />
            ) : janela === "tipos" && apoio ? (
              <JanelaTiposContrato
                modelos={apoio.modelos}
                despesas={apoio.despesas}
                podeEditar={d.podeEditar}
                aoMudar={(modelos) => setApoio({ ...apoio, modelos })}
                aoFechar={() => setJanela("")}
              />
            ) : null}
          </>
        )}
      </div>
    </Tela>
  );
}

const NOME_CATEGORIA = { produto: "Produto", servico: "Serviço", "": "Sem categoria" };
function ItemFornecedor(p: {
  l: Linha;
  podeEditar: boolean;
  ocupado: boolean;
  aoAbrir: () => void;
  aoExcluir: () => void;
}) {
  const { l } = p;
  const juntar = (...x: string[]) => x.filter(Boolean).join(" · ");
  const contato = juntar(l.contatoNome === l.nome ? "" : l.contatoNome, l.whatsapp);
  const empresa = juntar(l.razaoSocial === l.nome ? "" : l.razaoSocial, l.documento, l.ramo);
  return (
    <li className={l.situacao === "ativo" ? "item" : "item item-inativo"}>
      <button
        type="button"
        className="item-principal item-tocavel"
        aria-label={"Abrir " + l.nome}
        disabled={p.ocupado}
        onClick={p.aoAbrir}
      >
        <strong>{l.nome}</strong>
        {contato ? <small>{contato}</small> : null}
        {empresa ? <small>{empresa}</small> : null}
      </button>
      <div className="item-acoes">
        <span className={"etiqueta compras-categoria" + (l.categoria ? " compras-categoria-" + l.categoria : "")}>
          {NOME_CATEGORIA[l.categoria]}
        </span>
        {l.completar ? <span className="etiqueta etiqueta-alerta">Completar cadastro</span> : null}
        {l.avisoWhatsapp ? <span className="etiqueta etiqueta-alerta">{l.avisoWhatsapp}</span> : null}
        <span className={l.situacao === "ativo" ? "etiqueta etiqueta-ok" : "etiqueta"}>
          {l.situacao === "ativo" ? "Ativo" : "Inativo"}
        </span>
      </div>
      {p.podeEditar ? (
        <button
          type="button"
          className="botao botao-perigo"
          aria-label={"Excluir " + l.nome}
          disabled={p.ocupado}
          onClick={p.aoExcluir}
        >
          Excluir
        </button>
      ) : null}
    </li>
  );
}

export const FornecedoresMer = () => <TelaFornecedores entrada="mercadorias" />;
export const FornecedoresDes = () => <TelaFornecedores entrada="despesas" />;
