import { useEffect, useState } from "react";
import { BASE, LISTA_FABRICADOS } from "../navegacao";
import { FichaForm } from "./FichaForm";
import { FichaTecnicaForm } from "./FichaTecnicaForm";

// Ficha do Produto de Produção: /novo/fichas/nova e /novo/fichas/<id> abrem a ficha. P-76 (um cadastro só, call de 04/12):
// a lista própria das fichas saiu; /novo/fichas leva à lista de MER - Produtos com o filtro dos fabricados, levando a volta junto.
// Ficha Técnica (Bloco C, C2, 11/12/2026): /novo/fichas/<produto>/tecnica/<ficha | nova> abre a ficha técnica do produto.
type Rota = { produtoId: string; tecnica: string | null };
function rotaDe(caminho: string): Rota {
  const partes = caminho.startsWith(BASE)
    ? caminho
        .slice(BASE.length)
        .replace(/\/+$/, "")
        .split("/")
        .map((p) => decodeURIComponent(p))
    : [];
  return { produtoId: partes[1] ?? "", tecnica: partes[2] === "tecnica" ? (partes[3] ?? "nova") : null };
}

export function Fichas() {
  const [rota, setRota] = useState(() => rotaDe(window.location.pathname));
  useEffect(() => {
    const aoNavegar = () => setRota(rotaDe(window.location.pathname));
    window.addEventListener("popstate", aoNavegar);
    return () => window.removeEventListener("popstate", aoNavegar);
  }, []);
  useEffect(() => {
    if (rota.produtoId) return;
    const volta = new URLSearchParams(window.location.search).get("volta");
    window.location.replace(BASE + LISTA_FABRICADOS + (volta ? "&volta=" + encodeURIComponent(volta) : ""));
  }, [rota.produtoId]);
  if (!rota.produtoId) return null;
  if (rota.tecnica && rota.produtoId !== "nova")
    return (
      <FichaTecnicaForm
        key={rota.produtoId + "/" + rota.tecnica}
        produtoId={rota.produtoId}
        fichaId={rota.tecnica === "nova" ? null : rota.tecnica}
      />
    );
  return <FichaForm key={rota.produtoId} produtoId={rota.produtoId === "nova" ? null : rota.produtoId} />;
}
