import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { dataBR, lerData, mascaraData } from "../site/formato.ts";

// Campos com o HTML das telas do site. Os ajudantes globais do site mexem nesses campos depois de desenhados (base/pecas/revisao-de-layout.ts
// recolhe a busca na lupa e põe a classe dos rótulos; base/pecas/botoes-padrao.ts desenha a seta do <select>; base/pecas/validacao-de-campos.ts
// marca o exemplo visto). Por isso: (1) os filhos de cada <label> são FIXOS, nunca condicionais, porque um nó que o site moveu não
// pode ser removido nem usado de referência pelo React; (2) <input> e <textarea> não são controlados (o React gravaria o atributo
// value, que a tela antiga não tem): o valor inicial entra pela ref e é lido pela ref.

/** A rolagem lateral (.shell-table-scroll) que dist/people-header-pilot.js poria em volta de toda <table>: com ela já no lugar, o site
 * não move a tabela e o React pode trocá-la ou tirá-la à vontade (sem ela, trocar a tabela derruba a tela). */
export const RolagemDaTabela = ({ children }: { children: ReactNode }) => (
  <div className="shell-table-scroll" tabIndex={0} role="region" aria-label="Tabela; deslize para os lados">
    {children}
  </div>
);

/** Tabela do site, já dentro da rolagem lateral. */
export const Tabela = ({
  cabecalho,
  classe = "uniforms-table",
  children,
}: {
  /** O nome da coluna, ou o nome e a classe dela. */
  cabecalho: (string | [nome: string, classe: string])[];
  classe?: string;
  children: ReactNode;
}) => (
  <RolagemDaTabela>
    <table className={classe}>
      <thead>
        <tr>
          {cabecalho.map((h) => {
            const [nome, daColuna] = typeof h === "string" ? [h] : h;
            return (
              <th key={nome} className={daColuna}>
                {nome}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </RolagemDaTabela>
);

/** Seletor com busca (enumField do site): a busca filtra as opções do <select>. */
export function CampoBusca({
  nome,
  dicaBusca,
  classe,
  buscaRef,
  aoBuscar,
  valor,
  aoEscolher,
  children,
}: {
  nome: string;
  dicaBusca: string;
  classe?: string;
  buscaRef: RefObject<HTMLInputElement | null>;
  aoBuscar: (texto: string) => void;
  valor: string;
  aoEscolher: (valor: string) => void;
  children: ReactNode;
}) {
  return (
    <label className={"uniforms-enum" + (classe ? " " + classe : "")}>
      <span className="uniforms-enum-label">{nome}</span>
      <input
        ref={buscaRef}
        type="search"
        placeholder="Buscar…"
        aria-label={dicaBusca}
        onInput={(e) => aoBuscar(e.currentTarget.value)}
      />
      <select aria-label={nome.replace(/\s*\*$/, "")} value={valor} onChange={(e) => aoEscolher(e.currentTarget.value)}>
        {children}
      </select>
    </label>
  );
}

/** Rótulo com um campo dentro (field da janela do site: o texto do rótulo e o campo com o mesmo nome acessível). */
export const Rotulo = ({ nome, escondido, children }: { nome: string; escondido?: boolean; children: ReactNode }) => (
  <label hidden={escondido}>
    {nome}
    {children}
  </label>
);

/** Campo de data DD/MM/AAAA (CicluzDateBR.field do site). Lê com useCampoData().iso(). */
export function CampoData({
  nome,
  campo,
  escondido,
  aoDigitar,
}: {
  nome: string;
  campo: ReturnType<typeof useCampoData>;
  escondido?: boolean;
  /** Depois da máscara, a cada tecla (ex.: recalcular os dias pelas datas). */
  aoDigitar?: () => void;
}) {
  return (
    <label hidden={escondido}>
      {nome}
      <input
        ref={campo.ref}
        type="text"
        inputMode="numeric"
        maxLength={10}
        placeholder="DD/MM/AAAA"
        autoComplete="off"
        aria-label={nome.replace(/\s*\*$/, "")}
        onInput={(e) => {
          e.currentTarget.value = mascaraData(e.currentTarget.value);
          e.currentTarget.setCustomValidity("");
          aoDigitar?.();
        }}
        onBlur={(e) => {
          const v = e.currentTarget.value;
          e.currentTarget.setCustomValidity(v && !lerData(v) ? "Informe uma data válida no formato DD/MM/AAAA." : "");
        }}
      />
    </label>
  );
}

/** Valor inicial (AAAA-MM-DD) e leitura do campo de data. */
export function useCampoData(inicial: string | null | undefined) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const texto = dataBR(inicial);
    if (ref.current) ref.current.value = texto === "—" ? "" : texto;
  }, [inicial]);
  return { ref, iso: () => lerData(ref.current?.value ?? "") };
}

/** Texto livre (textarea) com valor inicial pela ref. O foco que sai dele não sobe para os ajudantes do site (como na antiga). */
export function useTexto(inicial: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.value = inicial;
    const parar = (e: Event) => e.stopPropagation();
    t.addEventListener("focusout", parar);
    return () => t.removeEventListener("focusout", parar);
  }, [inicial]);
  return { ref, valor: () => ref.current?.value ?? "" };
}

/** Campo de dinheiro (o site põe a máscara de R$ em data-money). Lê com centavos(campo.current.value). */
export const CampoValor = ({ nome, campo }: { nome: string; campo: RefObject<HTMLInputElement | null> }) => (
  <label>
    {nome}
    <input
      ref={campo}
      type="text"
      inputMode="numeric"
      data-money="true"
      placeholder="R$ 0,00"
      aria-label={nome.replace(/\s*\*$/, "")}
    />
  </label>
);
