import { Conplus } from "@cicluz/shared";
import { useMemo, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { useConplus } from "./contexto";
import { formatarCnpj, lerArquivo } from "./dados";

// Aba Códigos: as tabelas de códigos que a ConPlus mandou (Cargos, Escalas, Municípios, Períodos de cálculo, Eventos…).
// Escolha todas as planilhas de uma vez: cada uma é reconhecida pelo cabeçalho. Importar troca a tabela inteira das
// empresas que vieram no arquivo; as outras empresas ficam como estão. Os códigos viram lista nos campos da Admissão e dos
// Eventos e conferem o arquivo antes de baixar.

type Preparada = { nome: string; lida: Conplus.TabelaLida };

const ORDEM = (t: Conplus.TabelaCodigos | null) => (t === "empresas" ? 0 : 1);

export function AbaCodigos() {
  const { resumo, tabelas, aoImportarCodigos, carregarTabelas } = useConplus();
  const [preparadas, setPreparadas] = useState<Preparada[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [vendo, setVendo] = useState<Conplus.TabelaCodigos | "">("");

  async function escolher(arquivos: FileList | null) {
    if (!arquivos?.length) return;
    setMensagem(null);
    const lidos = await Promise.all(
      [...arquivos].map(async (f) => ({ nome: f.name, texto: (await lerArquivo(f)).texto })),
    );
    // Empresas primeiro: os eventos trazem a razão social, e o CNPJ sai da tabela Empresas (a do arquivo ou a já importada).
    const empresasNoLote = lidos
      .map((x) => ({ ...x, lida: Conplus.lerTabelaDaConplus(x.texto) }))
      .find((x) => x.lida.tabela === "empresas")?.lida.itens;
    const cnpjDaRazao = Conplus.cnpjPelaRazao(empresasNoLote ?? tabelas.empresas ?? []);
    const prontas = lidos
      .map((x) => ({ nome: x.nome, lida: Conplus.lerTabelaDaConplus(x.texto, cnpjDaRazao) }))
      .sort((a, b) => ORDEM(a.lida.tabela) - ORDEM(b.lida.tabela));
    setPreparadas(prontas);
  }

  async function importar() {
    setOcupado(true);
    let feitas = 0;
    try {
      for (const p of preparadas) {
        if (!p.lida.tabela || !p.lida.itens.length) continue;
        const r = await chamarApi<Conplus.CodigosResposta>("/conplus/codigos", {
          metodo: "POST",
          corpo: { tabela: p.lida.tabela, itens: p.lida.itens },
        });
        aoImportarCodigos(r, p.lida.tabela);
        feitas++;
      }
      setPreparadas([]);
      setMensagem({ tom: "ok", texto: `${feitas} ${feitas === 1 ? "tabela importada" : "tabelas importadas"}.` });
    } catch (e) {
      setMensagem({
        tom: "erro",
        texto: `${feitas} importada(s) antes do erro: ${e instanceof Error ? e.message : "falha no servidor"}. Confira e tente de novo.`,
      });
    } finally {
      setOcupado(false);
    }
  }

  const prontasParaImportar = preparadas.filter((p) => p.lida.tabela && p.lida.itens.length).length;
  const itensVendo = vendo ? tabelas[vendo] : undefined;
  const nomesEmpresa = useMemo(
    () => new Map((tabelas.empresas ?? []).map((x) => [x.dados["CNPJ"] ?? "", x.descricao] as const)),
    [tabelas.empresas],
  );

  return (
    <div className="bloco">
      <p className="texto-suave">
        Escolha as planilhas da ConPlus (pode ser todas de uma vez). Importe a de Empresas junto ou antes: ela liga a
        razão social dos eventos ao CNPJ.
      </p>
      <div className="botoes conplus-acoes">
        <label className="botao botao-cheio">
          Escolher planilhas (.csv)
          <input
            type="file"
            multiple
            accept=".csv,.txt,text/csv,text/plain"
            className="escondido"
            onChange={(e) => {
              void escolher(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {mensagem ? (
        <p
          className={"aviso " + (mensagem.tom === "ok" ? "aviso-ok" : "aviso-erro")}
          role={mensagem.tom === "ok" ? "status" : "alert"}
        >
          {mensagem.texto}
        </p>
      ) : null}

      {preparadas.length ? (
        <section aria-labelledby="conplus-cod-previa" className="conplus-cartao">
          <h2 id="conplus-cod-previa" className="secao-titulo">
            Antes de importar
          </h2>
          <ul className="lista">
            {preparadas.map((p) => (
              <li key={p.nome} className="item">
                <div className="item-principal">
                  <strong>{p.nome}</strong>
                  <small>
                    {p.lida.tabela
                      ? `${Conplus.TABELAS_CODIGOS[p.lida.tabela].titulo} · ${p.lida.itens.length} código(s)`
                      : "Não é uma tabela de códigos"}
                    {p.lida.erros.length ? ` · ${p.lida.erros.length} linha(s) com problema` : ""}
                  </small>
                  {p.lida.erros.length ? (
                    <ul className="conplus-apontamentos conplus-apontamentos-erro">
                      {p.lida.erros.slice(0, 5).map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <div className="botoes">
            <button type="button" className="botao" onClick={() => setPreparadas([])}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao-cheio"
              disabled={ocupado || !prontasParaImportar}
              onClick={() => void importar()}
            >
              Importar {prontasParaImportar} {prontasParaImportar === 1 ? "tabela" : "tabelas"}
            </button>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="conplus-cod-lista">
        <h2 id="conplus-cod-lista" className="secao-titulo">
          Tabelas no servidor · {new Set(resumo.map((r) => r.tabela)).size} de {Conplus.NOMES_TABELAS.length}
        </h2>
        <ul className="lista">
          {Conplus.NOMES_TABELAS.map((t) => {
            const linhas = resumo.filter((r) => r.tabela === t);
            const total = linhas.reduce((s, r) => s + r.total, 0);
            const ultima = linhas
              .map((r) => r.importadoEm)
              .sort()
              .at(-1);
            return (
              <li key={t} className={"item" + (total ? "" : " item-inativo")}>
                <div className="item-principal">
                  <strong>{Conplus.TABELAS_CODIGOS[t].titulo}</strong>
                  <small>
                    {total
                      ? `${total} código(s)${linhas.length > 1 || linhas[0]?.cnpj ? ` · ${linhas.length} empresa(s)` : ""} · importada em ${new Date(ultima ?? "").toLocaleString("pt-BR")}`
                      : "Ainda não importada"}
                  </small>
                </div>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    disabled={!total}
                    onClick={() => {
                      setVendo(t);
                      void carregarTabelas([t]);
                    }}
                  >
                    Ver
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {vendo ? (
        <section aria-labelledby="conplus-cod-vendo">
          <h2 id="conplus-cod-vendo" className="secao-titulo">
            {Conplus.TABELAS_CODIGOS[vendo].titulo} · {itensVendo?.length ?? "…"}
          </h2>
          {itensVendo ? (
            <div className="conplus-tabela-rolagem">
              <table className="conplus-tabela">
                <thead>
                  <tr>
                    <th scope="col">Código</th>
                    <th scope="col">Descrição</th>
                    {Conplus.TABELAS_CODIGOS[vendo].porEmpresa ? <th scope="col">Empresa</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {itensVendo.slice(0, 500).map((x) => (
                    <tr key={x.cnpj + x.codigo}>
                      <td>{x.codigo}</td>
                      <td>{x.descricao}</td>
                      {Conplus.TABELAS_CODIGOS[vendo].porEmpresa ? (
                        <td>{nomesEmpresa.get(x.cnpj) ?? formatarCnpj(x.cnpj)}</td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
              {itensVendo.length > 500 ? <p className="texto-suave">Mostrando 500 de {itensVendo.length}.</p> : null}
            </div>
          ) : (
            <p className="texto-suave" role="status">
              Carregando…
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
