import {
  CAMPOS_PARAMETROS_CUSTO,
  FORMULAS_CUSTO,
  parametrosCustoSchema,
  type ChaveParametroCusto,
  type ParametrosCusto as Parametros,
  type ParametrosCustoResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao } from "./produto/Partes";

// MER - Parâmetros de Custo (migração para React, entrega 1, 08/12/2026): os números das fórmulas C1–C5, agora na tabela do servidor
// (0052). Vazio = não preenchido: a ficha mostra o custo parcial e o que falta (nada é inventado).
type Textos = Record<ChaveParametroCusto, string>;
type Estado =
  | { situacao: "carregando" }
  | { situacao: "pronta"; dados: ParametrosCustoResposta }
  | { situacao: "erro"; mensagem: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";

/** Texto do campo → número. Aceita "0,9512" e também "0.9512" (o ponto aqui é casa decimal, não milhar). */
export function lerParametro(texto: string): number | null {
  const t = texto.trim().replace(/^R\$\s*/i, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : Number.NaN;
}
const escrever = (n: number | null) =>
  n == null ? "" : n.toLocaleString("pt-BR", { maximumFractionDigits: 4, useGrouping: false });
const textosDe = (d: Parametros): Textos => ({
  horasMes: escrever(d.horasMes),
  encargosPct: escrever(d.encargosPct),
  precoKwh: escrever(d.precoKwh),
  precoGasKg: escrever(d.precoGasKg),
  janelaCompraDias: escrever(d.janelaCompraDias ?? null),
});
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

export function ParametrosCusto() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [textos, setTextos] = useState<Textos>({
    horasMes: "",
    encargosPct: "",
    precoKwh: "",
    precoGasKg: "",
    janelaCompraDias: "",
  });
  const [avisos, setAvisos] = useState<Partial<Record<ChaveParametroCusto, string>>>({});
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const dados = await chamarApi<ParametrosCustoResposta>("/producao/parametros-custo");
      setEstado({ situacao: "pronta", dados });
      setTextos(textosDe(dados));
    } catch (erro) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(erro) });
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function salvar(dados: ParametrosCustoResposta) {
    setAviso(null);
    const entrada = Object.fromEntries(CAMPOS_PARAMETROS_CUSTO.map((c) => [c.chave, lerParametro(textos[c.chave])]));
    const r = parametrosCustoSchema.safeParse(entrada);
    if (!r.success) {
      const porCampo: Partial<Record<ChaveParametroCusto, string>> = {};
      for (const issue of r.error.issues) {
        const chave = issue.path[0] as ChaveParametroCusto;
        porCampo[chave] ??= issue.message;
      }
      setAvisos(porCampo);
      setAviso({ tipo: "erro", texto: "Confira os campos marcados." });
      return;
    }
    setAvisos({});
    setOcupado(true);
    try {
      const novo = await chamarApi<ParametrosCustoResposta>("/producao/parametros-custo", {
        metodo: "PUT",
        corpo: { ...r.data, versao: dados.versao },
      });
      setEstado({ situacao: "pronta", dados: novo });
      setTextos(textosDe(novo));
      setAviso({ tipo: "ok", texto: "Parâmetros salvos." });
    } catch (erro) {
      setAviso({ tipo: "erro", texto: mensagemDe(erro) });
      // Outra pessoa salvou antes: mostra o que está valendo agora (a mensagem do servidor pede para conferir e salvar de novo).
      if (erro instanceof ErroApi && erro.status === 409) {
        const atual = await chamarApi<ParametrosCustoResposta>("/producao/parametros-custo").catch(() => null);
        if (atual) {
          setEstado({ situacao: "pronta", dados: atual });
          setTextos(textosDe(atual));
        }
      }
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Parâmetros de Custo"
      subtitulo="Horas por mês, encargos, preço do kWh e do gás"
    >
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem}
        </p>
      ) : (
        <>
          <Secao
            titulo="Parâmetros"
            sub="Os números que o custo da ficha técnica usa. Vazio = não preenchido: a ficha mostra o custo parcial e o que falta."
          >
            {CAMPOS_PARAMETROS_CUSTO.map((c) => (
              <Campo key={c.chave} rotulo={`${c.rotulo} (${c.unidade})`} dica={c.dica} aviso={avisos[c.chave]}>
                {(p) => (
                  <input
                    {...p}
                    inputMode="decimal"
                    autoComplete="off"
                    readOnly={!estado.dados.podeEditar}
                    placeholder={c.unidade === "R$" ? "0,0000" : "Não preenchido"}
                    value={textos[c.chave]}
                    onChange={(e) => setTextos((t) => ({ ...t, [c.chave]: e.target.value }))}
                  />
                )}
              </Campo>
            ))}
            {estado.dados.atualizadoEm ? (
              <p className="texto-suave">
                {estado.dados.atualizadoPor === "copia-do-documento"
                  ? `Trazido do cadastro anterior em ${dataHora(estado.dados.atualizadoEm)}.`
                  : `Última alteração em ${dataHora(estado.dados.atualizadoEm)}.`}
              </p>
            ) : null}
            {aviso ? (
              <p
                className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
                role={aviso.tipo === "erro" ? "alert" : "status"}
              >
                {aviso.texto}
              </p>
            ) : null}
            {estado.dados.podeEditar ? (
              <button
                type="button"
                className="botao botao-cheio"
                onClick={() => void salvar(estado.dados)}
                disabled={ocupado}
              >
                Salvar parâmetros
              </button>
            ) : (
              <p className="texto-suave">Só quem edita produtos muda os parâmetros de custo.</p>
            )}
          </Secao>
          <Secao titulo="Como o custo da ficha é calculado" sub="Fórmulas aprovadas em 05/11/2026.">
            <ul className="lista" aria-label="Fórmulas do custo">
              {FORMULAS_CUSTO.map((f) => (
                <li key={f} className="item">
                  <span className="item-principal">{f}</span>
                </li>
              ))}
            </ul>
          </Secao>
        </>
      )}
    </Tela>
  );
}
