import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  concluido,
  criarGrupo,
  criarMenu,
  criarTela,
  FASES,
  faseAtual,
  fmt,
  itemPorId,
  itensDaFase,
  plural,
  respInicial,
  resumoVerif,
  rodarVerificacao,
  totalTelas,
  USUARIOS,
  type GrupoQ,
  type MenuQ,
  type TelaQ,
} from "./modelo";

// Janelas do Quadro de Tarefas (protótipo): simular o sistema criando tela, grupo ou menu; simular um envio de código; ver a verificação
// da máquina; trocar o responsável. Os textos são os do protótipo antigo (dist/prototipo-quadro/quadro.js). O que a janela muda vale só
// até sair da tela.

/** Resultado de uma janela: o aviso que aparece embaixo e o item novo para destacar no quadro. */
export type Feito = { aviso: string; destaque?: GrupoQ | TelaQ | null; abrirMenu?: string; abrirGrupo?: GrupoQ };
type Base = { aoFechar: () => void; aoFeito: (f: Feito) => void };

function Janela({
  titulo,
  confirmar,
  aoConfirmar,
  aoFechar,
  children,
}: {
  titulo: string;
  confirmar?: string;
  /** Devolve a mensagem de erro, ou null quando deu certo (a janela fecha). */
  aoConfirmar?: () => string | null;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  function enviar(e: FormEvent) {
    e.preventDefault();
    const msg = aoConfirmar ? aoConfirmar() : null;
    if (msg) setErro(msg);
  }
  return (
    <dialog ref={ref} className="qt-dlg" aria-label={titulo} onClose={aoFechar}>
      <form className="qt-dlg-form" onSubmit={enviar}>
        <h2 className="qt-dlg-titulo">{titulo}</h2>
        <div className="qt-campos">
          {children}
          {erro ? (
            <p className="qt-dlg-erro" role="alert">
              {erro}
            </p>
          ) : null}
        </div>
        <div className="qt-dlg-acoes">
          <button type="button" className="qt-btn" onClick={aoFechar}>
            {confirmar ? "Cancelar" : "Fechar"}
          </button>
          {confirmar ? (
            <button type="submit" className="qt-btn qt-primario">
              {confirmar}
            </button>
          ) : null}
        </div>
      </form>
    </dialog>
  );
}

function Escolha({
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  opcoes: [string, string][];
  aoMudar: (v: string) => void;
}) {
  return (
    <label>
      {rotulo}
      <select value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {opcoes.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

function Radios({
  nome,
  valor,
  opcoes,
  aoMudar,
}: {
  nome: string;
  valor: string;
  opcoes: { v: string; t: string }[];
  aoMudar: (v: string) => void;
}) {
  return (
    <div className="qt-escolhas" role="radiogroup">
      {opcoes.map((o) => (
        <label key={o.v} className="qt-escolha">
          <input type="radio" name={nome} value={o.v} checked={valor === o.v} onChange={() => aoMudar(o.v)} />
          <span>{o.t}</span>
        </label>
      ))}
    </div>
  );
}

const OPCOES_USUARIOS: [string, string][] = USUARIOS.map((u) => [u, u]);

export function JanelaNovaTela({ menus, aoFechar, aoFeito }: Base & { menus: MenuQ[] }) {
  const [menuId, setMenuId] = useState(menus[0]?.id ?? "");
  const [grupo, setGrupo] = useState("0");
  const [nome, setNome] = useState("");
  const m = menus.find((x) => x.id === menuId);
  const g = m?.grupos[Number(grupo)];
  return (
    <Janela
      titulo="Simular: o sistema criou uma tela"
      confirmar="Simular criação"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        if (!m || !g) return "Escolha um grupo.";
        const r = criarTela(g, nome);
        if (typeof r === "string") return r;
        aoFeito({
          aviso: `A tela “${r.nome}” entrou no quadro sozinha: ${m.nome} › ${g.nome}. Responsável: ${g.resp} (do grupo). Prazo: a definir. Os seis passos foram criados; só a fase 1 está liberada.`,
          destaque: r,
          abrirMenu: m.id,
          abrirGrupo: g,
        });
        return null;
      }}
    >
      <Escolha
        rotulo="Menu"
        valor={menuId}
        opcoes={menus.map((x) => [x.id, x.nome])}
        aoMudar={(v) => {
          setMenuId(v);
          setGrupo("0");
        }}
      />
      <Escolha
        rotulo="Grupo"
        valor={grupo}
        opcoes={(m?.grupos ?? []).map((x, i) => [String(i), x.nome])}
        aoMudar={setGrupo}
      />
      <label>
        Nome da tela
        <input
          type="text"
          maxLength={70}
          placeholder="Ex.: VND - Fechamento do mês"
          autoComplete="off"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
      </label>
      <p className="qt-dlg-info">
        {g
          ? `Ao ser criada, a tela entra sozinha no quadro com o responsável do grupo (${g.resp}), prazo "a definir" e os seis passos; só a fase 1 fica liberada.`
          : "Este menu ainda não tem grupo para receber a tela."}
      </p>
    </Janela>
  );
}

export function JanelaNovoGrupo({ menus, aoFechar, aoFeito }: Base & { menus: MenuQ[] }) {
  const [menuId, setMenuId] = useState(menus[0]?.id ?? "");
  const [nome, setNome] = useState("");
  const m = menus.find((x) => x.id === menuId);
  return (
    <Janela
      titulo="Simular: o sistema criou um grupo"
      confirmar="Simular criação"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        if (!m) return "Escolha um menu.";
        const r = criarGrupo(m, nome);
        if (typeof r === "string") return r;
        aoFeito({
          aviso: `O grupo “${r.nome}” entrou no quadro sozinho em ${m.nome}, com o responsável do menu (${r.resp}). As telas que nascerem nele herdam o responsável do grupo.`,
          destaque: r,
          abrirMenu: m.id,
        });
        return null;
      }}
    >
      <Escolha rotulo="Menu" valor={menuId} opcoes={menus.map((x) => [x.id, x.nome])} aoMudar={setMenuId} />
      <label>
        Nome do grupo
        <input
          type="text"
          maxLength={60}
          placeholder="Ex.: Conciliação"
          autoComplete="off"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
      </label>
      <p className="qt-dlg-info">
        Ao ser criado, o grupo entra sozinho no quadro com o responsável do menu ({m?.resp}). Para trocar, use o lápis
        ao lado do responsável.
      </p>
    </Janela>
  );
}

export function JanelaNovoMenu({ menus, aoFechar, aoFeito }: Base & { menus: MenuQ[] }) {
  const [nome, setNome] = useState("");
  const [resp, setResp] = useState(USUARIOS[0] ?? "");
  return (
    <Janela
      titulo="Simular: o sistema criou um menu"
      confirmar="Simular criação"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        const r = criarMenu(menus, nome, resp);
        if (typeof r === "string") return r;
        aoFeito({
          aviso: `O menu “${r.nome}” entrou no quadro sozinho, com o responsável ${r.resp}. Os grupos e as telas que nascerem nele herdam esse responsável.`,
          destaque: null,
          abrirMenu: r.id,
        });
        return null;
      }}
    >
      <label>
        Nome do menu
        <input
          type="text"
          maxLength={60}
          placeholder="Ex.: Estoque · Inventário"
          autoComplete="off"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
      </label>
      <Escolha rotulo="Responsável do menu" valor={resp} opcoes={OPCOES_USUARIOS} aoMudar={setResp} />
      <p className="qt-dlg-info">
        O menu novo nasce com o responsável escolhido; os grupos e as telas que nascerem nele herdam esse responsável.
        Dá para trocar depois, escolhendo o alcance.
      </p>
    </Janela>
  );
}

/** Verificação da máquina de uma fase (só leitura): os 7 itens do PDF e as observações com gravidade, status e data. */
export function JanelaVerificacao({ tela, fase, aoFechar }: { tela: TelaQ; fase: number; aoFechar: () => void }) {
  const p = tela.passos[fase];
  if (!p) return null;
  return (
    <Janela titulo={"Verificação da máquina · fase " + p.fase} aoFechar={aoFechar}>
      <p className="qt-dlg-info">{tela.nome + " · " + p.nome + " · " + resumoVerif(p)}</p>
      {p.itens ? (
        <ul className="qt-verif-itens">
          {p.itens.map((r) => (
            <li key={r.id} className="qt-verif-item">
              <span className="qt-verif-r" data-r={r.r} aria-label={r.r === "ok" ? "passou" : "reprovou"}>
                {r.r === "ok" ? "✓" : "✗"}
              </span>
              {itemPorId(r.id).nome}
            </li>
          ))}
        </ul>
      ) : (
        <p className="qt-dlg-info">A máquina ainda não rodou nesta fase.</p>
      )}
      {p.obs.length ? (
        <>
          <p className="qt-dlg-info">Observações</p>
          <ul className="qt-verif-obs">
            {p.obs.map((o, i) => (
              <li key={i}>
                <span className={"qt-chip " + (o.s === "alta" ? "erro" : o.s === "média" ? "atencao" : "neutro")}>
                  {o.t + " · gravidade " + o.s}
                </span>
                <small>{(o.st === "aberta" ? "aberta" : "resolvida") + " · " + fmt(o.data)}</small>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Janela>
  );
}

/** Só para a demonstração: o pipeline é do sistema; aqui se escolhe o resultado de exemplo de um envio de código. */
export function JanelaEnvio({ menus, hoje, aoFechar, aoFeito }: Base & { menus: MenuQ[]; hoje: string }) {
  const comTelas = menus.filter((m) => m.grupos.some((g) => g.telas.length));
  const [menuId, setMenuId] = useState(comTelas[0]?.id ?? "");
  const m = comTelas.find((x) => x.id === menuId);
  const grupos = (m?.grupos ?? []).map((g, i) => [g, i] as const).filter(([g]) => g.telas.length);
  const [grupo, setGrupo] = useState(String(grupos[0]?.[1] ?? 0));
  const g = m?.grupos[Number(grupo)];
  const [tela, setTela] = useState("0");
  const t = g?.telas[Number(tela)];
  const [fase, setFase] = useState(String(t ? faseAtual(t) : 0));
  const [res, setRes] = useState("passa");
  const [marcados, setMarcados] = useState<number[]>([3]);
  const i = Number(fase);

  function trocarTela(novaTela: TelaQ | undefined, valor: string) {
    setTela(valor);
    setFase(String(novaTela ? faseAtual(novaTela) : 0));
    setMarcados([3]);
  }
  function trocarGrupo(valor: string) {
    setGrupo(valor);
    trocarTela(m?.grupos[Number(valor)]?.telas[0], "0");
  }
  function trocarMenu(valor: string) {
    setMenuId(valor);
    const novo = comTelas.find((x) => x.id === valor);
    const primeiro = (novo?.grupos ?? []).findIndex((x) => x.telas.length);
    setGrupo(String(Math.max(0, primeiro)));
    trocarTela(novo?.grupos[Math.max(0, primeiro)]?.telas[0], "0");
  }

  return (
    <Janela
      titulo="Simular: um envio de código"
      confirmar="Simular envio"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        if (!t) return "Escolha uma tela.";
        const ids =
          res === "reprova"
            ? itensDaFase(i)
                .map((x) => x.id)
                .filter((id) => marcados.includes(id))
            : [];
        if (res === "reprova" && !ids.length) return "Marque ao menos um item que reprovou.";
        const passo = t.passos[i];
        const estavaConcluida = passo ? concluido(passo) : false;
        rodarVerificacao(t, i, ids, hoje);
        aoFeito({
          aviso: ids.length
            ? `A máquina reprovou a fase ${i + 1} de “${t.nome}” em ${plural(ids.length, "item", "itens")}. O check dela ficou vermelho, o manual foi desmarcado e a tarefa voltou para pendente${estavaConcluida ? " (estava concluída)" : ""}.`
            : `A máquina aprovou a fase ${i + 1} de “${t.nome}”. ${t.passos[i]?.manual ? "Ela continua concluída." : "Agora o check manual pode ser marcado."}`,
        });
        return null;
      }}
    >
      <Escolha rotulo="Menu" valor={menuId} opcoes={comTelas.map((x) => [x.id, x.nome])} aoMudar={trocarMenu} />
      <Escolha
        rotulo="Grupo"
        valor={grupo}
        opcoes={grupos.map(([x, k]) => [String(k), x.nome])}
        aoMudar={trocarGrupo}
      />
      <Escolha
        rotulo="Tela"
        valor={tela}
        opcoes={(g?.telas ?? []).map((x, k) => [String(k), x.nome])}
        aoMudar={(v) => trocarTela(g?.telas[Number(v)], v)}
      />
      <Escolha
        rotulo="Fase"
        valor={fase}
        opcoes={FASES.slice(0, (t ? faseAtual(t) : 0) + 1).map((f, k) => [
          String(k),
          "Fase " + (k + 1) + " · " + f.passo,
        ])}
        aoMudar={(v) => {
          setFase(v);
          setMarcados([3]);
        }}
      />
      <p className="qt-dlg-info">
        O pipeline roda a cada envio de código para o GitHub e grava o resultado; ninguém marca esse check na tela. A
        fase padrão é a primeira que ainda não está concluída.
      </p>
      <Radios
        nome="res"
        valor={res}
        opcoes={[
          { v: "passa", t: "A máquina aprovou todos os itens" },
          { v: "reprova", t: "A máquina reprovou em alguns itens (marque quais)" },
        ]}
        aoMudar={setRes}
      />
      {res === "reprova" ? (
        <div className="qt-marcas-area">
          <div className="qt-marcas">
            {itensDaFase(i).map((it) => (
              <label key={it.id} className="qt-marca-item">
                <input
                  type="checkbox"
                  checked={marcados.includes(it.id)}
                  onChange={(e) =>
                    setMarcados(e.target.checked ? [...marcados, it.id] : marcados.filter((x) => x !== it.id))
                  }
                />
                <span>{it.nome}</span>
              </label>
            ))}
          </div>
        </div>
      ) : null}
    </Janela>
  );
}

/* ---------- troca de responsável: escolher o alcance ---------- */
type Marcas = { grupos: Set<GrupoQ>; telas: Set<TelaQ> };
const todasAsMarcas = (grupos: GrupoQ[]): Marcas => ({
  grupos: new Set(grupos),
  telas: new Set(grupos.flatMap((g) => g.telas)),
});

/** Lista de marcas para "grupos e telas a escolher". Marcar um grupo marca as telas dele; as telas podem ser desmarcadas uma a uma. */
function ListaMarcas({
  grupos,
  comGrupos,
  marcas,
  aoMudar,
}: {
  grupos: GrupoQ[];
  comGrupos: boolean;
  marcas: Marcas;
  aoMudar: (m: Marcas) => void;
}) {
  return (
    <div className="qt-marcas-area">
      <div className="qt-marcas">
        {grupos.map((g) => (
          <div key={g.nome}>
            {comGrupos ? (
              <label className="qt-marca-item">
                <input
                  type="checkbox"
                  checked={marcas.grupos.has(g)}
                  onChange={(e) => {
                    const gs = new Set(marcas.grupos);
                    const ts = new Set(marcas.telas);
                    if (e.target.checked) gs.add(g);
                    else gs.delete(g);
                    for (const t of g.telas)
                      if (e.target.checked) ts.add(t);
                      else ts.delete(t);
                    aoMudar({ grupos: gs, telas: ts });
                  }}
                />
                <span>{g.nome + " (hoje " + g.resp + ")"}</span>
              </label>
            ) : null}
            {g.telas.map((t) => (
              <label key={t.nome} className="qt-marca-item qt-marca-tela">
                <input
                  type="checkbox"
                  checked={marcas.telas.has(t)}
                  onChange={(e) => {
                    const gs = new Set(marcas.grupos);
                    const ts = new Set(marcas.telas);
                    if (e.target.checked) {
                      ts.add(t);
                      gs.add(g);
                    } else ts.delete(t);
                    aoMudar({ grupos: gs, telas: ts });
                  }}
                />
                <span>{t.nome + " (hoje " + t.resp + ")"}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** GRUPO (lápis da linha): o grupo e todas as telas, ou o grupo e as telas a escolher. */
export function JanelaTrocaGrupo({ menu, grupo, aoFechar, aoFeito }: Base & { menu: MenuQ; grupo: GrupoQ }) {
  const [resp, setResp] = useState(respInicial(grupo.resp));
  const [escopo, setEscopo] = useState("tudo");
  const [marcas, setMarcas] = useState(() => todasAsMarcas([grupo]));
  return (
    <Janela
      titulo={"Trocar responsável de “" + grupo.nome + "”"}
      confirmar="Trocar"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        const tudo = !grupo.telas.length || escopo === "tudo";
        const alvo = tudo ? grupo.telas : grupo.telas.filter((t) => marcas.telas.has(t));
        if (!tudo && !alvo.length) return "Marque ao menos uma tela.";
        if (resp === grupo.resp && !alvo.some((t) => t.resp !== resp))
          return "Nada a trocar: o grupo e as telas escolhidas já são de " + resp + ".";
        grupo.resp = resp;
        for (const t of alvo) t.resp = resp;
        aoFeito({
          aviso: `Responsável de ${menu.cod} › ${grupo.nome} trocado para ${resp} no grupo${alvo.length ? " e em " + plural(alvo.length, "tela", "telas") : ""}.`,
        });
        return null;
      }}
    >
      <p className="qt-dlg-info">{menu.nome + " · hoje: " + grupo.resp}</p>
      <Escolha rotulo="Novo responsável" valor={resp} opcoes={OPCOES_USUARIOS} aoMudar={setResp} />
      {grupo.telas.length ? (
        <>
          <Radios
            nome="escopo"
            valor={escopo}
            opcoes={[
              { v: "tudo", t: "Aplicar ao grupo e a todas as telas (" + grupo.telas.length + ")" },
              { v: "escolher", t: "Aplicar ao grupo e às telas que eu escolher" },
            ]}
            aoMudar={setEscopo}
          />
          {escopo === "escolher" ? (
            <ListaMarcas grupos={[grupo]} comGrupos={false} marcas={marcas} aoMudar={setMarcas} />
          ) : null}
        </>
      ) : (
        <p className="qt-dlg-info">Aplicar ao grupo. Ele ainda não tem telas; as próximas herdam o novo responsável.</p>
      )}
    </Janela>
  );
}

/** MENU (lápis ao lado do nome do menu): o menu, todos os grupos e telas, ou o que eu escolher. */
export function JanelaTrocaMenu({ menu, aoFechar, aoFeito }: Base & { menu: MenuQ }) {
  const [resp, setResp] = useState(respInicial(menu.resp));
  const [escopo, setEscopo] = useState("tudo");
  const [marcas, setMarcas] = useState(() => todasAsMarcas(menu.grupos));
  return (
    <Janela
      titulo={"Trocar responsável de “" + menu.nome + "”"}
      confirmar="Trocar"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        const tudo = escopo === "tudo";
        let ng = 0;
        let nt = 0;
        if (tudo) {
          ng = menu.grupos.length;
          nt = totalTelas(menu);
        } else {
          ng = menu.grupos.filter((g) => marcas.grupos.has(g)).length;
          nt = menu.grupos.flatMap((g) => g.telas).filter((t) => marcas.telas.has(t)).length;
          if (!ng && !nt) return "Marque ao menos um grupo ou uma tela.";
        }
        menu.resp = resp;
        for (const g of menu.grupos) {
          if (tudo || marcas.grupos.has(g)) g.resp = resp;
          for (const t of g.telas) if (tudo || marcas.telas.has(t)) t.resp = resp;
        }
        aoFeito({
          aviso: `Responsável de ${menu.nome} trocado para ${resp}${ng || nt ? " em " + plural(ng, "grupo", "grupos") + " e " + plural(nt, "tela", "telas") + "." : "."}`,
        });
        return null;
      }}
    >
      <p className="qt-dlg-info">{"Hoje: " + menu.resp}</p>
      <Escolha rotulo="Novo responsável" valor={resp} opcoes={OPCOES_USUARIOS} aoMudar={setResp} />
      <Radios
        nome="escopo"
        valor={escopo}
        opcoes={[
          {
            v: "tudo",
            t:
              "Aplicar ao menu, a todos os grupos e a todas as telas (" +
              plural(menu.grupos.length, "grupo", "grupos") +
              ", " +
              plural(totalTelas(menu), "tela", "telas") +
              ")",
          },
          { v: "escolher", t: "Aplicar ao menu e aos grupos e telas que eu escolher" },
        ]}
        aoMudar={setEscopo}
      />
      {escopo === "escolher" ? (
        <ListaMarcas grupos={menu.grupos} comGrupos marcas={marcas} aoMudar={setMarcas} />
      ) : null}
    </Janela>
  );
}

/** TELA: vale só para esta tela. */
export function JanelaTrocaTela({ tela, aoFechar, aoFeito }: Base & { tela: TelaQ }) {
  const [resp, setResp] = useState(respInicial(tela.resp));
  return (
    <Janela
      titulo={"Trocar responsável da tela “" + tela.nome + "”"}
      confirmar="Trocar"
      aoFechar={aoFechar}
      aoConfirmar={() => {
        if (resp === tela.resp) return "Essa tela já é de " + resp + ".";
        tela.resp = resp;
        aoFeito({ aviso: "Responsável da tela “" + tela.nome + "” trocado para " + resp + "." });
        return null;
      }}
    >
      <p className="qt-dlg-info">{"Hoje: " + tela.resp}</p>
      <Escolha rotulo="Novo responsável" valor={resp} opcoes={OPCOES_USUARIOS} aoMudar={setResp} />
      <Radios nome="escopo" valor="tela" opcoes={[{ v: "tela", t: "Aplicar a esta tela" }]} aoMudar={() => undefined} />
    </Janela>
  );
}
