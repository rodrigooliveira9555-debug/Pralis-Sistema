import { Clientes, Fornecedores as F, SalarioMinimo as SM, type Empresa, type Fornecedores } from "@cicluz/shared";
import { useRef, useState } from "react";
import { EscolhaUnica, Interruptor } from "../../../componentes/Campos";
import { CampoLista, CampoTexto } from "../../patrimonio/campos";
import { Secao } from "../../produto/Partes";
import { BlocoAssinante, CamposEndereco } from "../BlocoAssinante";
import { CampoMascara, digitosDe, mascaraCnpj, mascaraCpf, mascaraTelefone } from "../campos";
import { consultarCnpj, FALHA } from "../consultas";
import { linhasDoAssinante } from "../linhasDoAssinante";
import { Revisao } from "../Revisao";
import { arvoreDeGrupos } from "./arvores";
import { CampoAniversario } from "./CampoAniversario";
import { DocumentosDaFicha } from "./DocumentosFicha";
import { EtapaContrato } from "./EtapaContrato";
import { FuncoesDoPrestador, QuadroPrestador } from "./Prestadores";
import { SeletorDeItens } from "./SeletorDeItens";

// O cadastro do fornecedor em etapas (15/11 a 11/12/2026, Rodrigo; migração para React, 22/12/2026): Dados · Vendedor ou prestador · Financeiro
// · Quem assina · Vínculos · Contrato (quando "Terá contrato?") · Revisão. Regras: servidor/shared/src/fornecedores.ts.
type Fornecedor = Fornecedores.Fornecedor;
export type Ficha = {
  original: Fornecedores.FornecedorResposta | null;
  f: Fornecedor;
  passo: Fornecedores.Passo;
  /** Pessoa jurídica: "Preencher endereço". */
  comEndereco: boolean;
  /** O CPF guardado enquanto a pessoa olha o CNPJ, e ao contrário: trocar o tipo não perde o que foi digitado. */
  outroDocumento: string;
  novosProdutos: string[];
};
export function abrirFicha(original: Fornecedores.FornecedorResposta | null, categoria: Fornecedores.Categoria): Ficha {
  const f = original?.fornecedor ?? { ...F.fornecedorVazio(), categorias: [categoria] };
  return {
    original,
    f: comPrestador(F.documentoAntigo(f) ? { ...f, documento: "" } : f),
    passo: original ? "revisao" : "dados",
    comEndereco: Clientes.temEndereco(f.endereco),
    outroDocumento: "",
    novosProdutos: [],
  };
}
/** O cadastro como vai para o servidor. */
export function paraEnviar(x: Ficha) {
  const semEndereco = x.f.tipoPessoa === "juridica" && !x.comEndereco;
  const {
    id: _id,
    ramo: _ramo,
    ...f
  } = F.paraGravar({
    ...x.f,
    endereco: semEndereco ? (x.original?.fornecedor ?? F.fornecedorVazio()).endereco : x.f.endereco,
  });
  void _id;
  void _ramo;
  return { ...f, versao: x.original?.versao ?? 0, novosProdutos: x.novosProdutos };
}
/** Na categoria Serviço há sempre o Prestador 1, que é o contato do fornecedor. */
const comPrestador = (f: Fornecedor): Fornecedor =>
  F.categoriaDe(f) !== "servico" || f.prestadores.length
    ? f
    : {
        ...f,
        prestadores: [{ id: F.novoId("pr"), nome: "", whatsapp: "", email: "", aniversario: "", funcoes: [] }],
      };
const OCULTOS =
  "Os dados pessoais deste fornecedor (nome de contato, WhatsApp, e-mail, CPF, quem assina) ficam ocultos: só o administrador e quem ele liberou para os dados pessoais dos fornecedores veem e alteram. O que já está guardado continua como estava.";

type Props = {
  ficha: Ficha;
  apoio: Fornecedores.ApoioFornecedor;
  podeEditar: boolean;
  /** Há (ou pode haver) dados pessoais que esta pessoa não vê: os campos deles não aparecem. */
  ocultos: boolean;
  aoMudar: (x: Partial<Ficha> | ((antes: Ficha) => Ficha)) => void;
  aoIr: (p: Fornecedores.Passo) => void;
  podeIr: (i: number) => boolean;
  aoMudarApoio: (x: Partial<Fornecedores.ApoioFornecedor>) => void;
};
export function FichaFornecedor(p: Props) {
  const { ficha, podeEditar } = p;
  const passos = F.passosDoFornecedor(ficha.f);
  const atual = Math.max(
    0,
    passos.findIndex((x) => x.id === ficha.passo),
  );
  const mudar = (x: Partial<Fornecedor>) => p.aoMudar((a) => ({ ...a, f: comPrestador({ ...a.f, ...x }) }));
  return (
    <>
      {podeEditar ? (
        <ol className="etapas" aria-label="Etapas do cadastro do fornecedor">
          {passos.map((e, i) => (
            <li
              key={e.id}
              aria-current={i === atual ? "step" : undefined}
              className={i === atual ? "etapa etapa-atual" : i < atual ? "etapa etapa-feita" : "etapa"}
            >
              <button
                type="button"
                className="etapa-botao"
                disabled={!p.podeIr(i)}
                onClick={() => p.aoIr(e.id)}
                aria-label={"Etapa " + (i + 1) + ": " + e.nome}
              >
                <span className="etapa-numero" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="etapa-texto">{e.nome}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      {p.ocultos ? <p className="aviso">{OCULTOS}</p> : null}
      {ficha.passo === "dados" ? (
        <PassoDados {...p} mudar={mudar} />
      ) : ficha.passo === "contato" ? (
        <PassoContato {...p} mudar={mudar} />
      ) : ficha.passo === "financeiro" ? (
        <Secao titulo="Dados do responsável financeiro">
          <ContatoRepetido
            quem="financeiro"
            ocultos={p.ocultos}
            c={F.comCopias(ficha.f).financeiro}
            aoMudar={(x) => mudar({ financeiro: { ...ficha.f.financeiro, ...x } })}
          />
        </Secao>
      ) : ficha.passo === "assina" ? (
        <PassoAssina {...p} mudar={mudar} />
      ) : ficha.passo === "vinculos" ? (
        <PassoVinculos {...p} mudar={mudar} />
      ) : ficha.passo === "contrato" ? (
        <>
          <EtapaContrato
            f={ficha.f}
            apoio={p.apoio}
            podeEditar={podeEditar}
            ocultos={p.ocultos}
            aoMudar={(contrato) => mudar({ contrato })}
            aoMudarModelos={(modelos) => p.aoMudarApoio({ modelos })}
          />
        </>
      ) : (
        <PassoRevisao {...p} passos={passos} />
      )}
    </>
  );
}
type ComMudar = Props & { mudar: (x: Partial<Fornecedor>) => void };

/* ---------- Dados ---------- */
function PassoDados(p: ComMudar) {
  const { ficha, mudar, ocultos } = p;
  const f = ficha.f;
  const pf = f.tipoPessoa === "fisica";
  const [avisoCnpj, setAvisoCnpj] = useState("");
  const feito = useRef(digitosDe(f.documento));
  const antigo = ficha.original ? F.documentoAntigo(ficha.original.fornecedor) : "";
  const quem = F.quemVende(f.categorias);

  /** Só preenche o que está vazio; CNPJ diferente do que estava é outra empresa, e os dados dela substituem os antigos (17/11/2026). */
  async function buscarCnpj(valor: string, forcar: boolean) {
    const n = digitosDe(valor);
    if (n.length !== 14 || (n === feito.current && !forcar)) return;
    const trocou = Boolean(feito.current) || forcar;
    feito.current = n;
    setAvisoCnpj("Buscando os dados da empresa pelo CNPJ…");
    const r = await consultarCnpj(n);
    if ("erro" in r)
      return setAvisoCnpj(
        "CNPJ " + FALHA[r.erro] + (r.motivo ? " (" + r.motivo + ")" : "") + ": preencha os dados à mão.",
      );
    p.aoMudar((a) => {
      if (digitosDe(a.f.documento) !== n) return a;
      const v = (tem: string, novo: string | undefined) => (trocou ? novo || "" : tem.trim() ? tem : novo || "");
      const de = r.dados.endereco;
      const e = a.f.endereco;
      const endereco = {
        cep: v(e.cep, de.cep),
        logradouro: v(e.logradouro, de.logradouro),
        numero: v(e.numero, de.numero),
        complemento: v(e.complemento, de.complemento),
        bairro: v(e.bairro, de.bairro),
        cidade: v(e.cidade, de.cidade),
        uf: v(e.uf, de.uf),
      };
      return {
        ...a,
        comEndereco: a.comEndereco || Clientes.temEndereco(endereco),
        f: {
          ...a.f,
          razaoSocial: ocultos ? a.f.razaoSocial : v(a.f.razaoSocial, r.dados.razaoSocial),
          nome: v(a.f.nome, r.dados.nomeFantasia),
          endereco,
        },
      };
    });
    setAvisoCnpj(
      trocou
        ? "CNPJ novo: razão social, nome fantasia e endereço foram trocados pelos dados dele. Confira antes de salvar."
        : "Dados do CNPJ conferidos; só os campos vazios foram preenchidos. Confira antes de salvar.",
    );
  }
  const trocarTipo = (tipoPessoa: "fisica" | "juridica") => {
    if (tipoPessoa !== f.tipoPessoa)
      p.aoMudar((a) => ({
        ...a,
        outroDocumento: a.f.documento,
        f: { ...a.f, tipoPessoa, documento: a.outroDocumento },
      }));
  };
  return (
    <>
      <Secao
        titulo={pf ? "Dados do " + (quem === "prestador" ? "prestador de serviço" : "vendedor") : "Dados da empresa"}
      >
        <EscolhaUnica
          rotulo="Categoria do fornecedor *"
          opcoes={[
            { valor: "produto", titulo: "Produto", detalhe: "Vende mercadorias" },
            { valor: "servico", titulo: "Serviço", detalhe: "Presta serviços" },
          ]}
          valor={F.categoriaDe(f) || null}
          aoEscolher={(c) => mudar({ categorias: [c] })}
        />
        {ocultos ? null : (
          <EscolhaUnica
            rotulo="Tipo de fornecedor *"
            opcoes={[
              { valor: "fisica", titulo: "PF - Pessoa Física" },
              { valor: "juridica", titulo: "PJ - Pessoa Jurídica" },
            ]}
            valor={f.tipoPessoa}
            aoEscolher={trocarTipo}
          />
        )}
        <Interruptor
          rotulo="Situação do fornecedor"
          textos={["Ativo", "Inativo"]}
          ligado={f.situacao === "ativo"}
          aoMudar={(v) => mudar({ situacao: v ? "ativo" : "inativo" })}
        />
        <p className="texto-suave">Fornecedor inativo não aparece no seletor de cotação.</p>
        {pf ? (
          ocultos ? null : (
            <>
              <CampoTexto
                rotulo="Nome completo *"
                valor={f.nome}
                max={120}
                placeholder="Ex: Nome e sobrenome..."
                aoMudar={(nome) => mudar({ nome })}
              />
              <ContatoPrincipal f={f} pf mudar={mudar} />
              <CampoMascara
                rotulo="CPF *"
                valor={f.documento}
                mascara={mascaraCpf}
                max={14}
                placeholder="000.000.000-00"
                aoMudar={(documento) => mudar({ documento })}
              />
            </>
          )
        ) : (
          <>
            <CampoMascara
              rotulo="CNPJ *"
              valor={f.documento}
              mascara={mascaraCnpj}
              max={18}
              placeholder="00.000.000/0000-00"
              dica={
                antigo
                  ? "Este cadastro é antigo e tem outro documento gravado: " +
                    antigo +
                    ". Informe o CNPJ para salvar; o documento antigo continua guardado."
                  : undefined
              }
              aoMudar={(documento) => {
                mudar({ documento });
                void buscarCnpj(documento, false);
              }}
              aoEnter={() => void buscarCnpj(f.documento, true)}
            />
            {avisoCnpj ? (
              <p className="texto-suave" role="status">
                {avisoCnpj}
              </p>
            ) : null}
            {ocultos ? null : (
              <CampoTexto
                rotulo="Razão social"
                valor={f.razaoSocial}
                max={160}
                aoMudar={(razaoSocial) => mudar({ razaoSocial })}
              />
            )}
            <CampoTexto
              rotulo="Nome fantasia"
              valor={f.nome}
              max={120}
              placeholder="Ex: Nome da empresa..."
              dica="Sem nome fantasia, a razão social vira o nome de uso."
              aoMudar={(nome) => mudar({ nome })}
            />
            <CampoLista
              rotulo="Regime tributário"
              valor={f.regimeTributario}
              vazio="Selecione"
              opcoes={Clientes.REGIMES_TRIBUTARIOS}
              aoMudar={(regimeTributario) => mudar({ regimeTributario })}
            />
          </>
        )}
      </Secao>
      {pf && ocultos ? null : (
        <Secao titulo="Endereço">
          {pf ? null : (
            <>
              <Interruptor
                rotulo="Preencher endereço"
                ligado={ficha.comEndereco}
                aoMudar={(comEndereco) => p.aoMudar({ comEndereco })}
              />
              <p className="texto-suave">Endereço é opcional neste cadastro.</p>
            </>
          )}
          {pf || ficha.comEndereco ? (
            <CamposEndereco rotuloCep="CEP *" valor={f.endereco} aoMudar={(endereco) => mudar({ endereco })} />
          ) : null}
        </Secao>
      )}
      {pf ? <Prestadores {...p} /> : null}
    </>
  );
}

/* ---------- Vendedor ou prestador (é ele que recebe a cotação no WhatsApp) ---------- */
function ContatoPrincipal(p: { f: Fornecedor; pf: boolean; mudar: ComMudar["mudar"] }) {
  const { f, mudar } = p;
  const quem = p.pf ? "" : " do " + F.quemVende(f.categorias);
  return (
    <>
      {p.pf ? null : (
        <CampoTexto
          rotulo={"Nome" + quem}
          valor={f.contatoNome}
          max={120}
          aoMudar={(contatoNome) => mudar({ contatoNome })}
        />
      )}
      <CampoMascara
        rotulo={"WhatsApp" + quem + " *"}
        tipo="tel"
        valor={f.whatsapp}
        mascara={mascaraTelefone}
        max={15}
        placeholder="(00) 00000-0000"
        dica="É por ele que o fornecedor recebe a cotação."
        aoMudar={(whatsapp) => mudar({ whatsapp })}
      />
      <CampoTexto rotulo={"E-mail" + quem} valor={f.email} max={160} aoMudar={(email) => mudar({ email })} />
      <CampoAniversario
        rotulo={p.pf ? "Data de aniversário" : "Aniversário"}
        valor={f.vendedorAniversario}
        aoMudar={(vendedorAniversario) => mudar({ vendedorAniversario })}
      />
    </>
  );
}
function PassoContato(p: ComMudar) {
  const servico = F.categoriaDe(p.ficha.f) === "servico";
  return (
    <>
      {p.ocultos ? null : (
        <Secao titulo={servico ? "Prestador 1" : "Dados do vendedor"}>
          <ContatoPrincipal f={p.ficha.f} pf={false} mudar={p.mudar} />
        </Secao>
      )}
      <Prestadores {...p} />
    </>
  );
}
/** Só na categoria Serviço: as funções do Prestador 1 e os outros prestadores. */
function Prestadores(p: ComMudar) {
  const f = p.ficha.f;
  if (F.categoriaDe(f) !== "servico") return null;
  const trocar = (id: string, x: Partial<Fornecedores.Prestador>) =>
    p.mudar({ prestadores: f.prestadores.map((y) => (y.id === id ? { ...y, ...x } : y)) });
  const funcoes = (x: Fornecedores.Prestador, i: number) => (
    <FuncoesDoPrestador
      numero={i + 1}
      funcoes={p.apoio.funcoes}
      marcadas={x.funcoes}
      podeEditar={p.podeEditar}
      aoMudar={(ids) => trocar(x.id, { funcoes: ids })}
      aoMudarFuncoes={(lista) => p.aoMudarApoio({ funcoes: lista })}
    />
  );
  return (
    <>
      {f.prestadores.map((x, i) =>
        i === 0 || p.ocultos ? (
          <Secao key={x.id} titulo={"Funções do prestador " + (i + 1)}>
            {funcoes(x, i)}
          </Secao>
        ) : (
          <QuadroPrestador
            key={x.id}
            numero={i + 1}
            p={x}
            aoMudar={(novo) => trocar(x.id, novo)}
            aoRemover={() => p.mudar({ prestadores: f.prestadores.filter((y) => y.id !== x.id) })}
          >
            {funcoes(x, i)}
          </QuadroPrestador>
        ),
      )}
      {p.ocultos ? null : (
        <div className="item-acoes">
          <button
            type="button"
            className="botao"
            onClick={() =>
              p.mudar({
                prestadores: [
                  ...f.prestadores,
                  { id: F.novoId("pr"), nome: "", whatsapp: "", email: "", aniversario: "", funcoes: [] },
                ],
              })
            }
          >
            Adicionar prestador
          </button>
        </div>
      )}
    </>
  );
}

/* ---------- Financeiro e quem assina: "O mesmo da etapa anterior" copia e acompanha a etapa de antes ---------- */
type Contato = Fornecedores.Contato;
function ContatoRepetido(p: {
  quem: string;
  ocultos: boolean;
  c: Contato;
  semCampos?: boolean;
  aoMudar: (x: Partial<Contato>) => void;
}) {
  const { c } = p;
  if (p.ocultos) return null;
  return (
    <>
      <Interruptor
        rotulo="O mesmo da etapa anterior"
        ligado={c.mesmo}
        // Desligado, o que foi copiado fica e volta a ser editável.
        aoMudar={(mesmo) => p.aoMudar({ mesmo, nome: c.nome, whatsapp: c.whatsapp, email: c.email })}
      />
      <p className="texto-suave">Preenche o nome, o WhatsApp e o e-mail com os da etapa anterior.</p>
      {p.semCampos ? null : c.mesmo ? (
        <Revisao
          linhas={[
            ["Nome", c.nome],
            ["WhatsApp", c.whatsapp],
            ["E-mail", c.email],
          ]}
        />
      ) : (
        <>
          <CampoTexto rotulo={"Nome do " + p.quem} valor={c.nome} max={120} aoMudar={(nome) => p.aoMudar({ nome })} />
          <CampoMascara
            rotulo={"WhatsApp do " + p.quem}
            tipo="tel"
            valor={c.whatsapp}
            mascara={mascaraTelefone}
            max={15}
            placeholder="(00) 00000-0000"
            aoMudar={(whatsapp) => p.aoMudar({ whatsapp })}
          />
          <CampoTexto
            rotulo={"E-mail do " + p.quem}
            valor={c.email}
            max={160}
            aoMudar={(email) => p.aoMudar({ email })}
          />
        </>
      )}
    </>
  );
}
const assinanteDe = (r: Fornecedores.Representante): Empresa.Responsavel => {
  const { mesmo: _m, cargoEmpresa, ...resto } = r;
  void _m;
  return { ...resto, id: "assinante", cargo: cargoEmpresa };
};
function PassoAssina(p: ComMudar) {
  const f = p.ficha.f;
  const r = F.comCopias(f).representante;
  const tem = Boolean(f.contrato.tem);
  const mudarRep = (x: Partial<Fornecedores.Representante>) => p.mudar({ representante: { ...f.representante, ...x } });
  return (
    <>
      <Secao titulo={f.tipoPessoa === "fisica" ? "Quem assina" : "Quem assina pela empresa"}>
        <Interruptor
          rotulo="Terá contrato?"
          ligado={tem}
          aoMudar={(v) =>
            p.mudar({
              contrato: {
                ...f.contrato,
                tem: v,
                // A empresa contratante começa pela primeira (a Matriz); dá para trocar na etapa Contrato.
                ...(v && !f.contrato.contratanteEmpresaId && p.apoio.empresas[0]
                  ? { contratanteEmpresaId: p.apoio.empresas[0].id }
                  : {}),
              },
            })
          }
        />
        <p className="texto-suave">
          Com Sim, os dados completos de quem assina são pedidos aqui e entram no contrato, e o cadastro ganha a etapa
          Contrato.
        </p>
        <ContatoRepetido quem="representante" ocultos={p.ocultos} c={r} semCampos={tem} aoMudar={mudarRep} />
        {tem || p.ocultos ? null : (
          <CampoLista
            rotulo="Cargo na empresa"
            valor={r.cargo}
            vazio="Selecione"
            opcoes={Clientes.CARGOS_REPRESENTANTE}
            aoMudar={(cargo) => mudarRep({ cargo })}
          />
        )}
      </Secao>
      {tem && !p.ocultos ? (
        <BlocoAssinante
          r={assinanteDe(r)}
          hoje={SM.hojeNoNegocio()}
          somenteNome={false}
          aoMudar={({ id: _id, cargo, ...x }) => {
            void _id;
            mudarRep({ ...x, cargoEmpresa: cargo });
          }}
        />
      ) : null}
    </>
  );
}

/* ---------- Vínculos: só guarda; não cria lançamento nem regra de dinheiro ---------- */
function PassoVinculos(p: ComMudar) {
  const { ficha, apoio } = p;
  const f = ficha.f;
  const categoria = F.categoriaDe(f);
  if (!categoria)
    return (
      <Secao titulo="Vínculos">
        <p className="texto-suave">
          Escolha a categoria na primeira etapa para vincular produtos ou grupos de despesa.
        </p>
      </Secao>
    );
  if (categoria === "servico") {
    const nomes = new Map(arvoreDeGrupos(apoio.despesas, new Set(f.gruposDespesaIds)).map((n) => [n.id, n.caminho]));
    const n = f.gruposDespesaIds.length;
    return (
      <Secao titulo="Vínculos" sub="Grupos de despesa deste prestador (um ou mais)">
        <div className="item-acoes">
          <SeletorDeItens
            botao="Grupo de despesas"
            rotulo="Escolher os grupos e subgrupos de despesa deste prestador"
            titulo="Grupos de despesa"
            marcados={f.gruposDespesaIds}
            vazio="Nenhum grupo de despesa cadastrado em Saídas › Grupos de Despesas."
            nos={() => arvoreDeGrupos(apoio.despesas, new Set(f.gruposDespesaIds))}
            aoConfirmar={(gruposDespesaIds) => p.mudar({ gruposDespesaIds })}
          />
        </div>
        <p className="texto-suave" role="status">
          {n
            ? n + (n === 1 ? " grupo ou subgrupo vinculado." : " grupos ou subgrupos vinculados.")
            : "Nenhum grupo de despesa vinculado."}
        </p>
        <Escolhidos
          itens={f.gruposDespesaIds.map((id) => ({ id, nome: nomes.get(id) ?? "Grupo removido" }))}
          aoRemover={(id) => p.mudar({ gruposDespesaIds: f.gruposDespesaIds.filter((x) => x !== id) })}
        />
      </Secao>
    );
  }
  const vinculados = ficha.original?.produtosVinculados ?? [];
  const sugeridos = new Set(ficha.original?.produtosSugeridos ?? []);
  const nomes = new Map(apoio.produtos.map((x) => [x.id, x.nome]));
  const nome = (id: string) => nomes.get(id) ?? "Produto removido";
  const porNome = (a: string, b: string) => nome(a).localeCompare(nome(b), "pt-BR");
  const total = vinculados.length + ficha.novosProdutos.length;
  return (
    <Secao titulo="Vínculos" sub="Produtos que este fornecedor fornece">
      <div className="item-acoes">
        <SeletorDeItens
          botao="Produtos"
          rotulo="Escolher os produtos que este fornecedor fornece"
          titulo="Produtos do fornecedor"
          marcados={ficha.novosProdutos}
          vazio="Nenhum produto cadastrado."
          nos={() => {
            const ja = new Set(vinculados);
            return apoio.produtos
              .filter((x) => x.ativo || ja.has(x.id))
              .map((x) => ({
                id: x.id,
                nome: x.nome,
                caminho: x.nome,
                ...(ja.has(x.id)
                  ? { travado: "Já vinculado." }
                  : sugeridos.has(x.id)
                    ? { travado: "Sugestão do fornecedor aguardando decisão no Cadastro de compras." }
                    : {}),
              }));
          }}
          aoConfirmar={(novosProdutos) => p.aoMudar({ novosProdutos })}
        />
      </div>
      <p className="texto-suave" role="status">
        {total + (total === 1 ? " produto vinculado" : " produtos vinculados")}
        {ficha.novosProdutos.length ? " (" + ficha.novosProdutos.length + " a vincular ao salvar)" : ""}.
        {vinculados.length ? " Os que já estavam vinculados não saem por aqui." : ""}
      </p>
      <Escolhidos
        itens={[...ficha.novosProdutos].sort(porNome).map((id) => ({ id, nome: nome(id) }))}
        aoRemover={(id) => p.aoMudar({ novosProdutos: ficha.novosProdutos.filter((x) => x !== id) })}
      />
      {vinculados.length ? (
        <p className="texto-suave">
          Já vinculados: {[...vinculados].sort(porNome).slice(0, 60).map(nome).join("; ")}
          {vinculados.length > 60 ? " e mais " + (vinculados.length - 60) : ""}.
        </p>
      ) : null}
    </Secao>
  );
}
function Escolhidos(p: { itens: { id: string; nome: string }[]; aoRemover: (id: string) => void }) {
  if (!p.itens.length) return null;
  return (
    <ul className="lista" aria-label="Escolhidos">
      {p.itens.map((x) => (
        <li key={x.id} className="item">
          <span className="item-principal">{x.nome}</span>
          <button type="button" className="botao" aria-label={"Remover " + x.nome} onClick={() => p.aoRemover(x.id)}>
            Remover
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Revisão ---------- */
const PASSO_DA_SECAO: Record<string, Fornecedores.Passo> = {
  Identificação: "dados",
  Endereço: "dados",
  "Contato (vendedor ou prestador)": "contato",
  Financeiro: "financeiro",
  Representante: "assina",
  Contrato: "contrato",
};
function PassoRevisao(p: Props & { passos: { id: Fornecedores.Passo; nome: string }[] }) {
  const { ficha, apoio } = p;
  const f = F.paraGravar(ficha.f);
  const pf = f.tipoPessoa === "fisica";
  const servico = F.categoriaDe(f) === "servico";
  const funcoes = new Map(apoio.funcoes.map((x) => [x.id, x.nome]));
  const linhas = new Map<Fornecedores.Passo, [string, string][]>();
  const por = (passo: Fornecedores.Passo, l: [string, string][]) =>
    linhas.set(passo, [...(linhas.get(passo) ?? []), ...l]);
  for (const [titulo, l] of F.secoesFicha(f)) {
    const passo = PASSO_DA_SECAO[titulo] ?? "dados";
    // Na pessoa física o contato é a própria pessoa: o nome já está na identificação.
    if (passo === "contato" && pf)
      por(
        "dados",
        l.filter(([k]) => k !== "Nome"),
      );
    else if (passo !== "assina" || !f.contrato.tem) por(passo, l);
  }
  if (f.contrato.tem) {
    por("assina", linhasDoAssinante(assinanteDe(f.representante)));
    const conta = (n: number | undefined) => (n ? n + (n === 1 ? " atividade" : " atividades") : "");
    por("contrato", [
      ["O que está incluso", conta(f.contrato.atividadesIncluidas?.length)],
      ["O que não está incluso", conta(f.contrato.atividadesExcluidas?.length)],
    ]);
  }
  if (servico)
    f.prestadores.forEach((x, i) =>
      por(pf ? "dados" : "contato", [
        ...(i
          ? [["Prestador " + (i + 1), [x.nome, x.whatsapp, x.email].filter(Boolean).join(" · ")] as [string, string]]
          : []),
        ["Funções do prestador " + (i + 1), x.funcoes.map((id) => funcoes.get(id) ?? "Função removida").join(", ")],
      ]),
    );
  const produtos = (ficha.original?.produtosVinculados.length ?? 0) + ficha.novosProdutos.length;
  por("vinculos", [
    servico
      ? ["Grupos de despesa", f.gruposDespesaIds.length ? String(f.gruposDespesaIds.length) : "Nenhum"]
      : ["Produtos", produtos ? String(produtos) : "Nenhum"],
  ]);
  return (
    <>
      <p className="texto-suave">
        {p.podeEditar
          ? "Confira os dados antes de salvar. Para corrigir, toque em Editar no bloco."
          : "Dados gravados. Você pode ver, mas não alterar."}
      </p>
      {p.passos.slice(0, -1).map((e) => {
        const l = (linhas.get(e.id) ?? []).filter(([, v]) => v);
        return (
          <Secao key={e.id} titulo={e.nome}>
            {l.length ? (
              <Revisao linhas={l} />
            ) : (
              <p className="texto-suave">{p.ocultos ? "Dados ocultos para você." : "Nada informado."}</p>
            )}
            {p.podeEditar ? (
              <div className="item-acoes">
                <button type="button" className="botao" aria-label={"Editar " + e.nome} onClick={() => p.aoIr(e.id)}>
                  Editar
                </button>
              </div>
            ) : null}
          </Secao>
        );
      })}
      {p.ocultos ? null : <DocumentosDaFicha f={f} documentos={ficha.original?.documentos ?? []} />}
    </>
  );
}
