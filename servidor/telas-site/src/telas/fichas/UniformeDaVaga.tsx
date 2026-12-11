import { useEffect, useId, useState } from "react";
import type { PostoDp } from "@cicluz/shared/dp/postos.ts";
import { pecasDoCatalogoBase } from "@cicluz/shared/dp/uniformes-cargo.ts";
import type { UniformesResposta } from "@cicluz/shared/dp/uniformes.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { apagarUniformeDaVaga, gravarUniformeDaVaga, lerUniformes } from "../../api/vaga.ts";
import { site } from "../../site/globais.ts";
import { InfoComOrigem } from "./Origem.tsx";

// Kit de uniforme da vaga (ficha da vaga, 0071; P-81 D3/D5): as peças e o máximo de cada uma (1 a 3) para quem está neste posto.
// O kit da vaga substitui o do cargo (DES - Tipos de Uniforme) no bonequinho e na trava da entrega; "Usar o kit do cargo" apaga o da
// vaga. Edita quem edita os uniformes.

type Estado =
  { tipo: "carregando" } | { tipo: "falha"; texto: string; nota: boolean } | { tipo: "pronto"; d: UniformesResposta };
type Item = { pecaId: string; quantidade: number };

/** O nome das peças: o cadastro DES - Tipos de Uniforme (dist/uniforms-data.js) ou, sem ele, o catálogo base. */
function nomesDasPecas(): { id: string; name: string }[] {
  const w = site() as { CicluzUniformData?: { uniforms?: { id: string; name: string; active?: boolean }[] } };
  return w.CicluzUniformData?.uniforms?.length ? w.CicluzUniformData.uniforms : pecasDoCatalogoBase();
}

/** A tela de uniformes (dist/uniforms.js) passa a ver o kit novo sem recarregar a página. */
function avisarUniformes(d: UniformesResposta) {
  const w = site() as {
    CicluzUniformesApi?: { estadoDoServidor?: (d: UniformesResposta) => unknown };
    CicluzUniformStore?: { aplicar?: (estado: unknown) => void };
  };
  const estado = w.CicluzUniformesApi?.estadoDoServidor?.(d);
  if (estado) w.CicluzUniformStore?.aplicar?.(estado);
}

export function UniformeDaVaga({ posto }: { posto: PostoDp }) {
  const titulo = useId();
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [janela, setJanela] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    setEstado({ tipo: "carregando" });
    void lerUniformes().then((l) => {
      if (!vivo) return;
      setEstado(
        l.dados
          ? { tipo: "pronto", d: l.dados }
          : { tipo: "falha", texto: l.erro, nota: !!(l.semAcesso || l.foraDoServidor) },
      );
    });
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  const aplicar = (d: UniformesResposta, texto: string) => {
    setEstado({ tipo: "pronto", d });
    setStatus(texto);
    avisarUniformes(d);
  };
  const d = estado.tipo === "pronto" ? estado.d : null;
  const guardado = d?.postos?.find((v) => v.postoId === posto.id);
  const daVaga = guardado && guardado.cargoChave === posto.cargoId ? guardado : null;
  const doCargo = d?.cargos?.find((c) => c.cargoChave === posto.cargoId) ?? null;
  const vale: Item[] = (daVaga ?? doCargo)?.itens ?? [];
  const nomes = new Map(nomesDasPecas().map((p) => [p.id, p.name]));

  async function usarODoCargo(versao: number) {
    setOcupado(true);
    setErro("");
    const l = await apagarUniformeDaVaga(posto.id, versao);
    setOcupado(false);
    setConfirmar(false);
    if (!l.dados) return setErro(l.erro);
    aplicar(l.dados, "A vaga voltou a usar o kit do cargo.");
  }

  return (
    <section className="profiles-section" aria-labelledby={titulo}>
      <h3 id={titulo}>Uniforme desta vaga</h3>
      <p className="profiles-note">
        As peças e o máximo de cada uma para quem está nesta vaga. O kit da vaga vale no lugar do kit do cargo (DES -
        Tipos de Uniforme), no bonequinho e na trava da entrega.
      </p>
      {estado.tipo === "carregando" ? (
        <p className="profiles-note" role="status">
          Buscando os uniformes…
        </p>
      ) : estado.tipo === "falha" ? (
        estado.nota ? (
          <p className="profiles-note">{estado.texto}</p>
        ) : (
          <div className="profiles-error" role="alert">
            {estado.texto + " "}
            <button className="btn secondary" type="button" onClick={() => setTentativa((n) => n + 1)}>
              Tentar de novo
            </button>
          </div>
        )
      ) : (
        <>
          {vale.length ? (
            <InfoComOrigem
              linhas={vale.map((i) => [
                nomes.get(i.pecaId) ?? "Peça " + i.pecaId,
                "até " + i.quantidade,
                daVaga ? "Vaga" : "Cargo",
              ])}
            />
          ) : (
            <p className="profiles-note">O cargo não tem kit de uniforme: a entrega não tem máximo.</p>
          )}
          {guardado && !daVaga ? (
            <p className="profiles-note">
              Há um kit guardado de quando o posto era de outro cargo: não vale. Definir o desta vaga o substitui.
            </p>
          ) : null}
          {!estado.d.podeEditar ? (
            <p className="profiles-note">Mudar o uniforme da vaga é de quem edita os uniformes.</p>
          ) : confirmar && daVaga ? (
            <div className="profiles-controls" role="group" aria-label="Confirmar usar o kit do cargo">
              <p className="profiles-note">Usar o kit do cargo nesta vaga? O kit próprio da vaga sai.</p>
              <button
                className="btn"
                type="button"
                disabled={ocupado}
                aria-busy={ocupado}
                onClick={() => void usarODoCargo(daVaga.versao)}
              >
                {ocupado ? "Gravando…" : "Sim, usar o kit do cargo"}
              </button>
              <button className="btn secondary" type="button" disabled={ocupado} onClick={() => setConfirmar(false)}>
                Cancelar
              </button>
            </div>
          ) : (
            <div className="profiles-controls">
              <button className="btn secondary" type="button" onClick={() => setJanela(true)}>
                {daVaga ? "Editar uniforme da vaga" : "Definir uniforme desta vaga"}
              </button>
              {daVaga ? (
                <button className="btn secondary" type="button" onClick={() => setConfirmar(true)}>
                  Usar o kit do cargo
                </button>
              ) : null}
            </div>
          )}
          {janela ? (
            <JanelaDoKit
              postoId={posto.id}
              inicial={vale}
              versao={daVaga?.versao ?? null}
              aoFechar={() => setJanela(false)}
              aoGravar={(novo) => aplicar(novo, "Uniforme da vaga salvo.")}
            />
          ) : null}
        </>
      )}
      {erro ? (
        <p className="profiles-error" role="alert">
          {erro}
        </p>
      ) : null}
      <p className="profiles-note" role="status">
        {status}
      </p>
    </section>
  );
}

/** Uma linha por peça (a peça e o máximo, de 1 a 3); começa do kit que vale hoje (o da vaga ou o do cargo). */
function JanelaDoKit({
  postoId,
  inicial,
  versao,
  aoFechar,
  aoGravar,
}: {
  postoId: string;
  inicial: Item[];
  versao: number | null;
  aoFechar: () => void;
  aoGravar: (d: UniformesResposta) => void;
}) {
  const pecas = nomesDasPecas();
  const [itens, setItens] = useState<Item[]>(() => (inicial.length ? inicial : [{ pecaId: "", quantidade: 1 }]));
  const mudar = (i: number, parcial: Partial<Item>) =>
    setItens((l) => l.map((x, j) => (j === i ? { ...x, ...parcial } : x)));
  async function salvar() {
    const escolhidos = itens.filter((i) => i.pecaId);
    if (!escolhidos.length) return "Escolha pelo menos uma peça, ou use o kit do cargo.";
    if (new Set(escolhidos.map((i) => i.pecaId)).size !== escolhidos.length) return "A mesma peça está em duas linhas.";
    const l = await gravarUniformeDaVaga(postoId, { itens: escolhidos, versao });
    if (!l.dados) return l.erro;
    aoGravar(l.dados);
    return null;
  }
  return (
    <Janela titulo="Uniforme desta vaga" salvar={salvar} aoFechar={aoFechar}>
      {itens.map((item, i) => (
        <div key={i} className="form-fields uniforms-selector">
          <label className="uniforms-wide">
            {"Peça " + (i + 1)}
            <select value={item.pecaId} onChange={(e) => mudar(i, { pecaId: e.currentTarget.value })}>
              <option value="">Escolha a peça</option>
              {pecas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {"Máximo da peça " + (i + 1)}
            <select value={item.quantidade} onChange={(e) => mudar(i, { quantidade: Number(e.currentTarget.value) })}>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn secondary"
            type="button"
            aria-label={"Tirar a peça " + (i + 1)}
            onClick={() =>
              setItens((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : [{ pecaId: "", quantidade: 1 }]))
            }
          >
            Tirar
          </button>
        </div>
      ))}
      <button
        className="btn secondary"
        type="button"
        onClick={() => setItens((l) => [...l, { pecaId: "", quantidade: 1 }])}
      >
        + Adicionar peça
      </button>
    </Janela>
  );
}
