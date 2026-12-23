import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CampoData, Rotulo, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { abrirJanela } from "../../componentes/Janelas.tsx";
import { hoje } from "../../site/formato.ts";
import type { Pessoa } from "../../site/globais.ts";
import { guardarArquivos } from "./arquivos.ts";
import { categoriaPorId, ORIGENS, type Categoria } from "./categorias.ts";
import {
  anexar,
  conferir,
  conferirPessoal,
  editarRegistro,
  naoAplicavel,
  NAO_SALVOU,
  novoRegistro,
  removerAnexo,
  type Destino,
} from "./dados.ts";
import { erroDaData, tamanho, type Pessoal, type Registro } from "./regras.ts";

// As janelas de um documento: conferir antes de anexar, conferir, remover, editar, registro novo e não aplicável.

type Avisar = (texto: string) => void;

export function Confirmar(p: {
  titulo: string;
  texto: string;
  rotulo: string;
  gravar: () => boolean;
  aoFechar: () => void;
  depois?: () => void;
}) {
  return (
    <Janela
      titulo={p.titulo}
      rotuloSalvar={p.rotulo}
      salvar={() => (p.gravar() ? null : NAO_SALVOU)}
      aoFechar={p.aoFechar}
      {...(p.depois ? { depois: p.depois } : {})}
    >
      <p className="uniforms-confirm-text">{p.texto}</p>
    </Janela>
  );
}
/** Campo de uma linha com valor inicial, lido pela ref. */
export function useEntrada(inicial = "") {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.value = inicial;
  }, [inicial]);
  return { ref, valor: () => ref.current?.value.trim() ?? "" };
}

export const recusar = (problemas: string[]) =>
  abrirJanela((fechar) => (
    <Janela titulo="Arquivo não aceito" aoFechar={fechar}>
      <p className="uniforms-confirm-text">{"Nada foi anexado. " + problemas.join("; ") + "."}</p>
    </Janela>
  ));

type DadosDoAnexo = { onde: Destino; pessoa: Pessoa; arquivos: File[]; avisar: Avisar };
/** Mostra os arquivos antes de anexar; nada é guardado até confirmar. */
export const conferirAntes = (d: DadosDoAnexo) => abrirJanela((fechar) => <Anexar {...d} aoFechar={fechar} />);
function Anexar({ onde, pessoa, arquivos, avisar, aoFechar }: DadosDoAnexo & { aoFechar: () => void }) {
  const cat = categoriaPorId(onde.cat)!;
  const troca = onde.mode === "replace";
  const [urls] = useState(() => arquivos.map((f) => URL.createObjectURL(f)));
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const [aoAbrir] = useState(hoje);
  const recebido = useCampoData(aoAbrir);
  const origem = useRef<HTMLSelectElement>(null);
  const obs = useTexto("");
  const guardar = async (receivedAt: string, notes: string, origin: string) => {
    avisar("Salvando anexo neste navegador…");
    let fichas;
    try {
      fichas = await guardarArquivos(arquivos);
    } catch {
      return avisar(
        "Não foi possível guardar o arquivo neste navegador (IndexedDB indisponível ou sem espaço). Nada foi anexado.",
      );
    }
    const ok = anexar(onde, fichas, { receivedAt, notes, origin });
    avisar(
      !ok
        ? NAO_SALVOU
        : troca
          ? "Documento substituído: " + cat.name + " aguarda nova conferência."
          : "Documento anexado: " + cat.name + " aguarda conferência.",
    );
  };
  return (
    <Janela
      titulo={(troca ? "Substituir — " : "Conferir antes de anexar — ") + cat.name}
      rotuloSalvar={troca ? "Confirmar Substituição" : "Confirmar Anexo"}
      salvar={() => {
        const iso = recebido.iso();
        const erro = erroDaData(iso, hoje());
        if (erro) return erro;
        void guardar(iso, obs.valor().trim(), origem.current!.value);
        return null;
      }}
      aoFechar={aoFechar}
    >
      <p className="profiles-note">
        {pessoa.name +
          " · " +
          arquivos.length +
          " arquivo(s). Confira se é o documento certo; a conferência de assinatura e legibilidade é feita depois, em Marcar como Conferido."}
      </p>
      {arquivos.map((f, i) => (
        <figure key={i} className="occurrences-viewer">
          {f.type === "application/pdf" ? (
            <iframe src={urls[i]} title={f.name} />
          ) : (
            <img src={urls[i]} alt={"Pré-visualização de " + f.name} />
          )}
          <figcaption>{f.name + " · " + tamanho(f.size)}</figcaption>
        </figure>
      ))}
      <CampoData nome="Data do recebimento *" campo={recebido} />
      <Rotulo nome="Origem do recebimento">
        <select ref={origem} aria-label="Origem do recebimento">
          {ORIGENS.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </Rotulo>
      <Rotulo nome="Observações">
        <textarea ref={obs.ref} rows={2} aria-label="Observações" />
      </Rotulo>
      {troca ? (
        <p className="people-alert">
          O arquivo atual vai para o histórico de anexos anteriores e a conferência anterior deixa de valer: o novo
          arquivo precisará ser conferido.
        </p>
      ) : null}
    </Janela>
  );
}

type Alvo = { p: Pessoa; cat: Categoria; avisar: Avisar };
const nomeDoRegistro = (cat: Categoria, r: Registro) => cat.name + (r.label ? " — " + r.label : "");

export const janelaConferir = ({ p, cat, avisar }: Alvo, r: Registro) =>
  abrirJanela((fechar) => {
    const marcado = { sim: false };
    return (
      <Janela
        titulo="Marcar como Conferido"
        rotuloSalvar="Marcar como Conferido"
        salvar={() =>
          !marcado.sim ? "Marque a confirmação da conferência." : conferir(p.id, cat, r.id) ? null : NAO_SALVOU
        }
        aoFechar={fechar}
        depois={() => avisar("Documento conferido: " + cat.name + ".")}
      >
        <p className="uniforms-confirm-text">
          {`Confirme somente depois de abrir o arquivo de ${p.name} e verificar se o documento "${nomeDoRegistro(cat, r)}" está legível, completo e assinado.`}
        </p>
        <label className="profiles-choice">
          <input
            type="checkbox"
            aria-label="Documento legível, completo e assinado"
            onChange={(e) => {
              marcado.sim = e.currentTarget.checked;
            }}
          />
          {" Abri o arquivo e o documento está legível, completo e assinado."}
        </label>
      </Janela>
    );
  });

export const janelaRemover = ({ p, cat, avisar }: Alvo, r: Registro) =>
  abrirJanela((fechar) => (
    <Confirmar
      titulo="Remover anexo?"
      texto={`O arquivo de "${nomeDoRegistro(cat, r)}" sai do documento atual e fica no histórico de anexos anteriores. A conferência deixa de valer e o documento volta a Pendente.`}
      rotulo="Remover Anexo"
      gravar={() => removerAnexo(p.id, cat, r.id)}
      aoFechar={fechar}
      depois={() => avisar("Anexo removido: " + cat.name + " voltou a Pendente.")}
    />
  ));

export const janelaEditar = (alvo: Alvo, r: Registro) =>
  abrirJanela((fechar) => <Editar alvo={alvo} r={r} aoFechar={fechar} />);
function Editar({ alvo: { p, cat }, r, aoFechar }: { alvo: Alvo; r: Registro; aoFechar: () => void }) {
  const nome = useEntrada(r.label);
  const recebido = useCampoData(r.receivedAt);
  const obs = useTexto(r.notes ?? "");
  const salvar = () => {
    const label = cat.multi ? nome.valor() : null;
    const iso = recebido.iso();
    if (label === "") return "Informe a descrição do registro.";
    if (recebido.ref.current!.value && !iso) return "Data do recebimento inválida (DD/MM/AAAA).";
    if (iso > hoje()) return "A data do recebimento não pode ser futura.";
    if (r.files.length && !iso) return "Documento anexado precisa da data do recebimento.";
    return editarRegistro(p.id, cat, r.id, { label, receivedAt: iso, notes: obs.valor().trim() }) ? null : NAO_SALVOU;
  };
  return (
    <Janela titulo={"Editar dados — " + cat.name} salvar={salvar} aoFechar={aoFechar}>
      {cat.multi ? (
        <Rotulo nome="Descrição do registro *">
          <input ref={nome.ref} maxLength={80} aria-label="Descrição do registro *" />
        </Rotulo>
      ) : null}
      <CampoData nome="Data do recebimento" campo={recebido} />
      <Rotulo nome="Observações">
        <textarea ref={obs.ref} rows={3} aria-label="Observações" />
      </Rotulo>
    </Janela>
  );
}

const EXEMPLO: Record<string, string> = {
  experiencia: "Ex.: Avaliação de 30 dias",
  horario: "Ex.: Alteração para o turno da tarde",
};
export const janelaNovoRegistro = (alvo: Alvo) =>
  abrirJanela((fechar) => <NovoRegistro alvo={alvo} aoFechar={fechar} />);
function NovoRegistro({ alvo: { p, cat, avisar }, aoFechar }: { alvo: Alvo; aoFechar: () => void }) {
  const nome = useEntrada();
  return (
    <Janela
      titulo={cat.multi!}
      rotuloSalvar="Adicionar registro"
      salvar={() =>
        !nome.valor() ? "Informe a descrição do registro." : novoRegistro(p.id, cat, nome.valor()) ? null : NAO_SALVOU
      }
      aoFechar={aoFechar}
      depois={() => avisar("Novo registro criado em " + cat.name + ". Anexe o documento assinado.")}
    >
      <p className="profiles-note">
        O novo registro fica nesta mesma categoria; os anteriores são preservados. A categoria continua contando uma
        única vez no total de documentos.
      </p>
      <Rotulo nome="Descrição do registro *">
        <input
          ref={nome.ref}
          maxLength={80}
          placeholder={EXEMPLO[cat.id] ?? "Ex.: Entrega de novembro"}
          aria-label="Descrição do registro *"
        />
      </Rotulo>
    </Janela>
  );
}

export const janelaNaoAplicavel = (alvo: Alvo) =>
  abrirJanela((fechar) => <NaoAplicavel alvo={alvo} aoFechar={fechar} />);
function NaoAplicavel({ alvo: { p, cat, avisar }, aoFechar }: { alvo: Alvo; aoFechar: () => void }) {
  const motivo = useTexto("");
  return (
    <Janela
      titulo="Marcar como Não aplicável"
      rotuloSalvar="Confirmar Não aplicável"
      salvar={() => {
        const v = motivo.valor().trim();
        if (v.length < 5) return "Informe a justificativa (mínimo de 5 caracteres).";
        return naoAplicavel(p.id, cat, v) ? null : NAO_SALVOU;
      }}
      aoFechar={aoFechar}
      depois={() => avisar(cat.name + " marcado como não aplicável.")}
    >
      <p className="uniforms-confirm-text">
        {`"${cat.name}" deixará de contar como pendente para ${p.name}. Esta é uma decisão do DP: o sistema não avalia se o documento é obrigatório.`}
      </p>
      <Rotulo nome="Justificativa *">
        <textarea ref={motivo.ref} rows={3} aria-label="Justificativa *" />
      </Rotulo>
    </Janela>
  );
}
export const janelaDesfazer = ({ p, cat }: Alvo) =>
  abrirJanela((fechar) => (
    <Confirmar
      titulo="Desfazer Não aplicável?"
      texto={"A categoria volta a contar como aplicável para " + p.name + "."}
      rotulo="Desfazer"
      gravar={() => naoAplicavel(p.id, cat, null)}
      aoFechar={fechar}
    />
  ));
export const janelaConferirPessoal = (p: Pessoa, r: Pessoal) =>
  abrirJanela((fechar) => (
    <Confirmar
      titulo="Marcar como conferido?"
      texto={`Confirma que o arquivo "${r.docType}" de ${p.name} foi conferido? Conferir o documento pessoal não marca nenhum termo como assinado.`}
      rotulo="Marcar como conferido"
      gravar={() => conferirPessoal(p.id, r.id)}
      aoFechar={fechar}
    />
  ));
