import { Fragment, useEffect, useReducer, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Tela } from "../../moldura/Tela";
import { IconeDoCartao } from "../documentos/Documento";
import {
  alternarManualTela,
  concluido,
  criarMenus,
  estadoAuto,
  FASES,
  fmt,
  iso,
  passosDeGrupo,
  passosDeMenu,
  pct,
  plural,
  podeManual,
  telaVencida,
  telasAtrasadas,
  textoMaquina,
  totalTelas,
  vencida,
  type GrupoQ,
  type MenuQ,
  type Passo,
  type TelaQ,
} from "./modelo";
import {
  JanelaEnvio,
  JanelaNovaTela,
  JanelaNovoGrupo,
  JanelaNovoMenu,
  JanelaTrocaGrupo,
  JanelaTrocaMenu,
  JanelaTrocaTela,
  JanelaVerificacao,
  type Feito,
} from "./Janelas";

// Desenvolvimento do Sistema › Equipe de Desenvolvedores: Quadro de Tarefas e Processo de Desenvolvimento (protótipo visual; Washington,
// 03/12/2026). Em React desde a migração (frente 2, entrega 25, 22/12/2026); era dist/prototipo-quadro/ num quadro (iframe) dentro do
// site. Cada cartão abre o seu painel, como antes (o site escondia as abas do protótipo). Nada é salvo: as marcas valem até sair da tela.

/* ---------- ícones (os do menu lateral do sistema; desenho fixo, nada digitado entra aqui) ---------- */
const D_CHECK = "m5 12.5 4.5 4.5L19 7.5";
const D_BAIXO = "m6 9 6 6 6-6";
const D_LAPIS = "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4";
const D_CAL = "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z";
const P_PC = "M3 4h18v12H3zM8 20h8M12 16v4";
const P_DOLAR = "M17 3.5v17M20.2 7.2H16a2.6 2.6 0 0 0 0 5.2h2a2.6 2.6 0 0 1 0 5.2H13.4";
const P_DOC = "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6";
const ICONES_MENU: Record<string, string[]> = {
  vnd: [P_DOLAR, "M6.5 8.5v7M3 12h7"],
  cnt: [P_DOLAR, "M6.5 4v7M3 7.5h7M3 16.5h7"],
  des: [P_DOLAR, "M3 12h7"],
  mer: [P_DOLAR, "M3 12h7"],
  ret: [P_DOLAR, "M3 12h7"],
  res: [P_DOLAR, "M3 9.8h7M3 14.2h7"],
  vg: ["M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  ag: ["M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"],
  en: [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  ],
  av: ["M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"],
};
const ENGRENAGEM =
  "12.00,4.30 13.95,2.19 15.83,2.76 16.28,5.60 17.44,6.56 20.31,6.44 21.24,8.17 19.55,10.50 19.70,12.00 21.81,13.95 21.24,15.83 18.40,16.28 17.44,17.44 17.56,20.31 15.83,21.24 13.50,19.55 12.00,19.70 10.05,21.81 8.17,21.24 7.72,18.40 6.56,17.44 3.69,17.56 2.76,15.83 4.45,13.50 4.30,12.00 2.19,10.05 2.76,8.17 5.60,7.72 6.56,6.56 6.44,3.69 8.17,2.76 10.50,4.45";
const ICONES_GRUPO: Record<string, string> = {
  Relatórios: "M3 3v16a2 2 0 0 0 2 2h16M8 17v-3M13 17V9M18 17V5",
  "Pastas Documentos":
    "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
  API: "M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7",
  Permissões: "M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10zM9 12l2 2 4-4",
  Usuários:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  Diversos: "M4 5h16v14H4zM8 12h.01M12 12h.01M16 12h.01",
  "Design System": "M3 5h18v6H3zM7 5v3M11 5v3M15 5v3M19 5v3M5 21l2-6 8-8 4 4-8 8zM13 9l4 4",
  "Design System Referência": "M4 4h16v16H4zM4 9h16M9 9v11M13 13h4M13 16h4",
  Senhas: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  Empresa: "M3 21V8l6-4v4l6-4v4l6-4v17ZM7 17h2m4 0h2",
};
function caminhoDoGrupo(nome: string): string {
  if (nome.startsWith("Criar / Lançar")) return "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z";
  if (nome.startsWith("Cadastros Geral"))
    return "M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 11h6M9 15h6";
  if (nome.startsWith("Estoque"))
    return "M12 2.5 3.5 6.8v10.4l8.5 4.3 8.5-4.3V6.8zM3.5 6.8 12 11.1l8.5-4.3M12 11.1v10.4";
  return ICONES_GRUPO[nome] ?? P_DOC;
}

function Svg({ ds, className, children }: { ds?: string[]; className?: string; children?: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {(ds ?? []).map((d) => (
        <path key={d} d={d} />
      ))}
      {children}
    </svg>
  );
}
function IconeMenu({ m }: { m: MenuQ }) {
  return (
    <span className="qt-ico-menu" style={{ background: m.cor }} aria-hidden="true">
      {m.id === "cf" ? (
        <Svg>
          <polygon points={ENGRENAGEM} />
          <circle cx="12" cy="12" r="3.2" />
        </Svg>
      ) : (
        <Svg ds={ICONES_MENU[m.id] ?? ICONES_MENU["vg"] ?? []} />
      )}
    </span>
  );
}
function IconeTela({ m, t }: { m: MenuQ; t: TelaQ }) {
  const cod = /^([A-Z]{3}) - /.exec(t.nome);
  return (
    <span className="qt-ico-tela" style={{ background: m.cor }} aria-hidden="true">
      {cod ? cod[1] : <Svg ds={[P_DOC]} />}
    </span>
  );
}
function Chip({ tipo, children }: { tipo: "ok" | "atencao" | "erro" | "neutro"; children: ReactNode }) {
  return <span className={"qt-chip " + tipo}>{children}</span>;
}
function Barra({ valor }: { valor: number }) {
  return (
    <div
      className={"qt-barra" + (valor === 100 ? " cheia" : "")}
      role="progressbar"
      aria-valuenow={valor}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: valor + "%" }} />
    </div>
  );
}
function MarcaMaquina({ p, rotulo, aoTocar }: { p: Passo; rotulo: string; aoTocar: () => void }) {
  const ae = estadoAuto(p);
  const dentro = ae === "ok" ? "m8.4 10.2 2.2 2.2 4.4-4.4" : ae === "falha" ? "M9.5 8l5 5M14.5 8l-5 5" : null;
  return (
    <button
      type="button"
      className="qt-auto-marca"
      data-auto={ae}
      aria-label={rotulo + " (ver a verificação)"}
      onClick={aoTocar}
    >
      <Svg ds={dentro ? [P_PC, dentro] : [P_PC]} className="qt-ico-pc" />
    </button>
  );
}
function Prazo({
  valor,
  vencido,
  rotulo,
  aoMudar,
}: {
  valor: string | null;
  vencido: boolean;
  rotulo: string;
  aoMudar: (v: string | null) => void;
}) {
  return (
    <label className={"qt-prazo" + (valor ? "" : " indefinido") + (vencido ? " vencido" : "")}>
      <Svg ds={[D_CAL]} />
      {valor ? fmt(valor) : "a definir"}
      <input type="date" value={valor ?? ""} aria-label={rotulo} onChange={(e) => aoMudar(e.target.value || null)} />
    </label>
  );
}
function Responsavel({ nome, rotulo, aoTocar }: { nome: string; rotulo: string; aoTocar: () => void }) {
  return (
    <button
      type="button"
      className="qt-resp"
      aria-label={rotulo}
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        aoTocar();
      }}
    >
      {nome}
      <Svg ds={[D_LAPIS]} />
    </button>
  );
}

type JanelaAberta =
  | { tipo: "tela" | "grupo" | "menu" | "envio" }
  | { tipo: "verificacao"; tela: TelaQ; fase: number }
  | { tipo: "trocaMenu"; menu: MenuQ }
  | { tipo: "trocaGrupo"; menu: MenuQ; grupo: GrupoQ }
  | { tipo: "trocaTela"; tela: TelaQ };

/** O estado do protótipo (só na memória da tela) e as janelas, os mesmos para os dois painéis. */
function useQuadro() {
  const hoje = useRef(iso(new Date())).current;
  const [menus] = useState(() => criarMenus(hoje));
  const [, redesenhar] = useReducer((x: number) => x + 1, 0);
  const [janela, setJanela] = useState<JanelaAberta | null>(null);
  const [aviso, setAviso] = useState("");
  const [destaque, setDestaque] = useState<GrupoQ | TelaQ | null>(null);
  // O quadro abre recolhido (os menus do primeiro plano e todos os grupos).
  const colapsados = useRef(new Set(menus.filter((m) => !m.segundo).map((m) => m.id))).current;
  const gcolapsados = useRef(new Set(menus.flatMap((m) => m.grupos))).current;

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(""), 12000);
    return () => window.clearTimeout(t);
  }, [aviso]);
  useEffect(() => {
    if (!destaque) return;
    document.querySelector("tr.qt-destaque")?.scrollIntoView({ block: "nearest" });
    const t = window.setTimeout(() => setDestaque(null), 5000);
    return () => window.clearTimeout(t);
  }, [destaque]);

  function feito(f: Feito) {
    setJanela(null);
    if (f.abrirMenu) colapsados.delete(f.abrirMenu);
    if (f.abrirGrupo) gcolapsados.delete(f.abrirGrupo);
    if (f.destaque !== undefined) setDestaque(f.destaque);
    setAviso(f.aviso);
    redesenhar();
  }
  const fechar = () => setJanela(null);
  const janelas =
    janela === null ? null : janela.tipo === "tela" ? (
      <JanelaNovaTela menus={menus} aoFechar={fechar} aoFeito={feito} />
    ) : janela.tipo === "grupo" ? (
      <JanelaNovoGrupo menus={menus} aoFechar={fechar} aoFeito={feito} />
    ) : janela.tipo === "menu" ? (
      <JanelaNovoMenu menus={menus} aoFechar={fechar} aoFeito={feito} />
    ) : janela.tipo === "envio" ? (
      <JanelaEnvio menus={menus} hoje={hoje} aoFechar={fechar} aoFeito={feito} />
    ) : janela.tipo === "verificacao" ? (
      <JanelaVerificacao tela={janela.tela} fase={janela.fase} aoFechar={fechar} />
    ) : janela.tipo === "trocaMenu" ? (
      <JanelaTrocaMenu menu={janela.menu} aoFechar={fechar} aoFeito={feito} />
    ) : janela.tipo === "trocaGrupo" ? (
      <JanelaTrocaGrupo menu={janela.menu} grupo={janela.grupo} aoFechar={fechar} aoFeito={feito} />
    ) : janela.tipo === "trocaTela" ? (
      <JanelaTrocaTela tela={janela.tela} aoFechar={fechar} aoFeito={feito} />
    ) : null;
  return { hoje, menus, redesenhar, setJanela, aviso, destaque, colapsados, gcolapsados, janelas };
}
type Quadro = ReturnType<typeof useQuadro>;

/** O aviso do protótipo e os quatro botões que simulam o sistema (o mesmo nos dois painéis). */
function AvisoDoPrototipo({ q }: { q: Quadro }) {
  return (
    <div className="qt-aviso-prototipo" role="note">
      <strong>Protótipo visual.</strong> Dados de exemplo; nada é salvo, nenhuma tabela foi criada. As marcas só valem
      até sair da tela.
      <div className="qt-aviso-simula">
        <span>Só nesta demonstração, simular o sistema criando:</span>
        <button type="button" className="qt-btn" onClick={() => q.setJanela({ tipo: "tela" })}>
          Uma tela nova
        </button>
        <button type="button" className="qt-btn" onClick={() => q.setJanela({ tipo: "grupo" })}>
          Um grupo novo
        </button>
        <button type="button" className="qt-btn" onClick={() => q.setJanela({ tipo: "menu" })}>
          Um menu novo
        </button>
        <button type="button" className="qt-btn" onClick={() => q.setJanela({ tipo: "envio" })}>
          Um envio de código
        </button>
      </div>
    </div>
  );
}

function Moldura({
  q,
  titulo,
  subtitulo,
  selo,
  children,
}: {
  q: Quadro;
  titulo: string;
  subtitulo: string;
  selo: ReactNode;
  children: ReactNode;
}) {
  return (
    <Tela origem="formularios" titulo={titulo} subtitulo={subtitulo} selo={<IconeDoCartao>{selo}</IconeDoCartao>}>
      <div className="qt">
        <AvisoDoPrototipo q={q} />
        {children}
        {q.aviso ? (
          <p className="qt-acao-aviso" role="status">
            {q.aviso}
          </p>
        ) : null}
        {q.janelas}
      </div>
    </Tela>
  );
}

/* ---------- Painel 1: quadro. Blocos por MENU; uma linha por GRUPO; as telas com as seis fases ---------- */
function CelulasTela({ q, t }: { q: Quadro; t: TelaQ }) {
  return (
    <>
      {FASES.map((f, i) => {
        const p = t.passos[i];
        if (!p) return null;
        const pode = podeManual(t, i);
        const estado = concluido(p) ? "feito" : pode ? "livre" : "travado";
        const rotulo = "Fase " + (i + 1) + ", " + f.longa + ", " + t.nome;
        return (
          <td key={f.curta} className="qt-c-fase" data-rotulo={i + 1 + " " + f.curta}>
            <div className="qt-duplo">
              <MarcaMaquina
                p={p}
                rotulo={rotulo + ": máquina " + textoMaquina(p)}
                aoTocar={() => q.setJanela({ tipo: "verificacao", tela: t, fase: i })}
              />
              <button
                type="button"
                className="qt-fase-cel"
                data-estado={estado}
                disabled={estado === "travado"}
                aria-label={
                  rotulo +
                  ": manual " +
                  (concluido(p) ? "feito" : pode ? "pendente, pode marcar" : "bloqueado, a máquina precisa estar verde")
                }
                onClick={() => {
                  alternarManualTela(t, i);
                  q.redesenhar();
                }}
              >
                <span className="qt-marca" aria-hidden="true">
                  <Svg ds={[D_CHECK]} />
                </span>
              </button>
            </div>
          </td>
        );
      })}
    </>
  );
}

function Seta({ aberto, rotulo }: { aberto: boolean; rotulo: string }) {
  return (
    <button type="button" className="qt-gseta" aria-expanded={aberto} aria-label={rotulo}>
      <Svg ds={[D_BAIXO]} className="qt-seta" />
    </button>
  );
}

function LinhaMenu({ q, m }: { q: Quadro; m: MenuQ }) {
  const aberto = !q.colapsados.has(m.id);
  const p = pct(passosDeMenu(m));
  const atras = telasAtrasadas(m.grupos, q.hoje);
  const alternar = () => {
    if (aberto) q.colapsados.add(m.id);
    else q.colapsados.delete(m.id);
    q.redesenhar();
  };
  return (
    <tr className="qt-grupo-linha">
      <td colSpan={9}>
        <div className="qt-gcab" onClick={alternar}>
          <IconeMenu m={m} />
          <div className="qt-gcab-texto">
            <b>{m.nome}</b>
            <div className="qt-gcab-sub">
              <span>
                {m.cod +
                  " · " +
                  plural(m.grupos.length, "grupo", "grupos") +
                  " · " +
                  plural(totalTelas(m), "tela", "telas") +
                  " · Responsável:"}
              </span>
              <Responsavel
                nome={m.resp}
                rotulo={"Trocar o responsável do menu " + m.nome + " (hoje " + m.resp + ")"}
                aoTocar={() => q.setJanela({ tipo: "trocaMenu", menu: m })}
              />
            </div>
          </div>
          <div className="qt-gcab-status">
            {atras ? <Chip tipo="erro">{plural(atras, "tela atrasada", "telas atrasadas")}</Chip> : null}
            <span className="qt-gcab-prog">
              <Barra valor={p} />
              <span>{p + "%"}</span>
            </span>
          </div>
          <Seta aberto={aberto} rotulo={(aberto ? "Recolher " : "Expandir ") + m.nome} />
        </div>
      </td>
    </tr>
  );
}

function LinhaGrupo({ q, m, g }: { q: Quadro; m: MenuQ; g: GrupoQ }) {
  const venc = vencida(g, q.hoje);
  const aberto = !q.gcolapsados.has(g);
  const p = pct(passosDeGrupo(g));
  const atras = telasAtrasadas([g], q.hoje);
  const alternar = () => {
    if (aberto) q.gcolapsados.add(g);
    else q.gcolapsados.delete(g);
    q.redesenhar();
  };
  return (
    <tr className={"qt-grupo-item" + (q.destaque === g ? " qt-destaque" : "")}>
      <td colSpan={9}>
        <div className="qt-gcab qt-gcab-grupo" onClick={g.telas.length ? alternar : undefined}>
          <span className="qt-ico-grupo" style={{ color: m.cor }} aria-hidden="true">
            <Svg ds={[caminhoDoGrupo(g.nome)]} />
          </span>
          <div className="qt-gcab-texto">
            <b>{g.nome}</b>
            <div className="qt-gcab-sub">
              <span>{plural(g.telas.length, "tela", "telas") + " · Responsável:"}</span>
              <Responsavel
                nome={g.resp}
                rotulo={"Trocar o responsável do grupo " + g.nome + " (hoje " + g.resp + ")"}
                aoTocar={() => q.setJanela({ tipo: "trocaGrupo", menu: m, grupo: g })}
              />
              {venc ? <Chip tipo="erro">Atrasado</Chip> : g.telas.length ? null : <Chip tipo="neutro">Sem telas</Chip>}
            </div>
          </div>
          <div className="qt-gcab-status">
            <span className="qt-gcab-prazo" onClick={(e) => e.stopPropagation()}>
              <Prazo
                valor={g.prazo}
                vencido={venc}
                rotulo={"Prazo do grupo " + g.nome + " de " + m.nome}
                aoMudar={(v) => {
                  g.prazo = v;
                  q.redesenhar();
                }}
              />
            </span>
            {atras ? <Chip tipo="erro">{plural(atras, "tela atrasada", "telas atrasadas")}</Chip> : null}
            <span className="qt-gcab-prog">
              <Barra valor={p} />
              <span>{p + "%"}</span>
            </span>
          </div>
          {g.telas.length ? (
            <Seta aberto={aberto} rotulo={(aberto ? "Recolher as telas de " : "Mostrar as telas de ") + g.nome} />
          ) : (
            <span className="qt-gseta-vazio" />
          )}
        </div>
      </td>
    </tr>
  );
}

function LinhaTela({ q, m, t }: { q: Quadro; m: MenuQ; t: TelaQ }) {
  const venc = telaVencida(t, q.hoje);
  return (
    <tr className={"qt-tela-linha" + (q.destaque === t ? " qt-destaque" : "")}>
      <td className="qt-c-menu">
        <div className="qt-cel">
          <IconeTela m={m} t={t} />
          <div className="qt-cel-texto">
            <b>{t.nome}</b>
            {venc ? <Chip tipo="erro">Atrasado</Chip> : null}
          </div>
        </div>
      </td>
      <td className="qt-c-resp">
        <Responsavel
          nome={t.resp}
          rotulo={"Trocar o responsável da tela " + t.nome + " (hoje " + t.resp + ")"}
          aoTocar={() => q.setJanela({ tipo: "trocaTela", tela: t })}
        />
      </td>
      <td className="qt-c-prazo">
        <Prazo
          valor={t.prazo}
          vencido={venc}
          rotulo={"Prazo da tela " + t.nome}
          aoMudar={(v) => {
            t.prazo = v;
            q.redesenhar();
          }}
        />
      </td>
      <CelulasTela q={q} t={t} />
    </tr>
  );
}

function Filtro({
  id,
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: [string, string][];
  aoMudar: (v: string) => void;
}) {
  return (
    <label htmlFor={id}>
      {rotulo}
      <select id={id} value={valor} onChange={(e) => aoMudar(e.target.value)}>
        <option value="">Todos</option>
        {opcoes.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

export function QuadroTarefas() {
  const q = useQuadro();
  const [filtroMenu, setFiltroMenu] = useState("");
  const [filtroResp, setFiltroResp] = useState("");
  const primeiros = q.menus.filter((m) => !m.segundo);
  const opcoesMenu: [string, string][] = primeiros.map((m) => [m.id, m.nome]);
  const opcoesResp: [string, string][] = [...new Set(primeiros.flatMap((m) => m.grupos.map((g) => g.resp)))].map(
    (r) => [r, r],
  );
  // Uma opção que sumiu (ex.: o responsável trocou) volta para "Todos", como o protótipo.
  const fm = opcoesMenu.some(([v]) => v === filtroMenu) ? filtroMenu : "";
  const fr = opcoesResp.some(([v]) => v === filtroResp) ? filtroResp : "";
  const segundo = q.menus.filter((m) => m.segundo).map((m) => m.nome.split(" · ")[0]);

  const linhas: ReactNode[] = [];
  for (const m of primeiros.filter((x) => !fm || x.id === fm)) {
    const gs = m.grupos.filter((g) => !fr || g.resp === fr || g.telas.some((t) => t.resp === fr));
    if (!gs.length && (fr || m.grupos.length)) continue;
    linhas.push(<LinhaMenu key={m.id} q={q} m={m} />);
    if (q.colapsados.has(m.id)) continue;
    gs.forEach((g, gi) => {
      linhas.push(
        <Fragment key={m.id + ":" + gi}>
          <LinhaGrupo q={q} m={m} g={g} />
          {q.gcolapsados.has(g)
            ? null
            : g.telas.filter((t) => !fr || t.resp === fr).map((t, ti) => <LinhaTela key={ti} q={q} m={m} t={t} />)}
        </Fragment>,
      );
    });
  }

  return (
    <Moldura
      q={q}
      titulo="Quadro de Tarefas"
      subtitulo="Desenvolvimento do Sistema · Equipe de Desenvolvedores"
      selo={<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17" />}
    >
      <section className="qt-quadro" aria-label="Etapas">
        <h2 className="qt-quadro-titulo">Etapas</h2>
        <p className="qt-fases-texto">{"Fases: " + FASES.map((f, i) => i + 1 + " " + f.longa).join(" · ") + "."}</p>
        <div className="qt-acoes">
          <button
            type="button"
            className="qt-btn"
            onClick={() => {
              q.colapsados.clear();
              q.gcolapsados.clear();
              q.redesenhar();
            }}
          >
            Expandir tudo
          </button>
          <button
            type="button"
            className="qt-btn"
            onClick={() => {
              for (const m of q.menus) {
                if (!m.segundo) q.colapsados.add(m.id);
                for (const g of m.grupos) q.gcolapsados.add(g);
              }
              q.redesenhar();
            }}
          >
            Recolher tudo
          </button>
          <button
            type="button"
            className="qt-btn"
            onClick={() => {
              q.colapsados.clear();
              for (const g of q.menus.flatMap((m) => m.grupos)) q.gcolapsados.add(g);
              q.redesenhar();
            }}
          >
            Só os grupos
          </button>
        </div>
        <div className="qt-filtros">
          <Filtro id="q-menu" rotulo="Menu" valor={fm} opcoes={opcoesMenu} aoMudar={setFiltroMenu} />
          <Filtro id="q-resp" rotulo="Responsável" valor={fr} opcoes={opcoesResp} aoMudar={setFiltroResp} />
        </div>
        <table className="qt-tabela">
          <thead>
            <tr>
              <th className="qt-c-menu" scope="col">
                Grupo
              </th>
              <th className="qt-c-resp" scope="col">
                Responsável
              </th>
              <th className="qt-c-prazo" scope="col">
                Prazo
              </th>
              {FASES.map((f, i) => (
                <th key={f.curta} className="qt-c-fase" scope="col" title={f.longa}>
                  <div>{i + 1 + " " + f.curta}</div>
                  <span className="qt-leg-duplo" aria-hidden="true">
                    <Svg ds={[P_PC]} />
                    <Svg ds={[D_CHECK]} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.length ? (
              linhas
            ) : (
              <tr>
                <td className="qt-vazio" colSpan={9}>
                  Nenhum grupo com esses filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="qt-quadro-nota">{"Segundo plano (quem concluir primeiro assume): " + segundo.join(", ") + "."}</p>
        <p className="qt-quadro-nota">
          Menu, grupo e tela seguem o menu lateral do sistema. O menu tem um responsável; o grupo e a tela herdam dele,
          e ninguém escolhe por tela. O status de conclusão (telas atrasadas e percentual) é do menu e do grupo; as
          fases marcáveis, com responsável e prazo, são só das telas, em linhas próprias (a seta do grupo, na mesma
          coluna da seta do menu, mostra ou esconde as telas). O quadro abre recolhido; os ícones são os do menu lateral
          do sistema (a tela leva o código do cartão). Na troca (lápis ao lado do menu, do grupo ou da tela) você
          escolhe se vale para tudo ou só para o que marcar. Tela, grupo e menu novos entram aqui sozinhos, sem
          cadastro. Em cada fase da tela vêm dois checks, nesta ordem: primeiro o da máquina (ícone de computador,
          automático e só leitura: o pipeline roda a cada envio de código), depois o manual (círculo com check), que só
          pode ser marcado com o da máquina verde. A fase só conta como concluída com os dois verdes, e só então a
          próxima é liberada; se a máquina reprovar, o check dela fica vermelho, o manual desmarca e a tarefa volta para
          pendente. O percentual do grupo e do menu soma as telas. O prazo fica &quot;a definir&quot; até o responsável
          preencher; grupo com prazo vencido e não concluído aparece em destaque, com o texto &quot;Atrasado&quot;.
          Desmarcar o manual de uma fase também desmarca o manual das seguintes.
        </p>
      </section>
    </Moldura>
  );
}

/* ---------- Painel 2: processo de desenvolvimento = o dashboard (percentual geral e por fase) ---------- */
export function ProcessoDesenvolvimento() {
  const q = useQuadro();
  const todos = q.menus.flatMap(passosDeMenu);
  const geral = pct(todos);
  return (
    <Moldura
      q={q}
      titulo="Processo de Desenvolvimento"
      subtitulo="Desenvolvimento do Sistema · Equipe de Desenvolvedores"
      selo={
        <>
          <path d="M12 14l4-4" />
          <path d="M3.5 18a9 9 0 1 1 17 0" />
        </>
      }
    >
      <section className="qt-quadro" aria-label="Percentual de conclusão">
        <h2 className="qt-quadro-titulo">Percentual de conclusão</h2>
        <div className="qt-geral">
          <div className="qt-geral-topo">
            <b>{geral + "%"}</b>
            <span>
              {"geral · " +
                todos.filter(concluido).length +
                " de " +
                todos.length +
                " passos concluídos (máquina + manual)"}
            </span>
          </div>
          <Barra valor={geral} />
          <div className="qt-fases">
            {FASES.map((f, i) => {
              const ps = todos.filter((p) => p.fase === i + 1);
              const v = pct(ps);
              return (
                <div key={f.curta} className="qt-fase">
                  <small>{i + 1 + "ª fase · " + f.curta}</small>
                  <b>{v + "%"}</b>
                  <Barra valor={v} />
                  <span className="qt-suave">{ps.filter(concluido).length + " de " + ps.length + " passos"}</span>
                </div>
              );
            })}
          </div>
        </div>
        <p className="qt-quadro-nota">
          Todos os passos de todas as telas somam 100%. Um passo só conta como concluído com os dois checks verdes,
          nesta ordem: primeiro o automático (da máquina), depois o manual.
        </p>
      </section>
    </Moldura>
  );
}
