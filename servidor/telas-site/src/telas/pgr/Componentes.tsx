import { textoDoAlerta, type PgrResposta } from "@cicluz/shared/dp/pgr.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { abrirProduto } from "./ComoFunciona.tsx";
import type { ControlePgr } from "./controle.ts";
import * as R from "./regras.ts";

// Componentes químicos do PGR (PLT §4.9.4): o cadastro de onde sai a composição dos produtos de limpeza (MER - Produtos). Cada linha
// mostra a situação (restrito com o motivo, permitido ou inativo) e os produtos onde o componente aparece, que abrem a ficha do produto.
// O aviso da compra aparece aqui como aparece no pedido (pedido do Marco, 10/12/2026: "mostra como funciona tudo"). A janela de
// cadastro fica em JanelaComponente.tsx.

/** O aviso como a compra mostra (dist/compras/restritos-pgr.js, mesmo texto e mesma caixa âmbar): o primeiro produto real que avisa
 * ou, sem nenhum, um exemplo. */
function ExemploDoAviso({ d }: { d: PgrResposta }) {
  const real = R.linhasDosComponentes(d, "restritos").find((l) => l.produtos.length);
  const texto = real
    ? textoDoAlerta(real.produtos[0]!.nome, { componentes: [{ nome: real.componente.nome, motivo: real.componente.motivo }] })
    : textoDoAlerta("Limpador multiuso (exemplo)", { componentes: [{ nome: "Amônia", motivo: "NR-15, anexo 11" }] });
  return (
    <figure className="pgr-aviso">
      <figcaption className="profiles-note">
        {real ? "Assim o pedido de compra avisa hoje:" : "Assim o pedido de compra avisa (exemplo):"}
      </figcaption>
      <div className="compras-alerta compras-alerta-pgr">
        <p className="compras-alerta-texto">{texto}</p>
        <p className="profiles-note">O pedido não é bloqueado. Confira a FDS e o EPI antes de comprar.</p>
      </div>
    </figure>
  );
}

export function Componentes({ ctl, d, mostrar }: { ctl: ControlePgr; d: PgrResposta; mostrar: R.FiltroComponentes }) {
  const linhas = R.linhasDosComponentes(d, mostrar);
  const novo = () => ctl.mudar({ janela: { tipo: "componente", componente: null } });
  return (
    <SecaoLista
      titulo="Componentes químicos"
      corpo="livre"
      contagem={{ total: d.componentes.length, um: "componente", varios: "componentes" }}
    >
      <p className="profiles-note">
        Os componentes que aparecem na composição dos produtos de limpeza. Marque como restrito o que o PGR diz que a
        empresa não usa: o MER - Pedido de Compra e o Pedido urgente avisam quando um produto tem componente restrito.
      </p>
      <ExemploDoAviso d={d} />
      {d.componentes.length ? (
        <>
          <div className="form-fields uniforms-selector pgr-filtros">
            <label>
              Mostrar
              <select
                aria-label="Mostrar componentes"
                value={mostrar}
                onChange={(ev) => ctl.mudar({ mostrar: ev.currentTarget.value as R.FiltroComponentes })}
              >
                {R.FILTROS_DE_COMPONENTE.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {d.podeEditar ? (
            <div className="actions">
              <button className="btn" type="button" onClick={novo}>
                Novo componente
              </button>
            </div>
          ) : null}
        </>
      ) : null}
      {!d.componentes.length ? (
        <div className="compras-vazio pgr-vazio">
          <b>Nenhum componente cadastrado ainda.</b>
          <p>
            Cadastre as substâncias que aparecem na FDS dos produtos de limpeza. Exemplo: Hipoclorito de sódio, nº CAS
            7681-52-9, permitido. Exemplo de restrito: Amônia, motivo &quot;NR-15, anexo 11&quot;.
          </p>
          {d.podeEditar ? (
            <button className="btn" type="button" onClick={novo}>
              Cadastrar o primeiro componente
            </button>
          ) : (
            <p>Quem edita colaboradores cadastra os componentes.</p>
          )}
        </div>
      ) : linhas.length ? (
        <Tabela
          cabecalho={["Componente", "Nº CAS", "Situação", "Produtos de limpeza", ...(d.podeEditar ? ["Ações"] : [])]}
        >
          {linhas.map(({ componente: c, situacao: s, produtos }) => (
            <tr key={c.id}>
              <td>{c.nome}</td>
              <td>{c.cas || "—"}</td>
              <td>
                <span className={"pill " + s.pill}>{s.texto}</span>
                {c.restrito && c.motivo ? <small className="uniforms-ref-note">{c.motivo}</small> : null}
              </td>
              <td>
                {produtos.length ? (
                  <span className="pgr-produtos">
                    {produtos.map((p) => (
                      <button
                        key={p.id}
                        className="pgr-produto"
                        type="button"
                        aria-label={"Abrir a ficha do produto " + p.nome}
                        onClick={() => abrirProduto(p.id)}
                      >
                        {p.nome}
                      </button>
                    ))}
                    {c.ativo && c.restrito ? <small className="compras-alerta-texto">A compra avisa.</small> : null}
                  </span>
                ) : (
                  "Nenhum produto"
                )}
              </td>
              {d.podeEditar ? (
                <td className="uniforms-row-actions">
                  <BotaoIcone
                    rotulo={"Editar " + c.nome}
                    icone="editar"
                    destaque
                    onClick={() => ctl.mudar({ janela: { tipo: "componente", componente: c } })}
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </Tabela>
      ) : (
        <p className="profiles-empty">Nenhum componente nesta situação.</p>
      )}
    </SecaoLista>
  );
}
