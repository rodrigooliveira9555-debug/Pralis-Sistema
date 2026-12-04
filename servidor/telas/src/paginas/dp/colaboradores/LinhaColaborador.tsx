import type { ColaboradorResumo, SituacaoColaborador } from "@cicluz/shared";
import { dataBr, rotuloDoPosto } from "./dados";

// Linha da lista: nome, posto (cargo · horário · lugar, desde quando) ou "Sem posto", CPF mascarado e turno; as ações mudam
// com a situação. Ativar NÃO fica aqui: é a última etapa da admissão (DES - Cadastro Colaborador confere exame, período de
// teste e cadastro completo, que ainda moram no aparelho até o bloco 05).

export type AcaoSituacao = {
  para: SituacaoColaborador;
  botao: string;
  pergunta: (nome: string) => string;
  confirmar: string;
  feito: (nome: string) => string;
  perigo: boolean;
};

export const ACOES: Partial<Record<SituacaoColaborador, AcaoSituacao>> = {
  candidato: {
    para: "cancelado",
    botao: "Cancelar candidatura",
    pergunta: (n) =>
      `Cancelar a candidatura de ${n}? A vaga fica livre; o cadastro e o histórico ficam, sem voltar atrás.`,
    confirmar: "Sim, cancelar",
    feito: (n) => `Candidatura de ${n} cancelada.`,
    perigo: true,
  },
  ativo: {
    para: "inativo",
    botao: "Inativar",
    pergunta: (n) => `Marcar ${n} como inativo? Todo o histórico continua; nenhum desligamento é feito pelo sistema.`,
    confirmar: "Sim, inativar",
    feito: (n) => `${n} marcado como inativo.`,
    perigo: true,
  },
  inativo: {
    para: "ativo",
    botao: "Reativar",
    pergunta: (n) => `Reativar ${n}? Volta a constar como ativo nas escolhas de pessoa.`,
    confirmar: "Sim, reativar",
    feito: (n) => `${n} reativado.`,
    perigo: false,
  },
};

type Props = {
  c: ColaboradorResumo;
  podeEditar: boolean;
  confirmando: boolean;
  ocupado: boolean;
  aoEditar: () => void;
  aoPedir: () => void;
  aoVoltar: () => void;
  aoConfirmar: () => void;
};

export function LinhaColaborador({ c, ...p }: Props) {
  const acao = ACOES[c.situacao];
  const posto = c.posto?.posto
    ? `${rotuloDoPosto(c.posto.posto)}${c.posto.localNome ? ` · ${c.posto.localNome}` : ""} · desde ${dataBr(c.posto.inicio)}`
    : c.posto
      ? "Posto fora do Organograma"
      : "Sem posto";
  const detalhes = [c.contato?.cpfMascarado, c.turno].filter(Boolean).join(" · ");
  return (
    <li className={"item" + (c.situacao === "cancelado" || c.situacao === "inativo" ? " item-inativo" : "")}>
      <div className="item-principal">
        <strong>{c.nome}</strong>
        <small className={c.posto?.posto ? undefined : "texto-alerta"}>{posto}</small>
        {detalhes ? <small>{detalhes}</small> : null}
      </div>
      {p.podeEditar ? (
        p.confirmando && acao ? (
          <div
            className="aviso aviso-alerta cargo-confirmar"
            role="alertdialog"
            aria-label={`Confirmar ${acao.botao.toLowerCase()} de ${c.nome}`}
          >
            <p>{acao.pergunta(c.nome)}</p>
            <div className="item-acoes">
              <button type="button" className="botao" onClick={p.aoVoltar}>
                Voltar
              </button>
              <button
                type="button"
                className={"botao " + (acao.perigo ? "botao-perigo" : "botao-cheio")}
                disabled={p.ocupado}
                onClick={p.aoConfirmar}
              >
                {p.ocupado ? "Gravando…" : acao.confirmar}
              </button>
            </div>
          </div>
        ) : (
          <div className="item-acoes">
            {c.situacao === "cancelado" ? null : (
              <button type="button" className="botao" onClick={p.aoEditar} aria-label={`Editar ${c.nome}`}>
                Editar
              </button>
            )}
            {acao ? (
              <button type="button" className="botao" onClick={p.aoPedir} aria-label={`${acao.botao} ${c.nome}`}>
                {acao.botao}
              </button>
            ) : null}
          </div>
        )
      ) : null}
    </li>
  );
}
