import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAgendaAberta, type Item } from "./dados";

// Alertas da Agenda (parte A6; era dist/agenda/alertas.js): a cada 30 s confere os compromissos com alerta vencido e mostra o cartão
// (Concluir, Adiar, Abrir) e, se a pessoa permitir, a notificação do aparelho; e o aviso por lugar, ao cruzar o raio. Um site só avisa
// enquanto está aberto. A posição não é gravada nem enviada. Quais já foram mostrados fica no aparelho, na mesma chave do site: um alerta
// visto numa tela antiga não aparece de novo aqui.

const CHAVE = "cicluz-agenda-alertas-mostrados";
const JANELA_MS = 12 * 60 * 60 * 1000; // com mais de 12 h de atraso não aparece (evita enxurrada)
type Cartao = { chave: string; item: Item; texto: string };

function lerMostrados(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}
function guardarMostrados(m: Record<string, number>) {
  const limite = Date.now() - 7 * 86400000;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(Object.entries(m).filter(([, em]) => em >= limite))));
  } catch {
    /* aparelho cheio: pode mostrar de novo depois */
  }
}
const permiteNotificar = () => typeof Notification !== "undefined" && Notification.permission === "granted";

export function Alertas({ aoAbrir, aoAvisar }: { aoAbrir: (i: Item) => void; aoAvisar: (t: string) => void }) {
  const a = useAgendaAberta();
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [lugarLiberado, setLugarLiberado] = useState(false);
  const [pediuAviso, setPediuAviso] = useState(false);
  const itens = useRef(a.itens);
  itens.current = a.itens;
  const abrir = useRef(aoAbrir);
  abrir.current = aoAbrir;
  const dentro = useRef<Record<string, boolean | undefined>>({});

  const mostrar = useCallback((novos: Cartao[]) => {
    if (!novos.length) return;
    setCartoes((c) => [...c, ...novos]);
    if (!permiteNotificar()) return;
    for (const n of novos)
      try {
        const aviso = new Notification(n.item.titulo, { body: n.texto, tag: n.chave });
        aviso.onclick = () => {
          window.focus();
          abrir.current(n.item);
          aviso.close();
        };
      } catch {
        /* alguns navegadores só notificam pelo service worker */
      }
  }, []);

  useEffect(() => {
    const conferir = () => {
      const agora = new Date();
      const mostrados = lerMostrados();
      const novos: Cartao[] = [];
      for (const i of itens.current) {
        const m = E.momentoAlerta(i);
        if (!m || m > agora || agora.getTime() - m.getTime() > JANELA_MS) continue;
        const chave = i.id + "@" + m.toISOString();
        if (mostrados[chave]) continue;
        mostrados[chave] = Date.now();
        novos.push({ chave, item: i, texto: E.quando(i, agora) || "Sem data" });
      }
      if (novos.length) guardarMostrados(mostrados);
      mostrar(novos);
    };
    const primeira = window.setTimeout(conferir, 2000);
    const t = window.setInterval(conferir, 30000);
    return () => {
      window.clearTimeout(primeira);
      window.clearInterval(t);
    };
  }, [mostrar]);

  const comLugar = a.itens.some((i) => !i.concluida && i.localizacao?.aviso && R.temPonto(i.localizacao));
  // Só começa sozinho se a localização já foi liberada antes: não pede permissão sem a pessoa tocar.
  useEffect(() => {
    void navigator.permissions
      ?.query({ name: "geolocation" })
      .then((s) => setLugarLiberado(s.state === "granted"))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!lugarLiberado || !comLugar || !navigator.geolocation) return;
    const vigia = navigator.geolocation.watchPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const novos: Cartao[] = [];
        for (const i of itens.current) {
          const r = E.cruzouLugar(i, p, dentro.current[i.id]);
          dentro.current[i.id] = r.dentro;
          if (r.disparar)
            novos.push({
              chave: "lugar@" + i.id + "@" + Date.now(),
              item: i,
              texto:
                (i.localizacao?.aviso === "entrar" ? "Você chegou: " : "Você saiu: ") + (i.local || "lugar marcado"),
            });
        }
        mostrar(novos);
      },
      (e) => e.code === 1 && setLugarLiberado(false),
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 60000 },
    );
    return () => navigator.geolocation.clearWatch(vigia);
  }, [lugarLiberado, comLugar, mostrar]);

  const fechar = (chave: string) => setCartoes((c) => c.filter((x) => x.chave !== chave));
  async function adiar(c: Cartao, minutos: number) {
    fechar(c.chave);
    aoAvisar((await a.adiar(c.item, minutos)).erro ?? "Vou avisar de novo.");
  }
  const ateAmanha = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return Math.max(1, Math.round((d.getTime() - Date.now()) / 60000));
  };
  const convidaLugar = comLugar && !lugarLiberado && "geolocation" in navigator;
  const convidaAviso =
    !convidaLugar &&
    !pediuAviso &&
    typeof Notification !== "undefined" &&
    Notification.permission === "default" &&
    a.itens.some((i) => E.momentoAlerta(i));
  return (
    <>
      {convidaLugar || convidaAviso ? (
        <div className="ag-convite">
          <span>
            {convidaLugar
              ? "Para avisar ao entrar ou sair de um lugar, permita a localização neste aparelho (vale com o sistema aberto)."
              : "Quer receber os alertas da Agenda como notificação neste aparelho?"}
          </span>
          <button
            type="button"
            className="ag-pilula"
            onClick={() =>
              convidaLugar
                ? setLugarLiberado(true)
                : void Notification.requestPermission().then(() => setPediuAviso(true))
            }
          >
            {convidaLugar ? "Permitir localização" : "Ativar avisos"}
          </button>
        </div>
      ) : null}
      {cartoes.length ? (
        <div className="ag-alertas" role="region" aria-label="Alertas da Agenda" aria-live="assertive">
          {cartoes.map((c) => (
            <div key={c.chave} className="ag-alerta">
              <small>{"Agenda · " + (a.lista(c.item.listaId)?.nome ?? "")}</small>
              <strong>{c.item.titulo}</strong>
              <span>{c.texto}</span>
              <div className="ag-pilulas" role="group" aria-label="Adiar">
                <button type="button" className="ag-pilula" onClick={() => void adiar(c, 15)}>
                  Adiar 15 min
                </button>
                <button type="button" className="ag-pilula" onClick={() => void adiar(c, 60)}>
                  Adiar 1 h
                </button>
                <button type="button" className="ag-pilula" onClick={() => void adiar(c, ateAmanha())}>
                  Amanhã
                </button>
              </div>
              <div className="ag-alerta-acoes">
                <button type="button" className="botao" onClick={() => fechar(c.chave)}>
                  Fechar
                </button>
                <button
                  type="button"
                  className="botao"
                  onClick={() => {
                    fechar(c.chave);
                    aoAbrir(a.item(c.item.id) ?? c.item);
                  }}
                >
                  Abrir
                </button>
                {c.item.acesso.concluir ? (
                  <button
                    type="button"
                    className="botao botao-cheio"
                    onClick={() => {
                      fechar(c.chave);
                      // A ocorrência deste cartão: cartão velho nunca reabre nem conclui a próxima.
                      void a.concluir(c.item, true, c.item.data).then((r) => aoAvisar(r.erro ?? r.texto ?? ""));
                    }}
                  >
                    Concluir
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
