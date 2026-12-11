import {
  MAX_NIVEIS,
  avisoDeCapacidade,
  conferirNiveis,
  type NivelCascata,
  type NivelCascataEntrada,
  type UnidadeNivel,
} from "@cicluz/shared";
import { EscolhaNaArvore, type NoArvore } from "../../componentes/Arvore";
import { Campo, escreverNumero, lerNumero } from "../../componentes/Campos";
import { Secao, Select } from "./Partes";

// Estoque da base em cascata (Bloco D do plano docs/ficha-produto/estrutura-e-processos.md; PDF de 09/12/2026, seção 6.2), no Como se pede
// do produto base. Cada nível: nome, mínimo e máximo, o bem do Patrimônio onde fica, o setor e o tempo de alimentação (do nível anterior
// para este: o descongelamento). O último nível é o estoque do produto: mínimo e máximo são os do cadastro (os mesmos campos de sempre).
// D4: avisa (não trava) quando o máximo do nível não cabe no bem.

/** Um nível na tela (texto dos campos como digitado; lido ao salvar). id null = nível novo. */
export type RascunhoNivel = {
  id: string | null;
  nome: string;
  minimo: string;
  maximo: string;
  bemId: string;
  setorId: string;
  tempo: string;
};

export const deNiveis = (niveis: readonly NivelCascata[]): RascunhoNivel[] =>
  [...niveis]
    .sort((a, b) => a.ordem - b.ordem)
    .map((n) => ({
      id: n.id,
      nome: n.nome,
      minimo: escreverNumero(n.minimo),
      maximo: escreverNumero(n.maximo),
      bemId: n.bemId ?? "",
      setorId: n.setorId ?? "",
      tempo: escreverNumero(n.tempoAlimentacaoH),
    }));

const numeroOuNulo = (t: string) => (t.trim() === "" ? null : lerNumero(t));

/** O que vai para o servidor (POST/PUT /api/produtos › estoqueNiveis), na ordem da cascata. */
export const paraNiveis = (niveis: readonly RascunhoNivel[]): NivelCascataEntrada[] =>
  niveis.map((n, i) => {
    const ultimo = i === niveis.length - 1;
    return {
      id: n.id,
      nome: n.nome.trim(),
      minimo: ultimo ? null : numeroOuNulo(n.minimo),
      maximo: ultimo ? null : numeroOuNulo(n.maximo),
      bemId: n.bemId || null,
      setorId: n.setorId || null,
      tempoAlimentacaoH: i === 0 ? null : numeroOuNulo(n.tempo),
    };
  });

/** Avisos por campo ("cascata.<n>.<campo>"), pelas mesmas regras do servidor. */
export function errosDaCascata(niveis: readonly RascunhoNivel[]): { campo: string; mensagem: string }[] {
  const texto = niveis.map((n, i) => ({
    nome: n.nome,
    minimo: i === niveis.length - 1 ? null : n.minimo.trim() === "" ? null : (lerNumero(n.minimo) ?? "x"),
    maximo: i === niveis.length - 1 ? null : n.maximo.trim() === "" ? null : (lerNumero(n.maximo) ?? "x"),
    tempoAlimentacaoH: n.tempo.trim() === "" ? null : (lerNumero(n.tempo) ?? "x"),
  }));
  return conferirNiveis(texto).map((e) => ({
    campo: e.indice == null ? "cascata" : `cascata.${e.indice}.${e.campo}`,
    mensagem: e.mensagem,
  }));
}

export type BemDoNivel = {
  id: string;
  nome: string;
  numero: string | null;
  situacao: string;
  categoria: string | null;
  ciclos: { unidade: string; maximo: number | null; utensilioId: string }[];
};

const nivelVazio = (): RascunhoNivel => ({
  id: null,
  nome: "",
  minimo: "",
  maximo: "",
  bemId: "",
  setorId: "",
  tempo: "",
});

export function EstoqueCascata(props: {
  niveis: RascunhoNivel[];
  mudar: (niveis: RascunhoNivel[]) => void;
  estoqueMin: string;
  estoqueMax: string;
  mudarProduto: (patch: { estoqueMin?: string; estoqueMax?: string }) => void;
  unidade: UnidadeNivel;
  bens: BemDoNivel[];
  setores: NoArvore[];
  /** D4: quanto do produto cabe em 1 utensílio (os do Como se pede) e o peso da unidade em kg, para converter a capacidade do bem. */
  porUtensilio: (utensilioId: string) => number | null;
  pesoUnidadeKg: number | null;
  aviso: (campo: string) => string | undefined;
}) {
  const { niveis, mudar, unidade } = props;
  const muda = (i: number, patch: Partial<RascunhoNivel>) =>
    mudar(niveis.map((n, k) => (k === i ? { ...n, ...patch } : n)));
  const tirar = (i: number) => {
    const resto = niveis.filter((_, k) => k !== i);
    mudar(resto.length < 2 ? [] : resto);
  };
  const ultimo = niveis[niveis.length - 1];
  // Bens onde o estoque pode ficar: os que não são utensílio (freezer, geladeira, armário…), em uso; o já escolhido continua à vista.
  const bensDoNivel = (escolhido: string) =>
    props.bens
      .filter(
        (b) => b.id === escolhido || (b.situacao !== "inativo" && !["UTS", "utensilio"].includes(b.categoria ?? "")),
      )
      .map(
        (b) =>
          [b.id, b.nome + (b.numero ? " · " + b.numero : "") + (b.situacao === "inativo" ? " (inativo)" : "")] as const,
      );

  return (
    <Secao
      titulo="Estoque da base"
      sub="A base pode ficar em níveis encadeados (ex.: congelado → resfriado). O primeiro é abastecido pela produção; cada um dos outros, pelo anterior."
    >
      {props.aviso("cascata") ? (
        <p className="aviso aviso-erro" role="alert">
          {props.aviso("cascata")}
        </p>
      ) : null}
      {!niveis.length ? (
        <>
          <p className="texto-suave">
            Sem cascata: a quantidade da base sai da ficha técnica dos produtos finais que a usam (como hoje).
          </p>
          <div className="botoes">
            <button type="button" className="botao" onClick={() => mudar([nivelVazio(), nivelVazio()])}>
              Usar estoque em cascata
            </button>
          </div>
        </>
      ) : (
        <>
          {niveis.map((n, i) => {
            const eUltimo = i === niveis.length - 1;
            const rotulo = `Nível ${i + 1}`;
            const aviso = (campo: string) => props.aviso(`cascata.${i}.${campo}`);
            const maximo = eUltimo ? numeroOuNulo(props.estoqueMax) : numeroOuNulo(n.maximo);
            const bem = props.bens.find((b) => b.id === n.bemId) ?? null;
            const capacidade = avisoDeCapacidade(
              { nome: n.nome.trim() || rotulo.toLowerCase(), maximo },
              bem,
              unidade,
              {
                porUtensilio: props.porUtensilio,
                pesoUnidadeKg: props.pesoUnidadeKg,
              },
            );
            const anterior = niveis[i - 1]?.nome.trim();
            return (
              <div key={n.id ?? "novo-" + i} className="bloco-bem-item" role="group" aria-label={rotulo}>
                <strong>
                  {rotulo}
                  {i === 0 ? " · abastecido pela produção" : ""}
                  {eUltimo ? " · estoque do produto" : ""}
                </strong>
                <Campo rotulo={`Nome do ${rotulo.toLowerCase()} *`} aviso={aviso("nome")}>
                  {(p) => (
                    <input
                      {...p}
                      maxLength={40}
                      placeholder={i === 0 ? "Ex.: congelado" : "Ex.: resfriado"}
                      value={n.nome}
                      onChange={(e) => muda(i, { nome: e.target.value })}
                    />
                  )}
                </Campo>
                <div className="campo-linha">
                  <Campo
                    rotulo={`Mínimo (${unidade})`}
                    aviso={aviso("minimo") ?? (eUltimo ? props.aviso("estoqueMin") : undefined)}
                  >
                    {(p) => (
                      <input
                        {...p}
                        inputMode="decimal"
                        value={eUltimo ? props.estoqueMin : n.minimo}
                        onChange={(e) =>
                          eUltimo
                            ? props.mudarProduto({ estoqueMin: e.target.value })
                            : muda(i, { minimo: e.target.value })
                        }
                      />
                    )}
                  </Campo>
                  <Campo
                    rotulo={`Máximo (${unidade})`}
                    aviso={aviso("maximo") ?? (eUltimo ? props.aviso("estoqueMax") : undefined)}
                  >
                    {(p) => (
                      <input
                        {...p}
                        inputMode="decimal"
                        value={eUltimo ? props.estoqueMax : n.maximo}
                        onChange={(e) =>
                          eUltimo
                            ? props.mudarProduto({ estoqueMax: e.target.value })
                            : muda(i, { maximo: e.target.value })
                        }
                      />
                    )}
                  </Campo>
                </div>
                <Campo rotulo="Onde fica (Patrimônio)" dica="Ex.: Freezer 2. É nele que o máximo tem de caber.">
                  {(p) => (
                    <Select
                      id={p.id}
                      valor={n.bemId}
                      vazio="Sem bem"
                      opcoes={bensDoNivel(n.bemId)}
                      aoMudar={(v) => muda(i, { bemId: v })}
                    />
                  )}
                </Campo>
                <Campo rotulo="Setor">
                  {() => (
                    <EscolhaNaArvore
                      rotulo={`Setor do ${rotulo.toLowerCase()}`}
                      titulo={`Setor do ${rotulo.toLowerCase()}`}
                      nos={props.setores}
                      valor={n.setorId}
                      vazio="Sem setor"
                      limpar
                      aoEscolher={(v) => muda(i, { setorId: v })}
                    />
                  )}
                </Campo>
                {i > 0 ? (
                  <Campo
                    rotulo="Tempo de alimentação (horas)"
                    aviso={aviso("tempoAlimentacaoH")}
                    dica={`Quanto tempo leva para passar ${anterior ? "do " + anterior : "do nível anterior"} para este (ex.: descongelar em 12 h).`}
                  >
                    {(p) => (
                      <input
                        {...p}
                        inputMode="decimal"
                        value={n.tempo}
                        onChange={(e) => muda(i, { tempo: e.target.value })}
                      />
                    )}
                  </Campo>
                ) : null}
                {capacidade ? (
                  <p className="aviso aviso-alerta" role="status">
                    {capacidade}
                  </p>
                ) : null}
                {!eUltimo ? (
                  <div className="botoes">
                    <button type="button" className="botao" onClick={() => tirar(i)}>
                      {niveis.length <= 2 ? "Tirar a cascata" : `Tirar o ${rotulo.toLowerCase()}`}
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
          {niveis.length < MAX_NIVEIS ? (
            <div className="botoes">
              <button
                type="button"
                className="botao"
                onClick={() => mudar([...niveis.slice(0, -1), nivelVazio(), ...(ultimo ? [ultimo] : [])])}
              >
                + Nível antes do {ultimo?.nome.trim() || "último"}
              </button>
            </div>
          ) : null}
          <p className="texto-suave">
            Abaixo do mínimo, o nível pede a transferência do anterior; o primeiro nível abaixo do mínimo pede a ordem
            de produção. O consumo por hora ainda não entra na conta (aguardando a regra RN14): a transferência sai
            quando o nível fica abaixo do mínimo.
          </p>
        </>
      )}
    </Secao>
  );
}
