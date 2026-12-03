import { mascaraDoIcone, type IconeBiblioteca } from "./icones";

// Desenho do ícone na cor do texto em volta (currentColor), por máscara CSS.
export function Desenho({ path, tamanho }: { path: string; tamanho: number }) {
  const mascara = mascaraDoIcone(path);
  return (
    <span
      className="cargo-desenho"
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho, maskImage: mascara, WebkitMaskImage: mascara }}
    />
  );
}

// Selo do cargo (30 px): a sigla de até 3 caracteres ou o ícone, branco no roxo de sempre do cargo (#7c3aed).
export function IconeCargo(props: {
  modo: "icon" | "text";
  sigla: string;
  icone: string;
  icones: Map<string, IconeBiblioteca>;
}) {
  if (props.modo === "text" && props.sigla)
    return (
      <span className="cargo-selo cargo-selo-sigla" aria-hidden="true">
        {props.sigla}
      </span>
    );
  const desenho = props.icones.get(props.icone) ?? props.icones.get("inherit");
  return <span className="cargo-selo">{desenho ? <Desenho path={desenho.path} tamanho={18} /> : null}</span>;
}
