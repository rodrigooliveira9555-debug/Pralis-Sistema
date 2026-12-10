import { useRef, useState } from "react";
import {
  ALTERNATIVAS_MAX,
  ALTERNATIVAS_MIN,
  DESCRICAO_MAX,
  ENUNCIADO_MAX,
  ALTERNATIVA_MAX,
  PERGUNTAS_MAX,
  TITULO_MAX,
  VIDEO_MAX,
  type TreinamentoLinha,
  type TreinamentosResposta,
} from "@cicluz/shared/dp/treinamentos-regras.ts";
import { gravarTreinamento } from "../../api/dp.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { cargosVigentes } from "../../site/globais.ts";
import { envioDe, LETRAS, novoId, perguntaVazia, rascunhoDe, type PerguntaRascunho } from "./regras.ts";

// Janela do treinamento: título, link do vídeo, descrição, situação, cargos e o quiz (perguntas de múltipla escolha, uma certa).
// Os textos não são controlados (o site formata e marca os campos): o valor inicial entra pela ref e cada tecla grava no rascunho;
// incluir ou tirar pergunta/alternativa redesenha só a lista. Grava no servidor com a versão lida.

export function JanelaTreinamento({
  t,
  nomes,
  aoGravar,
  aoFechar,
}: {
  t: TreinamentoLinha | null;
  nomes: ReadonlyMap<string, string>;
  aoGravar: (d: TreinamentosResposta, mensagem: string) => void;
  aoFechar: () => void;
}) {
  const rascunho = useRef(rascunhoDe(t));
  const r = rascunho.current;
  const [, redesenhar] = useState(0);
  const mudar = (f: () => void) => {
    f();
    redesenhar((n) => n + 1);
  };
  // Cargos do cadastro e, no fim, os já marcados que saíram dele (para não sumirem sem querer).
  const cargos = [
    ...cargosVigentes().map((c) => ({ chave: c.key, nome: c.j.nome })),
    ...r.cargos.filter((c) => !nomes.has(c)).map((c) => ({ chave: c, nome: "Cargo fora do cadastro" })),
  ];

  const salvar = () => {
    const e = envioDe(r, t?.versao ?? null);
    if ("erros" in e) return e.erros.join(" ");
    return gravarTreinamento(t?.id ?? null, e.corpo).then((g) => {
      if (g.erro !== undefined) return g.erro;
      aoGravar(g.dados, "Treinamento " + e.corpo.titulo + " salvo.");
      return null;
    });
  };

  return (
    <Janela titulo={t ? "Treinamento — " + t.titulo : "Novo treinamento"} salvar={salvar} aoFechar={aoFechar}>
      <label>
        Título *
        <input
          ref={valorInicial(r.titulo)}
          aria-label="Título"
          maxLength={TITULO_MAX}
          onInput={(e) => void (r.titulo = e.currentTarget.value)}
        />
      </label>
      <label>
        Link do vídeo *
        <input
          ref={valorInicial(r.videoUrl, true)}
          aria-label="Link do vídeo"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={VIDEO_MAX}
          onInput={(e) => void (r.videoUrl = e.currentTarget.value)}
        />
      </label>
      <p className="profiles-note">
        Só o link (YouTube, Google Drive…). Enviar o arquivo do vídeo depende do armazenamento de arquivos.
      </p>
      <label>
        Descrição
        <textarea
          ref={valorInicial(r.descricao, true)}
          aria-label="Descrição"
          rows={2}
          maxLength={DESCRICAO_MAX}
          onInput={(e) => void (r.descricao = e.currentTarget.value)}
        />
      </label>
      {t ? (
        <label>
          Situação
          <select
            aria-label="Situação"
            value={r.ativo ? "ativo" : "inativo"}
            onChange={(e) => mudar(() => (r.ativo = e.currentTarget.value === "ativo"))}
          >
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
          </select>
        </label>
      ) : null}
      <fieldset className="uniforms-wide exam-complementary">
        <legend>Para quais cargos (nenhum marcado = todos)</legend>
        <div className="exam-comp-list">
          {cargos.length ? null : <p className="profiles-note">Nenhum cargo cadastrado.</p>}
          {cargos.map((c) => (
            <label key={c.chave} className="exam-comp-item">
              <input
                type="checkbox"
                value={c.chave}
                ref={(n) => {
                  if (n && !n.dataset["iniciado"]) {
                    n.dataset["iniciado"] = "1";
                    n.checked = r.cargos.includes(c.chave);
                  }
                }}
                onChange={(e) => {
                  const marcado = e.currentTarget.checked;
                  r.cargos = marcado ? [...r.cargos, c.chave] : r.cargos.filter((x) => x !== c.chave);
                }}
              />
              <span>{c.nome}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="uniforms-wide">
        {r.perguntas.map((p, i) => (
          <Pergunta
            key={p.id}
            p={p}
            n={i + 1}
            mudar={mudar}
            tirar={
              r.perguntas.length > 1 ? () => mudar(() => (r.perguntas = r.perguntas.filter((x) => x !== p))) : null
            }
          />
        ))}
        <div className="people-banner-tools">
          <Botao
            secundario
            desligado={r.perguntas.length >= PERGUNTAS_MAX}
            onClick={() => mudar(() => (r.perguntas = [...r.perguntas, perguntaVazia()]))}
          >
            Incluir pergunta
          </Botao>
        </div>
      </div>
    </Janela>
  );
}

function Pergunta({
  p,
  n,
  mudar,
  tirar,
}: {
  p: PerguntaRascunho;
  n: number;
  mudar: (f: () => void) => void;
  tirar: (() => void) | null;
}) {
  return (
    <fieldset className="uniforms-wide exam-complementary">
      <legend>{"Pergunta " + n}</legend>
      <label>
        {"Texto da pergunta " + n + " *"}
        <textarea
          ref={valorInicial(p.enunciado, true)}
          aria-label={"Texto da pergunta " + n}
          rows={2}
          maxLength={ENUNCIADO_MAX}
          onInput={(e) => void (p.enunciado = e.currentTarget.value)}
        />
      </label>
      {p.alternativas.map((a, j) => (
        <label key={a.id}>
          {"Alternativa " + LETRAS[j] + " *"}
          <input
            ref={valorInicial(a.texto, true)}
            aria-label={"Pergunta " + n + ", alternativa " + LETRAS[j]}
            maxLength={ALTERNATIVA_MAX}
            onInput={(e) => void (a.texto = e.currentTarget.value)}
          />
        </label>
      ))}
      <label>
        {"Alternativa certa da pergunta " + n + " *"}
        <select
          aria-label={"Alternativa certa da pergunta " + n}
          value={String(p.correta)}
          onChange={(e) => mudar(() => (p.correta = Number(e.currentTarget.value)))}
        >
          <option value="-1">Escolha a certa</option>
          {p.alternativas.map((a, j) => (
            <option key={a.id} value={String(j)}>
              {"Alternativa " + LETRAS[j]}
            </option>
          ))}
        </select>
      </label>
      <div className="people-banner-tools">
        <Botao
          secundario
          desligado={p.alternativas.length >= ALTERNATIVAS_MAX}
          onClick={() => mudar(() => p.alternativas.push({ id: novoId("a"), texto: "" }))}
        >
          Incluir alternativa
        </Botao>
        <Botao
          secundario
          desligado={p.alternativas.length <= ALTERNATIVAS_MIN}
          onClick={() =>
            mudar(() => {
              p.alternativas.pop();
              if (p.correta >= p.alternativas.length) p.correta = -1;
            })
          }
        >
          Tirar a última alternativa
        </Botao>
        {tirar ? (
          <Botao key={"tirar " + n} secundario onClick={tirar}>
            {"Tirar a pergunta " + n}
          </Botao>
        ) : null}
      </div>
    </fieldset>
  );
}
