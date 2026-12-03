import type { Conplus } from "@cicluz/shared";
import { useMemo, useState } from "react";
import { Janela } from "../../componentes/Arvore";
import type { PessoaAparelho } from "./dados";

// Peças da Admissão que usam o Cadastro completo do S2 (só leitura, deste aparelho): a escolha da pessoa e o quadro
// "o que falta", com cada pendência levando ao campo. Nada aqui grava no cadastro de pessoas.

const dobrar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
const digitos = (v: string | undefined) => String(v ?? "").replace(/\D/g, "");

export function JanelaPessoa({
  pessoas,
  aoEscolher,
  aoFechar,
}: {
  pessoas: readonly PessoaAparelho[];
  aoEscolher: (p: PessoaAparelho) => void;
  aoFechar: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [escolhida, setEscolhida] = useState<PessoaAparelho | null>(null);
  const visiveis = useMemo(() => {
    const t = dobrar(busca.trim());
    const d = digitos(busca);
    return pessoas
      .filter((p) => !t || dobrar(p.name ?? "").includes(t) || (d.length >= 3 && digitos(p.cpf).includes(d)))
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "pt-BR"))
      .slice(0, 80);
  }, [busca, pessoas]);

  return (
    <Janela
      titulo="Preencher a partir do cadastro"
      aberta
      aoFechar={aoFechar}
      rodape={
        <div className="botoes">
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao botao-cheio"
            disabled={!escolhida}
            onClick={() => escolhida && aoEscolher(escolhida)}
          >
            Preencher
          </button>
        </div>
      }
    >
      <p className="texto-suave">
        Os dados da pessoa entram no formulário; o que é do contrato (admissão, salário, cargo…) fica com o DP. Nada é
        gravado no cadastro.
      </p>
      <input
        className="janela-busca"
        type="search"
        aria-label="Buscar por nome ou CPF"
        placeholder="Nome ou CPF"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />
      {visiveis.length ? (
        <ul className="arvore-lista">
          {visiveis.map((p, i) => {
            const ficha = p.complete?.status === "concluido";
            return (
              <li key={p.id ?? i}>
                <label className="arvore-item">
                  <input
                    type="radio"
                    name="conplus-pessoa"
                    checked={escolhida === p}
                    onChange={() => setEscolhida(p)}
                  />
                  <span>
                    {p.name || "(sem nome)"}{" "}
                    <span className={"etiqueta " + (ficha ? "etiqueta-ok" : "etiqueta-alerta")}>
                      {ficha ? "Ficha completa" : "Sem ficha completa"}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="texto-suave">
          {pessoas.length ? "Ninguém com esse nome ou CPF." : "Nenhuma pessoa no cadastro deste aparelho."}
        </p>
      )}
    </Janela>
  );
}

const GRUPOS: readonly [Conplus.Pendencia["com"], string][] = [
  ["ficha", "Falta na ficha da pessoa"],
  ["DP", "Com o DP (dados do contrato)"],
  ["códigos", "Falta tabela de códigos (aba Códigos)"],
  ["ConPlus", "Depende da ConPlus"],
];

/** Pendência → bloco do formulário (A, B, C, D0…). */
export const blocoDaPendencia = (p: Conplus.Pendencia) =>
  p.registro.length > 1 ? "D" + (Number(p.registro.slice(1)) - 1) : p.registro;

export function QuadroProntidao({
  nome,
  pendencias,
  irPara,
}: {
  nome: string;
  pendencias: readonly Conplus.Pendencia[];
  irPara: (bloco: string, coluna: number) => void;
}) {
  return (
    <section className="conplus-prontidao" aria-labelledby="conplus-prontidao-titulo">
      <h2 id="conplus-prontidao-titulo" className="secao-titulo">
        O que falta para {nome || "esta admissão"} · {pendencias.length}
      </h2>
      <p className="texto-suave">
        O que já está pronto vai no arquivo; o resto fica listado com quem precisa resolver.
      </p>
      <div className="conplus-prontidao-grade">
        {GRUPOS.map(([com, titulo]) => {
          const itens = pendencias.filter((x) => x.com === com);
          return (
            <div key={com} className="conplus-prontidao-bloco">
              <p className="rotulo-forte">
                {titulo} · {itens.length}
              </p>
              {itens.length ? (
                <ul className="conplus-apontamentos">
                  {itens.map((x, i) => (
                    <li key={i}>
                      <button type="button" className="link" onClick={() => irPara(blocoDaPendencia(x), x.coluna)}>
                        {x.registro} · {x.campo} (coluna {x.coluna}): {x.motivo}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="texto-suave">Nada.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
