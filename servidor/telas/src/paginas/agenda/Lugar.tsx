import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useEffect, useRef, useState } from "react";
import { CampoTexto, Nota, Quadro } from "../../ds/Pecas";
import type { Formulario } from "./dados";
import { JanelaAcao, Pilulas, Selecao, TRACO } from "./pecas";

// Lugar do compromisso no mapa (parte A6; era dist/agenda/mapa.js), como a localização do Lembretes do iPhone: Atual (o GPS), procurar o
// endereço ou tocar no mapa, e o aviso Ao entrar / Ao sair com o raio.
// Serviços de fora, só com esta janela aberta: o mapa do OpenStreetMap e a busca do Nominatim (uso justo: no máximo uma busca por segundo e só
// quando a pessoa pede). Vão o texto procurado e o ponto tocado; nenhum dado de pessoa. A biblioteca (Leaflet 1.9.4) é a do próprio site.

type Ponto = { lat: number; lng: number };
type Camada = { addTo: (m: Mapa) => Camada; remove: () => void; setLatLng: (p: Ponto) => void };
type Circulo = Camada & { setRadius: (r: number) => void; getBounds: () => unknown };
type Mapa = {
  setView: (p: Ponto, zoom: number) => void;
  getZoom: () => number;
  fitBounds: (b: unknown, o: object) => void;
  invalidateSize: () => void;
  on: (nome: "click", f: (e: { latlng: Ponto }) => void) => void;
  remove: () => void;
  attributionControl: { setPrefix: (html: string) => void };
};
type Leaflet = {
  map: (no: HTMLElement, o: object) => Mapa;
  tileLayer: (url: string, o: object) => { addTo: (m: Mapa) => void };
  marker: (p: Ponto, o: object) => Camada;
  circle: (p: Ponto, o: object) => Circulo;
  divIcon: (o: object) => object;
};
type Endereco = { lat: string; lon: string; name?: string; display_name?: string; address?: Record<string, string> };

const CENTRO: Ponto = { lat: -21.7642, lng: -43.3503 }; // Juiz de Fora/MG
let leaflet: Promise<Leaflet> | null = null;
function carregarLeaflet(): Promise<Leaflet> {
  leaflet ??= new Promise<Leaflet>((ok, falha) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/vendor/leaflet/leaflet.css?v=1.9.4";
    const s = document.createElement("script");
    s.src = "/vendor/leaflet/leaflet.js?v=1.9.4";
    s.onload = () => ok((window as unknown as { L: Leaflet }).L);
    s.onerror = () => {
      leaflet = null;
      falha(new Error("O mapa não carregou."));
    };
    document.head.append(css, s);
  });
  return leaflet;
}
let ultimaBusca = 0;
async function pedir<T>(caminho: string, params: Record<string, string>): Promise<T> {
  const espera = 1000 - (Date.now() - ultimaBusca);
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  ultimaBusca = Date.now();
  const q = new URLSearchParams({ format: "jsonv2", "accept-language": "pt-BR", addressdetails: "1", ...params });
  const r = await fetch("https://nominatim.openstreetmap.org/" + caminho + "?" + q.toString(), {
    referrerPolicy: "strict-origin-when-cross-origin",
    headers: { Accept: "application/json" },
  });
  if (!r.ok) throw new Error("A busca não respondeu.");
  return (await r.json()) as T;
}
/** Endereço curto e legível a partir da resposta do Nominatim. */
export function enderecoDe(r: Endereco): string {
  const a = r.address ?? {};
  const rua = [a["road"] ?? a["pedestrian"] ?? a["footway"], a["house_number"]].filter(Boolean).join(", ");
  const partes = [
    r.name && r.name !== a["road"] ? r.name : "",
    rua,
    a["suburb"] ?? a["neighbourhood"],
    a["city"] ?? a["town"] ?? a["village"],
    a["state_code"] ?? a["state"],
  ].filter(Boolean);
  return [...new Set(partes)].join(" - ") || r.display_name || "";
}

type Localizacao = Formulario["localizacao"];
export function SeletorDeLugar(p: {
  titulo: string;
  local: string;
  localizacao: Localizacao;
  soLeitura: boolean;
  aoAplicar: (local: string, localizacao: Localizacao) => void;
  aoFechar: () => void;
}) {
  const [local, setLocal] = useState(p.local);
  const [ponto, setPonto] = useState<Ponto | null>(
    R.temPonto(p.localizacao) ? { lat: p.localizacao.lat, lng: p.localizacao.lng } : null,
  );
  const [aviso, setAviso] = useState(p.localizacao?.aviso ?? "");
  const [raio, setRaio] = useState(Number(p.localizacao?.raio) || 200);
  const [busca, setBusca] = useState("");
  const [resultados, setResultados] = useState<Endereco[]>([]);
  const [estado, setEstado] = useState("");
  const [pronto, setPronto] = useState(false);
  const caixa = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<{ L: Leaflet; m: Mapa; pino?: Camada; circulo?: Circulo } | null>(null);
  const aoTocar = useRef<(x: Ponto) => void>(() => undefined);

  async function marcar(x: Ponto) {
    setPonto(x);
    setEstado("Buscando o endereço…");
    try {
      const e = enderecoDe(await pedir<Endereco>("reverse", { lat: String(x.lat), lon: String(x.lng), zoom: "18" }));
      if (e) setLocal(e);
      setEstado(
        e ? "Endereço preenchido. Pode corrigir no campo Endereço." : "Ponto marcado. Escreva o endereço, se quiser.",
      );
    } catch {
      setEstado("Ponto marcado, mas o endereço não veio (sem internet?). Escreva no campo Endereço, se quiser.");
    }
  }
  aoTocar.current = (x) => void marcar(x);

  useEffect(() => {
    if (p.soLeitura) return;
    let vivo = true;
    carregarLeaflet()
      .then((L) => {
        if (!vivo || !caixa.current) return;
        // Sem animação de zoom: fechar a janela no meio dela deixa o Leaflet procurando um mapa que já saiu.
        const m = L.map(caixa.current, {
          center: ponto ?? CENTRO,
          zoom: ponto ? 16 : 13,
          attributionControl: true,
          zoomAnimation: false,
        });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
          referrerPolicy: "strict-origin-when-cross-origin",
        }).addTo(m);
        m.attributionControl.setPrefix(
          '<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>',
        );
        m.on("click", (e) => aoTocar.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
        mapa.current = { L, m };
        m.invalidateSize();
        setPronto(true);
      })
      .catch(() => vivo && setEstado("O mapa não carregou. O endereço pode ser escrito no campo Endereço."));
    return () => {
      vivo = false;
      mapa.current?.m.remove();
      mapa.current = null;
    };
    // O mapa nasce uma vez; o ponto, o raio e o aviso são desenhados no efeito de baixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const x = mapa.current;
    if (!x || !pronto) return;
    x.pino?.remove();
    x.circulo?.remove();
    if (!ponto) return;
    x.pino = x.L.marker(ponto, {
      icon: x.L.divIcon({ className: "ag-pino", html: "<span></span>", iconSize: [26, 26], iconAnchor: [13, 26] }),
      keyboard: false,
    }).addTo(x.m);
    if (aviso) {
      x.circulo = x.L.circle(ponto, { radius: raio, color: "#7c3aed", weight: 2, fillOpacity: 0.12 }).addTo(
        x.m,
      ) as Circulo;
      x.m.fitBounds(x.circulo.getBounds(), { maxZoom: 17, padding: [16, 16] });
    } else x.m.setView(ponto, Math.max(x.m.getZoom(), 16));
  }, [ponto, aviso, raio, pronto]);

  function usarAtual() {
    if (!navigator.geolocation) return setEstado("Este aparelho não informa a localização.");
    setEstado("Pegando a sua localização…");
    navigator.geolocation.getCurrentPosition(
      (pos) => void marcar({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (e) =>
        setEstado(
          e.code === 1
            ? 'A localização foi negada. Libere nas configurações do navegador para usar "Atual".'
            : "Não foi possível pegar a localização agora.",
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }
  async function procurar() {
    if (busca.trim().length < 3) return setEstado("Escreva pelo menos 3 letras para procurar.");
    setEstado("Procurando…");
    try {
      const lista = await pedir<Endereco[]>("search", { q: busca.trim(), limit: "5", countrycodes: "br" });
      setResultados(lista);
      setEstado(
        lista.length
          ? "Escolha um resultado ou toque no mapa."
          : "Nada encontrado. Tente outro endereço ou toque no mapa.",
      );
    } catch {
      setEstado("A busca não respondeu (sem internet?). Toque no mapa para marcar.");
    }
  }
  return (
    <JanelaAcao
      titulo="Local"
      subtitulo={p.titulo || "Compromisso"}
      fazer={p.soLeitura ? undefined : "Aplicar"}
      aoFechar={p.aoFechar}
      aoFazer={() => {
        if (aviso && !ponto) return 'Para avisar, marque o lugar: procure o endereço, use "Atual" ou toque no mapa.';
        p.aoAplicar(local.trim(), ponto ? { ...ponto, aviso, raio } : null);
        return "";
      }}
    >
      {p.soLeitura ? null : (
        <>
          <Pilulas
            rotulo="Localização"
            opcoes={[
              { id: "atual", texto: "Atual" },
              { id: "entrar", texto: "Ao entrar" },
              { id: "sair", texto: "Ao sair" },
            ]}
            marcadas={aviso ? [aviso] : []}
            aoTocar={(id) => (id === "atual" ? usarAtual() : setAviso(aviso === id ? "" : id))}
          />
          <div className="ag-mapa-busca">
            <input
              aria-label="Procurar endereço ou lugar"
              placeholder="Procurar endereço ou lugar"
              maxLength={200}
              enterKeyHint="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                void procurar();
              }}
            />
            <button type="button" className="botao" onClick={() => void procurar()}>
              Procurar
            </button>
          </div>
          {resultados.length ? (
            <ul className="ag-mapa-resultados">
              {resultados.map((r) => (
                <li key={r.lat + "," + r.lon}>
                  <button
                    type="button"
                    onClick={() => {
                      setResultados([]);
                      setLocal(enderecoDe(r));
                      setPonto({ lat: Number(r.lat), lng: Number(r.lon) });
                      setEstado("Lugar marcado.");
                    }}
                  >
                    {enderecoDe(r)}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div ref={caixa} className="ag-mapa" aria-label="Mapa: toque para marcar o lugar" />
          {estado ? (
            <p className="ds-nota" role="status">
              {estado}
            </p>
          ) : null}
        </>
      )}
      <Quadro titulo="Endereço">
        <CampoTexto
          icone={TRACO.local[0] ?? ""}
          rotulo="Endereço"
          exemplo="Endereço ou nome do lugar"
          maximo={200}
          valor={local}
          aoMudar={(v) => !p.soLeitura && setLocal(v)}
        />
        {aviso && !p.soLeitura ? (
          <Selecao
            icone={TRACO.sino}
            rotulo="Raio do aviso"
            opcoes={E.RAIOS as unknown as readonly (readonly [string, string])[]}
            valor={String(raio)}
            aoMudar={(v) => setRaio(Number(v))}
          />
        ) : null}
      </Quadro>
      {ponto ? (
        <p className="ag-mapa-acoes">
          <a
            href={"https://www.google.com/maps/dir/?api=1&destination=" + ponto.lat + "," + ponto.lng}
            target="_blank"
            rel="noopener noreferrer"
          >
            Como chegar
          </a>
          {p.soLeitura ? null : (
            <button
              type="button"
              className="ag-link"
              onClick={() => {
                setPonto(null);
                setAviso("");
              }}
            >
              Tirar do mapa
            </button>
          )}
        </p>
      ) : null}
      {aviso ? (
        <Nota>
          Avisa ao {aviso === "entrar" ? "entrar" : "sair"} deste círculo, com o sistema aberto e a localização
          permitida no aparelho.
        </Nota>
      ) : null}
    </JanelaAcao>
  );
}
