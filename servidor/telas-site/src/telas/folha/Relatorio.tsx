import { useState, type KeyboardEvent, type ReactNode } from "react";
import { site } from "../../site/globais.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { RolagemDaTabela } from "../../componentes/Campos.tsx";
import { BarraDoMes, BotaoTitulo, SecaoSolta, Vazio } from "../../componentes/PecasDoCompras.tsx";
import { andarMes, rotuloMes } from "../ponto/regras.ts";
import { colunas, doc, guardarOcultas, ocultas, pessoas } from "./dados.ts";
import * as R from "./regras.ts";
import { abrirValor, quando, type Cores, type Valor } from "./valor.tsx";

// DES - Folha de Pagamento (Relatórios): colaboradores × reflexos da folha, com Projetado · Realizado · Diferença em cada um. Só consulta.

export const LEITURA_FALHOU =
  "Não foi possível ler os dados da folha salvos neste aparelho. Nada será gravado para não sobrescrever.";
/** vez: muda a cada abertura, para ler de novo o cadastro e trazer as linhas que a busca da barra de baixo escondeu. */
export type EstadoDoRelatorio = { mes: string; vez: number };
/** Projetado do colaborador naquele reflexo e mês. Em branco até as regras da folha serem definidas (não inventar conta aqui). */
const projetado = (): number | null => null;

export function Relatorio({ loja, cores }: { loja: Loja<EstadoDoRelatorio>; cores: Cores }) {
  const { mes, vez } = useLoja(loja);
  const [fora, setFora] = useState(ocultas);
  const todas = colunas();
  const visiveis = todas.filter((c) => !fora.has(c.id));
  const m = doc.dados().meses[mes];
  const valores = m?.valores ?? {};
  const gente = pessoas()
    .filter((p) => p.ativo || valores[p.id])
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const escolherColunas = () =>
    site().CicluzComprasUI?.seletorArvore?.({
      titulo: "Colunas do relatório",
      sigla: "DES",
      cores,
      rotuloBusca: "Buscar reflexo",
      nos: () => todas.map((c) => ({ id: c.id, nome: c.nome, ativo: true, conta: "Reflexo da folha" })),
      marcados: new Set(visiveis.map((c) => c.id)),
      aoConfirmar: (escolha) => {
        const ids = todas.filter((c) => !escolha.has(c.id)).map((c) => c.id);
        guardarOcultas(ids);
        setFora(new Set(ids));
      },
    });
  const nota = m
    ? "Realizado importado da contabilidade em " +
      quando(m.importadoEm) +
      (m.arquivo ? " (" + m.arquivo + ")" : "") +
      ". O Projetado fica em branco até as regras da folha serem definidas; a Diferença aparece quando houver os dois valores."
    : "Nenhuma importação da contabilidade para " +
      rotuloMes(mes) +
      ". Importe em Lançamentos Colaboradores › DES - Folha de Pagamento Importação Contabilidade. O Projetado fica em branco até as regras da folha serem definidas.";
  return (
    <>
      <div className="folha-barra">
        <BarraDoMes texto={rotuloMes(mes)} andar={(n) => loja.mudar({ mes: andarMes(mes, n) })} />
      </div>
      <p className="profiles-note">{nota}</p>
      <SecaoSolta
        titulo={"Custo da folha — " + rotuloMes(mes)}
        total={gente.length}
        descricao={gente.length + (gente.length === 1 ? " colaborador" : " colaboradores")}
        acao={
          <BotaoTitulo
            dica="Escolher os reflexos que aparecem na tabela"
            d="M4 5h16v14H4zM9 5v14M15 5v14"
            aoClicar={escolherColunas}
          >
            Colunas
          </BotaoTitulo>
        }
      >
        <div className="matriz-uniformes folha-quadro">
          {doc.leituraFalhou() ? (
            <p className="people-alert">{LEITURA_FALHOU}</p>
          ) : !visiveis.length ? (
            <Vazio titulo="Nenhuma coluna à vista." texto='Use "Colunas" para escolher os reflexos.' />
          ) : !gente.length ? (
            <Vazio
              titulo="Nenhum colaborador ativo."
              texto="Cadastre os colaboradores em Cadastros Geral Colaboradores."
            />
          ) : (
            <RolagemDaTabela>
              <Tabela
                key={vez}
                visiveis={visiveis}
                gente={gente}
                valores={valores}
                abrir={(v) => abrirValor(v, mes, m, cores)}
              />
            </RolagemDaTabela>
          )}
        </div>
      </SecaoSolta>
    </>
  );
}

type Par = { p: number | null; r: number | null };
const ZERADO: Par = { p: null, r: null };
const juntar = (a: Par, b: Par): Par => ({ p: R.somar(a.p, b.p), r: R.somar(a.r, b.r) });

function Tabela({
  visiveis,
  gente,
  valores,
  abrir,
}: {
  visiveis: R.Coluna[];
  gente: R.PessoaDaFolha[];
  valores: R.Valores;
  abrir: (v: Valor) => void;
}) {
  const par = (g: R.PessoaDaFolha, c: R.Coluna): Par => ({ p: projetado(), r: R.valorDe(valores, g.id, c.id) });
  const doReflexo = visiveis.map((c) => gente.map((g) => par(g, c)).reduce(juntar, ZERADO));
  return (
    <table className="folha-tabela">
      <thead>
        <tr>
          <th className="folha-canto" rowSpan={2} scope="col">
            Colaborador
          </th>
          {visiveis.map((c) => (
            <th key={c.id} className="folha-grupo" colSpan={3} scope="colgroup">
              {c.nome}
            </th>
          ))}
          <th className="folha-grupo folha-total" colSpan={3} scope="colgroup">
            Total
          </th>
        </tr>
        <tr>
          {[...visiveis.map((c) => c.id), "total"].flatMap((id) =>
            ["Projetado", "Realizado", "Diferença"].map((x) => (
              <th key={id + x} className="folha-sub" scope="col">
                {x}
              </th>
            )),
          )}
        </tr>
      </thead>
      <tbody>
        {gente.map((g) => {
          const pares = visiveis.map((c) => par(g, c));
          return (
            <tr key={g.id}>
              <th className="folha-pessoa" scope="row">
                <div className="folha-pessoa-miolo">
                  <span>{g.nome}</span>
                  <small>{g.cargo || "Cargo não informado"}</small>
                </div>
              </th>
              {visiveis.map((c, i) => (
                <Celulas
                  key={c.id}
                  v={pares[i]!}
                  rotulo={"Detalhes de " + c.nome + " de " + g.nome}
                  abrir={() => abrir({ pessoa: g, coluna: c, ...pares[i]! })}
                />
              ))}
              <Celulas v={pares.reduce(juntar, ZERADO)} total />
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <th className="folha-pessoa" scope="row">
            Total do mês
          </th>
          {visiveis.map((c, i) => (
            <Celulas key={c.id} v={doReflexo[i]!} total />
          ))}
          <Celulas v={doReflexo.reduce(juntar, ZERADO)} total />
        </tr>
      </tfoot>
    </table>
  );
}

/** Projetado, Realizado e Diferença. Com abrir, cada valor abre o detalhe ao tocar (ou Enter): só consulta. */
function Celulas({ v, total, rotulo, abrir }: { v: Par; total?: boolean; rotulo?: string; abrir?: () => void }) {
  const dif = R.diferenca(v.p, v.r);
  const celula = (texto: string, extra = ""): ReactNode => (
    <td
      className={"folha-valor" + extra + (total ? " folha-total" : "") + (abrir ? " folha-clicavel" : "")}
      {...(abrir
        ? {
            tabIndex: 0,
            role: "button",
            title: "Ver detalhes do valor",
            "aria-label": rotulo,
            onClick: abrir,
            onKeyDown: (e: KeyboardEvent) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              abrir();
            },
          }
        : {})}
    >
      {texto}
    </td>
  );
  return (
    <>
      {celula(R.dinheiro(v.p))}
      {celula(R.dinheiro(v.r))}
      {celula(R.dinheiro(dif), " folha-dif" + (dif ? " diferente" : ""))}
    </>
  );
}
