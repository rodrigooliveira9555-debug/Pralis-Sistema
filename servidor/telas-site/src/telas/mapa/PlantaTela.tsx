import { useMemo, useState } from "react";
import { montarMapa, type MapaLojaResposta } from "@cicluz/shared/dp/mapa-loja.ts";
import {
  lugarDoSetor,
  lugarEDescendentes,
  resumoDoSetor,
  TIPOS_DE_SETOR,
  vincularPeca,
  vincularSetor,
  type BemDaPlanta,
  type PlantaDaLoja,
  type VinculosPlanta,
} from "@cicluz/shared/dp/planta-loja.ts";
import type { Lido } from "../../api/dp.ts";
import { JanelaPosto } from "./JanelaPosto.tsx";
import { Planta, type Escolha, type MarcaDoSetor } from "./Planta.tsx";
import { PainelSetor } from "./PainelSetor.tsx";
import { PainelPeca } from "./PainelPeca.tsx";
import { gravarVinculos, lerVinculosDoAparelho } from "./dados.ts";

// Aba "Planta da loja" do DES - Mapa da Loja (21/12/2026): andares, o desenho clicável e o painel do que foi escolhido (setor ou
// móvel). No computador o painel fica ao lado do desenho; no celular, embaixo. A situação de hoje (presentes de previstas, vago em
// âmbar) vem do mesmo GET /api/dp/mapa-loja da lista "Hoje por posto".

const ZOOMS = [1, 1.6, 2.5, 4] as const;

export function PlantaTela({
  loja,
  planta,
  mapa,
  bens,
  aoAtualizarMapa,
}: {
  loja: string;
  planta: PlantaDaLoja;
  mapa: MapaLojaResposta;
  bens: Lido<BemDaPlanta[]>;
  aoAtualizarMapa: (m: MapaLojaResposta) => void;
}) {
  const [andarId, setAndarId] = useState(planta.andares[0]!.id);
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [zoom, setZoom] = useState(0);
  const [vinculos, setVinculos] = useState<VinculosPlanta>(lerVinculosDoAparelho);
  const [postoAberto, setPostoAberto] = useState<string | null>(null);
  const andar = planta.andares.find((a) => a.id === andarId) ?? planta.andares[0]!;
  const listaBens = bens.dados ?? [];
  const linhasDoMapa = useMemo(() => montarMapa(mapa).grupos.flatMap((g) => g.linhas), [mapa]);
  const simulada = mapa.fonte === "simulada";

  const doSetor = (setorId: string) => {
    const s = andar.setores.find((x) => x.id === setorId)!;
    const v = lugarDoSetor(vinculos, loja, s, mapa.lugares);
    const lugarIds = v.tipo === "vinculado" ? lugarEDescendentes(v.lugar.id, mapa.lugares) : new Set<string>();
    const resumo = v.tipo === "vinculado" ? resumoDoSetor(lugarIds, mapa, listaBens) : null;
    return { s, v, lugarIds, resumo };
  };

  const marcas: Record<string, MarcaDoSetor> = {};
  for (const s of andar.setores) {
    const { v, resumo } = doSetor(s.id);
    const vago = resumo
      ? linhasDoMapa.some((l) => l.situacao === "vago" && resumo.postos.some((p) => p.id === l.posto.id))
      : false;
    const rotulo = resumo && resumo.vagasPrevistas ? resumo.presentes + " de " + resumo.vagasPrevistas : null;
    marcas[s.id] = {
      rotulo,
      alerta: vago,
      vinculado: v.tipo === "vinculado",
      descricao:
        v.tipo !== "vinculado"
          ? "Sem lugar no organograma"
          : (rotulo ? rotulo + " presentes" + (simulada ? " (simulado)" : "") : "Sem vaga prevista hoje") +
            (vago ? ", posto vago" : ""),
    };
  }

  const pecasDaLoja = vinculos.lojas[loja]?.pecas ?? {};
  const pecasVinculadas = new Set(
    Object.keys(pecasDaLoja).filter((id) => listaBens.some((b) => b.id === pecasDaLoja[id]!.bemId)),
  );
  const bemDaPeca = (pecaId: string) => {
    const id = pecasDaLoja[pecaId]?.bemId;
    return id ? (listaBens.find((b) => b.id === id) ?? null) : null;
  };

  const gravar = (novo: VinculosPlanta) => {
    const erro = gravarVinculos(novo);
    if (!erro) setVinculos(novo);
    return erro;
  };

  const trocarAndar = (id: string) => {
    setAndarId(id);
    setEscolha(null);
    setZoom(0);
  };

  let painel = null;
  if (escolha?.tipo === "setor") {
    const { s, v, resumo } = doSetor(escolha.id);
    const ids = new Set(resumo?.postos.map((p) => p.id));
    painel = (
      <PainelSetor
        key={s.id}
        setor={s}
        andarNome={andar.nome}
        vinculo={v}
        lugares={mapa.lugares}
        resumo={resumo}
        linhas={linhasDoMapa.filter((l) => ids.has(l.posto.id))}
        pecas={andar.pecas.filter((p) => p.setorId === s.id)}
        nomeDaPeca={(p) => {
          const b = bemDaPeca(p.id);
          return { nome: b?.nome ?? p.nome, bem: Boolean(b) };
        }}
        exemplo={mapa.exemplo}
        bensErro={bens.erro}
        aoVincular={(lugarId) => gravar(vincularSetor(vinculos, loja, s.id, lugarId))}
        aoAbrirPosto={setPostoAberto}
        aoEscolherPeca={(p) => setEscolha({ tipo: "peca", id: p.id, setorId: p.setorId })}
      />
    );
  } else if (escolha?.tipo === "peca") {
    const p = andar.pecas.find((x) => x.id === escolha.id)!;
    const setor = p.setorId ? doSetor(p.setorId) : null;
    painel = (
      <PainelPeca
        key={p.id}
        peca={p}
        setorNome={setor?.s.nome ?? null}
        bem={bemDaPeca(p.id)}
        bens={listaBens}
        bensErro={bens.erro}
        lugarIds={setor?.lugarIds ?? new Set()}
        aoVincular={(bemId) => gravar(vincularPeca(vinculos, loja, p.id, bemId))}
        aoVoltarAoSetor={p.setorId ? () => setEscolha({ tipo: "setor", id: p.setorId! }) : null}
      />
    );
  }

  const linhaAberta = postoAberto ? linhasDoMapa.find((l) => l.posto.id === postoAberto) : undefined;
  const totalVinculados = andar.setores.filter((s) => marcas[s.id]?.vinculado).length;

  return (
    <div className="planta-tela">
      <div className="planta-barra">
        <div className="planta-andares" role="group" aria-label="Andar">
          {planta.andares.map((a) => (
            <button
              key={a.id}
              type="button"
              className="planta-andar"
              aria-pressed={a.id === andar.id}
              onClick={() => trocarAndar(a.id)}
            >
              {a.nome}
            </button>
          ))}
        </div>
        <div className="planta-zoom" role="group" aria-label="Aproximação">
          <button
            type="button"
            className="uniforms-icon-action"
            aria-label="Afastar"
            data-tip="Afastar"
            disabled={!escolha && zoom === 0}
            onClick={() => (escolha ? setEscolha(null) : setZoom((z) => Math.max(0, z - 1)))}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14" />
            </svg>
          </button>
          <button
            type="button"
            className="uniforms-icon-action"
            aria-label="Aproximar"
            data-tip="Aproximar"
            disabled={Boolean(escolha) || zoom === ZOOMS.length - 1}
            onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M12 5v14" />
            </svg>
          </button>
          <button
            type="button"
            className="uniforms-icon-action"
            aria-label="Ver o andar inteiro"
            data-tip="Ver o andar inteiro"
            disabled={!escolha && zoom === 0}
            onClick={() => {
              setEscolha(null);
              setZoom(0);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
            </svg>
          </button>
        </div>
      </div>
      <div className="planta-corpo" data-com-painel={painel ? true : undefined}>
        <div className="planta-quadro">
          <Planta
            andar={andar}
            escolha={escolha}
            aoEscolher={setEscolha}
            marcas={marcas}
            pecasVinculadas={pecasVinculadas}
            zoom={ZOOMS[zoom] ?? 1}
          />
          <p className="planta-legenda">
            {TIPOS_DE_SETOR.filter((tp) => andar.setores.some((s) => (s.tipo ?? "apoio") === tp.id)).map((tp) => (
              <span key={tp.id} className="planta-legenda-item" data-tipo={tp.id}>
                {tp.nome}
              </span>
            ))}
            <span className="planta-legenda-sep" aria-hidden="true" />
            <span className="planta-legenda-item is-alerta">Posto vago hoje</span>
            <span className="planta-legenda-item is-bem">Móvel com patrimônio</span>
          </p>
        </div>
        <aside className="planta-painel" aria-live="polite" aria-label="Detalhes do que foi escolhido na planta">
          {painel ?? (
            <div className="planta-painel-vazio">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12.6 22C12 14.5 15 6.6 23 3c.4 8.3-3.7 16.6-10.4 19zM11.2 22C5.5 21.2 1.8 16.6 1 10.6c5.6.4 9.4 5.2 10.2 11.4z" />
              </svg>
              <b>Toque num setor ou num móvel</b>
              <p>
                {andar.setores.length +
                  " setores e " +
                  andar.pecas.length +
                  " móveis no " +
                  andar.nome +
                  "; " +
                  totalVinculados +
                  " setores ligados ao organograma."}
                {simulada ? " Presença de hoje simulada até o ponto do relógio entrar." : ""}
              </p>
            </div>
          )}
        </aside>
      </div>
      {linhaAberta ? (
        <JanelaPosto
          key={linhaAberta.posto.id}
          l={linhaAberta}
          reservas={mapa.reservas}
          simulada={simulada}
          canal={mapa.whatsapp}
          cobertura={mapa.coberturas.find((c) => c.postoId === linhaAberta.posto.id)}
          aoAtualizar={aoAtualizarMapa}
          aoFechar={() => setPostoAberto(null)}
        />
      ) : null}
    </div>
  );
}
