import { useRef, useState } from "react";
import {
  caminhoDoLugar,
  normalizar,
  type LugarDoSetor,
  type PecaDaPlanta,
  type ResumoDoSetor,
  type SetorDaPlanta,
} from "@cicluz/shared/dp/planta-loja.ts";
import type { LinhaMapa, MapaLojaResposta } from "@cicluz/shared/dp/mapa-loja.ts";
import type { LugarDp } from "@cicluz/shared/dp/postos.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { CampoBusca } from "../../componentes/Campos.tsx";
import { LinhaDoPosto } from "./MapaTela.tsx";

// Painel do setor escolhido na planta: o lugar do organograma ligado a ele (ou a sugestão pelo nome, que só vale confirmada), quem
// trabalha ali hoje (as mesmas linhas de posto da lista "Hoje por posto", que abrem a mesma janela com as reservas), os bens do
// Patrimônio cadastrados naquele lugar e os móveis desenhados no setor.

export function PainelSetor({
  setor,
  andarNome,
  vinculo,
  lugares,
  resumo,
  linhas,
  pecas,
  nomeDaPeca,
  exemplo,
  bensErro,
  aoVincular,
  aoAbrirPosto,
  aoEscolherPeca,
}: {
  setor: SetorDaPlanta;
  andarNome: string;
  vinculo: LugarDoSetor;
  lugares: LugarDp[];
  resumo: ResumoDoSetor | null;
  linhas: LinhaMapa[];
  pecas: PecaDaPlanta[];
  nomeDaPeca: (p: PecaDaPlanta) => { nome: string; bem: boolean };
  exemplo: MapaLojaResposta["exemplo"];
  bensErro: string | undefined;
  aoVincular: (lugarId: string | null) => string | null;
  aoAbrirPosto: (postoId: string) => void;
  aoEscolherPeca: (p: PecaDaPlanta) => void;
}) {
  const [escolhendo, setEscolhendo] = useState(false);
  const lugar = vinculo.tipo === "sem-vinculo" ? null : vinculo.lugar;
  return (
    <>
      <div className="planta-painel-cab">
        <small>{andarNome}</small>
        <h3>{setor.nome}</h3>
      </div>
      <SecaoLista titulo="Lugar no organograma">
        {vinculo.tipo === "vinculado" ? (
          <LinhaLista
            icone="setor"
            titulo={vinculo.lugar.nome}
            texto={caminhoDoLugar(vinculo.lugar.id, lugares)}
            direita={exemplo ? undefined : <BotaoTexto rotulo="Trocar" aoClicar={() => setEscolhendo(true)} />}
          />
        ) : vinculo.tipo === "sugerido" ? (
          <LinhaLista
            icone="setor"
            titulo={"Sugerido: " + vinculo.lugar.nome}
            texto="Mesmo nome no organograma. Confirme para ligar este setor da planta a ele."
            direita={
              exemplo ? undefined : (
                <BotaoTexto rotulo="Confirmar" destaque aoClicar={() => aoVincular(vinculo.lugar.id)} />
              )
            }
          />
        ) : (
          <LinhaLista
            icone="alerta"
            titulo={vinculo.perdido ? "O lugar ligado saiu do organograma" : "Sem lugar no organograma"}
            texto="Ligue o setor da planta a um setor do organograma para ver cargos, vagas, pessoas e patrimônio."
            direita={exemplo ? undefined : <BotaoTexto rotulo="Ligar" destaque aoClicar={() => setEscolhendo(true)} />}
          />
        )}
      </SecaoLista>
      {exemplo ? (
        <p className="profiles-note">
          A estrutura da loja ainda está vazia (padaria de exemplo). Cadastre os setores no DES - Organograma
          Multifuncional para ligar a planta.
        </p>
      ) : null}
      {lugar && resumo ? (
        <>
          <SecaoLista
            titulo="Quem trabalha aqui hoje"
            contagem={{ total: resumo.postos.length, um: "posto", varios: "postos" }}
            acao={
              resumo.vagasPrevistas ? (
                <small
                  className={
                    "mapa-presentes" + (linhas.some((l) => l.situacao === "vago") ? " compras-alerta-texto" : "")
                  }
                >
                  {resumo.presentes + " de " + resumo.vagasPrevistas + " presentes"}
                </small>
              ) : undefined
            }
          >
            {linhas.length ? (
              linhas.map((l) => <LinhaDoPosto key={l.posto.id} l={l} abrir={() => aoAbrirPosto(l.posto.id)} />)
            ) : (
              <LinhaLista
                icone="pessoas"
                titulo="Nenhum cargo neste lugar"
                texto="Vincule cargos e vagas no DES - Organograma Multifuncional."
              />
            )}
          </SecaoLista>
          <SecaoLista
            titulo="Patrimônio neste lugar"
            contagem={{ total: resumo.bens.length, um: "bem", varios: "bens" }}
          >
            {bensErro ? (
              <LinhaLista icone="alerta" titulo={bensErro} />
            ) : resumo.bens.length ? (
              resumo.bens.map((b) => (
                <LinhaLista
                  key={b.id}
                  icone="caixa"
                  titulo={b.nome}
                  texto={
                    [b.numero, b.situacao === "ativo" ? null : b.situacao].filter(Boolean).join(" · ") || undefined
                  }
                />
              ))
            ) : (
              <LinhaLista
                icone="caixa"
                titulo="Nenhum bem com este local"
                texto="No Patrimônio, escolha este lugar em Local do patrimônio."
              />
            )}
          </SecaoLista>
        </>
      ) : null}
      <SecaoLista titulo="Móveis desenhados" contagem={{ total: pecas.length, um: "móvel", varios: "móveis" }}>
        {pecas.map((p) => {
          const n = nomeDaPeca(p);
          return (
            <LinhaLista
              key={p.id}
              icone={n.bem ? "caixa" : "grade"}
              titulo={n.nome}
              texto={n.bem ? "Com patrimônio" : "Sem patrimônio"}
              aoClicar={() => aoEscolherPeca(p)}
              rotulo={"Ver " + n.nome + " na planta"}
            />
          );
        })}
      </SecaoLista>
      {escolhendo ? (
        <EscolherLugar
          setor={setor}
          lugares={lugares}
          atual={lugar?.id ?? ""}
          aoFechar={() => setEscolhendo(false)}
          aoGravar={aoVincular}
        />
      ) : null}
    </>
  );
}

export function BotaoTexto({
  rotulo,
  destaque,
  aoClicar,
}: {
  rotulo: string;
  destaque?: boolean;
  aoClicar: () => void;
}) {
  return (
    <button className={destaque ? "btn" : "btn secondary"} type="button" onClick={aoClicar}>
      {rotulo}
    </button>
  );
}

function EscolherLugar({
  setor,
  lugares,
  atual,
  aoFechar,
  aoGravar,
}: {
  setor: SetorDaPlanta;
  lugares: LugarDp[];
  atual: string;
  aoFechar: () => void;
  aoGravar: (lugarId: string | null) => string | null;
}) {
  const busca = useRef<HTMLInputElement>(null);
  const [filtro, setFiltro] = useState("");
  const [valor, setValor] = useState(atual);
  // Setores e subsetores (o posto mora neles; a área é só o agrupamento), com o caminho para não confundir nomes repetidos.
  const opcoes = lugares
    .filter((l) => l.nivel >= 2)
    .map((l) => ({ id: l.id, nome: caminhoDoLugar(l.id, lugares) }))
    .filter((o) => !filtro || normalizar(o.nome).includes(normalizar(filtro)))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return (
    <Janela
      titulo={"Lugar do setor " + setor.nome}
      aoFechar={aoFechar}
      salvar={() => aoGravar(valor || null)}
      rotuloSalvar={valor ? "Ligar" : "Desligar"}
    >
      <CampoBusca
        nome="Lugar no organograma"
        dicaBusca="Buscar o lugar"
        buscaRef={busca}
        aoBuscar={setFiltro}
        valor={valor}
        aoEscolher={setValor}
      >
        <option value="">Sem lugar (desligar)</option>
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </CampoBusca>
      <p className="profiles-note">
        O lugar continua sendo editado no DES - Organograma Multifuncional; a planta só aponta para ele.
      </p>
    </Janela>
  );
}
