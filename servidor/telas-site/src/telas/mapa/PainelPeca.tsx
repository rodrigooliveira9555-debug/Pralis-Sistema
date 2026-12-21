import { useRef, useState } from "react";
import { normalizar, type BemDaPlanta, type PecaDaPlanta } from "@cicluz/shared/dp/planta-loja.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { CampoBusca } from "../../componentes/Campos.tsx";
import { BotaoTexto } from "./PainelSetor.tsx";

// Painel do móvel escolhido na planta: o nome do desenho (o que o levantamento mostra), o bem do Patrimônio ligado a ele e o setor.
// O bem continua sendo cadastrado e editado no Patrimônio; a planta só aponta para ele. Um bem fica em um móvel só.

const SITUACAO: Record<string, string> = {
  ativo: "Ativo",
  inativo: "Inativo",
  manutencao: "Em manutenção",
  estoque: "Em estoque",
  emprestado: "Emprestado",
  baixado: "Baixado",
};

export function PainelPeca({
  peca,
  setorNome,
  bem,
  bens,
  bensErro,
  lugarIds,
  aoVincular,
  aoVoltarAoSetor,
}: {
  peca: PecaDaPlanta;
  setorNome: string | null;
  bem: BemDaPlanta | null;
  bens: BemDaPlanta[];
  bensErro: string | undefined;
  /** Lugares do setor (com subsetores): os bens dali aparecem primeiro na escolha. */
  lugarIds: Set<string>;
  aoVincular: (bemId: string | null) => string | null;
  aoVoltarAoSetor: (() => void) | null;
}) {
  const [escolhendo, setEscolhendo] = useState(false);
  return (
    <>
      <div className="planta-painel-cab">
        <small>{setorNome ?? "Fora dos setores"}</small>
        <h3>{bem?.nome ?? peca.nome}</h3>
      </div>
      <SecaoLista titulo="Patrimônio">
        {bem ? (
          <LinhaLista
            icone="caixa"
            titulo={bem.nome}
            texto={[bem.numero, SITUACAO[bem.situacao] ?? bem.situacao].filter(Boolean).join(" · ")}
            direita={<BotaoTexto rotulo="Trocar" aoClicar={() => setEscolhendo(true)} />}
          />
        ) : (
          <LinhaLista
            icone="alerta"
            titulo="Sem patrimônio ligado"
            texto={bensErro ?? "No desenho: " + peca.nome + ". Ligue ao bem cadastrado no Patrimônio."}
            direita={bensErro ? undefined : <BotaoTexto rotulo="Ligar" destaque aoClicar={() => setEscolhendo(true)} />}
          />
        )}
      </SecaoLista>
      {aoVoltarAoSetor ? (
        <button className="btn secondary planta-voltar-setor" type="button" onClick={aoVoltarAoSetor}>
          {"Ver o setor " + setorNome}
        </button>
      ) : null}
      {escolhendo ? (
        <EscolherBem
          peca={peca}
          bens={bens}
          atual={bem?.id ?? ""}
          lugarIds={lugarIds}
          aoFechar={() => setEscolhendo(false)}
          aoGravar={aoVincular}
        />
      ) : null}
    </>
  );
}

function EscolherBem({
  peca,
  bens,
  atual,
  lugarIds,
  aoFechar,
  aoGravar,
}: {
  peca: PecaDaPlanta;
  bens: BemDaPlanta[];
  atual: string;
  lugarIds: Set<string>;
  aoFechar: () => void;
  aoGravar: (bemId: string | null) => string | null;
}) {
  const busca = useRef<HTMLInputElement>(null);
  const [filtro, setFiltro] = useState("");
  const [valor, setValor] = useState(atual);
  const daqui = (b: BemDaPlanta) => (b.localId !== null && lugarIds.has(b.localId) ? 0 : 1);
  const opcoes = bens
    .filter((b) => b.situacao !== "baixado")
    .filter((b) => !filtro || normalizar(b.nome + " " + (b.numero ?? "")).includes(normalizar(filtro)))
    .sort((a, b) => daqui(a) - daqui(b) || a.nome.localeCompare(b.nome, "pt-BR"));
  return (
    <Janela
      titulo={"Patrimônio do móvel " + peca.nome}
      aoFechar={aoFechar}
      salvar={() => aoGravar(valor || null)}
      rotuloSalvar={valor ? "Ligar" : "Desligar"}
    >
      <CampoBusca
        nome="Bem do Patrimônio"
        dicaBusca="Buscar o bem pelo nome ou número"
        buscaRef={busca}
        aoBuscar={setFiltro}
        valor={valor}
        aoEscolher={setValor}
      >
        <option value="">Sem patrimônio (desligar)</option>
        {opcoes.map((b) => (
          <option key={b.id} value={b.id}>
            {(daqui(b) === 0 ? "Neste setor · " : "") + b.nome + (b.numero ? " (" + b.numero + ")" : "")}
          </option>
        ))}
      </CampoBusca>
      <p className="profiles-note">Os bens deste setor aparecem primeiro. O cadastro do bem continua no Patrimônio.</p>
    </Janela>
  );
}
