import { useId, useState } from "react";
import { buscarIcones, type IconeBiblioteca } from "./icones";
import { Desenho } from "./IconeCargo";

// Ícone do cargo: os 6 primeiros sempre à vista e "Mais ícones" com busca (como no cadastro de antes). Escolha única,
// com o ícone marcado em destaque. Ícone novo entra pela biblioteca de ícones do site (Área / Setor / Local, Contas).
export function EscolhaIcone(props: { icones: IconeBiblioteca[]; valor: string; aoEscolher: (id: string) => void }) {
  const id = useId();
  const [busca, setBusca] = useState("");
  const [mais, setMais] = useState(false);
  const achados = buscarIcones(props.icones, busca);
  const escolhido = props.icones.find((i) => i.id === props.valor);
  // Recolhido: os 6 primeiros e, se for outro, o escolhido (para ele nunca sumir da vista).
  const primeiros = props.icones.slice(0, 6);
  if (escolhido && !primeiros.includes(escolhido)) primeiros.push(escolhido);
  const visiveis = busca.trim() || mais ? achados : primeiros;

  if (!props.icones.length)
    return (
      <p className="texto-suave">
        Os ícones não carregaram. O cargo continua com o ícone que já tinha; use 3 caracteres ou tente de novo mais
        tarde.
      </p>
    );

  return (
    <div className="campo">
      <span className="rotulo" id={id}>
        Ícone do cargo{escolhido ? `: ${escolhido.label}` : ""}
      </span>
      <div className="cargo-icones" role="radiogroup" aria-labelledby={id}>
        {visiveis.map((i) => (
          <button
            key={i.id}
            type="button"
            role="radio"
            aria-checked={i.id === props.valor}
            aria-label={i.label}
            title={i.label}
            className="cargo-icone-escolha"
            onClick={() => props.aoEscolher(i.id)}
          >
            <Desenho path={i.path} tamanho={22} />
          </button>
        ))}
      </div>
      {visiveis.length === 0 ? <p className="texto-suave">Nenhum ícone encontrado.</p> : null}
      <div className="campo-linha">
        <input
          type="search"
          aria-label="Buscar ícone"
          placeholder="Buscar ícone"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {!busca.trim() ? (
          <button type="button" className="botao" aria-expanded={mais} onClick={() => setMais((m) => !m)}>
            {mais ? "Menos ícones" : `Mais ícones (${props.icones.length})`}
          </button>
        ) : null}
      </div>
    </div>
  );
}
