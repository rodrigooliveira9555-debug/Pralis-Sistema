import { useRef } from "react";
import { site } from "../../site/globais.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import {
  BotaoTitulo,
  CampoEscolha,
  LinhaComAcoes,
  OPCOES_DE_MES,
  SecaoSolta,
  Vazio,
} from "../../componentes/PecasDoCompras.tsx";
import { rotuloMes } from "../ponto/regras.ts";
import { colunas, doc, pessoas } from "./dados.ts";
import { LEITURA_FALHOU } from "./Relatorio.tsx";
import * as R from "./regras.ts";
import { quando, Termos, type Cores } from "./valor.tsx";

// DES - Folha de Pagamento Importação Contabilidade (Lançamentos Colaboradores): lê a planilha (CSV) que a contabilidade entrega e grava o
// REALIZADO do mês escolhido, neste aparelho. Mês e arquivo → qual coluna é o quê → conferência → Importar.

type Lido = R.Csv & { nome: string; mapa: R.Mapa };
/** vez: muda a cada abertura e a cada gravação, para ler de novo o cadastro e os meses importados. */
export type EstadoDaImportacao = { mes: string; lido: Lido | null; vez: number };

const avisar = (texto: string) => site().CicluzComprasUI?.avisar?.(texto);

export function Importacao({
  loja,
  cores,
  verMes,
}: {
  loja: Loja<EstadoDaImportacao>;
  cores: Cores;
  verMes: (mes: string) => void;
}) {
  const { mes, lido } = useLoja(loja);
  const cols = colunas();
  return (
    <>
      <p className="profiles-note">
        Importe a planilha que a contabilidade entrega com o que foi pago na folha do mês. O arquivo é lido só neste
        aparelho e os valores ficam gravados aqui (não vão para o servidor). Importar de novo o mesmo mês substitui o
        que estava.
      </p>
      {doc.leituraFalhou() ? <p className="people-alert">{LEITURA_FALHOU}</p> : null}
      <MesEArquivo loja={loja} cols={cols} />
      {lido ? (
        <>
          <Correspondencia lido={lido} cols={cols} mudar={(mapa) => loja.mudar({ lido: { ...lido, mapa } })} />
          <Conferir lido={lido} cols={cols} mes={mes} loja={loja} cores={cores} />
        </>
      ) : null}
      <MesesImportados loja={loja} cores={cores} verMes={verMes} />
    </>
  );
}

function MesEArquivo({ loja, cols }: { loja: Loja<EstadoDaImportacao>; cols: R.Coluna[] }) {
  const { mes, lido } = useLoja(loja);
  const arquivo = useRef<HTMLInputElement>(null);
  const ano = new Date().getFullYear();
  const escolheu = async (entrada: HTMLInputElement) => {
    const f = entrada.files?.[0];
    if (!f) return;
    let texto: string;
    try {
      texto = R.textoDoArquivo(await f.arrayBuffer());
    } catch {
      return avisar("Não foi possível ler o arquivo.");
    } finally {
      // Sem limpar, escolher de novo o mesmo arquivo (corrigido) não avisa a troca.
      entrada.value = "";
    }
    const csv = R.lerCsv(texto);
    if (csv.titulos.length && csv.linhas.length)
      return loja.mudar({ lido: { nome: f.name, ...csv, mapa: R.sugerir(csv.titulos, cols) } });
    loja.mudar({ lido: null });
    avisar("Não achei linhas nesse arquivo. Confira se é uma planilha em CSV com títulos na primeira linha.");
  };
  return (
    <fieldset className="compras-fieldset">
      <legend>1. Mês e arquivo</legend>
      <CampoEscolha
        rotulo="Mês *"
        valor={mes.slice(5)}
        opcoes={OPCOES_DE_MES}
        aoMudar={(v) => loja.mudar({ mes: mes.slice(0, 5) + v })}
      />
      <CampoEscolha
        rotulo="Ano *"
        valor={mes.slice(0, 4)}
        opcoes={Array.from({ length: 7 }, (_, i) => String(ano + 1 - i)).map((a) => [a, a])}
        aoMudar={(v) => loja.mudar({ mes: v + mes.slice(4) })}
      />
      <BotaoTitulo
        dica="Escolher a planilha (CSV) da contabilidade"
        d="M12 16V4M7 9l5-5 5 5M4 20h16"
        aoClicar={() => arquivo.current!.click()}
      >
        Escolher arquivo
      </BotaoTitulo>
      <input
        ref={arquivo}
        type="file"
        accept=".csv,text/csv,text/plain"
        hidden
        aria-label="Arquivo da contabilidade (CSV)"
        onChange={(e) => void escolheu(e.currentTarget)}
      />
      <small className="profiles-note compras-largo">
        {lido
          ? "Arquivo: " + lido.nome + " — " + lido.linhas.length + " linha(s)."
          : "Planilha em CSV, com os títulos na primeira linha: uma linha por colaborador e uma coluna para cada reflexo."}
      </small>
    </fieldset>
  );
}

function Correspondencia({ lido, cols, mudar }: { lido: Lido; cols: R.Coluna[]; mudar: (mapa: R.Mapa) => void }) {
  const opcoes = lido.titulos.map((t, i): [string, string] => [String(i), t || "Coluna " + (i + 1)]);
  const campo = (id: string, rotulo: string, dica?: string) => (
    <CampoEscolha
      key={id}
      rotulo={rotulo}
      valor={lido.mapa[id] == null ? "" : String(lido.mapa[id])}
      opcoes={opcoes}
      vazio="Não tem no arquivo"
      {...(dica ? { dica } : {})}
      aoMudar={(v) => mudar({ ...lido.mapa, [id]: v === "" ? null : Number(v) })}
    />
  );
  return (
    <fieldset className="compras-fieldset">
      <legend>2. Qual coluna do arquivo é o quê</legend>
      {campo(
        "cpf",
        "CPF do colaborador",
        "É por ele que a linha é ligada ao cadastro. Sem CPF, vale o nome escrito igual.",
      )}
      {campo("nome", "Nome do colaborador")}
      {cols.map((c) => campo(c.id, c.nome))}
    </fieldset>
  );
}

function Conferir({
  lido,
  cols,
  mes,
  loja,
  cores,
}: {
  lido: Lido;
  cols: R.Coluna[];
  mes: string;
  loja: Loja<EstadoDaImportacao>;
  cores: Cores;
}) {
  const r = R.conferir(lido.linhas, lido.mapa, cols, pessoas());
  const gravar = () => {
    const novo: R.MesImportado = { importadoEm: new Date().toISOString(), arquivo: lido.nome, valores: r.valores };
    if (!doc.gravar((d) => ({ ...d, meses: { ...d.meses, [mes]: novo } })))
      return "Não foi possível gravar neste aparelho.";
    avisar("Realizado de " + rotuloMes(mes) + " importado: " + r.achados + " colaborador(es).");
    loja.mudar({ lido: null, vez: loja.ler().vez + 1 });
    return undefined;
  };
  const importar = () => {
    // Lê de novo: outra aba pode ter importado o mesmo mês.
    if (doc.ler().meses[mes])
      return site().CicluzComprasUI?.confirmar?.(
        "Substituir importação",
        rotuloMes(mes) + " já tem valores importados. Importar de novo substitui o que estava.",
        "Substituir",
        gravar,
        cores,
      );
    const erro = gravar();
    if (erro) avisar(erro);
  };
  return (
    <fieldset className="compras-fieldset">
      <legend>3. Conferência</legend>
      <Termos
        linhas={[
          ["Mês", rotuloMes(mes)],
          ["Linhas do arquivo", String(lido.linhas.length)],
          ["Colaboradores encontrados no cadastro", String(r.achados)],
          ["Linhas sem colaborador no cadastro", String(r.semPessoa.length)],
          ["Valores que não são número", String(r.invalidos)],
          ["Total realizado a importar", R.dinheiro(r.total)],
        ]}
      />
      {r.semPessoa.length ? (
        <p className="people-alert compras-largo">
          {r.semPessoa.length +
            " linha(s) não serão importadas porque o colaborador não foi encontrado no cadastro (CPF ou nome diferentes). Linhas: " +
            r.semPessoa.slice(0, 12).join(", ") +
            (r.semPessoa.length > 12 ? "…" : "") +
            "."}
        </p>
      ) : null}
      {!r.temIdentificacao ? (
        <p className="people-alert compras-largo">Indique a coluna do CPF ou a do nome do colaborador.</p>
      ) : !r.temValor ? (
        <p className="people-alert compras-largo">Indique ao menos uma coluna de valor.</p>
      ) : null}
      <div className="actions compras-largo">
        <button className="btn ghost" type="button" onClick={() => loja.mudar({ lido: null })}>
          Cancelar
        </button>
        <button
          className="btn"
          type="button"
          disabled={!(r.temIdentificacao && r.temValor && r.achados > 0) || doc.leituraFalhou()}
          onClick={importar}
        >
          Importar
        </button>
      </div>
    </fieldset>
  );
}

function MesesImportados({
  loja,
  cores,
  verMes,
}: {
  loja: Loja<EstadoDaImportacao>;
  cores: Cores;
  verMes: (mes: string) => void;
}) {
  useLoja(loja);
  const meses = doc.dados().meses;
  const lista = Object.keys(meses).sort().reverse();
  const excluir = (ym: string) =>
    site().CicluzComprasUI?.confirmar?.(
      "Excluir importação",
      "O realizado de " + rotuloMes(ym) + " será apagado deste aparelho. O arquivo da contabilidade não é alterado.",
      "Excluir",
      () => {
        const semEle = (d: R.DocumentoDaFolha) => ({
          ...d,
          meses: Object.fromEntries(Object.entries(d.meses).filter(([k]) => k !== ym)),
        });
        if (!doc.gravar(semEle)) return "Não foi possível excluir. Tente de novo.";
        avisar("Importação de " + rotuloMes(ym) + " excluída.");
        loja.mudar({ vez: loja.ler().vez + 1 });
        return undefined;
      },
      cores,
    );
  return (
    <SecaoSolta
      titulo="Meses importados"
      total={lista.length}
      descricao={lista.length + (lista.length === 1 ? " mês importado" : " meses importados")}
    >
      <div className="compras-lista">
        {lista.length ? null : (
          <Vazio
            titulo="Nenhum mês importado."
            texto="Escolha o mês e o arquivo da contabilidade para importar o realizado."
          />
        )}
        {lista.map((ym) => {
          const m = meses[ym]!;
          const { pessoas: n, total } = R.resumoDoMes(m);
          return (
            <LinhaComAcoes
              key={ym}
              d="M4 5h16v15H4zM8 3v4M16 3v4M4 10h16"
              titulo={rotuloMes(ym)}
              detalhe={
                n +
                (n === 1 ? " colaborador" : " colaboradores") +
                " · total " +
                R.dinheiro(total) +
                " · importado em " +
                quando(m.importadoEm)
              }
              estado="Importado"
              aoEditar={() => verMes(ym)}
              aoExcluir={() => excluir(ym)}
            />
          );
        })}
      </div>
    </SecaoSolta>
  );
}
