import { useRef, useState } from "react";
import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import {
  textoDaNota,
  type RegistroLinha,
  type TreinamentoLinha,
  type TreinamentosResposta,
} from "@cicluz/shared/dp/treinamentos-regras.ts";
import { lancarTreinamento } from "../../api/dp.ts";
import { Selo } from "../../componentes/Basicos.tsx";
import { CampoData, Rotulo, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR } from "../../site/formato.ts";
import { LETRAS } from "./regras.ts";

// Lançar quem fez: escolhe a pessoa, o treinamento e a data; a pessoa assiste ao vídeo e responde o quiz no aparelho. As respostas vão
// ao servidor, que corrige e devolve a nota (a tela não manda nota e não mostra a alternativa certa antes de gravar).

export function JanelaQuiz({
  pessoas,
  treinamentos,
  hoje,
  inicial,
  aoGravar,
  aoFechar,
}: {
  pessoas: ColaboradorResumo[];
  treinamentos: TreinamentoLinha[];
  hoje: string;
  /** Vindo de "Quem falta": a pessoa e o treinamento já escolhidos (dá para trocar). */
  inicial?: { pessoaId: string; treinamentoId: string } | undefined;
  aoGravar: (d: TreinamentosResposta, mensagem: string) => void;
  aoFechar: () => void;
}) {
  const [pessoaId, setPessoaId] = useState(inicial?.pessoaId ?? "");
  const [tId, setTId] = useState(inicial?.treinamentoId ?? "");
  const data = useCampoData(hoje);
  const quiz = useRef<HTMLDivElement>(null);
  const t = treinamentos.find((x) => x.id === tId);

  const salvar = () => {
    const falta: string[] = [];
    if (!pessoaId) falta.push("Escolha o colaborador.");
    if (!t) falta.push("Escolha o treinamento.");
    const dia = data.iso();
    if (!dia) falta.push("Informe a data em que fez.");
    else if (dia > hoje) falta.push("A data não pode ser depois de hoje.");
    if (falta.length || !t) return falta.join(" ");
    const respostas = t.perguntas.flatMap((p) => {
      const marcada = quiz.current?.querySelector<HTMLInputElement>(`input[name="${CSS.escape("q-" + p.id)}"]:checked`);
      return marcada ? [{ perguntaId: p.id, escolhida: Number(marcada.value) }] : [];
    });
    const sem = t.perguntas.map((p, i) => (respostas.some((r) => r.perguntaId === p.id) ? 0 : i + 1)).filter(Boolean);
    if (sem.length)
      return "Responda todas as perguntas (falta" + (sem.length > 1 ? "m" : "") + ": " + sem.join(", ") + ").";
    return lancarTreinamento({
      colaboradorId: pessoaId,
      treinamentoId: t.id,
      versao: t.versao,
      data: dia,
      respostas,
    }).then((g) => {
      if (g.erro !== undefined) return g.erro;
      const r = g.dados.registros.find((x) => x.id === g.dados.id);
      const nome = pessoas.find((p) => p.id === pessoaId)?.nome ?? "";
      aoGravar(g.dados, t.titulo + " de " + nome + " salvo" + (r ? ": nota " + textoDaNota(r) + "." : "."));
      return null;
    });
  };

  return (
    <Janela titulo="Lançar quem fez" salvar={salvar} aoFechar={aoFechar}>
      <Rotulo nome="Colaborador *">
        <select aria-label="Colaborador" value={pessoaId} onChange={(e) => setPessoaId(e.currentTarget.value)}>
          <option value="">Selecione a pessoa</option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome + (p.situacao === "candidato" ? " (candidato)" : "")}
            </option>
          ))}
        </select>
      </Rotulo>
      <Rotulo nome="Treinamento *">
        <select aria-label="Treinamento" value={tId} onChange={(e) => setTId(e.currentTarget.value)}>
          <option value="">Selecione o treinamento</option>
          {treinamentos.map((x) => (
            <option key={x.id} value={x.id}>
              {x.titulo}
            </option>
          ))}
        </select>
      </Rotulo>
      <CampoData nome="Data em que fez *" campo={data} />
      <div ref={quiz} className="uniforms-wide">
        {t ? <Quiz key={t.id + ":" + t.versao} t={t} /> : null}
      </div>
    </Janela>
  );
}

function Quiz({ t }: { t: TreinamentoLinha }) {
  return (
    <>
      <p className="profiles-note">
        {"1º assista ao vídeo: "}
        <a href={t.videoUrl} target="_blank" rel="noopener noreferrer">
          {"abrir o vídeo de " + t.titulo}
        </a>
        {t.descricao ? ". " + t.descricao : "."}
      </p>
      {t.perguntas.map((p, i) => (
        <fieldset key={p.id} className="uniforms-wide exam-complementary">
          <legend>{i + 1 + ". " + p.enunciado}</legend>
          <div className="exam-comp-list" role="radiogroup" aria-label={"Pergunta " + (i + 1)}>
            {p.alternativas.map((a, j) => (
              <label key={j} className="exam-comp-item">
                <input type="radio" name={"q-" + p.id} value={String(j)} />
                <span>{LETRAS[j] + ") " + a}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}

/** As respostas de um registro: o que a pessoa marcou e a certa, pergunta por pergunta. */
export function JanelaRespostas({ r, aoFechar }: { r: RegistroLinha; aoFechar: () => void }) {
  return (
    <Janela titulo={"Respostas — " + r.colaboradorNome} aoFechar={aoFechar}>
      <p className="profiles-note">
        {r.treinamentoTitulo +
          " · " +
          dataBR(r.data) +
          " · nota " +
          textoDaNota(r) +
          " · lançado por " +
          r.registradoPorNome}
      </p>
      <Tabela cabecalho={["Pergunta", "Respondeu", "Certa", "Resultado"]}>
        {r.itens.map((x, i) => (
          <tr key={i}>
            <td>{i + 1 + ". " + x.enunciado}</td>
            <td>{LETRAS[x.escolhida] + ") " + (x.alternativas[x.escolhida] ?? "")}</td>
            <td>{LETRAS[x.correta] + ") " + (x.alternativas[x.correta] ?? "")}</td>
            <td>
              <Selo estado={x.escolhida === x.correta ? "feito" : "atencao"}>
                {x.escolhida === x.correta ? "Acertou" : "Errou"}
              </Selo>
            </td>
          </tr>
        ))}
      </Tabela>
    </Janela>
  );
}
