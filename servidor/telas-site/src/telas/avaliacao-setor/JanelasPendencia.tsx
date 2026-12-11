import {
  abreManutencao,
  type AvaliacaoSetorResposta,
  type PendenciaLinha,
} from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { confirmarPendencia, descartarPendencia } from "../../api/avaliacao-setor.ts";
import { CampoData, Rotulo, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR } from "../../site/formato.ts";
import { textoDoApontamento } from "./regras.ts";

// Janelas das pendências da avaliação do setor (decisões do Marco, 10/12/2026): confirmar com o prazo (bem parcial ou parado abre a
// manutenção no Patrimônio; bem faltando vira aquisição com prazo) e descartar com o motivo.

export type Gravou = (d: AvaliacaoSetorResposta, mensagem: string) => void;

export function JanelaPrazo({
  p,
  hoje,
  aoGravar,
  aoFechar,
}: {
  p: PendenciaLinha;
  hoje: string;
  aoGravar: Gravou;
  aoFechar: () => void;
}) {
  const prazo = useCampoData(hoje);
  const manutencao = abreManutencao(p.estado);
  const salvar = () => {
    const iso = prazo.iso();
    if (!iso) return "Informe o prazo no formato DD/MM/AAAA.";
    return confirmarPendencia(p.id, { prazo: iso, solicitacaoRef: null }).then((g) => {
      if (!g.dados) return g.erro;
      aoGravar(
        g.dados,
        (manutencao ? "Manutenção aberta no Patrimônio para " : "Aquisição confirmada para ") +
          p.nome +
          ", até " +
          dataBR(iso) +
          ".",
      );
      return null;
    });
  };
  return (
    <Janela
      titulo={(manutencao ? "Abrir manutenção — " : "Confirmar aquisição — ") + p.nome}
      rotuloSalvar="Confirmar"
      salvar={salvar}
      aoFechar={aoFechar}
    >
      <p className="profiles-note">
        {p.setor} · {textoDoApontamento(p)}
      </p>
      <p className="profiles-note">
        {manutencao
          ? "A manutenção corretiva entra agendada no histórico do bem, no Patrimônio, com o prazo como data. O Patrimônio avisa quando vencer."
          : "O item fica como aquisição em andamento, com o prazo. Passou do prazo, a linha fica em alerta."}
      </p>
      <CampoData nome="Prazo *" campo={prazo} />
    </Janela>
  );
}

export function JanelaDescarte({
  p,
  aoGravar,
  aoFechar,
}: {
  p: PendenciaLinha;
  aoGravar: Gravou;
  aoFechar: () => void;
}) {
  const motivo = useTexto("");
  const salvar = () =>
    descartarPendencia(p.id, motivo.valor()).then((g) => {
      if (!g.dados) return g.erro;
      aoGravar(g.dados, "Pendência de " + p.nome + " descartada.");
      return null;
    });
  return (
    <Janela titulo={"Descartar — " + p.nome} rotuloSalvar="Descartar" salvar={salvar} aoFechar={aoFechar}>
      <p className="profiles-note">
        {p.setor} · {textoDoApontamento(p)}
      </p>
      <Rotulo nome="Por que não vai ser atendida? *">
        <textarea ref={motivo.ref} aria-label="Por que não vai ser atendida?" rows={3} maxLength={500} />
      </Rotulo>
    </Janela>
  );
}
