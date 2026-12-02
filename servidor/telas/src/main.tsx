import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { aplicarTema, temaSalvo } from "./tema/tema";
import "./tema/tema.css";

// Tema antes da primeira pintura, para não piscar o claro em quem usa Sombra.
aplicarTema(temaSalvo());

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado em index.html");

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
