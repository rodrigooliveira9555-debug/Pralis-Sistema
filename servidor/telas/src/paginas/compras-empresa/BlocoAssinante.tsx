import { Empresa as E, Paises, type Empresa } from "@cicluz/shared";
import { useRef, useState } from "react";
import { Interruptor } from "../../componentes/Campos";
import { CampoData, CampoLista, CampoTexto } from "../patrimonio/campos";
import { CampoMascara, digitosDe, mascaraCpf, mascaraTelefone } from "./campos";
import { cepMask, consultarCep, FALHA } from "./consultas";

// O bloco de quem assina (responsável legal), peça única das telas novas (Dados da Empresa; o representante do fornecedor e do cliente com
// contrato quando eles virarem React). Era blocoResponsavel de dist/acessos/empresa.js, com os mesmos rótulos e as mesmas regras: os dados
// que um contrato pede para qualificar quem assina (nome completo, CPF, RG, nacionalidade, estado civil, profissão e endereço), tudo
// opcional; a data de nascimento só serve para avisar que a pessoa é menor de idade; e o representante legal, quando outra pessoa assina.
type Endereco = Empresa.Endereco;

/** O endereço com a busca pelo CEP: CEP diferente do que estava (ou Enter) busca e troca rua, bairro, cidade e UF. */
export function CamposEndereco(p: { valor: Endereco; aoMudar: (e: Endereco) => void; rotuloCep: string }) {
  const feito = useRef(digitosDe(p.valor.cep));
  const [aviso, setAviso] = useState("");
  const atual = useRef(p.valor);
  atual.current = p.valor;
  const buscar = async (cep: string, forcar: boolean) => {
    const n = digitosDe(cep);
    if (n.length !== 8 || (n === feito.current && !forcar)) return;
    const trocou = Boolean(feito.current) || forcar;
    feito.current = n;
    setAviso("Buscando o endereço do CEP…");
    const r = await consultarCep(n);
    if (digitosDe(atual.current.cep) !== n) return;
    if ("erro" in r)
      return setAviso(
        "CEP " + FALHA[r.erro] + (r.motivo ? " (" + r.motivo + ")" : "") + ": preencha o endereço à mão.",
      );
    const e = { ...atual.current };
    for (const k of ["logradouro", "bairro", "cidade", "uf"] as const)
      if (trocou || (r.dados[k] && !e[k].trim())) e[k] = r.dados[k] || "";
    p.aoMudar(e);
    setAviso(
      trocou
        ? "CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento."
        : "Endereço do CEP conferido. Confira e informe o número.",
    );
  };
  const muda = (k: keyof Endereco) => (v: string) => p.aoMudar({ ...p.valor, [k]: v });
  return (
    <>
      <CampoMascara
        rotulo={p.rotuloCep}
        valor={p.valor.cep}
        mascara={cepMask}
        max={9}
        placeholder="00000-000"
        aoMudar={(v) => {
          p.aoMudar({ ...p.valor, cep: v });
          void buscar(v, false);
        }}
        aoEnter={() => void buscar(p.valor.cep, true)}
      />
      {aviso ? (
        <p className="texto-suave" role="status">
          {aviso}
        </p>
      ) : null}
      <CampoTexto rotulo="Rua / logradouro *" valor={p.valor.logradouro} max={160} aoMudar={muda("logradouro")} />
      <CampoTexto rotulo="Número *" valor={p.valor.numero} max={20} aoMudar={muda("numero")} />
      <CampoTexto rotulo="Complemento *" valor={p.valor.complemento} max={80} aoMudar={muda("complemento")} />
      <CampoTexto rotulo="Bairro *" valor={p.valor.bairro} max={80} aoMudar={muda("bairro")} />
      <CampoTexto rotulo="Cidade *" valor={p.valor.cidade} max={80} aoMudar={muda("cidade")} />
      <CampoLista
        rotulo="UF *"
        valor={p.valor.uf}
        vazio="UF"
        opcoes={E.UFS.map((u) => [u, u] as const)}
        aoMudar={muda("uf")}
      />
    </>
  );
}

type ComNacionalidade = { genero: string; nacionalidadePais: string; nacionalidade: string };
const GENEROS = [
  ["masculino", "Masculino"],
  ["feminino", "Feminino"],
  ["outros", "Outros"],
] as const;
/**
 * Gênero e Nacionalidade (29/11/2026): a nacionalidade é escolhida pelo PAÍS e grava no gênero da pessoa ("brasileira" / "brasileiro"), que
 * é o que vai para o contrato. Cadastro antigo: o texto digitado abre com o país marcado quando é reconhecido; texto que não é reconhecido
 * aparece como "(cadastro anterior)" e continua gravado.
 */
/** Na abertura da ficha: a nacionalidade de antes, digitada, que é de um país conhecido abre com o país marcado (como o site antigo). */
export function abrirComPais<T extends ComNacionalidade>(x: T): T {
  if (x.nacionalidadePais || !x.nacionalidade) return x;
  const c = Paises.paisDoTexto(x.nacionalidade);
  return c ? { ...x, nacionalidadePais: c } : x;
}
function CamposNacionalidade<T extends ComNacionalidade>(p: { alvo: T; aoMudar: (x: T) => void }) {
  // O texto de antes que não é de país conhecido (o reconhecido já abre com o país marcado: abrirComPais, na abertura da ficha).
  const inicial = useRef(p.alvo.nacionalidade);
  const antigo = inicial.current && !Paises.paisDoTexto(inicial.current) ? inicial.current : "";
  const pais = p.alvo.nacionalidadePais || (antigo && p.alvo.nacionalidade === antigo ? "antigo" : "");
  const aplicar = (genero: string, c: string) => {
    if (c === "antigo") return p.aoMudar({ ...p.alvo, genero, nacionalidadePais: "", nacionalidade: antigo });
    // Sem gênero, o texto antigo do mesmo país fica como estava (nada se perde); com gênero, a forma certa.
    const mesmoPais = c && Paises.paisDoTexto(inicial.current) === c;
    const nacionalidade = c ? (genero ? Paises.nacionalidade(c, genero) : mesmoPais ? inicial.current : "") : "";
    p.aoMudar({ ...p.alvo, genero, nacionalidadePais: c, nacionalidade });
  };
  const opcoes = [
    ...(antigo ? [["antigo", antigo + " (cadastro anterior)"] as const] : []),
    ...Paises.paises().map((x) => [x.codigo, x.nome] as const),
  ];
  const nota =
    pais && pais !== "antigo"
      ? p.alvo.genero
        ? "No contrato: " + p.alvo.nacionalidade + "."
        : "Informe o gênero para a nacionalidade sair certa no contrato."
      : "";
  return (
    <>
      <CampoLista
        rotulo="Gênero"
        valor={p.alvo.genero}
        vazio="Selecione"
        opcoes={GENEROS}
        aoMudar={(g) => aplicar(g, pais)}
      />
      <div className="compras-pais">
        {pais && pais !== "antigo" ? (
          <img className="pais-bandeira" src={"/" + Paises.enderecoDaBandeira(pais)} alt="" />
        ) : null}
        <CampoLista
          rotulo="Nacionalidade"
          valor={pais}
          vazio="Selecione o país"
          opcoes={opcoes}
          dica={nota || undefined}
          aoMudar={(c) => aplicar(p.alvo.genero, c)}
        />
      </div>
    </>
  );
}

function BlocoRepresentante(p: {
  r: Empresa.Representante;
  quem: string;
  aoMudar: (r: Empresa.Representante) => void;
  aoRemover?: (() => void) | undefined;
}) {
  const r = p.r;
  const muda = (k: keyof Empresa.Representante) => (v: string) => p.aoMudar({ ...r, [k]: v });
  const titulo =
    "Representante" +
    (E.nomeDe(E.VINCULOS_REPRESENTANTE, r.vinculo) ? " — " + E.nomeDe(E.VINCULOS_REPRESENTANTE, r.vinculo) : "");
  return (
    <section className="bloco" aria-label={titulo}>
      <h3 className="secao-titulo">{titulo}</h3>
      <CampoLista
        rotulo={"Vínculo com o " + p.quem}
        valor={r.vinculo}
        vazio="Selecione"
        opcoes={E.VINCULOS_REPRESENTANTE}
        aoMudar={muda("vinculo")}
      />
      <CampoTexto rotulo="Nome completo do representante *" valor={r.nome} max={120} aoMudar={muda("nome")} />
      <CampoMascara
        rotulo="CPF do representante"
        valor={r.cpf}
        mascara={mascaraCpf}
        max={14}
        placeholder="000.000.000-00"
        aoMudar={muda("cpf")}
      />
      <CampoTexto
        rotulo="RG do representante"
        valor={r.rg}
        max={20}
        placeholder="Ex: MG-00.000.000..."
        aoMudar={muda("rg")}
      />
      <CampoTexto
        rotulo="Órgão emissor do RG"
        valor={r.rgOrgao}
        max={20}
        placeholder="Ex: SSP/MG..."
        aoMudar={muda("rgOrgao")}
      />
      <CamposNacionalidade alvo={r} aoMudar={p.aoMudar} />
      <CampoLista
        rotulo="Estado civil"
        valor={r.estadoCivil}
        vazio="Selecione"
        opcoes={E.ESTADOS_CIVIS}
        aoMudar={muda("estadoCivil")}
      />
      <CampoTexto
        rotulo="Profissão"
        valor={r.profissao}
        max={60}
        placeholder="Ex: Empresário..."
        aoMudar={muda("profissao")}
      />
      <CampoMascara
        rotulo="WhatsApp do representante"
        tipo="tel"
        valor={r.whatsapp}
        mascara={mascaraTelefone}
        max={15}
        placeholder="(00) 00000-0000"
        aoMudar={muda("whatsapp")}
      />
      <CampoTexto rotulo="E-mail do representante" valor={r.email} max={160} aoMudar={muda("email")} />
      <CamposEndereco
        rotuloCep="CEP do representante *"
        valor={r.endereco}
        aoMudar={(endereco) => p.aoMudar({ ...r, endereco })}
      />
      <CampoLista
        rotulo="Documento que comprova"
        valor={r.documento}
        vazio="Selecione"
        opcoes={E.DOCUMENTOS_REPRESENTACAO}
        aoMudar={muda("documento")}
      />
      <CampoTexto
        rotulo="Número do processo"
        dica="Quando houver (tutela, curatela ou inventário)."
        valor={r.processo}
        max={40}
        aoMudar={muda("processo")}
      />
      <CampoData
        rotulo="Validade do documento"
        dica="Curatela provisória tem prazo. Vazio = sem prazo."
        valor={r.validade}
        aoMudar={muda("validade")}
      />
      {p.aoRemover ? (
        <div className="item-acoes">
          <button type="button" className="botao botao-perigo" onClick={p.aoRemover}>
            Remover
          </button>
        </div>
      ) : null}
    </section>
  );
}

/**
 * O bloco inteiro de um assinante. somenteNome: quem não pode ver os dados pessoais (cadastra o cargo e o nome; o resto fica guardado como
 * estava). quem: "assinante" nos rótulos.
 */
export function BlocoAssinante(p: {
  r: Empresa.Responsavel;
  aoMudar: (r: Empresa.Responsavel) => void;
  hoje: string;
  somenteNome: boolean;
  quem?: string;
  aoRemover?: (() => void) | undefined;
}) {
  const r = p.r;
  const quem = p.quem ?? "assinante";
  const muda = (k: keyof Empresa.Responsavel) => (v: string) => p.aoMudar({ ...r, [k]: v });
  const rp = r.representacao;
  const mudaRep = (x: Partial<Empresa.Representacao>) => p.aoMudar({ ...r, representacao: { ...rp, ...x } });
  const anos = E.idadeEm(r.nascimento, p.hoje);
  const titulo = E.tituloDoResponsavel(r.cargo);
  const aoNascer = (v: string) => {
    const idade = E.idadeEm(v, p.hoje);
    // Menor de idade: liga a representação e sugere o motivo pela idade; a pessoa confere.
    if (idade != null && idade < 18 && !rp.precisa) {
      const motivo = rp.motivo || (idade < 16 ? "menor-16" : "menor-16-18");
      return p.aoMudar({
        ...r,
        nascimento: v,
        representacao: {
          precisa: true,
          motivo,
          representantes: rp.representantes.length
            ? rp.representantes
            : [E.representanteVazio(E.novoId("rep"), motivo)],
        },
      });
    }
    p.aoMudar({ ...r, nascimento: v });
  };
  return (
    <div className="compras-assinante">
      <section className="bloco" aria-label={titulo}>
        <h2 className="secao-titulo">{titulo}</h2>
        <CampoLista
          rotulo="Cargo na empresa"
          valor={r.cargo}
          vazio="Selecione"
          opcoes={E.CARGOS_EMPRESA}
          aoMudar={muda("cargo")}
        />
        <CampoTexto rotulo={"Nome completo do " + quem} valor={r.nome} max={120} aoMudar={muda("nome")} />
        {p.somenteNome ? (
          <p className="texto-suave">
            Os dados pessoais deste {quem} (CPF, RG, contatos, endereço) ficam ocultos: só o administrador e quem ele
            liberou para os dados pessoais veem e alteram. O que já está guardado continua como estava.
          </p>
        ) : (
          <>
            <CampoMascara
              rotulo={"CPF do " + quem}
              valor={r.cpf}
              mascara={mascaraCpf}
              max={14}
              placeholder="000.000.000-00"
              aoMudar={muda("cpf")}
            />
            <CampoTexto
              rotulo={"RG do " + quem}
              valor={r.rg}
              max={20}
              placeholder="Ex: MG-00.000.000..."
              aoMudar={muda("rg")}
            />
            <CampoTexto
              rotulo="Órgão emissor do RG"
              valor={r.rgOrgao}
              max={20}
              placeholder="Ex: SSP/MG..."
              aoMudar={muda("rgOrgao")}
            />
            <CamposNacionalidade alvo={r} aoMudar={p.aoMudar} />
            <CampoLista
              rotulo="Estado civil"
              valor={r.estadoCivil}
              vazio="Selecione"
              opcoes={E.ESTADOS_CIVIS}
              aoMudar={muda("estadoCivil")}
            />
            <CampoTexto
              rotulo="Profissão"
              valor={r.profissao}
              max={60}
              placeholder="Ex: Empresário..."
              aoMudar={muda("profissao")}
            />
            <CampoMascara
              rotulo={"WhatsApp do " + quem}
              tipo="tel"
              valor={r.whatsapp}
              mascara={mascaraTelefone}
              max={15}
              placeholder="(00) 00000-0000"
              aoMudar={muda("whatsapp")}
            />
            <CampoTexto rotulo={"E-mail do " + quem} valor={r.email} max={160} aoMudar={muda("email")} />
            <CampoData
              rotulo="Data de nascimento"
              dica={
                "Opcional. Serve para o sistema avisar quando o " +
                quem +
                " é menor de idade." +
                (anos == null
                  ? ""
                  : anos < 18
                    ? " Menor de idade (" + anos + " anos): precisa de alguém que assine por ele."
                    : " " + anos + " anos.")
              }
              valor={r.nascimento}
              aoMudar={aoNascer}
            />
          </>
        )}
      </section>
      {p.somenteNome ? null : (
        <>
          <section className="bloco" aria-label={"Endereço do " + quem}>
            <h2 className="secao-titulo">{"Endereço do " + quem}</h2>
            <CamposEndereco
              rotuloCep={"CEP do " + quem + " *"}
              valor={r.endereco}
              aoMudar={(endereco) => p.aoMudar({ ...r, endereco })}
            />
          </section>
          <section className="bloco" aria-label={"Representante do " + quem}>
            <h2 className="secao-titulo">{"Representante do " + quem}</h2>
            <Interruptor
              rotulo={"O " + quem + " precisa de alguém que assine por ele?"}
              ligado={rp.precisa}
              aoMudar={(sim) =>
                mudaRep({
                  precisa: sim,
                  representantes:
                    sim && !rp.representantes.length
                      ? [E.representanteVazio(E.novoId("rep"), rp.motivo)]
                      : rp.representantes,
                })
              }
            />
            {rp.precisa ? (
              <>
                <CampoLista
                  rotulo="Motivo da representação *"
                  valor={rp.motivo}
                  vazio="Selecione"
                  opcoes={E.MOTIVOS_REPRESENTACAO}
                  dica={rp.motivo ? 'No contrato: "' + E.formaDaRepresentacao(rp.motivo) + '…".' : undefined}
                  aoMudar={(motivo) =>
                    mudaRep({
                      motivo,
                      // O motivo sugere o vínculo de quem ainda não tem um (curador, inventariante).
                      representantes: rp.representantes.map((x) =>
                        !x.vinculo && E.VINCULO_SUGERIDO[motivo] ? { ...x, vinculo: E.VINCULO_SUGERIDO[motivo]! } : x,
                      ),
                    })
                  }
                />
                {rp.representantes.map((x, k) => (
                  <BlocoRepresentante
                    key={x.id}
                    r={x}
                    quem={quem}
                    aoMudar={(novo) =>
                      mudaRep({ representantes: rp.representantes.map((y, j) => (j === k ? novo : y)) })
                    }
                    aoRemover={
                      rp.representantes.length > 1
                        ? () => mudaRep({ representantes: rp.representantes.filter((_, j) => j !== k) })
                        : undefined
                    }
                  />
                ))}
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    onClick={() =>
                      mudaRep({
                        representantes: [...rp.representantes, E.representanteVazio(E.novoId("rep"), rp.motivo)],
                      })
                    }
                  >
                    Adicionar representante
                  </button>
                </div>
              </>
            ) : null}
          </section>
        </>
      )}
      {p.aoRemover ? (
        <div className="item-acoes">
          <button type="button" className="botao botao-perigo" onClick={p.aoRemover}>
            Remover
          </button>
        </div>
      ) : null}
    </div>
  );
}
