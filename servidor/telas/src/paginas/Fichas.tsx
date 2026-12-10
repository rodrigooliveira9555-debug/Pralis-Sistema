import { useEffect, useState } from "react";
import { BASE, idDoCaminho, LISTA_FABRICADOS } from "../navegacao";
import { FichaForm } from "./FichaForm";

// Ficha do Produto de Produção (Etapa 1): /novo/fichas/nova e /novo/fichas/<id> abrem a ficha. P-76 (um cadastro só, call de 04/12):
// a lista própria das fichas saiu; /novo/fichas leva à lista de MER - Produtos com o filtro dos fabricados, levando a volta junto.
export function Fichas() {
  const [id, setId] = useState(() => idDoCaminho(window.location.pathname));
  useEffect(() => {
    const aoNavegar = () => setId(idDoCaminho(window.location.pathname));
    window.addEventListener("popstate", aoNavegar);
    return () => window.removeEventListener("popstate", aoNavegar);
  }, []);
  useEffect(() => {
    if (id) return;
    const volta = new URLSearchParams(window.location.search).get("volta");
    window.location.replace(BASE + LISTA_FABRICADOS + (volta ? "&volta=" + encodeURIComponent(volta) : ""));
  }, [id]);
  return id ? <FichaForm key={id} produtoId={id === "nova" ? null : id} /> : null;
}
