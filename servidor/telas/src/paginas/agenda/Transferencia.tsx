import { useCallback, useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { ICONE, Nota, Quadro } from "../../ds/Pecas";
import { useSessao } from "../../sessao/sessao";
import { mensagemDe, useAgendaAberta } from "./dados";
import { JanelaAcao, Selecao } from "./pecas";

// Levar a Agenda antiga (documento cicluz-agenda-v1) para o servidor (parte A7; era dist/agenda/transferencia.js). O administrador vê a prévia,
// escolhe o gestor dos compromissos feitos antes do login e confirma. O servidor lê o próprio documento, confere a contagem e não apaga nada.

type Previa = {
  contagens: { listas: number; itens: number; concluidos: number; notas: number; relacoes: number; subtarefas: number };
  pessoas: { id: string; nome: string }[];
  itensSemCriador: number;
  idsSemConta: { usos: number }[];
  pendencias: { titulo?: string; detalhe: string }[];
  orfaos: { mensagens: number; arquivos: number } | null;
  perdidosEmConflito: { id: string; titulo?: string }[];
  documento: { versao: number } | null;
  somaFecha: boolean;
};

export function Transferencia({ aoAvisar }: { aoAvisar: (t: string) => void }) {
  const perfil = useSessao();
  const a = useAgendaAberta();
  const administrador = perfil.papel === "administrador";
  const [p, setP] = useState<Previa | null>(null);
  const [erro, setErro] = useState("");
  const [gestor, setGestor] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const lerPrevia = useCallback(async () => {
    try {
      const r = await chamarApi<Previa>("/agenda/transferencia");
      const vale = (id: string) => r.pessoas.some((x) => x.id === id);
      setP(r);
      setGestor((g) => (vale(g) ? g : vale(perfil.usuarioId) ? perfil.usuarioId : (r.pessoas[0]?.id ?? "")));
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }, [perfil.usuarioId]);
  useEffect(() => {
    if (administrador) void lerPrevia();
  }, [administrador, lerPrevia]);

  if (!administrador)
    return (
      <p className="ag-vazio">
        A Agenda está sendo levada para o servidor. Volte em alguns minutos: nada do que já existe se perde.
      </p>
    );
  if (erro)
    return (
      <p className="aviso aviso-erro" role="alert">
        {erro}
      </p>
    );
  if (!p) return <Nota>Carregando a prévia…</Nota>;
  const c = p.contagens;
  const usosTeste = p.idsSemConta.reduce((n, x) => n + x.usos, 0);
  const numeros: [string, number][] = [
    ["Listas", c.listas],
    ["Compromissos", c.itens],
    ["Concluídos", c.concluidos],
    ["Avaliações", c.notas],
    ["Ligações do mapa", c.relacoes],
    ["Atividades", c.subtarefas],
  ];
  return (
    <div className="ag-form">
      <h2 className="ag-titulo-secao">Levar a Agenda para o servidor</h2>
      <Nota>
        A partir daqui, cada compromisso fica guardado no servidor e cada pessoa só recebe o que participa. A Agenda
        antiga não é apagada.
      </Nota>
      <ul className="ag-indicadores">
        {numeros.map(([nome, n]) => (
          <li key={nome}>
            <strong>{n}</strong>
            <small>{nome}</small>
          </li>
        ))}
      </ul>
      <Quadro titulo="Quem fica com o quê">
        <Selecao
          icone={ICONE.pessoa}
          rotulo="Gestor dos compromissos sem criador"
          opcoes={p.pessoas.map((x) => [x.id, x.nome] as const)}
          valor={gestor}
          aoMudar={setGestor}
        />
      </Quadro>
      <Nota>
        {p.itensSemCriador +
          " compromisso(s) foram feitos antes do login e hoje ficam abertos a todos. Escolha quem passa a ser o gestor deles."}
      </Nota>
      <Nota>
        {usosTeste
          ? "As pessoas de teste aparecem " +
            usosTeste +
            " vez(es) nos compromissos e ficam de fora: não viram pessoas da Agenda nem dão acesso a nada."
          : "Todas as pessoas dos compromissos já são contas da empresa."}
      </Nota>
      <h2 className="ag-titulo-secao">{"Para conferir depois (" + p.pendencias.length + ")"}</h2>
      {p.pendencias.length ? (
        <ul className="ag-lista-simples">
          {p.pendencias.slice(0, 200).map((x, n) => (
            <li key={n}>{(x.titulo ? x.titulo + ": " : "") + x.detalhe}</li>
          ))}
        </ul>
      ) : (
        <Nota>Nada a ajustar.</Nota>
      )}
      {p.pendencias.length > 200 ? <Nota>{"Mostrando 200 de " + p.pendencias.length + "."}</Nota> : null}
      {p.orfaos && (p.orfaos.mensagens || p.orfaos.arquivos) ? (
        <Nota>
          {p.orfaos.mensagens +
            " mensagem(ns) e " +
            p.orfaos.arquivos +
            " arquivo(s) do chat são de compromissos que não existem mais. Ficam guardados."}
        </Nota>
      ) : null}
      {p.perdidosEmConflito.length ? (
        <>
          <Nota>
            Compromissos que apareceram em gravações recusadas por conflito e não estão na Agenda (ficam guardados no
            histórico):
          </Nota>
          <ul className="ag-lista-simples">
            {p.perdidosEmConflito.slice(0, 50).map((x) => (
              <li key={x.id}>{x.titulo || x.id}</li>
            ))}
          </ul>
        </>
      ) : null}
      {p.somaFecha ? null : (
        <p className="aviso aviso-erro" role="alert">
          A conferência da prévia não fechou. Avise o suporte antes de levar.
        </p>
      )}
      <button
        type="button"
        className="botao botao-cheio"
        disabled={!p.somaFecha || !gestor}
        onClick={() => setConfirmando(true)}
      >
        Levar a Agenda para o servidor
      </button>
      {confirmando ? (
        <JanelaAcao
          titulo="Levar a Agenda para o servidor"
          fazer="Levar"
          aoFechar={() => setConfirmando(false)}
          aoFazer={async () => {
            const r = await a.gravar("/agenda/transferencia", "POST", {
              documentoVersao: p.documento?.versao ?? null,
              gestorSemCriador: gestor,
            });
            if (r.erro !== undefined) {
              // Recusou (ex.: a Agenda antiga mudou depois da prévia): mostra os números de agora antes de tentar de novo.
              await lerPrevia();
              return r.erro;
            }
            aoAvisar("A Agenda está no servidor.");
            return "";
          }}
        >
          <p>
            {"Confirmar? " +
              c.itens +
              " compromisso(s) e " +
              c.listas +
              " lista(s) vão para o servidor. Se a conferência não fechar, nada muda."}
          </p>
        </JanelaAcao>
      ) : null}
    </div>
  );
}
