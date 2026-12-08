import type { Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { aberto, type ItemTela, type Resumo } from "./regras.ts";

// A ficha (os itens de uma pessoa) e a lista "em aberto" do checklist, com as mesmas colunas e selos da tela antiga.

export function Ficha({
  pessoa,
  resumo,
  nomeDe,
  podeEditar,
  editar,
}: {
  pessoa: Pessoa;
  resumo: Resumo;
  nomeDe: (id: string) => string;
  podeEditar: boolean;
  editar: (def: ItemTela) => void;
}) {
  const dia = hoje();
  return (
    <Tabela cabecalho={["Item", "Situação", "Responsável", "Prazo", "Observação", "Ações"]}>
      {resumo.linhas.map((l) => {
        const ab = aberto(l);
        return (
          <tr key={l.def.id} className={ab && l.m?.prazo && l.m.prazo < dia ? "is-attention" : undefined}>
            <td>{l.def.nome}</td>
            <td>
              <Selo estado={l.estado}>{l.texto}</Selo>
            </td>
            <td>
              {l.m?.responsavelId ? (
                nomeDe(l.m.responsavelId)
              ) : ab ? (
                <Selo estado="atencao">Sem responsável</Selo>
              ) : (
                "—"
              )}
            </td>
            <td>{l.m?.prazo ? dataBR(l.m.prazo) : "—"}</td>
            <td>{l.m?.observacao || "—"}</td>
            <td className="uniforms-row-actions">
              {podeEditar ? (
                <BotaoIcone rotulo={"Editar " + l.def.nome} icone="editar" destaque onClick={() => editar(l.def)} />
              ) : null}
              {l.def.abrir ? (
                <BotaoIcone rotulo={"Abrir a tela de " + l.def.nome} icone="ver" onClick={() => l.def.abrir!(pessoa)} />
              ) : null}
            </td>
          </tr>
        );
      })}
    </Tabela>
  );
}

export function ListaEmAberto({
  abertas,
  total,
  vazio,
  rotuloCompleto,
  ver,
}: {
  abertas: { p: Pessoa; r: Resumo }[];
  total: number;
  vazio: string;
  rotuloCompleto: string;
  ver: (p: Pessoa) => void;
}) {
  if (!abertas.length) return <p className="profiles-empty">{vazio}</p>;
  return (
    <Tabela cabecalho={["Pessoa", "Cargo", "Itens feitos", "Sem responsável", "Situação", "Ações"]}>
      {abertas.map(({ p, r }) => (
        <tr key={p.id} className={r.vencidos.length ? "is-attention" : undefined}>
          <td>{p.name}</td>
          <td>{p.jobName || "—"}</td>
          <td className="uniforms-num">{total - r.abertos.length + " de " + total}</td>
          <td>{r.semDono.length ? <Selo estado="atencao">{String(r.semDono.length)}</Selo> : "0"}</td>
          <td>
            {r.completo ? (
              <Selo estado="feito">{rotuloCompleto}</Selo>
            ) : (
              <Selo estado="pendente">{r.abertos.length + " em aberto"}</Selo>
            )}
          </td>
          <td className="uniforms-row-actions">
            <BotaoIcone rotulo={"Ver checklist de " + p.name} icone="ver" destaque onClick={() => ver(p)} />
          </td>
        </tr>
      ))}
    </Tabela>
  );
}
