import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { CampoHora } from "../../ds/Hora";
import { CampoTexto, Desenho, ICONE, Nota, Quadro } from "../../ds/Pecas";
import { caminhoItem, mensagemDe, useAgendaAberta, type Item, type Lista } from "./dados";
import { CampoNumero, JanelaAcao, Selecao, TRACO } from "./pecas";

// Agenda › chat e arquivos em React (parte A4, 22/12/2026; era dist/agenda/conversa.js). O chat do compromisso, o de cada atividade e o do
// grupo (cada lista é um grupo) usam a mesma janela, no jeito do WhatsApp: confere novidades a cada 5 s com ela aberta. Arquivos de até
// 10 MB; o responsável manda evidência, o gestor e quem edita mandam material. O servidor confere quem participa.

const TAMANHO_MAXIMO = 10 * 1024 * 1024;
const ACEITOS =
  ".jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.webm,.ogg,.m4a,.mp3";
const FOTO = ["M4 7h3l2-3h6l2 3h3v13H4z", "M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"];
const MICROFONE = "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3";
const ENVIAR = "M4 12 20 4l-4 16-4-7zM12 13l8-9";

type Arquivo = {
  id: string;
  nome: string;
  tipo: string;
  tamanho: number;
  papel: string;
  enviadoPorNome: string;
  criadoEm: string;
  podeExcluir: boolean;
};
type Mensagem = {
  id: string;
  autorId: string;
  autorNome: string;
  texto: string;
  criadoEm: string;
  arquivo?: { id: string; nome: string; tipo: string } | null;
};
type NaoLidas = { itens: Record<string, number>; chats: Record<string, number>; grupos: Record<string, number> };

const urlDoArquivo = (id: string) => "/api/agenda/arquivos/" + encodeURIComponent(id);
const ehFoto = (tipo: string) => tipo.startsWith("image/") && tipo !== "image/heic";
const hora = (iso: string) => E.horaAgora(new Date(iso));
const quando = (iso: string) => E.rotuloData(R.isoData(new Date(iso)), new Date()) + " " + hora(iso);
const tamanho = (n: number) =>
  n < 1024 ? n + " B" : n < 1048576 ? Math.round(n / 1024) + " KB" : (n / 1048576).toFixed(1).replace(".", ",") + " MB";

/** Um arquivo para o compromisso: caminho único do chat, dos arquivos e da prova da atividade. */
export async function enviarArquivo(compromissoId: string, f: File): Promise<{ id: string }> {
  if (f.size > TAMANHO_MAXIMO) throw new Error('"' + f.name + '" passa de 10 MB.');
  const conteudoBase64 = await new Promise<string>((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result).split(",")[1] ?? "");
    leitor.onerror = () => falha(new Error("Não foi possível ler o arquivo."));
    leitor.readAsDataURL(f);
  });
  return chamarApi<{ id: string }>(caminhoItem(compromissoId) + "/arquivos", {
    metodo: "POST",
    corpo: { nome: f.name, conteudoBase64 },
  });
}

/** Mensagens não lidas por compromisso, por chat ("compromisso|atividade") e por grupo; confere a cada 30 s. */
export function useNaoLidas(ligado: boolean) {
  const [n, setN] = useState<NaoLidas>({ itens: {}, chats: {}, grupos: {} });
  const ler = useCallback(async () => {
    try {
      const [c, g] = await Promise.all([
        chamarApi<{ naoLidas?: Record<string, number>; porChat?: Record<string, number> }>("/agenda/chat/nao-lidas"),
        chamarApi<{ naoLidas?: Record<string, number> }>("/agenda/grupos-chat/nao-lidas"),
      ]);
      setN({ itens: c.naoLidas ?? {}, chats: c.porChat ?? {}, grupos: g.naoLidas ?? {} });
    } catch {
      /* sem servidor agora: tenta na próxima */
    }
  }, []);
  useEffect(() => {
    if (!ligado) return;
    void ler();
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void ler();
    }, 30000);
    return () => window.clearInterval(t);
  }, [ligado, ler]);
  return { ...n, ler };
}

/** Qual conversa abrir: a do compromisso, a de uma atividade dele ou a do grupo (lista). */
export type Conversa = { item: Item; atividadeId?: string | undefined } | { grupo: Lista };

export function JanelaChat({ conversa, aoFechar }: { conversa: Conversa; aoFechar: () => void }) {
  const a = useAgendaAberta();
  const item = "item" in conversa ? conversa.item : null;
  const atividade = item && "item" in conversa ? item.subtarefas.find((s) => s.id === conversa.atividadeId) : undefined;
  const base =
    "grupo" in conversa
      ? "/agenda/grupos/" + encodeURIComponent(conversa.grupo.id)
      : caminhoItem(conversa.item.id) + (atividade ? "/atividades/" + encodeURIComponent(atividade.id) : "");
  const titulo =
    "grupo" in conversa ? "Grupo · " + conversa.grupo.nome : "Chat · " + (atividade?.titulo ?? conversa.item.titulo);
  const subtitulo =
    "grupo" in conversa
      ? 'Conversa de quem é membro da lista "' + conversa.grupo.nome + '".'
      : (atividade ? conversa.item.titulo + " · q" : "Q") + "uem participa do compromisso vê esta conversa.";
  // Cria atividade pelo chat: o gestor, quem edita o compromisso e, no chat de uma atividade, o executor dela.
  const podeCriar =
    item !== null &&
    !a.somenteLeitura &&
    (item.acesso.gestor ||
      item.acesso.editar ||
      (atividade !== undefined && (atividade.executorId || item.criadoPor) === a.usuarioId));

  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [estado, setEstado] = useState("");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [criando, setCriando] = useState(false);
  const ultima = useRef("");
  const fim = useRef<HTMLDivElement | null>(null);
  const gravador = useRef<MediaRecorder | null>(null);

  const juntar = useCallback((novas: Mensagem[]) => {
    setMensagens((atuais) => {
      const tem = new Set((atuais ?? []).map((m) => m.id));
      return [...(atuais ?? []), ...novas.filter((m) => !tem.has(m.id))];
    });
    const ult = novas[novas.length - 1];
    if (ult && ult.criadoEm > ultima.current) ultima.current = ult.criadoEm;
  }, []);
  useEffect(() => {
    let vivo = true;
    ultima.current = "";
    const buscar = async (primeira: boolean) => {
      try {
        const r = await chamarApi<{ mensagens: Mensagem[] }>(
          base + "/mensagens" + (ultima.current ? "?depois=" + encodeURIComponent(ultima.current) : ""),
        );
        if (!vivo) return;
        juntar(r.mensagens);
        if (r.mensagens.length || primeira)
          void chamarApi(base + "/leitura", { metodo: "POST", corpo: {} }).catch(() => undefined);
        if (primeira) setEstado("");
      } catch (e) {
        if (vivo) setEstado(mensagemDe(e));
      }
    };
    void buscar(true);
    const t = window.setInterval(() => void buscar(false), 5000);
    return () => {
      vivo = false;
      window.clearInterval(t);
      // Fechou no meio da gravação: solta o microfone sem mandar.
      const g = gravador.current;
      if (g) {
        g.onstop = null;
        g.stream.getTracks().forEach((x) => x.stop());
      }
    };
  }, [base, juntar]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [mensagens]);

  async function mandar(corpo: { texto: string; arquivoId?: string }): Promise<boolean> {
    setEnviando(true);
    try {
      juntar([await chamarApi<Mensagem>(base + "/mensagens", { metodo: "POST", corpo })]);
      setEstado("");
      return true;
    } catch (e) {
      setEstado(mensagemDe(e));
      return false;
    } finally {
      setEnviando(false);
    }
  }
  async function mandarArquivo(f: File, rotulo: string) {
    if (!item) return;
    setEstado("Enviando " + rotulo.toLowerCase() + "…");
    try {
      const arq = await enviarArquivo(item.id, f);
      await mandar({ texto: rotulo, arquivoId: arq.id });
    } catch (e) {
      setEstado(mensagemDe(e));
    }
  }
  async function gravarOuParar() {
    if (gravador.current) {
      gravador.current.stop();
      return;
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      setEstado("Este aparelho não grava áudio pelo navegador.");
      return;
    }
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ["audio/webm", "audio/mp4", "audio/ogg"].find((x) => MediaRecorder.isTypeSupported(x));
      const partes: Blob[] = [];
      const g = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined);
      gravador.current = g;
      g.ondataavailable = (e) => {
        if (e.data.size) partes.push(e.data);
      };
      g.onstop = () => {
        fluxo.getTracks().forEach((x) => x.stop());
        gravador.current = null;
        setGravando(false);
        setEstado("");
        const real = g.mimeType || tipo || "audio/webm";
        const ext = /mp4/.test(real) ? "m4a" : /ogg/.test(real) ? "ogg" : "webm";
        const blob = new Blob(partes, { type: real });
        if (blob.size) void mandarArquivo(new File([blob], "audio-" + Date.now() + "." + ext, { type: real }), "Áudio");
      };
      g.start();
      setGravando(true);
      setEstado("Gravando… toque de novo para parar e mandar.");
    } catch {
      gravador.current = null;
      setEstado("Não foi possível usar o microfone.");
    }
  }

  let diaAnterior = "";
  let autorAnterior = "";
  return (
    <JanelaAcao titulo={titulo} subtitulo={subtitulo} aoFechar={aoFechar}>
      <div className="ag-chat" role="log" aria-live="polite" aria-label="Mensagens">
        {mensagens === null ? <Nota>Carregando…</Nota> : null}
        {mensagens?.length === 0 ? <p className="ag-vazio">Nenhuma mensagem ainda. Comece a conversa abaixo.</p> : null}
        {(mensagens ?? []).map((m) => {
          const dia = R.isoData(new Date(m.criadoEm));
          const novoDia = dia !== diaAnterior;
          const minha = m.autorId === a.usuarioId;
          const comNome = !minha && (novoDia || m.autorId !== autorAnterior);
          diaAnterior = dia;
          autorAnterior = m.autorId;
          return (
            <div key={m.id} className={"ag-msg" + (minha ? " minha" : "")}>
              {novoDia ? <span className="ag-msg-dia">{E.rotuloData(dia, new Date())}</span> : null}
              <div className="ag-balao">
                {comNome ? <small className="ag-msg-autor">{m.autorNome}</small> : null}
                {m.arquivo?.tipo.startsWith("audio/") ? (
                  <audio controls preload="none" src={urlDoArquivo(m.arquivo.id)} />
                ) : null}
                {m.arquivo && ehFoto(m.arquivo.tipo) ? (
                  <img src={urlDoArquivo(m.arquivo.id)} alt={m.arquivo.nome} loading="lazy" />
                ) : null}
                <span className="ag-msg-texto">{m.texto}</span>
                <small className="ag-msg-hora">{hora(m.criadoEm)}</small>
              </div>
            </div>
          );
        })}
        <div ref={fim} />
      </div>
      {estado ? (
        <p className="ds-nota" role="status">
          {estado}
        </p>
      ) : null}
      <div className="ag-envio">
        {item ? (
          <>
            <label className="ds-redondo ag-foto" title="Mandar foto">
              <Desenho d={FOTO} tamanho={20} />
              <input
                type="file"
                accept="image/*"
                aria-label="Mandar foto"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void mandarArquivo(f, "Foto");
                }}
              />
            </label>
            <button
              type="button"
              className={"ds-redondo" + (gravando ? " ag-gravando" : "")}
              aria-label={gravando ? "Parar e mandar o áudio" : "Gravar áudio"}
              onClick={() => void gravarOuParar()}
            >
              <Desenho d={MICROFONE} tamanho={20} />
            </button>
          </>
        ) : null}
        {podeCriar ? (
          <button
            type="button"
            className="ds-redondo"
            aria-label={"Criar " + (atividade ? "subatividade" : "atividade") + " pelo chat"}
            onClick={() => setCriando(true)}
          >
            <Desenho d={TRACO.mais} tamanho={20} />
          </button>
        ) : null}
        <input
          className="ag-envio-texto"
          placeholder="Mensagem"
          aria-label="Mensagem (Enter envia)"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={2000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            // Enter envia, como no WhatsApp (exceção ao "Enter nunca salva", registrada no DESIGN_SYSTEM).
            if (e.key !== "Enter" || e.nativeEvent.isComposing || !texto.trim() || enviando) return;
            e.preventDefault();
            void mandar({ texto: texto.trim() }).then((ok) => ok && setTexto(""));
          }}
        />
        <button
          type="button"
          className="ds-redondo ag-enviar"
          aria-label="Enviar mensagem"
          disabled={enviando || !texto.trim()}
          onClick={() => void mandar({ texto: texto.trim() }).then((ok) => ok && setTexto(""))}
        >
          <Desenho d={ENVIAR} tamanho={20} />
        </button>
      </div>
      {criando && item ? (
        <CriarPeloChat
          item={item}
          atividade={atividade}
          aoCriar={(m) => juntar([m])}
          aoFechar={() => setCriando(false)}
        />
      ) : null}
    </JanelaAcao>
  );
}

/** A atividade (ou, no chat de uma atividade, a subatividade) nasce no compromisso, e o aviso fica na conversa. */
function CriarPeloChat(p: {
  item: Item;
  atividade: { id: string; titulo: string } | undefined;
  aoCriar: (m: Mensagem) => void;
  aoFechar: () => void;
}) {
  const a = useAgendaAberta();
  const oQue = p.atividade ? "subatividade" : "atividade";
  const membros = [...new Set([p.item.criadoPor, ...p.item.pessoas.map((x) => x.id)])];
  const [titulo, setTitulo] = useState("");
  const [executorId, setExecutorId] = useState("");
  const [prazoDias, setPrazoDias] = useState<number | null>(null);
  const [prazoHora, setPrazoHora] = useState("");
  return (
    <JanelaAcao
      titulo={"Nova " + oQue}
      subtitulo={(p.atividade ? p.atividade.titulo + " · " : "") + p.item.titulo}
      fazer="Criar"
      aoFechar={p.aoFechar}
      aoFazer={async () => {
        if (!titulo.trim()) return "Escreva a " + oQue + ".";
        if (!executorId) return "Escolha o executor.";
        const r = await a.gravar<{ mensagem: Mensagem }>(caminhoItem(p.item.id) + "/atividades-pelo-chat", "POST", {
          origem: p.atividade?.id ?? "",
          titulo: titulo.trim(),
          executorId,
          prazoDias,
          prazoHora,
        });
        if (r.erro !== undefined) return r.erro;
        p.aoCriar(r.dados.mensagem);
        return "";
      }}
    >
      <Quadro titulo={"O que fazer"}>
        <CampoTexto
          icone={ICONE.documento}
          rotulo={p.atividade ? "Subatividade" : "Atividade"}
          obrigatorio
          valor={titulo}
          aoMudar={setTitulo}
          exemplo="Ex.: Ligar para a empresa"
          maximo={200}
        />
        <Selecao
          icone={ICONE.pessoa}
          rotulo="Executor *"
          vazio="Selecione"
          opcoes={membros.map((id) => [id, a.nomePessoa(id) + (id === p.item.criadoPor ? " (gestor)" : "")])}
          valor={executorId}
          aoMudar={setExecutorId}
        />
      </Quadro>
      <Quadro titulo="Prazo">
        <CampoNumero rotulo="Dias depois da data" min={0} max={365} valor={prazoDias} aoMudar={setPrazoDias} />
        <CampoHora rotulo="Hora" valor={prazoHora} aoMudar={setPrazoHora} />
      </Quadro>
      <Nota>
        {p.item.data
          ? "Conta a partir da data do compromisso. "
          : "O compromisso não tem data: o prazo conta quando ele ganhar uma. "}
        O executor precisa estar nas Pessoas do compromisso.
      </Nota>
    </JanelaAcao>
  );
}

/** Arquivos e evidências do compromisso: ver, enviar e excluir (só quem enviou ou o gestor). */
export function JanelaArquivos({ item, aoFechar }: { item: Item; aoFechar: () => void }) {
  const [arquivos, setArquivos] = useState<Arquivo[] | null>(null);
  const [estado, setEstado] = useState("");
  const [excluindo, setExcluindo] = useState<Arquivo | null>(null);
  const ac = item.acesso;
  const evidencia = ac.responsavel && !ac.gestor;
  const ler = useCallback(async () => {
    try {
      setArquivos((await chamarApi<{ arquivos: Arquivo[] }>(caminhoItem(item.id) + "/arquivos")).arquivos);
    } catch (e) {
      setArquivos([]);
      setEstado(mensagemDe(e));
    }
  }, [item.id]);
  useEffect(() => void ler(), [ler]);
  async function enviar(lista: File[]) {
    for (const f of lista) {
      setEstado('Enviando "' + f.name + '"…');
      try {
        await enviarArquivo(item.id, f);
        setEstado('"' + f.name + '" enviado.');
      } catch (e) {
        setEstado(mensagemDe(e));
      }
    }
    await ler();
  }
  return (
    <JanelaAcao titulo="Arquivos e evidências" subtitulo={item.titulo} aoFechar={aoFechar}>
      {arquivos === null ? <Nota>Carregando…</Nota> : null}
      {arquivos?.length === 0 ? <p className="ag-vazio">Nenhum arquivo.</p> : null}
      {arquivos?.length ? (
        <ul className="ag-arquivos">
          {arquivos.map((x) => (
            <li key={x.id}>
              {ehFoto(x.tipo) ? (
                <img src={urlDoArquivo(x.id)} alt="" loading="lazy" />
              ) : (
                <Desenho d={ICONE.documento} tamanho={28} />
              )}
              <span>
                <a href={urlDoArquivo(x.id)} target="_blank" rel="noopener noreferrer">
                  {x.nome}
                </a>
                <small>
                  {(x.papel === "evidencia" ? "Evidência do responsável" : "Material") +
                    " · " +
                    x.enviadoPorNome +
                    " · " +
                    quando(x.criadoEm) +
                    " · " +
                    tamanho(x.tamanho)}
                </small>
              </span>
              {x.podeExcluir ? (
                <button
                  type="button"
                  className="ds-redondo"
                  aria-label={"Excluir " + x.nome}
                  onClick={() => setExcluindo(x)}
                >
                  <Desenho d={TRACO.lixeira} tamanho={18} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {estado ? (
        <p className="ds-nota" role="status">
          {estado}
        </p>
      ) : null}
      {ac.gestor || ac.editar || ac.responsavel ? (
        <label className="botao ag-escolher-arquivo">
          {evidencia ? "Enviar evidência" : "Adicionar arquivos"}
          <input
            type="file"
            multiple
            accept={ACEITOS}
            aria-label={evidencia ? "Enviar evidência" : "Adicionar arquivos"}
            onChange={(e) => {
              const lista = [...(e.target.files ?? [])];
              e.target.value = "";
              void enviar(lista);
            }}
          />
        </label>
      ) : null}
      <Nota>
        Até 10 MB cada: imagem, áudio, PDF, Word, Excel, PowerPoint, TXT ou CSV.
        {evidencia ? " O que você enviar fica marcado como evidência do responsável." : ""}
      </Nota>
      {excluindo ? (
        <JanelaAcao
          titulo="Excluir arquivo"
          fazer="Excluir"
          perigo
          aoFechar={() => setExcluindo(null)}
          aoFazer={async () => {
            try {
              await chamarApi("/agenda/arquivos/" + encodeURIComponent(excluindo.id), { metodo: "DELETE" });
              setEstado("Arquivo excluído.");
              await ler();
              return "";
            } catch (e) {
              return mensagemDe(e);
            }
          }}
        >
          <p>{'Excluir "' + excluindo.nome + '"? Não dá para desfazer.'}</p>
        </JanelaAcao>
      ) : null}
    </JanelaAcao>
  );
}

/** Sem tela ligada, a atividade conclui com a foto ou o arquivo que prova que foi feita (Rodrigo, 27/11/2026). */
export function JanelaProva(p: {
  item: Item;
  atividadeId: string;
  subatividadeId?: string | undefined;
  titulo: string;
  aoFechar: () => void;
}) {
  const a = useAgendaAberta();
  const [arquivos, setArquivos] = useState<File[]>([]);
  return (
    <JanelaAcao
      titulo={p.subatividadeId ? "Prova da subatividade" : "Prova da atividade"}
      subtitulo={p.titulo}
      fazer="Concluir"
      aoFechar={p.aoFechar}
      aoFazer={async () => {
        if (!arquivos.length) return "Anexe a foto ou o arquivo que prova que a atividade foi feita.";
        try {
          const enviados: string[] = [];
          for (const f of arquivos) enviados.push((await enviarArquivo(p.item.id, f)).id);
          return (await a.marcarAtividade(p.item, p.atividadeId, true, enviados[0], p.subatividadeId)).erro ?? "";
        } catch (e) {
          return mensagemDe(e);
        }
      }}
    >
      <label className="botao ag-escolher-arquivo">
        {arquivos.length ? arquivos.map((f) => f.name).join(", ") : "Escolher a foto ou o arquivo"}
        <input
          type="file"
          multiple
          accept={ACEITOS}
          aria-label="Prova"
          onChange={(e) => setArquivos([...(e.target.files ?? [])])}
        />
      </label>
      <Nota>
        Sem tela ligada, a atividade conclui com uma foto ou um arquivo que prove que foi feita. Ele fica nos arquivos
        do compromisso.
      </Nota>
    </JanelaAcao>
  );
}

type LinhaConversa = {
  tipo: string;
  titulo: string;
  subtitulo: string;
  grupoId?: string;
  compromissoId?: string;
  atividadeId?: string;
  naoLidas: number;
  ultima: { autorNome: string; texto: string; em: string } | null;
};
/** Aba Mensagens: os grupos das listas e os chats dos compromissos e das atividades. */
export function Mensagens({
  aoAbrir,
  aoAvisar,
}: {
  aoAbrir: (c: Conversa) => void;
  aoAvisar: (texto: string) => void;
}) {
  const a = useAgendaAberta();
  const [linhas, setLinhas] = useState<LinhaConversa[] | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    chamarApi<{ conversas: LinhaConversa[] }>("/agenda/mensagens/conversas")
      .then((r) => setLinhas(r.conversas))
      .catch((e: unknown) => setErro(e instanceof ErroApi ? e.message : mensagemDe(e)));
  }, []);
  if (erro)
    return (
      <p className="aviso aviso-erro" role="alert">
        {erro}
      </p>
    );
  if (!linhas) return <Nota>Carregando…</Nota>;
  if (!linhas.length)
    return (
      <p className="ag-vazio">
        Nenhuma conversa ainda. Os grupos das suas listas e os chats dos compromissos aparecem aqui.
      </p>
    );
  return (
    <>
      <ul className="ag-itens">
        {linhas.map((c) => (
          <li key={(c.grupoId ?? "") + "|" + (c.compromissoId ?? "") + "|" + (c.atividadeId ?? "")}>
            <button
              type="button"
              className="ag-conversa"
              onClick={() => {
                const grupo = a.lista(c.grupoId ?? "");
                const item = a.item(c.compromissoId ?? "");
                if (c.tipo === "grupo" && grupo) aoAbrir({ grupo });
                else if (item) aoAbrir({ item, atividadeId: c.atividadeId || undefined });
                else aoAvisar("Conversa não encontrada.");
              }}
            >
              <span className="ag-minha-cor" aria-hidden="true">
                <Desenho d={c.tipo === "grupo" ? ICONE.pessoa : TRACO.chat} tamanho={14} />
              </span>
              <span className="ag-conversa-texto">
                <strong>{c.titulo}</strong>
                <small>
                  {c.subtitulo + (c.ultima ? " · " + c.ultima.autorNome + ": " + c.ultima.texto : " · sem mensagens")}
                </small>
              </span>
              <span className="ag-conversa-lado">
                {c.ultima ? <small>{quando(c.ultima.em)}</small> : null}
                {c.naoLidas ? <b className="ag-novas">{c.naoLidas}</b> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Nota>Para conversar sobre uma atividade, toque no balão dela na lista.</Nota>
    </>
  );
}
