import { Botao, BotaoIcone, Svg } from "../../componentes/Basicos.tsx";
import { dataBR } from "../../site/formato.ts";
import { site, type Pessoa } from "../../site/globais.ts";
import { ICONE } from "../../site/icones.ts";
import { Termos } from "../colaboradores/Pecas.tsx";
import { Assinatura } from "./Assinatura.tsx";
import type { Categoria } from "./categorias.ts";
import { cpfDe, type Controle } from "./controle.ts";
import { daCategoria } from "./dados.ts";
import {
  janelaConferir,
  janelaDesfazer,
  janelaEditar,
  janelaNaoAplicavel,
  janelaNovoRegistro,
  janelaRemover,
} from "./Janelas.tsx";
import {
  ESTADO,
  estadoDaCategoria,
  estadoDoRegistro,
  tamanho,
  temArquivo,
  type Estado,
  type Registro,
} from "./regras.ts";
import { verArquivos } from "./Visor.tsx";

export const Marca = ({ estado }: { estado: Estado }) => (
  <span className={"docs-icon is-" + estado} aria-hidden="true">
    <Svg d={ICONE[ESTADO[estado].icone]} />
  </span>
);
const SeloDoEstado = ({ estado }: { estado: Estado }) => (
  <span className={"pill " + ESTADO[estado].cor + (estado === "na" ? " docs-pill-na" : "")}>
    {ESTADO[estado].texto}
  </span>
);
const dia = (iso: string) => dataBR(iso.slice(0, 10));

/** Um documento de uma pessoa: os registros, os anexos anteriores e tudo o que se faz com eles. Fora dos ativos, só consulta. */
export function PainelDaPessoa({ ctl, p, cat }: { ctl: Controle; p: Pessoa; cat: Categoria }) {
  const consulta = p.status !== "ATIVO";
  return (
    <div className="docs-person-panel">
      <div className="people-banner-tools">
        <Botao secundario onClick={() => ctl.loja.mudar({ pessoaId: "" })}>
          Fechar
        </Botao>
        <Botao secundario onClick={() => site().showCollaborators?.({ personId: p.id })}>
          Ver ficha do colaborador
        </Botao>
      </div>
      {consulta ? (
        <p className="people-alert">
          {`Colaborador ${p.status === "INATIVO" ? "inativo" : "não ativo"}: documento preservado somente para consulta.`}
        </p>
      ) : null}
      <Detalhe ctl={ctl} p={p} cat={cat} consulta={consulta} />
    </div>
  );
}

type Props = { ctl: Controle; p: Pessoa; cat: Categoria; consulta: boolean };
function Detalhe({ ctl, p, cat, consulta }: Props) {
  const k = daCategoria(p.id, cat.id);
  const alvo = { p, cat, avisar: (aviso: string) => ctl.loja.mudar({ aviso }) };
  const podeNaoAplicar = !consulta && !k.records.some(temArquivo);
  return (
    <section className="docs-detail profiles-section">
      <h3>{p.name + " — " + cat.name}</h3>
      <Termos
        linhas={[
          ["Colaborador", p.name],
          ["CPF", cpfDe(p) || "Não informado"],
          ["Função", p.jobName || "Não informada"],
        ]}
      />
      <SeloDoEstado estado={estadoDaCategoria(k)} />
      {cat.note ? <p className="profiles-note">{cat.note}</p> : null}
      {cat.sensitive ? (
        <p className="people-alert">
          Documento com dados de saúde. Abra somente na área do DP. Esta versão não tem controle de acesso por perfil:
          qualquer pessoa com acesso a este navegador e à plataforma consegue abri-lo.
        </p>
      ) : null}
      {k.na ? (
        <>
          <p className="profiles-note">
            {`Marcado como não aplicável em ${dia(k.na.at)}${k.na.by ? " por " + k.na.by : ""}. Justificativa: ${k.na.reason}`}
          </p>
          {consulta ? null : (
            <Botao secundario onClick={() => janelaDesfazer(alvo)}>
              Desfazer Não aplicável
            </Botao>
          )}
        </>
      ) : (
        <>
          {(k.records.length ? k.records : [null]).map((r) => (
            <CartaoDoRegistro key={r?.id ?? "novo"} ctl={ctl} p={p} cat={cat} consulta={consulta} r={r} />
          ))}
          {(cat.multi && !consulta) || podeNaoAplicar ? (
            <div className="people-banner-tools">
              {cat.multi && !consulta ? (
                <Botao onClick={() => janelaNovoRegistro(alvo)}>Adicionar novo registro</Botao>
              ) : null}
              {podeNaoAplicar ? (
                <Botao secundario onClick={() => janelaNaoAplicavel(alvo)}>
                  Marcar como Não aplicável
                </Botao>
              ) : null}
            </div>
          ) : null}
          <Anteriores cat={cat} registros={k.records} />
        </>
      )}
    </section>
  );
}

function CartaoDoRegistro({ ctl, p, cat, consulta, r }: Props & { r: Registro | null }) {
  const estado = r ? estadoDoRegistro(r) : "pending";
  const arquivos = r?.files ?? [];
  const tem = arquivos.length > 0;
  const alvo = { p, cat, avisar: (aviso: string) => ctl.loja.mudar({ aviso }) };
  const acao = (rotulo: string, pode: boolean, fazer: () => void, principal = false) => (
    <Botao
      secundario={!principal}
      desligado={consulta || !pode}
      dica={consulta ? "Somente consulta" : pode ? undefined : "Indisponível nesta situação"}
      onClick={fazer}
    >
      {rotulo}
    </Botao>
  );
  const g = r?.generated;
  return (
    <div className="docs-record">
      <div className="docs-record-head">
        <Marca estado={estado} />
        <b>{r?.label || (cat.multi ? "Registro" : "Documento assinado")}</b>
        <SeloDoEstado estado={estado} />
      </div>
      {g ? (
        <>
          <p className="profiles-note docs-generated">
            {`Gerado pela plataforma em ${dia(g.at)}${g.model ? " (modelo " + g.model + ")" : ""}. Gerado não significa assinado: anexe o contrato assinado e confira.`}
          </p>
          <Botao secundario onClick={() => site().CicluzContracts?.showVersion(g.versionId)}>
            Ver dados da versão
          </Botao>
        </>
      ) : null}
      {tem ? (
        <div className="occurrences-files">
          {arquivos.map((f) => (
            <div key={f.id} className="occurrences-file">
              <div className="occurrences-preview">
                <span className="occurrences-pdf">
                  <Svg d={ICONE.documento} />
                  <b>{f.type === "application/pdf" ? "PDF" : "IMG"}</b>
                </span>
              </div>
              <div className="occurrences-file-info">
                <b>{cat.sensitive ? "Arquivo de saúde (conteúdo oculto na lista)" : f.name}</b>
                <small>{(f.type === "application/pdf" ? "PDF" : "Imagem") + " · " + tamanho(f.size)}</small>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="profiles-note">
          Nenhum arquivo anexado. Tire uma foto ou selecione a imagem/PDF do documento assinado.
        </p>
      )}
      <Termos
        linhas={[
          ["Data do recebimento", r?.receivedAt ? dataBR(r.receivedAt) : "—"],
          ["Origem do recebimento", r?.origin || "—"],
          [
            "Data da conferência",
            r?.checkedAt ? dia(r.checkedAt) + (r.checkedBy ? " · " + r.checkedBy : "") : "Não conferido",
          ],
          ["Observações", r?.notes || ""],
        ]}
      />
      <div className="people-banner-tools docs-actions">
        {acao("Tirar Foto", !tem, () => ctl.escolherArquivo(p, cat, r, "new", true))}
        {acao("Selecionar Arquivo", !tem, () => ctl.escolherArquivo(p, cat, r, "new", false))}
        <Botao
          secundario
          desligado={!tem}
          dica={tem ? undefined : "Sem arquivo anexado"}
          onClick={() => verArquivos(cat.name + " — " + p.name, arquivos, !!cat.sensitive)}
        >
          Visualizar Documento
        </Botao>
        {acao("Marcar como Conferido", estado === "review", () => janelaConferir(alvo, r!), true)}
        {acao("Substituir Documento", tem, () => ctl.escolherArquivo(p, cat, r, "replace", false))}
        {acao("Remover Anexo", tem, () => janelaRemover(alvo, r!))}
        {acao("Editar dados", !!r, () => janelaEditar(alvo, r!))}
      </div>
      {r ? <Assinatura p={p} cat={cat} r={r} consulta={consulta} /> : null}
    </div>
  );
}

function Anteriores({ cat, registros }: { cat: Categoria; registros: Registro[] }) {
  const lista = registros
    .flatMap((r) => (r.versions ?? []).map((v) => ({ r, v })))
    .sort((a, b) => String(b.v.endedAt).localeCompare(String(a.v.endedAt)));
  if (!lista.length) return null;
  return (
    <>
      <h4 className="people-subtitle">Histórico de anexos anteriores</h4>
      <div className="occurrences-files">
        {lista.map(({ r, v }, i) => (
          <div key={r.id + v.endedAt + i} className="occurrences-file docs-version">
            <Marca estado="na" />
            <div className="occurrences-file-info">
              <b>{(r.label ? r.label + " · " : "") + v.files.length + " arquivo(s)"}</b>
              <small>
                {(v.reason === "removido" ? "Removido" : "Substituído") +
                  " em " +
                  dia(v.endedAt) +
                  (v.checkedAt ? " · havia sido conferido em " + dia(v.checkedAt) : " · não conferido")}
              </small>
            </div>
            <div className="occurrences-file-tools">
              <BotaoIcone
                rotulo="Visualizar anexo anterior"
                icone="ver"
                onClick={() => verArquivos("Anexo anterior — " + cat.name, v.files, !!cat.sensitive)}
              />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
