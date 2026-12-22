import type { PreviaTransferenciaAgenda } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { useSessao } from "../sessao/sessao";
import { Secao, Select } from "./produto/Partes";

// Agenda · Atividades › Levar a Agenda para o servidor (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seções 4 e 5; migração da Agenda para
// React, parte 2, 22/12/2026). Uma vez por empresa, o administrador vê a prévia (contagens e o que vai para conferir depois), escolhe o
// gestor dos compromissos feitos antes do login e confirma. O servidor lê o próprio documento, confere a soma e não apaga nada
// (transferencia.service.ts). Quem não é administrador vê o aviso de espera. Era dist/agenda/transferencia.js, com os mesmos textos.
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; p: PreviaTransferenciaAgenda };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const NUMEROS: readonly (readonly [string, string])[] = [
  ["listas", "Listas"],
  ["itens", "Compromissos"],
  ["concluidos", "Concluídos"],
  ["notas", "Avaliações"],
  ["relacoes", "Ligações do mapa"],
  ["subtarefas", "Atividades"],
];
const AGENDA = "/index.html#/agenda/agenda";

export function AgendaTransferencia() {
  const perfil = useSessao();
  const admin = perfil.papel === "administrador";
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [gestor, setGestor] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [feita, setFeita] = useState(false);

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      const p = await chamarApi<PreviaTransferenciaAgenda>("/agenda/transferencia");
      setCarga({ situacao: "pronta", p });
      // Gestor: quem está levando, se for conta ativa; senão, a primeira conta.
      setGestor(p.pessoas.some((x) => x.id === perfil.usuarioId) ? perfil.usuarioId : (p.pessoas[0]?.id ?? ""));
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, [perfil.usuarioId]);
  useEffect(() => {
    if (admin) void ler();
  }, [admin, ler]);

  const p = carga.situacao === "pronta" ? carga.p : null;
  const c = p?.contagens ?? {};
  const usosTeste = (p?.idsSemConta ?? []).reduce((n, x) => n + (x.usos || 0), 0);

  async function levar() {
    if (!p) return;
    setOcupado(true);
    setAviso("");
    try {
      await chamarApi("/agenda/transferencia", {
        metodo: "POST",
        corpo: { documentoVersao: p.documento.versao, gestorSemCriador: gestor },
      });
      setConfirmando(false);
      setFeita(true);
    } catch (e) {
      // Recusada (a Agenda antiga mudou, ou a conferência não fechou): nada mudou; o aviso fica e a prévia é lida de novo.
      setAviso(mensagemDe(e));
      setConfirmando(false);
      void ler();
    } finally {
      setOcupado(false);
    }
  }

  const podeLevar = Boolean(p && p.somaFecha && gestor);
  const acoes =
    !admin || !p || feita ? null : confirmando ? (
      <>
        <button type="button" className="botao" onClick={() => setConfirmando(false)}>
          Cancelar
        </button>
        <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void levar()}>
          {ocupado ? "Levando…" : "Levar"}
        </button>
      </>
    ) : (
      <button
        type="button"
        className="botao botao-cheio"
        disabled={!podeLevar}
        onClick={() => {
          setAviso("");
          setConfirmando(true);
        }}
      >
        Levar a Agenda para o servidor
      </button>
    );

  return (
    <Tela origem="agenda" titulo="Levar a Agenda para o servidor" subtitulo="Agenda · Atividades" acoes={acoes}>
      {aviso ? (
        <p className="aviso aviso-erro" role="alert">
          {aviso}
        </p>
      ) : null}
      {!admin ? (
        <Secao titulo="A Agenda está sendo levada para o servidor.">
          <p className="texto-suave">Volte em alguns minutos. Nada do que já existe se perde.</p>
        </Secao>
      ) : feita ? (
        <Secao titulo="A Agenda está no servidor.">
          <p className="texto-suave">
            Cada compromisso agora fica guardado no servidor. A Agenda antiga não foi apagada.
          </p>
          <a className="botao botao-cheio" href={AGENDA}>
            Abrir a Agenda
          </a>
        </Secao>
      ) : carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando a prévia…
        </p>
      ) : carga.situacao === "erro" ? (
        <Secao titulo="Não deu para carregar">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : !p ? null : confirmando ? (
        <Secao titulo="Levar a Agenda para o servidor">
          <p className="texto-suave">
            {"Confirmar? " +
              (c["itens"] || 0) +
              " compromisso(s) e " +
              (c["listas"] || 0) +
              " lista(s) vão para o servidor. Se a conferência não fechar, nada muda."}
          </p>
        </Secao>
      ) : (
        <>
          {p.jaTransferida ? (
            <p className="aviso aviso-ok" role="status">
              A Agenda já está no servidor. Levar de novo não duplica nem desfaz o que foi mexido depois.
            </p>
          ) : null}
          <Secao
            titulo="Levar a Agenda para o servidor"
            sub="A partir daqui, cada compromisso fica guardado no servidor e cada pessoa só recebe o que participa. A Agenda antiga não é apagada."
          >
            <ul className="levar-numeros" aria-label="O que vai para o servidor">
              {NUMEROS.map(([k, rotulo]) => (
                <li key={k} className="levar-numero">
                  <b>{String(c[k] || 0)}</b>
                  <small>{rotulo}</small>
                </li>
              ))}
            </ul>
          </Secao>
          <Secao titulo="Quem fica com o quê">
            <Campo
              rotulo="Gestor dos compromissos sem criador"
              dica={
                p.itensSemCriador +
                " compromisso(s) foram feitos antes do login e hoje ficam abertos a todos. Escolha quem passa a ser o gestor deles."
              }
            >
              {(a) => (
                <Select
                  id={a.id}
                  extra={a["aria-describedby"] ? { "aria-describedby": a["aria-describedby"] } : {}}
                  valor={gestor}
                  opcoes={p.pessoas.map((x) => [x.id, x.nome] as const)}
                  aoMudar={setGestor}
                />
              )}
            </Campo>
            <p className="texto-suave">
              {usosTeste
                ? "As pessoas de teste (José · Compras, Rodrigo · Gerência, Ana · Estoque) aparecem " +
                  usosTeste +
                  " vez(es) nos compromissos e ficam de fora: não viram pessoas da Agenda nem dão acesso a nada."
                : "Todas as pessoas dos compromissos já são contas da empresa."}
            </p>
          </Secao>
          <Secao titulo={"Para conferir depois (" + p.pendencias.length + ")"}>
            {p.pendencias.length ? (
              <ul className="levar-pendencias">
                {p.pendencias.slice(0, 200).map((x, i) => (
                  <li key={i}>{(x.titulo ? x.titulo + ": " : "") + x.detalhe}</li>
                ))}
              </ul>
            ) : (
              <p className="texto-suave">Nada a ajustar.</p>
            )}
            {p.pendencias.length > 200 ? (
              <p className="texto-suave">{"Mostrando 200 de " + p.pendencias.length + "."}</p>
            ) : null}
            {p.orfaos.mensagens || p.orfaos.arquivos ? (
              <p className="texto-suave">
                {p.orfaos.mensagens +
                  " mensagem(ns) e " +
                  p.orfaos.arquivos +
                  " arquivo(s) do chat são de compromissos que não existem mais. Ficam guardados."}
              </p>
            ) : null}
            {p.perdidosEmConflito.length ? (
              <>
                <p className="texto-suave">
                  Compromissos que apareceram em gravações recusadas por conflito e não estão na Agenda (ficam guardados
                  no histórico):
                </p>
                <ul className="levar-pendencias">
                  {p.perdidosEmConflito.slice(0, 50).map((x) => (
                    <li key={x.id}>{x.titulo || x.id}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </Secao>
          {!p.somaFecha ? (
            <p className="aviso aviso-erro" role="alert">
              A conferência da prévia não fechou. Avise o suporte antes de levar.
            </p>
          ) : null}
        </>
      )}
    </Tela>
  );
}
