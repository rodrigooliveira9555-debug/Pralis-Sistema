import { Conplus } from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { useConplus } from "./contexto";
import { cpfsDoAparelho, formatarCnpj, lerArquivo, pessoasDoAparelho } from "./dados";

// Aba Colaboradores: os contratos ativos que a ConPlus tem no Questor (planilha "Colaboradores ativos"), guardados no
// servidor com nome e CPF cifrados. São eles que ligam o relatório da folha ("Func:" = contrato) ao cadastro. Nada entra no
// cadastro de pessoas: a coluna Cadastro só mostra se o CPF já existe lá (neste aparelho). Acesso restrito, como a ConPlus pediu.

type Previa = { nome: string; itens: Conplus.ContratoNovo[]; erros: string[] };

const SITUACAO = {
  "no-cadastro": ["Já no cadastro", "etiqueta-ok"],
  fora: ["Fora do cadastro", "etiqueta-alerta"],
  duplicado: ["CPF repetido no cadastro", "etiqueta-alerta"],
} as const;

const dobrar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");

export function AbaColaboradores() {
  const { contratos, recarregarContratos, tabelas } = useConplus();
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const cpfsCadastro = useMemo(() => cpfsDoAparelho(pessoasDoAparelho()), []);
  const nomesEmpresa = useMemo(
    () => new Map((tabelas.empresas ?? []).map((x) => [x.dados["CNPJ"] ?? "", x.descricao] as const)),
    [tabelas.empresas],
  );

  useEffect(() => {
    recarregarContratos().catch((e: unknown) =>
      setMensagem({ tom: "erro", texto: e instanceof Error ? e.message : "Não foi possível carregar os contratos." }),
    );
  }, [recarregarContratos]);

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    try {
      const { texto } = await lerArquivo(arquivo);
      setPrevia({ nome: arquivo.name, ...Conplus.contratosDoCsv(texto) });
      setMensagem(null);
    } catch (e) {
      setMensagem({ tom: "erro", texto: e instanceof Error ? e.message : "Não foi possível ler o arquivo." });
    }
  }

  async function importar() {
    if (!previa?.itens.length) return;
    setOcupado(true);
    try {
      const r = await chamarApi<Conplus.ResultadoImportacaoContratos>("/conplus/contratos/importar", {
        metodo: "POST",
        corpo: { itens: previa.itens },
      });
      setPrevia(null);
      setMensagem({ tom: "ok", texto: `${r.novos} novo(s), ${r.atualizados} atualizado(s), ${r.iguais} sem mudança.` });
      await recarregarContratos();
    } catch (e) {
      setMensagem({ tom: "erro", texto: e instanceof Error ? e.message : "Não foi possível importar." });
    } finally {
      setOcupado(false);
    }
  }

  const visiveis = useMemo(() => {
    const t = dobrar(busca.trim());
    const d = busca.replace(/\D/g, "");
    return contratos
      .filter(
        (x) =>
          !t || dobrar(x.nome).includes(t) || (d && (String(x.contrato) === d || x.cpf.replace(/\D/g, "").includes(d))),
      )
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [contratos, busca]);
  const contagem = useMemo(() => {
    const c = { "no-cadastro": 0, fora: 0, duplicado: 0 };
    contratos.forEach((x) => c[Conplus.situacaoNoCadastro(x.cpf, cpfsCadastro)]++);
    return c;
  }, [contratos, cpfsCadastro]);

  return (
    <div className="bloco">
      <p className="texto-suave">
        Uma linha por contrato. Reimportar a planilha não duplica; contrato que não veio continua como está. Dados
        reais: acesso só de quem tem a permissão da área ConPlus.
      </p>
      <div className="botoes conplus-acoes">
        <label className="botao botao-cheio">
          Importar "Colaboradores ativos" (.csv)
          <input
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="escondido"
            onChange={(e) => {
              void escolher(e.target.files?.[0]);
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

      {previa ? (
        <section aria-labelledby="conplus-col-previa" className="conplus-cartao">
          <h2 id="conplus-col-previa" className="secao-titulo">
            {previa.nome}
          </h2>
          <p className={"aviso " + (previa.itens.length ? "aviso-ok" : "aviso-erro")}>
            {previa.itens.length} contrato(s) para importar
            {previa.erros.length ? ` · ${previa.erros.length} linha(s) com problema` : ""}.
          </p>
          {previa.erros.length ? (
            <ul className="conplus-apontamentos conplus-apontamentos-erro">
              {previa.erros.slice(0, 30).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : null}
          <div className="botoes">
            <button type="button" className="botao" onClick={() => setPrevia(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao-cheio"
              disabled={ocupado || !previa.itens.length}
              onClick={() => void importar()}
            >
              Importar {previa.itens.length}
            </button>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="conplus-col-lista">
        <h2 id="conplus-col-lista" className="secao-titulo">
          Contratos na ConPlus · {contratos.length}
        </h2>
        {contratos.length ? (
          <>
            <p className="texto-suave">
              {contagem["no-cadastro"]} já no cadastro de pessoas · {contagem.fora} fora do cadastro
              {contagem.duplicado ? ` · ${contagem.duplicado} com CPF repetido no cadastro` : ""}.
            </p>
            <div className="campo">
              <label className="rotulo" htmlFor="conplus-col-busca">
                Buscar
              </label>
              <input
                id="conplus-col-busca"
                type="search"
                placeholder="Nome, contrato ou CPF"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <ul className="lista">
              {visiveis.map((x) => {
                const [texto, classe] = SITUACAO[Conplus.situacaoNoCadastro(x.cpf, cpfsCadastro)];
                return (
                  <li key={x.id} className="item">
                    <div className="item-principal">
                      <strong>{x.nome}</strong>
                      <small>
                        Contrato {x.contrato} · CPF {Conplus.mascararCpf(x.cpf)} ·{" "}
                        {nomesEmpresa.get(x.cnpj) ?? formatarCnpj(x.cnpj)}
                        {x.dataAdmissao ? ` · admissão ${x.dataAdmissao}` : ""}
                        {x.dataDemissao ? ` · demitido em ${x.dataDemissao}` : ""}
                        {x.origem === "manual" ? " · vínculo à mão" : ""}
                      </small>
                    </div>
                    <span className={"etiqueta " + classe}>{texto}</span>
                  </li>
                );
              })}
            </ul>
            {!visiveis.length ? <p className="texto-suave">Ninguém com esse nome, contrato ou CPF.</p> : null}
          </>
        ) : (
          <p className="texto-suave">
            Nenhum contrato ainda. Importe a planilha "Colaboradores ativos" que a ConPlus mandou.
          </p>
        )}
      </section>
    </div>
  );
}
