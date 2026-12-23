import { useEffect, useState } from "react";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import { Botao, Chips, Nota, Situacao, Vazio } from "../acessos/Pecas.tsx";
import { filtros, grupos, horaDaCopia } from "./regras.ts";

// A última cópia da Agenda, só para consulta: nenhum botão grava. Quando a conexão volta (dist/agenda/dados.js avisa em
// "cicluz-agenda-mudou"), a tela oferece a Agenda de verdade.
export function Copia({ listaId }: { listaId: string }) {
  const [filtro, setFiltro] = useState(listaId ? "lista:" + listaId : "hoje");
  const [, setLeitura] = useState(0);
  useEffect(() => {
    const reler = () => setLeitura((n) => n + 1);
    document.addEventListener("cicluz-agenda-mudou", reler);
    return () => document.removeEventListener("cicluz-agenda-mudou", reler);
  }, []);
  const A = site().CicluzAgendaDados;
  if (!A) return null;
  if (A.situacao === "servidor")
    return (
      <Vazio titulo="A conexão voltou." texto="Agora dá para criar, alterar e concluir.">
        <Botao
          texto="Abrir a Agenda"
          classe="btn"
          aoTocar={() => site().CicluzAgenda?.abrir(filtro.startsWith("lista:") ? filtro.slice(6) : "")}
        />
      </Vazio>
    );
  if (A.situacao === "fora-expediente") return <Vazio titulo={A.motivoBloqueio || "Fora do seu expediente."} />;
  const lida = horaDaCopia(A.copiadaEm);
  if (!lida)
    return <Vazio titulo="Sem conexão." texto="Este aparelho ainda não tem uma cópia da Agenda. Conecte para abrir." />;
  const opcoes = filtros(A.dados.listas);
  const atual = opcoes.some((o) => o.id === filtro) ? filtro : "hoje";
  const blocos = grupos(A.visiveis(), A.dados.listas, atual, new Date(), A.usuarioAtual());
  return (
    <>
      <p role="status">
        <Situacao tom="atencao" texto={"Sem conexão: cópia de " + lida} />
      </p>
      <Nota>Só para consulta. Para criar, alterar ou concluir, conecte.</Nota>
      <Chips
        rotulo="Lista da Agenda"
        opcoes={opcoes.map((o): [string, string] => [o.id, o.nome])}
        valor={atual}
        aoMudar={setFiltro}
      />
      {blocos.length ? (
        blocos.map((g) => (
          <SecaoLista
            key={g.titulo}
            titulo={g.titulo}
            contagem={{ total: g.linhas.length, um: "compromisso", varios: "compromissos" }}
          >
            {g.linhas.map((l) => (
              <LinhaLista key={l.id} icone={l.concluida ? "ok" : "calendario"} titulo={l.titulo} texto={l.texto} />
            ))}
          </SecaoLista>
        ))
      ) : (
        <Vazio titulo="Nada aqui na última cópia." />
      )}
    </>
  );
}
