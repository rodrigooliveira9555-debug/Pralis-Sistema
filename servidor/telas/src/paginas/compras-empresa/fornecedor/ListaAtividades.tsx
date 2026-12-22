import { Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { CampoTexto } from "../../patrimonio/campos";
import { arvoreDeGrupos } from "./arvores";
import { SeletorDeItens } from "./SeletorDeItens";

// As atividades e responsabilidades do contrato: a lista do que está incluso e a do que não está (16/11/2026, Rodrigo). Escrever, escolher dos
// grupos de despesa, editar e excluir. A mesma atividade não se repete nem fica nas duas listas. Usada no contrato e no tipo de contrato.
type Atividade = Fornecedores.Atividade;
export function ListaAtividades(p: {
  incluidas: boolean;
  itens: readonly Atividade[];
  outra: readonly Atividade[];
  despesas: readonly Fornecedores.NoDeGrupo[];
  aoMudar: (itens: Atividade[]) => void;
}) {
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState<Atividade | null>(null);
  const qual = p.incluidas ? "incluída" : "não incluída";
  const refs = p.itens.flatMap((i) => (i.ref ? [i.ref] : []));

  function guardar() {
    const alvo = editando;
    const r = F.novaAtividade(
      p.itens,
      p.outra,
      alvo ? alvo.texto : texto,
      alvo ? { ignorarId: alvo.id, ref: alvo.ref ?? "" } : {},
    );
    if ("erro" in r) return setErro(r.erro);
    setErro("");
    if (alvo) {
      p.aoMudar(p.itens.map((i) => (i.id === alvo.id ? r.item : i)));
      return setEditando(null);
    }
    p.aoMudar([...p.itens, r.item]);
    setTexto("");
  }
  function dosGrupos(ids: string[]) {
    const nomes = new Map(arvoreDeGrupos(p.despesas, new Set(ids)).map((n) => [n.id, n.caminho]));
    let itens = p.itens.filter((i) => !i.ref || ids.includes(i.ref));
    const avisos: string[] = [];
    for (const ref of ids) {
      const nome = nomes.get(ref);
      if (!nome || itens.some((i) => i.ref === ref)) continue;
      const r = F.novaAtividade(itens, p.outra, nome, { ref });
      if ("item" in r) itens = [...itens, r.item];
      else avisos.push(nome + ": " + r.erro);
    }
    setErro(avisos.join(" "));
    p.aoMudar(itens);
  }

  return (
    <div className="compras-atividades" role="group" aria-label={"Atividades " + qual + "s no contrato"}>
      {p.itens.length ? (
        <ul className="lista">
          {p.itens.map((i) => (
            <li key={i.id} className="item">
              {editando?.id === i.id ? (
                <>
                  <div className="item-principal">
                    <CampoTexto
                      rotulo="Atividade"
                      valor={editando.texto}
                      max={200}
                      aoMudar={(t) => setEditando({ ...editando, texto: t })}
                    />
                  </div>
                  <div className="item-acoes">
                    <button type="button" className="botao" onClick={() => setEditando(null)}>
                      Cancelar
                    </button>
                    <button type="button" className="botao botao-cheio" onClick={guardar}>
                      Salvar atividade
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="item-principal">{i.texto}</span>
                  <div className="item-acoes">
                    <button
                      type="button"
                      className="botao"
                      aria-label={"Editar atividade " + i.texto}
                      onClick={() => setEditando(i)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="botao botao-perigo"
                      aria-label={"Excluir atividade " + i.texto}
                      onClick={() => p.aoMudar(p.itens.filter((x) => x.id !== i.id))}
                    >
                      Excluir
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="texto-suave">
          {p.incluidas ? "Nenhuma atividade incluída ainda." : "Nenhuma atividade excluída ainda."}
        </p>
      )}
      {editando ? null : (
        <CampoTexto
          rotulo={"Nova atividade " + qual}
          valor={texto}
          max={200}
          placeholder={p.incluidas ? "Ex.: limpeza das áreas de produção" : "Ex.: pintura e reformas"}
          aoMudar={setTexto}
        />
      )}
      <div className="item-acoes">
        {editando ? null : (
          <button type="button" className="botao" aria-label={"Adicionar atividade " + qual} onClick={guardar}>
            Adicionar
          </button>
        )}
        <SeletorDeItens
          botao="Escolher da lista de grupos de despesa"
          rotulo={"Escolher atividades " + qual + "s da lista de grupos de despesa"}
          titulo={(p.incluidas ? "Atividades incluídas" : "Atividades não incluídas") + ": grupos de despesa"}
          marcados={refs}
          vazio="Nenhum grupo de despesa cadastrado em Saídas › Grupos de Despesas."
          nos={() => {
            const outras = new Set(p.outra.flatMap((i) => (i.ref ? [i.ref] : [])));
            return arvoreDeGrupos(p.despesas, new Set(refs)).map((n) =>
              outras.has(n.id)
                ? { ...n, travado: "Já está em " + (p.incluidas ? '"não incluídas".' : '"incluídas".') }
                : n,
            );
          }}
          aoConfirmar={dosGrupos}
        />
      </div>
      {erro ? (
        <p className="campo-aviso" role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
