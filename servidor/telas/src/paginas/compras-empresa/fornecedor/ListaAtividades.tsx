import {
  Acoes,
  Botao,
  CaixaDeAtividades,
  CampoTexto,
  Erro,
  Item,
  Janela,
  JanelaDeEscolha,
  Lista,
  Nota,
} from "@cicluz/pecas-contrato";
import { Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { arvoreDeGrupos } from "./arvores";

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
  const [escolhendo, setEscolhendo] = useState(false);
  const qual = p.incluidas ? "incluída" : "não incluída";
  const refs = p.itens.flatMap((i) => (i.ref ? [i.ref] : []));

  function adicionar() {
    const r = F.novaAtividade(p.itens, p.outra, texto);
    if ("erro" in r) return setErro(r.erro);
    setErro("");
    p.aoMudar([...p.itens, r.item]);
    setTexto("");
  }
  function guardar(alvo: Atividade): string {
    const r = F.novaAtividade(p.itens, p.outra, alvo.texto, { ignorarId: alvo.id, ref: alvo.ref ?? "" });
    if ("erro" in r) return r.erro;
    p.aoMudar(p.itens.map((i) => (i.id === alvo.id ? { ...i, texto: r.item.texto } : i)));
    return "";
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
    <CaixaDeAtividades incluidas={p.incluidas} rotulo={"Atividades " + qual + "s no contrato"}>
      {p.itens.length ? (
        <Lista>
          {p.itens.map((i) => (
            <Item key={i.id} titulo={i.texto}>
              <Botao icone="editar" rotulo={"Editar atividade " + i.texto} aoTocar={() => setEditando(i)}>
                Editar
              </Botao>
              <Botao
                tom="perigo"
                rotulo={"Excluir atividade " + i.texto}
                aoTocar={() => p.aoMudar(p.itens.filter((x) => x.id !== i.id))}
              >
                Excluir
              </Botao>
            </Item>
          ))}
        </Lista>
      ) : (
        <Nota>{p.incluidas ? "Nenhuma atividade incluída ainda." : "Nenhuma atividade excluída ainda."}</Nota>
      )}
      <CampoTexto
        rotulo={"Nova atividade " + qual}
        valor={texto}
        max={200}
        placeholder={p.incluidas ? "Ex.: limpeza das áreas de produção" : "Ex.: pintura e reformas"}
        aoMudar={setTexto}
        aoEnter={adicionar}
      />
      <Acoes>
        <Botao icone="adicionar" rotulo={"Adicionar atividade " + qual} aoTocar={adicionar}>
          Adicionar
        </Botao>
        <Botao
          icone="escolher"
          rotulo={"Escolher atividades " + qual + "s da lista de grupos de despesa"}
          aoTocar={() => {
            setErro("");
            setEscolhendo(true);
          }}
        >
          Escolher da lista de grupos de despesa
        </Botao>
      </Acoes>
      <Erro>{erro}</Erro>
      {escolhendo ? (
        <JanelaDeEscolha
          tipo="despesa"
          titulo={(p.incluidas ? "Atividades incluídas" : "Atividades não incluídas") + ": grupos de despesa"}
          busca="Buscar grupo ou subgrupo"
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
          aoFechar={() => setEscolhendo(false)}
        />
      ) : null}
      {editando ? (
        <Janela
          titulo="Editar atividade"
          quadro="Atividade"
          aoFechar={() => setEditando(null)}
          confirmar={{ rotulo: "Salvar", aoConfirmar: () => guardar(editando) }}
        >
          <CampoTexto
            rotulo="Atividade"
            valor={editando.texto}
            max={200}
            aoMudar={(t) => setEditando({ ...editando, texto: t })}
          />
        </Janela>
      ) : null}
    </CaixaDeAtividades>
  );
}
