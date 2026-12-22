import { useEffect, useRef, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { CampoTexto, Desenho, ICONE, Nota, Quadro } from "../../ds/Pecas";
import { CORES_LISTA, LISTA_DO_SISTEMA, mensagemDe, novoId, useAgendaAberta, type Lista } from "./dados";
import { JanelaAcao, LinhaBotao, LinhaPilulas, Selecao, TRACO } from "./pecas";

// Criar, editar e excluir uma lista (parte A2). Cada lista é um grupo (P-46): os membros conversam no chat dele e podem criar compromissos
// nela. A lista pode ser ligada a uma área do Acesso por Tela; aí os membros são as contas com acesso a ela.

export const ICONES_LISTA: Record<string, string> = {
  lista: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  pessoas:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2 20a7 7 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7M18 13.5A7 7 0 0 1 22 20",
  operacao:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1",
  carrinho: "M2 3h3l3 13h12l2-10H6M10 21h1m6 0h1",
  loja: "M3 9l1.5-5h15L21 9M4 9v11h16V9M3 9h18M9 20v-6h6v6",
  estrela: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z",
  coracao: "M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20Z",
  casa: "m3 10 9-7 9 7M5 9v12h14V9M10 21v-6h4v6",
  maleta: "M3 7h18v13H3zM8 7V4h8v3M3 12h18",
  pao: "M4 11a8 5 0 0 1 16 0v8H4zM8 11v8M12 11v8M16 11v8",
  caminhao: "M2 6h11v10H2zM13 10h4l4 4v2h-8M6 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01",
  dinheiro: "M3 6h18v12H3zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6 9v.01M18 15v.01",
};
export const iconeDaLista = (nome: string) => ICONES_LISTA[nome] ?? ICONES_LISTA["lista"] ?? "";

export function EditorLista(p: {
  lista: Lista | null;
  aoFechar: () => void;
  aoSalvar: (id: string) => void;
  aoExcluir: () => void;
}) {
  const a = useAgendaAberta();
  const l = p.lista;
  const dono = l?.donoId || a.usuarioId;
  const [nome, setNome] = useState(l?.nome ?? "");
  const [cor, setCor] = useState(l?.cor || CORES_LISTA[a.listas.length % CORES_LISTA.length] || "#7c3aed");
  const [icone, setIcone] = useState(l?.icone || "lista");
  const [area, setArea] = useState<string>(l?.area ?? "");
  const [areas, setAreas] = useState<{ id: string; nome: string }[]>([]);
  // null = ainda não se sabe quem são os membros: salvar agora apagaria os que já existem, então eles não vão.
  const [membros, setMembros] = useState<string[] | null>(l ? null : [dono]);
  const [erroMembros, setErroMembros] = useState("");
  // A lista nova que já entrou (faltaram só os membros): tentar de novo não cria outra.
  const criada = useRef("");
  const [excluindo, setExcluindo] = useState(false);
  useEffect(() => {
    chamarApi<{ areas: { id: string; nome: string }[] }>("/acessos/catalogo")
      .then((r) => setAreas(r.areas))
      .catch(() => undefined);
    if (!l) return;
    chamarApi<{ usuarioIds: string[] }>("/agenda/grupos/" + encodeURIComponent(l.id) + "/membros")
      .then((r) => setMembros([...new Set([dono, ...r.usuarioIds])]))
      .catch((e: unknown) => setErroMembros(mensagemDe(e)));
  }, [l, dono]);
  return (
    <JanelaAcao
      titulo={l ? "Editar lista" : "Nova lista"}
      fazer="Salvar lista"
      aoFechar={p.aoFechar}
      aoFazer={async () => {
        if (!nome.trim()) return "Informe o nome da lista.";
        const id = l?.id ?? (criada.current || novoId("lista"));
        const campos = { nome: nome.trim(), cor, icone, area };
        const versao = a.lista(id)?.versao ?? l?.versao;
        const r =
          versao !== undefined
            ? await a.gravar("/agenda/grupos/" + encodeURIComponent(id), "PUT", { versao, ...campos })
            : await a.gravar("/agenda/grupos", "POST", { id, ...campos });
        if (r.erro !== undefined) return r.erro;
        criada.current = id;
        if (membros && !area) {
          const m = await a.gravar("/agenda/grupos/" + encodeURIComponent(id) + "/membros", "PUT", {
            usuarioIds: membros,
          });
          if (m.erro !== undefined) return "A lista foi salva, mas os membros não: " + m.erro;
        }
        p.aoSalvar(id);
        return "";
      }}
    >
      <Quadro titulo="Lista">
        <CampoTexto
          icone={TRACO.lista}
          rotulo="Nome"
          obrigatorio
          exemplo="Ex.: Loja"
          maximo={40}
          valor={nome}
          aoMudar={setNome}
        />
        <div className="ag-cores" role="radiogroup" aria-label="Cor da lista">
          {CORES_LISTA.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === cor}
              aria-label={"Cor " + c}
              style={{ background: c }}
              onClick={() => setCor(c)}
            />
          ))}
        </div>
        <div className="ag-cores ag-icones" role="radiogroup" aria-label="Ícone da lista">
          {Object.entries(ICONES_LISTA).map(([k, d]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={k === icone}
              aria-label={"Ícone " + k}
              onClick={() => setIcone(k)}
            >
              <Desenho d={d} tamanho={20} />
            </button>
          ))}
        </div>
      </Quadro>
      <Quadro titulo="Membros do grupo">
        <Selecao
          icone={ICONE.pessoa}
          rotulo="Quem entra no grupo"
          vazio="Escolhidos à mão"
          opcoes={areas.map((x) => [x.id, "Quem tem acesso a " + x.nome])}
          valor={area}
          desabilitado={!areas.length || Boolean(l && !l.podeGerir)}
          aoMudar={setArea}
        />
        {!area && membros ? (
          <LinhaPilulas
            icone={ICONE.pessoa}
            titulo="Membros"
            rotulo="Membros do grupo"
            opcoes={a.pessoas.map((x) => ({
              id: x.id,
              texto: x.nome,
              dica: x.id === dono ? "Criou a lista: entra sempre." : undefined,
            }))}
            marcadas={membros}
            aoTocar={(id) =>
              id !== dono && setMembros(membros.includes(id) ? membros.filter((x) => x !== id) : [...membros, id])
            }
          />
        ) : null}
      </Quadro>
      {erroMembros ? (
        <Nota>Não foi possível ler os membros ({erroMembros}). Salvar não muda quem já está no grupo.</Nota>
      ) : null}
      <Nota>
        {area
          ? "Entram sozinhos todos que têm esse acesso no Acesso por Tela, e quem criou a lista. Quem ganha ou perde o acesso entra ou sai do grupo."
          : "Os membros conversam no chat do grupo e podem criar compromissos nesta lista. Cada compromisso continua visível só para quem participa dele."}
      </Nota>
      {l?.id === LISTA_DO_SISTEMA ? (
        <Nota>Lista do sistema: é nela que as telas criam as tarefas sozinhas. Ela não se exclui.</Nota>
      ) : null}
      {l && l.id !== LISTA_DO_SISTEMA ? (
        <Quadro titulo="Excluir">
          <LinhaBotao perigo texto="Excluir lista" aoTocar={() => setExcluindo(true)} />
        </Quadro>
      ) : null}
      {excluindo && l ? (
        <JanelaAcao
          titulo="Excluir lista"
          fazer="Excluir"
          perigo
          aoFechar={() => setExcluindo(false)}
          aoFazer={async () => {
            const r = await a.gravar("/agenda/grupos/" + encodeURIComponent(l.id) + "?versao=" + l.versao, "DELETE");
            if (r.erro !== undefined) return r.erro;
            p.aoExcluir();
            return "";
          }}
        >
          <p>
            {'Excluir a lista "' +
              l.nome +
              '"? ' +
              a.itens.filter((i) => i.listaId === l.id).length +
              " compromisso(s) nesta lista. Não dá para desfazer."}
          </p>
        </JanelaAcao>
      ) : null}
    </JanelaAcao>
  );
}
