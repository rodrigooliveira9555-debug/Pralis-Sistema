import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { ChecklistResposta, Responsavel } from "@cicluz/shared/dp/checklist.ts";
import type { PecasDoSite, Pessoa } from "../../site/globais.ts";
import type { Vista } from "../../site/vista.ts";
import { dobrar } from "../../site/formato.ts";
import { lerChecklist } from "../../api/dp.ts";
import { CampoBusca } from "../../componentes/Campos.tsx";
import { Barra } from "../pessoas/Pecas.tsx";
import { feitos } from "../pessoas/regras.ts";
import { Ficha, ListaEmAberto } from "./Tabelas.tsx";
import { JanelaItem } from "./JanelaItem.tsx";
import { chave, fraseDoResumo, indexar, resumo as resumir, type ItemTela, type Manuais } from "./regras.ts";
import type { Abertura, ConfigChecklist, Controle, Extra } from "./tipos.ts";

// Tela de checklist do DP (Admissão e Desligamento): a ficha da pessoa, a lista "em aberto" e a janela do item. Lê e grava em
// /api/dp/checklist (a situação que tem fonte nunca é copiada: vem das pessoas do site, CicluzPeople). As pessoas moram fora do
// React (dist/people.js); por isso a tela repinta (repintar) quando o site avisa que elas mudaram.

export function ChecklistTela({
  cfg,
  vista,
  pecas,
  registrar,
}: {
  cfg: ConfigChecklist;
  vista: Vista;
  pecas: PecasDoSite;
  registrar: (abrir: (o?: Abertura) => Promise<void>) => void;
}) {
  const P = pecas.pessoas;
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const [manuais, setManuais] = useState<Manuais>(new Map());
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [extra, setExtra] = useState<Extra>({ devolucoes: [] });
  const [status, setStatus] = useState("");
  const [aviso, setAviso] = useState("");
  const [busca, setBusca] = useState("");
  const [selecionado, setSelecionado] = useState("");
  const [janela, setJanela] = useState<ReactNode>(null);
  const buscaRef = useRef<HTMLInputElement>(null);
  const fichaRef = useRef<HTMLDivElement>(null);
  const lendo = useRef<Promise<string> | null>(null);

  const aplicar = useCallback((d: ChecklistResposta) => {
    setManuais(indexar(d.itens));
    setResponsaveis(d.responsaveis);
    setExtra({ devolucoes: d.devolucoes ?? [] });
  }, []);
  const situacao = (p: Pessoa, def: ItemTela, m: Parameters<ConfigChecklist["situacao"]>[3]) =>
    cfg.situacao(P, p, def, m, extra);
  const resumo = (p: Pessoa) => resumir(p, cfg.itens, manuais, situacao);
  const nomeDe = (id: string) => responsaveis.find((r) => r.id === id)?.nome || "Conta inativa";
  const repintar = (mensagem?: string) => {
    P.load();
    pintar();
    if (mensagem) setStatus(mensagem);
  };
  const ctl: Controle = {
    P,
    repintar,
    resumo,
    abrirJanela: setJanela,
    fecharJanela: () => setJanela(null),
    extra,
    aplicar: (d, mensagem) => {
      aplicar(d);
      setStatus(mensagem);
    },
  };

  /** Lê o checklist do servidor uma vez por vez; devolve o erro da leitura ("" quando leu). */
  const carregar = useCallback(() => {
    if (!lendo.current)
      lendo.current = lerChecklist(cfg.processo)
        .then((d) => {
          if (d.erro !== undefined) return d.erro;
          aplicar(d.dados);
          return "";
        })
        .finally(() => {
          lendo.current = null;
        });
    return lendo.current;
  }, [cfg.processo, aplicar]);

  // window.showAdmission / window.showDismissal: mostra a tela já com o "Lendo…", lê do servidor e repinta.
  useLayoutEffect(() => {
    registrar(async (o = {}) => {
      vista.mostrar();
      if (buscaRef.current) buscaRef.current.value = "";
      flushSync(() => {
        setStatus("Lendo o checklist no servidor…");
        setAviso("");
        setBusca("");
        setSelecionado(o.personId || "");
        P.load();
        pintar();
      });
      pecas.normalizeHeaderActions(vista.view);
      const erro = await carregar();
      flushSync(() => {
        setStatus("");
        setAviso(erro);
        if (o.personId) setSelecionado(o.personId);
        P.load();
        pintar();
      });
    });
  }, [registrar, vista, pecas, P, carregar]);

  // Gravação em outra tela (exame, período, desligamento, documentos, uniformes) refaz o checklist aberto.
  useEffect(() => {
    const refazer = () => {
      if (!vista.visivel()) return;
      P.load();
      pintar();
    };
    window.addEventListener("cicluz-pessoas-atualizadas", refazer);
    window.addEventListener("cicluz-uniformes-atualizados", refazer);
    return () => {
      window.removeEventListener("cicluz-pessoas-atualizadas", refazer);
      window.removeEventListener("cicluz-uniformes-atualizados", refazer);
    };
  }, [vista, P]);

  const pessoas = cfg.pessoas(P);
  const q = dobrar(busca);
  const opcoes = pessoas.filter((p) => p.id === selecionado || dobrar(p.name).includes(q));
  const pessoa = opcoes.some((p) => p.id === selecionado) ? P.byId(selecionado) : undefined;
  const r = pessoa ? resumo(pessoa) : null;
  const abertas = pessoas.map((p) => ({ p, r: resumo(p) })).filter((x) => cfg.emAberto(x.p, x.r));
  const Topo = cfg.Topo;
  const Resumo = cfg.Resumo;

  const editar = (p: Pessoa, def: ItemTela) =>
    setJanela(
      <JanelaItem
        key={chave(p.id, def.id)}
        pessoa={p}
        def={def}
        manual={manuais.get(chave(p.id, def.id)) ?? null}
        responsaveis={responsaveis}
        processo={cfg.processo}
        aoGravar={(d, mensagem) => {
          aplicar(d);
          setStatus(mensagem);
        }}
        aoFechar={() => setJanela(null)}
        depois={() => {
          setSelecionado(p.id);
          repintar();
        }}
      />,
    );
  const ver = (p: Pessoa) => {
    if (buscaRef.current) buscaRef.current.value = "";
    flushSync(() => {
      setBusca("");
      setSelecionado(p.id);
    });
    fichaRef.current?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="form-note">{cfg.nota}</div>
      <p className="profiles-error" role="alert">
        {aviso}
      </p>
      <p className="profiles-note" role="status">
        {status}
      </p>
      {Resumo && !pessoa ? <Resumo pessoas={pessoas} abertas={abertas} ctl={ctl} /> : null}
      <div className="form-fields uniforms-selector">
        <CampoBusca
          nome="Colaborador"
          dicaBusca="Buscar colaborador"
          classe="uniforms-wide"
          buscaRef={buscaRef}
          aoBuscar={setBusca}
          valor={pessoa ? selecionado : ""}
          aoEscolher={setSelecionado}
        >
          <option value="">Selecione a pessoa</option>
          {opcoes.map((p) => (
            <option key={p.id} value={p.id}>
              {cfg.rotulo(P, p)}
            </option>
          ))}
        </CampoBusca>
      </div>
      <div className="people-track" hidden={!pessoa || !Topo}>
        {pessoa && Topo ? <Topo key={pessoa.id} pessoa={pessoa} ctl={ctl} /> : null}
      </div>
      <div className="dp-progresso-pessoa" hidden={!r}>
        {r && pessoa ? (
          <Barra feitos={feitos(r)} total={r.linhas.length} rotulo={cfg.rotuloProgresso + " de " + pessoa.name} />
        ) : null}
        <p className="people-next" aria-live="polite">
          {r ? fraseDoResumo(r, cfg.textoCompleto) : ""}
        </p>
      </div>
      <div ref={fichaRef} className="uniforms-table-wrap" hidden={!pessoa}>
        {pessoa && r ? (
          <Ficha
            pessoa={pessoa}
            resumo={r}
            nomeDe={nomeDe}
            podeEditar={cfg.podeEditar(pessoa)}
            editar={(def) => editar(pessoa, def)}
          />
        ) : null}
      </div>
      <h3 className="uniforms-heading">{cfg.tituloLista}</h3>
      <div className="uniforms-table-wrap">
        <ListaEmAberto
          abertas={abertas}
          total={cfg.itens.length}
          vazio={cfg.vazio}
          rotuloCompleto={cfg.rotuloCompleto}
          rotuloProgresso={cfg.rotuloProgresso}
          ver={ver}
        />
      </div>
      {janela}
    </>
  );
}
