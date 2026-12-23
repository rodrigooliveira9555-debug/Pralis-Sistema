import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoData, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { Aviso, Erro } from "../../componentes/Mensagens.tsx";
import { novoId } from "../../site/documento.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { site, type Pessoa } from "../../site/globais.ts";
import { guardarVersao, leituraFalhou, modelosAtivos, versoesDe } from "./dados.ts";
import { Experiencia, type CamposDaExperiencia } from "./Experiencia.tsx";
import { Ficha } from "./Ficha.tsx";
import { SEM_MODELO } from "./Modelos.tsx";
import { duracaoDe, faltando, situacaoDoContrato, type Duracao, type Linha } from "./regras.ts";
import { elegiveis, reunir } from "./site.ts";

/** "Preparar contrato": a pessoa, a data, o modelo, a experiência e os dados reunidos; daqui sai a prévia e a versão. */
export function Preparar({ pedido, mudou }: { pedido: { vez: number; pessoaId: string }; mudou: () => void }) {
  const [pessoaId, setPessoaId] = useState("");
  const inicio = useCampoData(undefined);
  const [dataInicio, setDataInicio] = useState("");
  /** null: ainda não escolheu (vale o primeiro modelo ativo); "": deixou em branco. */
  const [modeloId, setModeloId] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState({ erro: "", aviso: "" });
  const [janela, setJanela] = useState<"" | "previa" | "gerar">("");
  const primeira = useRef<HTMLInputElement>(null);
  const prorrogacao = useRef<HTMLInputElement>(null);
  const [duracao, setDuracao] = useState<Duracao>("");
  const [dias, setDias] = useState({ primeira: "", prorrogacao: "" });
  const [avisoExp, setAvisoExp] = useState("");
  const campos: CamposDaExperiencia = {
    duracao,
    setDuracao,
    dias,
    setDias,
    primeira,
    prorrogacao,
    mensagem: avisoExp,
    setMensagem: setAvisoExp,
  };
  const porData = (iso: string) => {
    inicio.ref.current!.value = dataBR(iso);
    setDataInicio(iso);
  };
  const escolher = (pedida: string) => {
    // Quem não pode ter contrato não entra, nem pedido por outra tela.
    const quem = elegiveis().find((p) => p.id === pedida);
    const id = quem?.id ?? "";
    const e = quem?.experience;
    const d = { primeira: e?.stage1Days ? String(e.stage1Days) : "", prorrogacao: e ? String(e.stage2Days) : "" };
    setPessoaId(id);
    setDuracao(duracaoDe(e));
    setDias(d);
    primeira.current!.value = d.primeira;
    prorrogacao.current!.value = d.prorrogacao;
    if (e?.start) porData(e.start);
    setAvisoExp("");
    setMensagem((m) => ({ ...m, erro: "" }));
  };
  // A cada abertura da tela: a data em branco vira hoje e, se veio de outra tela, já entra na pessoa pedida.
  useLayoutEffect(() => {
    if (!inicio.iso()) porData(hoje());
    if (pedido.pessoaId) escolher(pedido.pessoaId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só a cada abertura da tela, não a cada desenho
  }, [pedido.vez]);

  const pessoas = elegiveis();
  // Só entre as elegíveis: quem foi inativado depois de escolhido sai da tela.
  const pessoa = pessoas.find((p) => p.id === pessoaId);
  const ativos = modelosAtivos();
  const modelo = modeloId === "" ? undefined : (ativos.find((m) => m.id === modeloId) ?? ativos[0]);
  const linhas = pessoa ? reunir(pessoa, dataInicio) : null;
  const falta = linhas ? faltando(linhas) : [];
  const situacao = situacaoDoContrato(linhas, ativos.length > 0);
  const pronto = !!linhas && !falta.length && !!modelo && !leituraFalhou();

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (pronto) return setJanela("gerar");
    setMensagem({
      erro: !modelo ? SEM_MODELO : "Ainda há dados faltando: " + falta.join(", ") + ".",
      aviso: "",
    });
  };
  const gerar = (p: Pessoa, dadosDele: Linha[]) => {
    const numero = versoesDe(p.id).length + 1,
      at = new Date().toISOString(),
      id = novoId();
    const docRecordId = site().CicluzDocuments?.linkGenerated(p.id, {
      versionId: id,
      label: "Contrato — versão " + numero,
      at,
      model: modelo!.name,
    });
    if (!docRecordId) return "Não foi possível vincular em Documentos Colaboradores.";
    const salvou = guardarVersao({
      id,
      personId: p.id,
      number: numero,
      modelId: modelo!.id,
      modelName: modelo!.name,
      start: dataInicio,
      at,
      snapshot: dadosDele.map(([nome, valor, origem]) => [nome, valor, origem]),
      docRecordId,
    });
    return salvou ? null : "Não foi possível salvar neste navegador.";
  };
  return (
    <form className="form-fields uniforms-form" noValidate onSubmit={enviar}>
      <h3 className="uniforms-wide uniforms-heading">Preparar contrato</h3>
      <label>
        Colaborador *
        <select aria-label="Colaborador" value={pessoa?.id ?? ""} onChange={(e) => escolher(e.currentTarget.value)}>
          <option value="">Selecione o colaborador</option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name + (p.status === "CANDIDATO" ? " (candidato)" : "")}
            </option>
          ))}
        </select>
      </label>
      <CampoData
        nome="Data de início do contrato *"
        campo={inicio}
        aoDigitar={() => {
          setDataInicio(inicio.iso());
          setMensagem((m) => ({ ...m, erro: "" }));
        }}
      />
      <label>
        Modelo oficial
        <select
          aria-label="Modelo oficial"
          value={modelo?.id ?? ""}
          onChange={(e) => setModeloId(e.currentTarget.value)}
        >
          <option value="">{ativos.length ? "Selecione o modelo oficial" : "Nenhum modelo oficial"}</option>
          {ativos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <Experiencia pessoa={pessoa} inicio={dataInicio} campos={campos} mudou={mudou} />
      <p className="uniforms-wide">
        <span className={"pill " + situacao.cor}>{situacao.texto}</span>
      </p>
      <div className="uniforms-wide">
        {linhas ? <Reunidos linhas={linhas} /> : null}
        {falta.length ? (
          <p className="people-alert">
            {"Faltando para gerar: " + falta.join(", ") + ". Complete nos cadastros de origem."}
          </p>
        ) : null}
        {ativos.length ? null : (
          <p className="profiles-note">{SEM_MODELO + " Sem o modelo, só a prévia demonstrativa está disponível."}</p>
        )}
      </div>
      <Erro texto={mensagem.erro} />
      <Aviso texto={mensagem.aviso} />
      <div className="uniforms-wide actions">
        <Botao secundario desligado={!pessoa} onClick={() => setJanela("previa")}>
          Gerar prévia demonstrativa
        </Botao>
        <button className="btn" type="submit" disabled={!pronto}>
          Gerar contrato
        </button>
      </div>
      {pessoa && linhas && janela === "previa" ? (
        <Ficha
          titulo={"Ficha demonstrativa — " + pessoa.name}
          linhas={linhas.map(([nome, valor, origem]) => [nome, valor, origem])}
          rodape={
            "FICHA DEMONSTRATIVA: NÃO É CONTRATO DE TRABALHO. Serve para conferir os dados reunidos dos cadastros. " +
            (ativos.length ? "" : SEM_MODELO)
          }
          aoFechar={() => setJanela("")}
        />
      ) : null}
      {pessoa && linhas && modelo && janela === "gerar" ? (
        <Janela
          titulo="Gerar contrato?"
          rotuloSalvar="Gerar contrato"
          salvar={() => gerar(pessoa, linhas)}
          aoFechar={() => setJanela("")}
          depois={() => {
            setMensagem({
              erro: "",
              aviso:
                "Versão gerada e enviada a Documentos Colaboradores → Contrato de Trabalho (aguardando assinatura).",
            });
            mudou();
          }}
        >
          <p className="uniforms-confirm-text">
            {`Será registrada a versão do contrato de ${pessoa.name} com o modelo "${modelo.name}" e os dados conferidos. A versão vai para Documentos Colaboradores → Contrato de Trabalho como aguardando assinatura. Alterações futuras de cargo, horário ou escala não mudam esta versão.`}
          </p>
        </Janela>
      ) : null}
    </form>
  );
}

const Reunidos = ({ linhas }: { linhas: Linha[] }) => (
  <div className="uniforms-table-wrap">
    <Tabela cabecalho={["Informação", "Valor", "Origem"]} classe="uniforms-table contracts-data">
      {linhas.map(([nome, valor, origem, obrigatoria]) => (
        <tr key={nome} className={obrigatoria && !valor ? "is-attention" : undefined}>
          <td>{nome + (obrigatoria ? " *" : "")}</td>
          <td>{valor || (obrigatoria ? "Faltando" : "Não informado")}</td>
          <td>{origem}</td>
        </tr>
      ))}
    </Tabela>
  </div>
);
