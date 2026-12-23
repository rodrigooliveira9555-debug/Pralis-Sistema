import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useState } from "react";
import { CampoTexto, Nota, Quadro } from "../../ds/Pecas";
import { nomeTerceiro, useCadastros } from "./cadastros";
import { useAgendaAberta, type Item } from "./dados";
import { JanelaAcao, Pilulas, TRACO } from "./pecas";

// Avaliações da Agenda (parte A2): a do compromisso concluído (gestor e autoavaliação), a do supervisor sobre a execução da atividade (0017)
// e a do gestor ao fornecedor ou prestador (0021). Registrada, a nota não muda; o servidor confere quem pode.

export type Avaliar =
  | { tipo: "compromisso"; item: Item; avaliadoId: string }
  | { tipo: "atividade" | "terceiro"; item: Item; atividadeId: string };

const opcoesDaNota = (tipo: string): { id: string; texto: string }[] =>
  tipo === "niveis"
    ? E.NIVEIS.map((t, n) => ({ id: String(n + 1), texto: t }))
    : tipo === "nps"
      ? Array.from({ length: 11 }, (_, n) => ({ id: String(n), texto: String(n) }))
      : tipo === "feito"
        ? [
            { id: "1", texto: "Feito" },
            { id: "0", texto: "Não feito" },
          ]
        : [1, 2, 3, 4, 5].map((n) => ({ id: String(n), texto: "★".repeat(n) }));

export function JanelaAvaliar({
  pedido,
  aoFechar,
  aoAvisar,
}: {
  pedido: Avaliar;
  aoFechar: () => void;
  aoAvisar: (t: string) => void;
}) {
  const a = useAgendaAberta();
  const cadastros = useCadastros();
  const [nota, setNota] = useState("");
  const [comentario, setComentario] = useState("");
  const { item } = pedido;
  const s = pedido.tipo === "compromisso" ? undefined : item.subtarefas.find((x) => x.id === pedido.atividadeId);
  const tipo = pedido.tipo === "compromisso" ? item.avaliacao.tipo : R.tipoDoSupervisor(item);
  const fornecedor = s?.terceiroTipo === "fornecedor";
  const quem =
    pedido.tipo === "compromisso"
      ? a.nomePessoa(pedido.avaliadoId)
      : pedido.tipo === "atividade"
        ? a.nomePessoa(s?.executorId || item.criadoPor)
        : nomeTerceiro(cadastros, s?.terceiroTipo ?? "", s?.terceiroId ?? "");
  return (
    <JanelaAcao
      titulo={
        pedido.tipo === "terceiro" ? "Avaliar " + (fornecedor ? "o fornecedor" : "o prestador") : "Avaliar a execução"
      }
      subtitulo={(s?.titulo ?? item.titulo) + " · " + quem}
      fazer="Registrar avaliação"
      aoFechar={aoFechar}
      aoFazer={async () => {
        if (nota === "") return "Escolha a nota.";
        const corpo = { valor: Number(nota), comentario: comentario.trim() };
        const r =
          pedido.tipo === "compromisso"
            ? await a.avaliar(item, { ...corpo, avaliadoId: pedido.avaliadoId })
            : pedido.tipo === "atividade"
              ? await a.avaliar(item, { ...corpo, atividadeId: pedido.atividadeId })
              : await a.avaliarTerceiro(item, { ...corpo, atividadeId: pedido.atividadeId });
        if (r.erro) return r.erro;
        aoAvisar("Avaliação registrada.");
        return "";
      }}
    >
      <Quadro titulo="Sua nota">
        <div className="ag-nota">
          <Pilulas rotulo="Nota" opcoes={opcoesDaNota(tipo)} marcadas={nota === "" ? [] : [nota]} aoTocar={setNota} />
        </div>
        <CampoTexto
          icone={TRACO.chat}
          rotulo="Comentário"
          exemplo="Opcional"
          maximo={500}
          valor={comentario}
          aoMudar={setComentario}
        />
      </Quadro>
      <Nota>
        {pedido.tipo === "terceiro"
          ? "Você avalia o serviço de quem é de fora nesta atividade. Todos que veem o compromisso veem a nota."
          : pedido.tipo === "atividade"
            ? "Como supervisor, você avalia a execução e o prazo. A nota é vista pelo gestor."
            : "O gestor vê as duas notas; o responsável vê a dele."}{" "}
        Depois de registrada, a avaliação não muda.
      </Nota>
    </JanelaAcao>
  );
}

/** No compromisso concluído: por responsável, a nota do gestor e a autoavaliação; quem pode, registra a sua. */
export function PainelAvaliacao({ item, aoAvaliar }: { item: Item; aoAvaliar: (p: Avaliar) => void }) {
  const a = useAgendaAberta();
  const comp = R.comparativo(item, a.usuarioId);
  const doGestor = item.criadoPor === a.usuarioId;
  if (!comp.length)
    return (
      <Nota>
        {R.responsaveis(item).length
          ? "A avaliação é vista pelo gestor e por cada responsável."
          : "Sem responsável: não há execução para avaliar."}
      </Nota>
    );
  return (
    <>
      {comp.map((c) => {
        const pode = R.podeAvaliar(item, a.usuarioId, c.id);
        const notas = [
          ...(doGestor ? [["gestor", "Avaliação do gestor", c.gestor] as const] : []),
          ["auto", doGestor ? "Autoavaliação" : "Sua autoavaliação", c.auto] as const,
        ];
        return (
          <div key={c.id} className="ag-avaliacao">
            <strong>Execução de {a.nomePessoa(c.id)}</strong>
            {notas.map(([papel, rotulo, nota]) => (
              <p key={papel}>
                {rotulo + ": "}
                {nota ? (
                  E.textoNota(item.avaliacao.tipo, nota.valor) +
                  (nota.comentario ? " — " + nota.comentario : "") +
                  (nota.em ? " (" + E.dataCurta(nota.em.slice(0, 10)) + ")" : "")
                ) : "papel" in pode && pode.papel === papel ? (
                  <button
                    type="button"
                    className="ag-pilula"
                    onClick={() => aoAvaliar({ tipo: "compromisso", item, avaliadoId: c.id })}
                  >
                    Avaliar
                  </button>
                ) : (
                  "ainda não avaliou"
                )}
              </p>
            ))}
          </div>
        );
      })}
    </>
  );
}
