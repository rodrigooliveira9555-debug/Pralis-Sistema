import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { pessoas, type Controle } from "./controle.ts";
import { pessoaisDe } from "./dados.ts";
import { janelaConferirPessoal } from "./Janelas.tsx";
import { pessoalSensivel, titularDe, type Pessoal } from "./regras.ts";
import { verArquivos } from "./Visor.tsx";

// Documentos pessoais e cadastrais: o que a própria pessoa anexou no Cadastro Completo. Fora da conta dos documentos da empresa.

type Recebido = { p: Pessoa; r: Pessoal };
export const pessoaisRecebidos = (pessoaId?: string): Recebido[] =>
  pessoas()
    .filter((p) => !pessoaId || p.id === pessoaId)
    .flatMap((p) => pessoaisDe(p.id).map((r) => ({ p, r })))
    .sort((a, b) => a.p.name.localeCompare(b.p.name, "pt-BR") || b.r.at.localeCompare(a.r.at));

export function TabelaDePessoais({ linhas, comPessoa }: { linhas: Recebido[]; comPessoa: boolean }) {
  return (
    <div className="uniforms-table-wrap">
      {linhas.length ? (
        <Tabela
          cabecalho={[
            ...(comPessoa ? ["Colaborador"] : []),
            "Documento",
            "Titular",
            ["Origem", "docs-col-origin"],
            "Data",
            "Status",
            "",
          ]}
          classe="uniforms-table docs-personal-table"
        >
          {linhas.map(({ p, r }) => (
            <tr key={r.id}>
              {comPessoa ? <td>{p.name}</td> : null}
              <td>{r.docType}</td>
              <td>{titularDe(r)}</td>
              <td className="docs-col-origin">{r.origin}</td>
              <td>{dataBR(r.at.slice(0, 10))}</td>
              <td>
                <span className={"pill " + (r.checkedAt ? "p-green" : "p-yellow")}>
                  {r.checkedAt ? "Conferido" : "Recebido · a conferir"}
                </span>
              </td>
              <td className="uniforms-row-actions">
                <BotaoIcone
                  rotulo={`Visualizar ${r.docType} de ${p.name}`}
                  icone="ver"
                  onClick={() => verArquivos(r.docType + " — " + p.name, [r.file], pessoalSensivel(r.docType))}
                />
                {r.checkedAt ? null : (
                  <BotaoIcone
                    rotulo={`Marcar como conferido: ${r.docType} de ${p.name}`}
                    icone="ok"
                    destaque
                    onClick={() => janelaConferirPessoal(p, r)}
                  />
                )}
              </td>
            </tr>
          ))}
        </Tabela>
      ) : (
        <p className="profiles-note">Nenhum documento pessoal recebido pelo Cadastro Completo.</p>
      )}
    </div>
  );
}

/** Filtro por colaborador das duas listas (pessoais e comprovantes): só quem tem linha. */
export const FiltroDePessoa = (p: { opcoes: [id: string, nome: string][]; valor: string; ctl: Controle }) => (
  <label className="docs-switch">
    Colaborador
    <select
      aria-label="Filtrar colaborador"
      value={p.opcoes.some(([id]) => id === p.valor) ? p.valor : ""}
      onChange={(e) => p.ctl.loja.mudar({ pessoaId: e.currentTarget.value })}
    >
      <option value="">Todos os colaboradores</option>
      {p.opcoes.map(([id, nome]) => (
        <option key={id} value={id}>
          {nome}
        </option>
      ))}
    </select>
  </label>
);

export function Pessoais({ ctl, pessoaId }: { ctl: Controle; pessoaId: string }) {
  const todos = pessoaisRecebidos();
  const opcoes = [...new Map(todos.map(({ p }) => [p.id, p])).values()].map((p): [string, string] => [
    p.id,
    p.name + (p.status === "CANDIDATO" ? " (candidato)" : ""),
  ]);
  const linhas = todos.filter((x) => !pessoaId || x.p.id === pessoaId);
  const porConferir = linhas.filter((x) => !x.r.checkedAt).length;
  return (
    <>
      <div className="form-note">
        Arquivos enviados pelo próprio colaborador no Cadastro Completo (inclusive dos dependentes). Ficam separados dos
        documentos internos da empresa e não contam como termo assinado. Ficam guardados somente neste navegador: limpar
        os dados do navegador ou trocar de aparelho apaga os arquivos.
      </div>
      <FiltroDePessoa opcoes={opcoes} valor={pessoaId} ctl={ctl} />
      <p className="profiles-note">
        {linhas.length
          ? `${linhas.length} documento(s) · ${porConferir} a conferir.`
          : "Nenhum documento pessoal recebido."}
      </p>
      <TabelaDePessoais key={ctl.loja.ler().vez + pessoaId} linhas={linhas} comPessoa />
    </>
  );
}
