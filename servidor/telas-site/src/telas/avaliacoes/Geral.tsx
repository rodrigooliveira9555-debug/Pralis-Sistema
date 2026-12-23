import { useRef, useState, type RefObject } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoData, useCampoData } from "../../componentes/Campos.tsx";
import { hoje } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import type { Navegacao } from "./controle.ts";
import { salvarGeral } from "./dados.ts";
import { Aviso, Botoes, CampoEscolha, Erro } from "./Pecas.tsx";
import { centavos, comparar, INDICADORES, textoDaComparacao, type Geral as Comparada } from "./regras.ts";
import { empresasDosExames, setores } from "./site.ts";

// Avaliação Geral: a referência contra o realizado, com os valores informados à mão.

const CampoValor = ({ nome, campo }: { nome: string; campo: RefObject<HTMLInputElement | null> }) => (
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

export function Geral({ nav }: { nav: Navegacao }) {
  const empresa = useRef<HTMLInputElement>(null);
  const referencia = useRef<HTMLInputElement>(null);
  const realizado = useRef<HTMLInputElement>(null);
  const de = useCampoData(hoje());
  const ate = useCampoData(hoje());
  const [empresas] = useState(empresasDosExames);
  const [setorId, setSetorId] = useState("");
  const [indicador, setIndicador] = useState("");
  const [mensagem, setMensagem] = useState({ erro: "", aviso: "" });
  const [comparada, setComparada] = useState<Comparada | null>(null);
  const calcular = () => {
    const r = comparar({
      empresa: empresa.current?.value.trim() ?? "",
      setorId,
      indicador,
      de: de.iso(),
      ate: ate.iso(),
      referencia: centavos(referencia.current?.value ?? ""),
      realizado: centavos(realizado.current?.value ?? ""),
    });
    setMensagem({ erro: "erro" in r ? r.erro : "", aviso: "" });
    setComparada("geral" in r ? r.geral : null);
  };
  const salvar = (g: Comparada) =>
    setMensagem(
      salvarGeral(g)
        ? { erro: "", aviso: "Avaliação geral salva." }
        : { ...mensagem, erro: "Não foi possível salvar neste navegador." },
    );
  const dinheiro = (c: number) => site().CicluzUniformUI!.money(c);
  return (
    <>
      <div className="form-fields uniforms-form">
        <h3 className="uniforms-wide uniforms-heading">Avaliação Geral</h3>
        <label>
          Empresa *
          <input ref={empresa} list="av-company-options" maxLength={80} aria-label="Empresa" />
        </label>
        <datalist id="av-company-options">
          {empresas.map((nome) => (
            <option key={nome} value={nome}>
              {nome}
            </option>
          ))}
        </datalist>
        <CampoEscolha
          nome="Setor (quando aplicável)"
          convite="Todos / não se aplica"
          opcoes={setores()}
          valor={setorId}
          aoMudar={setSetorId}
        />
        <CampoEscolha
          nome="Indicador avaliado *"
          convite="Selecione o indicador"
          opcoes={INDICADORES.map((i) => [i, i])}
          valor={indicador}
          aoMudar={setIndicador}
          largo
        />
        <CampoData nome="Período: início *" campo={de} />
        <CampoData nome="Período: fim *" campo={ate} />
        <CampoValor nome="Valor de referência *" campo={referencia} />
        <CampoValor nome="Valor realizado *" campo={realizado} />
        <Erro texto={mensagem.erro} />
        <Aviso texto={mensagem.aviso} />
        <div className="uniforms-wide">
          {comparada ? (
            <>
              <section className="profiles-section avaliacoes-result">
                <h3>{comparada.indicator}</h3>
                <p>{`Referência: ${dinheiro(comparada.refCents)} · Realizado: ${dinheiro(comparada.realCents)}`}</p>
                <p className="avaliacoes-good">{"Resultado: " + textoDaComparacao(comparada, dinheiro)}</p>
                <p className="profiles-note">
                  Valores informados à mão: o esboço ainda não lê vendas nem ticket médio do sistema. Nenhuma meta ou
                  premiação é definida aqui.
                </p>
              </section>
              <Botoes>
                <Botao onClick={() => salvar(comparada)}>Salvar avaliação demonstrativa</Botao>
              </Botoes>
            </>
          ) : null}
        </div>
      </div>
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao onClick={calcular}>Comparar</Botao>
      </Botoes>
    </>
  );
}
