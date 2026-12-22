import { Empresa as E, SalarioMinimo as SM, type Empresa } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Interruptor } from "../../componentes/Campos";
import { Tela } from "../../moldura/Tela";
import { CampoLista, CampoTexto } from "../patrimonio/campos";
import { Secao } from "../produto/Partes";
import { abrirComPais, BlocoAssinante, CamposEndereco } from "./BlocoAssinante";
import { CampoMascara, dataBR, digitosDe, mascaraCnpj } from "./campos";
import { consultarCnpj, FALHA } from "./consultas";
import "../../tema/compras.css";

// Configurações › Empresa › Dados da Empresa (pedido do Rodrigo, 17/11/2026; migração para React, 22/12/2026). Um cadastro só, o da própria
// empresa, com várias empresas: a primeira é a Matriz; as outras entram com o tipo de vínculo e têm os próprios assinantes, ou usam os da
// Matriz. Três etapas: Dados da empresa · Quem assina pela empresa · Revisão. Tocar na empresa abre a ficha na Revisão, só para leitura;
// Editar (o de um bloco, ou o da lista) libera os campos. Regras: servidor/shared/src/empresa.ts. As empresas continuam no documento do
// Compras; os dados pessoais de quem assina ficam cifrados no servidor (migration 0100). Era dist/acessos/empresa.js, com os mesmos textos.
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: Empresa.EmpresasResposta };
type Ficha = { original: Empresa.EmpresaCadastro | null; x: Empresa.EmpresaCadastro; etapa: number; editando: boolean };
type Modo = null | { tipo: "ficha"; f: Ficha } | { tipo: "excluir"; x: Empresa.EmpresaCadastro; impedimento: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const vazia = (matriz: boolean): Empresa.EmpresaCadastro => ({
  id: "",
  vinculo: matriz ? "matriz" : "",
  situacao: "ativo",
  cnpj: "",
  razaoSocial: "",
  nomeFantasia: "",
  regimeTributario: "",
  endereco: E.enderecoVazio(),
  responsaveisDaMatriz: false,
  responsaveis: [E.responsavelVazio(E.novoId("resp"))],
});
/** A empresa como a ficha abre: os textos de nacionalidade de antes com o país marcado; sem assinante, um bloco em branco. */
const paraAbrir = (x: Empresa.EmpresaCadastro): Empresa.EmpresaCadastro => ({
  ...x,
  responsaveis: (x.responsaveis.length ? x.responsaveis : [E.responsavelVazio(E.novoId("resp"))]).map((r) => ({
    ...abrirComPais(r),
    representacao: { ...r.representacao, representantes: r.representacao.representantes.map(abrirComPais) },
  })),
});
const nomeDe = (lista: readonly (readonly [string, string])[], id: string) => E.nomeDe(lista, id);

/** As linhas da Revisão de um assinante (só o que está preenchido). */
function linhasDoAssinante(r: Empresa.Responsavel): [string, string][] {
  const en = r.endereco;
  const rp = r.representacao;
  return [
    ["Nome completo", r.nome],
    [
      "Representação legal",
      rp.precisa
        ? nomeDe(E.MOTIVOS_REPRESENTACAO, rp.motivo) +
          ": " +
          E.formaDaRepresentacao(rp.motivo) +
          " " +
          rp.representantes
            .map((p) => p.nome)
            .filter(Boolean)
            .join(" e ")
        : "",
    ],
    ["CPF", r.cpf],
    ["RG", r.rg ? r.rg + (r.rgOrgao ? " (" + r.rgOrgao + ")" : "") : ""],
    ["Nacionalidade", r.nacionalidade],
    ["Estado civil", nomeDe(E.ESTADOS_CIVIS, r.estadoCivil)],
    ["Profissão", r.profissao],
    ["Data de nascimento", dataBR(r.nascimento)],
    ["WhatsApp", r.whatsapp],
    ["E-mail", r.email],
    [
      "Endereço",
      [en.logradouro, en.numero, en.complemento, en.bairro, en.cidade, en.uf, en.cep].filter(Boolean).join(", "),
    ],
  ];
}

export function DadosEmpresa() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [avisoCnpj, setAvisoCnpj] = useState("");
  const cnpjFeito = useRef("");
  const hoje = SM.hojeNoNegocio();

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<Empresa.EmpresasResposta>("/empresas") });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void ler();
  }, [ler]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const lista = d?.empresas ?? [];
  const matrizGravada = lista.find((x) => x.vinculo === "matriz") ?? null;
  const subir = () => window.scrollTo({ top: 0 });

  function abrirFicha(x: Empresa.EmpresaCadastro | null, editar: boolean) {
    setAviso(null);
    setAvisoCnpj("");
    cnpjFeito.current = x ? digitosDe(x.cnpj) : "";
    setModo({
      tipo: "ficha",
      f: { original: x, x: paraAbrir(x ?? vazia(!lista.length)), etapa: x ? 2 : 0, editando: !x || editar },
    });
    subir();
  }
  const ficha = modo?.tipo === "ficha" ? modo.f : null;
  const mudarFicha = (f: Partial<Ficha>) => {
    if (modo?.tipo !== "ficha") return;
    setModo({ tipo: "ficha", f: { ...modo.f, ...f } });
  };
  const mudar = (x: Partial<Empresa.EmpresaCadastro>) => ficha && mudarFicha({ x: { ...ficha.x, ...x } });
  const ehMatriz = ficha ? (ficha.original ? ficha.original.vinculo === "matriz" : !lista.length) : false;
  const ir = (etapa: number) => {
    setAviso(null);
    mudarFicha({ etapa: Math.max(0, Math.min(2, etapa)) });
    subir();
  };

  /** Busca do CNPJ: só preenche o que está vazio; CNPJ diferente do que estava é outra empresa e os dados dele substituem os antigos. */
  async function buscarCnpj(cnpj: string, forcar: boolean) {
    const n = digitosDe(cnpj);
    if (n.length !== 14 || (n === cnpjFeito.current && !forcar) || !ficha) return;
    const anterior = forcar ? n : cnpjFeito.current;
    cnpjFeito.current = n;
    setAvisoCnpj("Buscando os dados da empresa pelo CNPJ…");
    const r = await consultarCnpj(n);
    if ("erro" in r)
      return setAvisoCnpj(
        "CNPJ " + FALHA[r.erro] + (r.motivo ? " (" + r.motivo + ")" : "") + ": preencha os dados à mão.",
      );
    const trocou = Boolean(anterior);
    setModo((m) => {
      if (m?.tipo !== "ficha" || digitosDe(m.f.x.cnpj) !== n) return m;
      const x = m.f.x;
      const v = (atual: string, novo: string | undefined) => (trocou ? novo || "" : atual.trim() ? atual : novo || "");
      const en = r.dados.endereco;
      const endereco = {
        cep: v(x.endereco.cep, en.cep),
        logradouro: v(x.endereco.logradouro, en.logradouro),
        numero: v(x.endereco.numero, en.numero),
        complemento: v(x.endereco.complemento, en.complemento),
        bairro: v(x.endereco.bairro, en.bairro),
        cidade: v(x.endereco.cidade, en.cidade),
        uf: v(x.endereco.uf, en.uf),
      };
      return {
        tipo: "ficha",
        f: {
          ...m.f,
          x: {
            ...x,
            razaoSocial: v(x.razaoSocial, r.dados.razaoSocial),
            nomeFantasia: v(x.nomeFantasia, r.dados.nomeFantasia),
            endereco,
          },
        },
      };
    });
    setAvisoCnpj(
      trocou
        ? "CNPJ novo: razão social, nome fantasia e endereço foram trocados pelos dados dele. Confira o regime tributário e salve."
        : "Dados do CNPJ conferidos; só os campos vazios foram preenchidos. Confira o regime tributário e salve.",
    );
  }

  // Quem não vê os dados pessoais não é barrado pelo que falta neles.
  const conferir = (x: Empresa.EmpresaCadastro) =>
    carga.situacao === "pronta" && !carga.d.podeVerDadosPessoais
      ? E.validarEmpresaSemPessoais(x)
      : E.validarEmpresaEtapas(x);
  function avancar() {
    if (!ficha) return;
    const falta = conferir(ficha.x)[ficha.etapa];
    if (falta) return setAviso({ tipo: "erro", texto: falta });
    ir(ficha.etapa + 1);
  }
  async function salvar() {
    if (!ficha) return;
    if (!ficha.editando) return setModo(null); // nada foi alterado: só fecha a ficha
    const etapas = conferir(ficha.x);
    const k = etapas.findIndex(Boolean);
    if (k >= 0) {
      mudarFicha({ etapa: k });
      return setAviso({ tipo: "erro", texto: etapas[k]! });
    }
    if (E.cnpjRepetido(lista, ficha.x)) {
      mudarFicha({ etapa: 0 });
      return setAviso({ tipo: "erro", texto: "Já existe uma empresa cadastrada com este CNPJ." });
    }
    setOcupado(true);
    setAviso(null);
    const { id, atualizadoEm: lidoEm, ...corpo } = ficha.x;
    try {
      const nova = await chamarApi<Empresa.EmpresasResposta>(
        ficha.original ? "/empresas/" + encodeURIComponent(id) : "/empresas",
        {
          metodo: ficha.original ? "PUT" : "POST",
          corpo: { ...corpo, ...(ficha.original ? { lidoEm: lidoEm ?? "" } : {}) },
        },
      );
      setCarga({ situacao: "pronta", d: nova });
      setModo(null);
      setAviso({ tipo: "ok", texto: "Dados da empresa salvos." });
      subir();
    } catch (e) {
      // O servidor diz em qual etapa está o problema: a ficha vai para ela.
      const etapa =
        e instanceof ErroApi && e.detalhes && typeof e.detalhes === "object"
          ? (e.detalhes as { etapa?: unknown }).etapa
          : undefined;
      if (typeof etapa === "number") mudarFicha({ etapa });
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }
  async function excluir(x: Empresa.EmpresaCadastro) {
    setOcupado(true);
    setAviso(null);
    try {
      setCarga({
        situacao: "pronta",
        d: await chamarApi<Empresa.EmpresasResposta>("/empresas/" + encodeURIComponent(x.id), { metodo: "DELETE" }),
      });
      setModo(null);
      setAviso({ tipo: "ok", texto: "Empresa excluída." });
    } catch (e) {
      // A proteção (Matriz por último, empresa em contrato) vem do servidor: a mesma mensagem de antes, sem excluir nada.
      setModo({ tipo: "excluir", x, impedimento: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }
  const pedirExclusao = (x: Empresa.EmpresaCadastro) => {
    setAviso(null);
    // A Matriz só sai depois das outras: conferido aqui também, para avisar antes de perguntar. Os contratos o servidor confere.
    setModo({ tipo: "excluir", x, impedimento: E.impedimentoDeExcluir(x, lista, { fornecedores: 0, clientes: 0 }) });
  };

  const voltar = () => {
    setModo(null);
    setAviso(null);
  };
  const acoes = ficha ? (
    ficha.editando ? (
      <>
        {ficha.etapa > 0 ? (
          <button type="button" className="botao" onClick={() => ir(ficha.etapa - 1)}>
            Voltar
          </button>
        ) : null}
        <button type="button" className="botao" onClick={voltar}>
          Cancelar
        </button>
        {ficha.original || ficha.etapa === 2 ? (
          <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar()}>
            {ocupado ? "Salvando…" : "Salvar"}
          </button>
        ) : null}
        {ficha.etapa < 2 ? (
          <button type="button" className="botao botao-cheio" onClick={avancar}>
            Avançar
          </button>
        ) : null}
      </>
    ) : (
      <button type="button" className="botao botao-cheio" onClick={voltar}>
        Fechar
      </button>
    )
  ) : modo?.tipo === "excluir" ? (
    <>
      <button type="button" className="botao" onClick={voltar}>
        Voltar
      </button>
      {modo.impedimento ? null : (
        <button type="button" className="botao botao-perigo" disabled={ocupado} onClick={() => void excluir(modo.x)}>
          {ocupado ? "Excluindo…" : "Excluir"}
        </button>
      )}
    </>
  ) : d?.podeEditar ? (
    <button type="button" className="botao botao-cheio" onClick={() => abrirFicha(null, true)}>
      {lista.length ? "Nova Empresa" : "Cadastrar Matriz"}
    </button>
  ) : null;

  const titulo = ficha
    ? ficha.original
      ? "Dados da Empresa"
      : ehMatriz
        ? "Cadastro empresa"
        : "Cadastro empresa — nova unidade"
    : modo?.tipo === "excluir"
      ? modo.impedimento
        ? "Não é possível excluir"
        : "Excluir empresa"
      : "Dados da Empresa";

  return (
    <Tela
      origem="configuracoes"
      titulo={titulo}
      subtitulo="CNPJ, razão social, regime tributário, endereço e responsáveis"
      acoes={acoes}
    >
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
      ) : !d ? null : ficha ? (
        <FichaEmpresa
          f={ficha}
          ehMatriz={ehMatriz}
          matriz={matrizGravada}
          d={d}
          hoje={hoje}
          avisoCnpj={avisoCnpj}
          ir={ir}
          editar={(etapa) => mudarFicha({ editando: true, etapa })}
          mudar={mudar}
          aoMudarCnpj={(cnpj) => {
            mudar({ cnpj });
            void buscarCnpj(cnpj, false);
          }}
          aoEnterCnpj={() => void buscarCnpj(ficha.x.cnpj, true)}
        />
      ) : modo?.tipo === "excluir" ? (
        <Secao titulo={E.nomeDaEmpresa(modo.x)}>
          <p className="texto-suave">
            {modo.impedimento ||
              'A empresa "' +
                E.nomeDaEmpresa(modo.x) +
                '" e os assinantes cadastrados nela serão apagados. Não dá para desfazer.'}
          </p>
        </Secao>
      ) : (
        <>
          {d.semChave ? (
            <p className="aviso" role="note">
              O servidor está sem a chave dos dados pessoais: os dados dos assinantes estão guardados, mas não aparecem e nada
              pode ser gravado. Avise o administrador.
            </p>
          ) : null}
          {d.copiaPendente ? (
            <p className="aviso" role="note">
              Os dados pessoais dos assinantes ainda não foram para o servidor (falta a chave dos dados pessoais no
              servidor). Nada foi mexido; avise o administrador.
            </p>
          ) : null}
          <p className="texto-suave">
            A primeira empresa é a Matriz. As outras entram com o tipo de vínculo e têm os próprios assinantes, ou usam
            os da Matriz.
          </p>
          <Secao titulo="Empresas">
            <p className="texto-suave">{E.contador(lista.length)}</p>
            {!lista.length ? (
              <p className="texto-suave">Nenhuma empresa cadastrada. Comece pela Matriz, a empresa principal.</p>
            ) : (
              <ul className="lista" aria-label="Empresas cadastradas">
                {lista.map((x) => {
                  const nome = E.nomeDaEmpresa(x);
                  return (
                    <li key={x.id} className="item">
                      <button
                        type="button"
                        className="item-principal item-tocavel"
                        aria-label={"Ver dados de " + nome}
                        onClick={() => abrirFicha(x, false)}
                      >
                        <strong>{nome}</strong>
                        <small>{E.detalheDaLinha(x)}</small>
                      </button>
                      <span className="texto-suave">{x.situacao === "inativo" ? "Inativa" : "Ativa"}</span>
                      {d.podeEditar ? (
                        <div className="item-acoes">
                          <button
                            type="button"
                            className="botao"
                            aria-label={"Editar " + nome}
                            onClick={() => abrirFicha(x, true)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="botao botao-perigo"
                            aria-label={"Excluir " + nome}
                            onClick={() => pedirExclusao(x)}
                          >
                            Excluir
                          </button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </Secao>
        </>
      )}
    </Tela>
  );
}

function FichaEmpresa(p: {
  f: Ficha;
  ehMatriz: boolean;
  matriz: Empresa.EmpresaCadastro | null;
  d: Empresa.EmpresasResposta;
  hoje: string;
  avisoCnpj: string;
  ir: (etapa: number) => void;
  editar: (etapa: number) => void;
  mudar: (x: Partial<Empresa.EmpresaCadastro>) => void;
  aoMudarCnpj: (cnpj: string) => void;
  aoEnterCnpj: () => void;
}) {
  const { f, ehMatriz, mudar } = p;
  const x = f.x;
  const daMatriz = !ehMatriz && x.responsaveisDaMatriz;
  const assinantesDaMatriz = p.matriz?.responsaveis ?? [];
  const etapas = E.ETAPAS;
  const podeIr = (i: number) => {
    if (f.original || i <= f.etapa) return true;
    const v = E.validarEmpresaEtapas(x);
    return v.slice(0, i).every((m) => !m);
  };
  const muda = (k: "razaoSocial" | "nomeFantasia") => (v: string) => mudar({ [k]: v });
  return (
    <>
      <ol className="etapas" aria-label="Etapas dos dados da empresa">
        {etapas.map((rotulo, i) => (
          <li
            key={rotulo}
            aria-current={i === f.etapa ? "step" : undefined}
            className={i === f.etapa ? "etapa etapa-atual" : i < f.etapa ? "etapa etapa-feita" : "etapa"}
          >
            <button
              type="button"
              className="etapa-botao"
              disabled={!podeIr(i)}
              onClick={() => p.ir(i)}
              aria-label={"Etapa " + (i + 1) + ": " + rotulo}
            >
              <span className="etapa-numero" aria-hidden="true">
                {i + 1}
              </span>
              <span className="etapa-texto">{rotulo}</span>
            </button>
          </li>
        ))}
      </ol>
      {!f.editando ? <p className="texto-suave">Dados gravados. Toque em Editar, no bloco que quer alterar.</p> : null}
      {f.etapa === 0 ? (
        <>
          <Secao titulo="Dados da empresa">
            <Interruptor
              rotulo="Situação da empresa"
              textos={["Ativa", "Inativa"]}
              ligado={x.situacao === "ativo"}
              aoMudar={(v) => mudar({ situacao: v ? "ativo" : "inativo" })}
            />
            <p className="texto-suave">Empresa inativa continua cadastrada.</p>
            {ehMatriz ? (
              <p className="texto-suave">Esta é a Matriz: a primeira empresa cadastrada.</p>
            ) : (
              <CampoLista
                rotulo="Tipo de vínculo com a matriz *"
                dica="Filial: mesmo CNPJ raiz. Mesmo grupo: mesmos donos, outro CNPJ. Franquia: outro dono, usa a marca. Loja parceira: empresa independente. Associado: empresa ligada por associação ou rede."
                valor={x.vinculo}
                vazio="Selecione"
                opcoes={E.VINCULOS.filter(([id]) => id !== "matriz")}
                aoMudar={(vinculo) =>
                  mudar({ vinculo, ...(!f.original && vinculo === "filial" ? { responsaveisDaMatriz: true } : {}) })
                }
              />
            )}
            <CampoMascara
              rotulo="CNPJ *"
              valor={x.cnpj}
              mascara={mascaraCnpj}
              max={18}
              placeholder="00.000.000/0000-00"
              aoMudar={p.aoMudarCnpj}
              aoEnter={p.aoEnterCnpj}
            />
            {p.avisoCnpj ? (
              <p className="texto-suave" role="status">
                {p.avisoCnpj}
              </p>
            ) : null}
            <CampoTexto rotulo="Razão Social *" valor={x.razaoSocial} max={160} aoMudar={muda("razaoSocial")} />
            <CampoTexto rotulo="Nome Fantasia *" valor={x.nomeFantasia} max={120} aoMudar={muda("nomeFantasia")} />
            <CampoLista
              rotulo="Regime tributário *"
              valor={x.regimeTributario}
              vazio="Selecione"
              opcoes={E.REGIMES_TRIBUTARIOS}
              aoMudar={(regimeTributario) => mudar({ regimeTributario })}
            />
          </Secao>
          <Secao titulo="Endereço">
            <CamposEndereco rotuloCep="CEP *" valor={x.endereco} aoMudar={(endereco) => mudar({ endereco })} />
          </Secao>
        </>
      ) : f.etapa === 1 ? (
        <>
          {!ehMatriz ? (
            <Secao titulo="Quem assina pela empresa">
              <Interruptor
                rotulo="Mesmos assinantes da Matriz"
                ligado={x.responsaveisDaMatriz}
                aoMudar={(v) => mudar({ responsaveisDaMatriz: v })}
              />
              <p className="texto-suave">
                Sim: os responsáveis da Matriz aparecem preenchidos abaixo. Não: cadastre os assinantes desta empresa.
              </p>
            </Secao>
          ) : null}
          {daMatriz ? (
            <>
              <p className="texto-suave">
                {assinantesDaMatriz.length
                  ? "Preenchido com os assinantes da Matriz. Para mudar algum dado, altere na ficha da Matriz."
                  : "A Matriz ainda não tem responsáveis legais cadastrados."}
              </p>
              {assinantesDaMatriz.map((r) => (
                <Secao key={r.id} titulo={E.tituloDoResponsavel(r.cargo) + " (da Matriz)"}>
                  <Revisao linhas={linhasDoAssinante(r)} />
                </Secao>
              ))}
            </>
          ) : (
            <>
              {x.responsaveis.map((r, i) => (
                <BlocoAssinante
                  key={r.id}
                  r={r}
                  hoje={p.hoje}
                  somenteNome={!p.d.podeVerDadosPessoais}
                  aoMudar={(novo) => mudar({ responsaveis: x.responsaveis.map((y, j) => (j === i ? novo : y)) })}
                  aoRemover={
                    x.responsaveis.length > 1
                      ? () => mudar({ responsaveis: x.responsaveis.filter((_, j) => j !== i) })
                      : undefined
                  }
                />
              ))}
              <div className="item-acoes">
                <button
                  type="button"
                  className="botao"
                  onClick={() => mudar({ responsaveis: [...x.responsaveis, E.responsavelVazio(E.novoId("resp"))] })}
                >
                  Adicionar responsável
                </button>
              </div>
            </>
          )}
        </>
      ) : (
        <RevisaoDaEmpresa
          x={x}
          assinantesDaMatriz={assinantesDaMatriz}
          ehMatriz={ehMatriz}
          podeEditar={p.d.podeEditar}
          editar={p.editar}
        />
      )}
    </>
  );
}

function Revisao({ linhas }: { linhas: [string, string][] }) {
  const cheias = linhas.filter(([, v]) => v);
  return (
    <dl className="compras-revisao">
      {cheias.map(([rotulo, valor]) => (
        <div key={rotulo} className="compras-revisao-linha">
          <dt>{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function RevisaoDaEmpresa(p: {
  x: Empresa.EmpresaCadastro;
  assinantesDaMatriz: Empresa.Responsavel[];
  ehMatriz: boolean;
  podeEditar: boolean;
  editar: (etapa: number) => void;
}) {
  const { x } = p;
  const en = x.endereco;
  const daMatriz = !p.ehMatriz && x.responsaveisDaMatriz;
  const assinantes = (daMatriz ? p.assinantesDaMatriz : x.responsaveis).filter(
    (r) => r.nome || r.cpf || r.cargo || r.whatsapp || r.email || r.rg,
  );
  const blocos: [string, number, [string, string][]][] = [
    [
      "Dados da empresa",
      0,
      [
        ["Situação", x.situacao === "inativo" ? "Inativa" : "Ativa"],
        ["Tipo de vínculo", E.nomeDoVinculo(x.vinculo)],
        ["CNPJ", x.cnpj],
        ["Razão Social", x.razaoSocial],
        ["Nome Fantasia", x.nomeFantasia],
        ["Regime tributário", nomeDe(E.REGIMES_TRIBUTARIOS, x.regimeTributario)],
      ],
    ],
    [
      "Endereço",
      0,
      [
        ["CEP", en.cep],
        ["Rua / logradouro", en.logradouro],
        ["Número", en.numero],
        ["Complemento", en.complemento],
        ["Bairro", en.bairro],
        ["Cidade", en.cidade],
        ["UF", en.uf],
      ],
    ],
    ...assinantes.map((r): [string, number, [string, string][]] => [
      E.tituloDoResponsavel(r.cargo) + (daMatriz ? " (da Matriz)" : ""),
      1,
      linhasDoAssinante(r),
    ]),
  ];
  if (!assinantes.length)
    blocos.push([
      "Quem assina pela empresa",
      1,
      [
        [
          "Responsáveis",
          daMatriz
            ? "Os mesmos da Matriz (ela ainda não tem responsáveis cadastrados)"
            : "Nenhum responsável informado",
        ],
      ],
    ]);
  return (
    <>
      {blocos.map(([titulo, etapa, linhas], i) => (
        <Secao key={titulo + i} titulo={titulo}>
          <Revisao linhas={linhas} />
          {p.podeEditar ? (
            <div className="item-acoes">
              <button type="button" className="botao" aria-label={"Editar " + titulo} onClick={() => p.editar(etapa)}>
                Editar
              </button>
            </div>
          ) : null}
        </Secao>
      ))}
    </>
  );
}
