import { useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { postoDoSubgrupo } from "@cicluz/shared/caixa/abertura-regras.ts";
import { COR } from "@cicluz/shared/caixa/motor.ts";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { definirPosto } from "../abertura/estado.ts";
import { avisar, criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { GrupoDeEscolha } from "../pecas-formulario.tsx";
import { Formulario, Grupo, Leitura, Situacao } from "../pecas.tsx";
import { IconeDoCampo } from "../../../componentes/JanelaDoSite.tsx";
import { abrir, caixa, registrar } from "../ponte.ts";
import { caminhoDoGrupo, escolhido, grupoAtual, subgrupoAtual, tituloDoGrupo } from "./posto.ts";

// Caixa — a tela de cada GRUPO DE VENDAS (Entradas › Criar / Lançar; Rodrigo, 29/11/2026): um cartão por grupo ativo de VND - Grupos de
// Vendas. O primeiro campo é o subgrupo (1M, 1T… no CAIXA PDV); no subgrupo que é posto de PDV vêm as três etapas do caixa: Abertura, Turno
// e Fechamento. Outros grupos ainda não têm tela de lançamento e a tela diz isso. Dados FICTÍCIOS, em memória: nada é gravado.
// Antes: dist/caixa/vendas.js (migração de 22/12/2026).

type GrupoDeVendas = NonNullable<ReturnType<typeof grupoAtual>>;
const ETAPAS: [string, string, string, string][] = [
  ["abertura", "Abertura de caixa", "Conferir o malote pelo lacre e abrir o turno.", "Abrir o caixa"],
  ["turno", "Turno do caixa", "Resumo, sangria, PDV e vendas do turno.", "Ver o turno"],
  ["fechamento", "Fechamento de caixa", "Contagem, folha, maquininha e lacre.", "Fechar o caixa"],
];
/** Em que etapa o caixa está: 0 = nenhuma aberta (começa pela Abertura), 1 = turno aberto, 2 = em fechamento. */
const etapaAtual = () => ({ fechado: 0, aberto: 1, em_fechamento: 2 })[caixa().estado.status as "aberto"] ?? 0;
/** Caixa aberto (ou em fechamento) neste grupo: o subgrupo fica preso no dele até fechar. */
const caixaDoGrupo = () => {
  const a = caixa().estado.abertura;
  return etapaAtual() > 0 && a && a.grupoId === escolhido.grupoId ? a : null;
};

/** O primeiro campo: "Abrir PDV" quando todos os subgrupos são postos (1M…4T); nos outros grupos, "Subgrupo de vendas". */
function BlocoSubgrupo({ g, atualizar }: { g: GrupoDeVendas; atualizar: () => void }) {
  const pdv = g.subgrupos.length > 0 && g.subgrupos.every((s) => postoDoSubgrupo(s.nome));
  const titulo = pdv ? "PDV" : "Subgrupo";
  const rotulo = pdv ? "Abrir PDV" : "Subgrupo de vendas";
  const aberto = caixaDoGrupo();
  if (aberto)
    return (
      <Grupo titulo={titulo} linhas={<Leitura rotulo={rotulo} valor={aberto.subgrupoNome ?? ""} />}>
        <Nota texto={"Caixa aberto neste " + (pdv ? "PDV" : "subgrupo") + ": para trocar, feche o caixa antes."} />
      </Grupo>
    );
  return (
    <GrupoDeEscolha
      key={escolhido.subgrupoId} // escolhido o subgrupo, a linha nasce de novo (com a lista fechada), como na tela antiga
      titulo={titulo}
      opcoes={{
        rotulo: rotulo + " *",
        obrigatorio: true,
        valor: escolhido.subgrupoId,
        textoVazio: pdv ? "Escolha o PDV" : "Escolha o subgrupo",
        rotuloBusca: pdv ? "Buscar PDV" : "Buscar subgrupo",
        vazio: "Este grupo não tem subgrupo ativo.",
        itens: () => g.subgrupos.map((s) => ({ id: s.id, nome: s.nome, sigla: "VND", cor: COR })),
      }}
      aoMudar={(v) => {
        escolhido.subgrupoId = v;
        atualizar();
      }}
    >
      {g.subgrupos.length ? null : <Nota texto="Cadastre os subgrupos em Cadastros Geral › VND - Grupos de Vendas." />}
    </GrupoDeEscolha>
  );
}

function TelaDoGrupo() {
  const [, atualizar] = useReducer((n: number) => n + 1, 0);
  const g = grupoAtual();
  if (!g) return null;
  const aberto = caixaDoGrupo();
  if (aberto) escolhido.subgrupoId = String(aberto["subgrupoId"] ?? "");
  const s = subgrupoAtual();
  const posto = s && postoDoSubgrupo(s.nome);
  if (s && posto) definirPosto(g.id, s.id);
  const atual = etapaAtual();
  return (
    <Formulario>
      <p className="profiles-note caixa-aviso">Demonstração: dados fictícios, nada é gravado.</p>
      <BlocoSubgrupo g={g} atualizar={atualizar} />
      {posto
        ? ETAPAS.map(([nome, titulo, texto, rotulo], i) => (
            <Grupo
              key={nome}
              titulo={i + 1 + " · " + titulo}
              linhas={
                // A linha de ação do padrão (o nome, a situação e o botão redondo com a seta); tocar na linha aciona o botão.
                <div className="compras-campo lancamento-linha-acao" aria-current={i === atual ? "step" : undefined}>
                  <IconeDoCampo de={rotulo} />
                  <span className="compras-rotulo">{rotulo}</span>
                  <div className="lancamento-linha-ponta">
                    <span className="lancamento-linha-valor">
                      <Situacao
                        texto={i < atual ? "Feita" : i === atual ? "Atual" : "A seguir"}
                        tom={i < atual ? "positivo" : i === atual ? "info" : "neutro"}
                      />
                    </span>
                    <button
                      className="shortcut-circle compras-redondo"
                      type="button"
                      title={rotulo}
                      aria-label={rotulo}
                      onClick={() => abrir(nome)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </button>
                  </div>
                </div>
              }
            >
              <Nota texto={texto} />
            </Grupo>
          ))
        : null}
      {s && !posto ? (
        <Nota texto={"O lançamento de " + tituloDoGrupo(g) + " › " + s.nome + " ainda está em construção."} />
      ) : null}
    </Formulario>
  );
}

export function montarGrupoDeVendas() {
  const telas: Record<string, { tela: TelaDoCaixa; raiz: Root }> = {};
  let abertura = 0;
  // O id vem do cartão do Criar / Lançar; sem id, volta ao último grupo aberto (o Voltar das etapas).
  registrar("vendas", (id) => {
    if (id && id !== escolhido.grupoId) {
      escolhido.grupoId = id;
      escolhido.subgrupoId = "";
    }
    const g = grupoAtual();
    if (!g) {
      avisar("Este grupo de vendas não está mais ativo. Confira em Cadastros Geral › VND - Grupos de Vendas.");
      caixa().voltarLancamentos();
      return;
    }
    let t = telas[g.id];
    if (!t) {
      const tela = criarTela({
        id: "caixa-grupo-" + g.id,
        titulo: tituloDoGrupo(g),
        caminho: caminhoDoGrupo(),
        voltar: caixa().voltarLancamentos,
      });
      t = telas[g.id] = { tela, raiz: createRoot(tela.body) };
    }
    t.tela.ativar();
    abertura += 1;
    flushSync(() => t.raiz.render(<TelaDoGrupo key={abertura} />));
  });
  Object.assign(caixa(), {
    /** Os cartões do Criar / Lançar de Entradas (dist/index.html): um por grupo ativo, na ordem do cadastro. */
    cardsDeVendas: () =>
      caixa()
        .gruposDeVendas()
        .map((g) => [tituloDoGrupo(g), g.subgrupos.map((s) => s.nome).join(", "), "caixa:vendas@" + g.id]),
    caminhoDoGrupo,
    definirPosto,
  });
}
