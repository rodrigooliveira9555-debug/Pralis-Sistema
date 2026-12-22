import { Fragment, useState } from "react";
import { CampoLista, CampoTexto } from "../patrimonio/campos";
import {
  aplicarNota,
  centavosDe,
  leituraDoItem,
  linhasDaNota,
  novoItem,
  reais,
  sincronizarItem,
  texto2,
  totalComDescontoDoItem,
  TIPOS,
  type Categoria,
  type Formulario,
  type ItemTela,
  type Previa,
} from "./modelo";
import { Barra, Leitura, Quadro } from "./Pecas";

// A discriminação dos itens: na Despesa (cada linha num quadro, com o desconto unitário, o desconto no total e o desconto geral) e na
// Nova Mercadoria em blocos (a lista compacta da nota, o item aberto embaixo dele e o desconto ou acréscimo da nota). As contas são as
// do modelo.ts (iguais às da tela antiga); aqui só o desenho.

type Props = {
  cat: Categoria;
  f: Formulario;
  mudar: (parte: Partial<Formulario>) => void;
  previa: Previa;
  valorCentavos: number;
  grupos: [string, string][];
  linhaComErro: number | null;
  desabilitado: boolean;
};
const comAtual = (lista: [string, string][], v: string) =>
  v && !lista.some(([x]) => x === v) ? [...lista, [v, v] as [string, string]] : lista;

export function ItensDaDespesa({ f, mudar, previa, grupos, linhaComErro, desabilitado }: Props) {
  const trocar = (n: number, parte: Partial<ItemTela>) =>
    mudar({ itens: f.itens.map((x, i) => (i === n ? { ...x, ...parte } : x)) });
  return (
    <>
      {f.itens.map((it, n) => (
        <Fragment key={n}>
          <Quadro titulo={"Linha " + (n + 1) + (linhaComErro === n + 1 ? " · provável erro" : "")}>
            <CampoTexto
              rotulo="Descrição *"
              valor={it.descricao}
              max={200}
              somenteLer={desabilitado}
              aoMudar={(v) => trocar(n, { descricao: v })}
            />
            <CampoTexto
              rotulo="Quantidade"
              valor={it.quantidade}
              somenteLer={desabilitado}
              aoMudar={(v) => trocar(n, { quantidade: v })}
            />
            <CampoTexto
              rotulo="Valor unitário (R$)"
              valor={it.valorUnitario}
              placeholder="0,00"
              somenteLer={desabilitado}
              aoMudar={(v) => trocar(n, { valorUnitario: v })}
            />
            <Barra
              rotulo="Tipo do desconto unitário"
              opcoes={TIPOS}
              valor={it.descontoTipo}
              desabilitada={desabilitado}
              aoMudar={(v) => trocar(n, { descontoTipo: v })}
            />
            <CampoTexto
              rotulo="Valor do desconto unitário"
              valor={it.descontoValor}
              somenteLer={desabilitado || !it.descontoTipo}
              aoMudar={(v) => trocar(n, { descontoValor: v })}
            />
            <Barra
              rotulo="Tipo do desconto no total"
              opcoes={TIPOS}
              valor={it.descontoTotalTipo}
              desabilitada={desabilitado}
              aoMudar={(v) => trocar(n, { descontoTotalTipo: v })}
            />
            <CampoTexto
              rotulo="Valor do desconto no total"
              valor={it.descontoTotalValor}
              somenteLer={desabilitado || !it.descontoTotalTipo}
              aoMudar={(v) => trocar(n, { descontoTotalValor: v })}
            />
            <CampoLista
              rotulo="Grupo"
              valor={it.grupoId}
              opcoes={comAtual(grupos, it.grupoId)}
              vazio="Sem grupo"
              desabilitado={desabilitado}
              aoMudar={(v) => trocar(n, { grupoId: v })}
            />
            <Leitura rotulo="Total da linha">{reais(previa.linhas[n] ?? 0)}</Leitura>
          </Quadro>
          {desabilitado ? null : (
            <div className="lancamento-lista-acoes">
              <button
                type="button"
                className="botao botao-perigo"
                onClick={() => mudar({ itens: f.itens.filter((_, i) => i !== n) })}
              >
                Excluir item
              </button>
            </div>
          )}
        </Fragment>
      ))}
      {desabilitado ? null : (
        <div className="lancamento-lista-acoes">
          <button type="button" className="botao" onClick={() => mudar({ itens: [...f.itens, novoItem()] })}>
            Adicionar item
          </button>
        </div>
      )}
      <Quadro titulo="Vale presente / desconto no total">
        <Barra
          rotulo="Tipo do desconto"
          opcoes={TIPOS}
          valor={f.descontoTipo}
          desabilitada={desabilitado}
          aoMudar={(v) => mudar({ descontoTipo: v })}
        />
        <CampoTexto
          rotulo="Valor do desconto"
          valor={f.descontoValor}
          somenteLer={desabilitado || !f.descontoTipo}
          aoMudar={(v) => mudar({ descontoValor: v })}
        />
      </Quadro>
    </>
  );
}

/** Nova Mercadoria em blocos (Rodrigo, 14/12/2026): a lista da nota; tocar numa linha abre o item; embaixo, o desconto da nota. */
export function ItensDaMercadoria({ cat, f, mudar, previa, valorCentavos, grupos, linhaComErro, desabilitado }: Props) {
  // O item aberto, se é novo e como ele estava antes de abrir (Cancelar volta a ele).
  const [aberto, setAberto] = useState<{ n: number; novo: boolean; antes: ItemTela | null } | null>(
    linhaComErro ? { n: linhaComErro - 1, novo: false, antes: null } : null,
  );
  const [semNome, setSemNome] = useState(false);
  const atual = aberto && f.itens[aberto.n] ? aberto : null;
  const nota = linhasDaNota(f, previa);
  const comNota = (g: Formulario) => mudar(aplicarNota(cat, g, valorCentavos));

  function abrir(n: number) {
    const it = f.itens[n]!;
    // Registro antigo com desconto (unitário ou no total): mostra o total já descontado como o valor informado.
    if (it.ajuste === "desconto" && !it.totalInformado) {
      const t = totalComDescontoDoItem(it);
      if (t !== null) trocar(n, { totalInformado: texto2(t) });
    }
    setAberto({ n, novo: false, antes: { ...it } });
    setSemNome(false);
  }
  function novo() {
    mudar({ itens: [...f.itens, novoItem()] });
    setAberto({ n: f.itens.length, novo: true, antes: null });
    setSemNome(false);
  }
  function trocar(n: number, parte: Partial<ItemTela>) {
    const itens = f.itens.map((x, i) => (i === n ? sincronizarItem({ ...x, ...parte }) : x));
    comNota({ ...f, itens });
  }
  function fechar(como: "salvar" | "criar" | "cancelar") {
    if (!atual) return;
    if (como === "cancelar") {
      const itens = atual.novo
        ? f.itens.filter((_, i) => i !== atual.n)
        : atual.antes
          ? f.itens.map((x, i) => (i === atual.n ? atual.antes! : x))
          : f.itens;
      comNota({ ...f, itens });
      setAberto(null);
      return;
    }
    if (!f.itens[atual.n]!.descricao.trim()) {
      setSemNome(true);
      return;
    }
    setAberto(null);
    if (como === "criar") novo();
  }
  function excluir(n: number) {
    comNota({
      ...f,
      itens: f.itens.filter((_, i) => i !== n),
      notaItens: f.notaItens.filter((x) => x !== n).map((x) => (x > n ? x - 1 : x)),
    });
    setAberto(null);
  }

  const nomeNota = f.notaAjuste === "acrescimo" ? "acréscimo" : "desconto";
  const linha = (it: ItemTela, n: number) => (
    <button
      key={n}
      type="button"
      role="listitem"
      className={
        "lancamento-itens-linha" + (atual?.n === n ? " atual" : "") + (linhaComErro === n + 1 ? " com-erro" : "")
      }
      aria-expanded={atual?.n === n}
      aria-label={
        "Item " +
        (n + 1) +
        ": " +
        (it.descricao.trim() || "Sem nome") +
        (atual?.n === n ? " (aberto: tocar recolhe)" : " (tocar abre para editar)")
      }
      disabled={desabilitado}
      onClick={() => (atual?.n === n ? fechar("salvar") : abrir(n))}
    >
      <span>{it.descricao.trim() || (atual?.n === n && atual.novo ? "Novo item" : "Sem nome")}</span>
      <span>{it.quantidade || "1"}</span>
      <span>{nota.linhas[n]?.ajuste ?? "—"}</span>
      <span>{nota.linhas[n]?.unitario ?? "—"}</span>
      <span>{nota.linhas[n]?.total ?? "—"}</span>
    </button>
  );
  const cab = (
    <div className="lancamento-itens-linha lancamento-itens-cab" aria-hidden="true">
      {["Produto", "Qtd.", "Desc./Acr.", "V. uni.", "V. total"].map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
  return (
    <>
      <Quadro titulo="Itens da nota" classe="lancamento-itens-quadro">
        <div className="lancamento-itens" role="list" aria-label="Itens da nota">
          {cab}
          {f.itens.map((it, n) => (!atual || n <= atual.n ? linha(it, n) : null))}
          {!f.itens.length ? <p className="texto-suave">Nenhum item na nota.</p> : null}
        </div>
        {atual ? (
          <ItemAberto
            it={f.itens[atual.n]!}
            titulo={
              atual.novo
                ? "Novo item"
                : "Item " +
                  (atual.n + 1) +
                  " de " +
                  f.itens.length +
                  (linhaComErro === atual.n + 1 ? " · provável erro" : "")
            }
            grupos={grupos}
            semNome={semNome}
            trocar={(p) => trocar(atual.n, p)}
            excluir={() => excluir(atual.n)}
            fechar={fechar}
          />
        ) : null}
        {atual ? (
          <div className="lancamento-itens continua" role="list" aria-label="Itens da nota (continuação)">
            {f.itens.map((it, n) => (n > atual.n ? linha(it, n) : null))}
          </div>
        ) : null}
        <div className="lancamento-itens lancamento-itens-pe">
          <div className="lancamento-itens-linha">
            <span>Total dos itens</span>
            <span />
            <span />
            <span />
            <span>{reais(nota.totalItens)}</span>
          </div>
          <div className="lancamento-itens-linha">
            <span>Total da nota</span>
            <span />
            <span />
            <span />
            <span>{reais(nota.totalNota)}</span>
          </div>
        </div>
        {!atual && !desabilitado ? (
          <div className="lancamento-lista-acoes">
            <button type="button" className="botao" onClick={novo}>
              Adicionar item
            </button>
          </div>
        ) : null}
      </Quadro>
      <Quadro titulo="Desconto ou acréscimo da nota">
        <Barra
          rotulo="Desconto ou acréscimo"
          opcoes={[
            ["desconto", "Desconto"],
            ["acrescimo", "Acréscimo"],
          ]}
          valor={f.notaAjuste}
          desabilitada={desabilitado}
          aoMudar={(v) =>
            comNota({ ...f, notaAjuste: v, ...(v ? {} : { notaValor: "", notaTodos: "", notaItens: [] }) })
          }
        />
        {f.notaAjuste ? (
          <>
            <CampoTexto
              rotulo={"Valor total da nota com " + nomeNota + " (R$)"}
              valor={f.notaValor}
              placeholder="0,00"
              somenteLer={desabilitado}
              aoMudar={(v) => comNota({ ...f, notaValor: v })}
            />
            <Leitura rotulo={f.notaAjuste === "acrescimo" ? "Acréscimo" : "Desconto"}>{nota.diferenca}</Leitura>
            <Barra
              rotulo="Aplicar em"
              opcoes={[
                ["todos", "Todos os itens"],
                ["alguns", "Selecionar itens"],
              ]}
              valor={f.notaTodos}
              desabilitada={desabilitado}
              aoMudar={(v) => comNota({ ...f, notaTodos: v })}
            />
            <Leitura rotulo="Porcentagem em cada item">{nota.porcentagem}</Leitura>
            {f.notaTodos === "alguns" ? (
              <div
                className="lancamento-itens lancamento-itens-escolha"
                role="group"
                aria-label="Itens com o ajuste da nota"
              >
                {f.itens.map((it, n) =>
                  !it.descricao.trim() && !centavosDe(it.valorUnitario) ? null : (
                    <button
                      key={n}
                      type="button"
                      role="checkbox"
                      aria-checked={f.notaItens.includes(n)}
                      className="lancamento-itens-linha"
                      disabled={desabilitado}
                      onClick={() =>
                        comNota({
                          ...f,
                          notaItens: f.notaItens.includes(n) ? f.notaItens.filter((x) => x !== n) : [...f.notaItens, n],
                        })
                      }
                    >
                      <span className="lancamento-itens-marca" aria-hidden="true" />
                      <span>{it.descricao.trim() || "Sem nome"}</span>
                      <span />
                      <span />
                      <span>{reais(previa.linhas[n] ?? 0)}</span>
                    </button>
                  ),
                )}
              </div>
            ) : null}
          </>
        ) : null}
      </Quadro>
    </>
  );
}

function ItemAberto(p: {
  it: ItemTela;
  titulo: string;
  grupos: [string, string][];
  semNome: boolean;
  trocar: (parte: Partial<ItemTela>) => void;
  excluir: () => void;
  fechar: (como: "salvar" | "criar" | "cancelar") => void;
}) {
  const it = p.it;
  const l = leituraDoItem(it);
  return (
    <div className="lancamento-item-aberto">
      <div className="lancamento-item-topo">
        <span className="rotulo">{p.titulo}</span>
        <button
          type="button"
          className="lancamento-redondo perigo"
          aria-label="Excluir item"
          title="Excluir item"
          onClick={p.excluir}
        >
          ×
        </button>
      </div>
      <CampoTexto
        rotulo="Produto *"
        valor={it.descricao}
        max={200}
        aviso={p.semNome ? "Escreva o nome do produto." : undefined}
        aoMudar={(v) => p.trocar({ descricao: v })}
      />
      <CampoLista
        rotulo="Grupo"
        valor={it.grupoId}
        opcoes={comAtual(p.grupos, it.grupoId)}
        vazio="Sem grupo"
        aoMudar={(v) => p.trocar({ grupoId: v })}
      />
      <CampoTexto rotulo="Quantidade" valor={it.quantidade} aoMudar={(v) => p.trocar({ quantidade: v })} />
      <CampoTexto
        rotulo="Valor unitário (R$)"
        valor={it.valorUnitario}
        placeholder="0,00"
        aoMudar={(v) => p.trocar({ valorUnitario: v })}
      />
      <Leitura rotulo="Valor total do produto">{reais(l.bruto)}</Leitura>
      <Barra
        rotulo="Desconto ou acréscimo"
        opcoes={[
          ["desconto", "Desconto"],
          ["acrescimo", "Acréscimo"],
        ]}
        valor={it.ajuste}
        aoMudar={(v) => p.trocar({ ajuste: v, ...(v ? {} : { totalInformado: "" }) })}
      />
      {it.ajuste ? (
        <>
          <CampoTexto
            rotulo={"Valor total com " + l.nome + " (R$)"}
            valor={it.totalInformado}
            placeholder="0,00"
            aoMudar={(v) => p.trocar({ totalInformado: v })}
          />
          <Leitura rotulo={it.ajuste === "acrescimo" ? "Acréscimo" : "Desconto"}>{l.diferenca}</Leitura>
          <Leitura rotulo={"Valor unitário com " + l.nome}>{l.unitario}</Leitura>
        </>
      ) : null}
      <div className="lancamento-lista-acoes">
        <button type="button" className="botao" onClick={() => p.fechar("criar")}>
          Salvar e criar
        </button>
        <button type="button" className="botao botao-cheio" onClick={() => p.fechar("salvar")}>
          Salvar
        </button>
        <button type="button" className="botao" onClick={() => p.fechar("cancelar")}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
