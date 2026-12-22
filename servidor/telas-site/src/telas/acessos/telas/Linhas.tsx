import { Fragment, memo, useReducer, type CSSProperties } from "react";
import { ACOES, DESENHO_LADO, G, NOME_LADO, NOTA_ACOES, PERMS, proximoLado } from "./dados.ts";
import { colunas, guardar, type Registro } from "./estado.ts";
import {
  daTela,
  DETALHE,
  nomeDoItem,
  U,
  type Detalhe,
  type GrupoDoMenu,
  type SecaoDoMenu,
  type TelaDoMenu,
} from "./leitura.ts";
import { BlocoCel, IconePerm, Interruptor, Svg, type Controle } from "./Pecas.tsx";

// Acesso por Tela: o corpo da matriz. Nas telas, o menu inteiro (grupo › seção › tela): à esquerda o nome e, para cada coluna, os sete
// interruptores mais o "!"; as telas dos grupos de Cadastros Geral abrem os itens embaixo. Nas ações especiais, as ações por grupo.

const cores = (c: string) => ({ "--origem": c, "--menu-accent": c, "--nivel-cor": c }) as CSSProperties;
const sigla = (rotulo: string) => /^([A-Z]{3}) - /.exec(rotulo);

/** Visão "Telas": um grupo do menu (a linha que recolhe, com os ícones das permissões por coluna) e, aberto, as seções e as telas. */
function GrupoDeTelas({ ctl, g }: { ctl: Controle; g: GrupoDoMenu }) {
  const { estado } = ctl;
  const total = g.secoes.reduce((n, s) => n + s.telas.length, 0);
  const aberto = estado.abertos.has(g.n);
  const [titulo, sub] = g.n.split(" · ");
  const rotuloNivel = (aberto ? "Recolher " : "Expandir ") + g.n;
  return (
    <section className={"compras-secao acessos-telas-grupo" + (aberto ? "" : " recolhido")} style={cores(g.c)}>
      <div className="acessos-tl acessos-tl-grupo-lin">
        <div className="acessos-tl-esq acessos-tl-esq-grupo">
          <h3>
            <span
              className="acessos-tl-marca"
              dangerouslySetInnerHTML={{ __html: daTela().CicluzMenu!.marcaOrigem(g.i) }}
            />
            <span className="acessos-tl-grupo-nome">
              <b>{titulo}</b>
              {sub ? <small>{sub}</small> : null}
            </span>
            <span className="compras-conta">{String(total)}</span>
          </h3>
          {/* Um botão por grupo: um toque abre o grupo inteiro (as seções e as telas); o toque seguinte recolhe. */}
          <button
            className="compras-redondo acessos-telas-nivel"
            type="button"
            data-grupo={g.n}
            title={rotuloNivel}
            aria-label={rotuloNivel}
            aria-expanded={aberto}
            onClick={() => {
              if (!aberto) {
                estado.abertos.add(g.n);
                g.secoes.forEach((s) => estado.secAbertas.add(g.n + "|" + s.n));
              } else {
                estado.abertos.delete(g.n);
                g.secoes.forEach((s) => estado.secAbertas.delete(g.n + "|" + s.n));
              }
              ctl.desenhar();
            }}
          >
            <Svg d={G.niveis} />
          </button>
        </div>
        {estado.blocos.map((b) => (
          <BlocoCel key={b.id} ctl={ctl} b={b}>
            {PERMS.map((p) =>
              p.id === "esp" ? (
                <button
                  key={p.id}
                  className="acessos-tl-cel acessos-tl-cab-ic acessos-tl-cab-btn"
                  type="button"
                  data-esp={String(b.id)}
                  aria-disabled={String(!b.alvo) as "true" | "false"}
                  title={
                    b.alvo
                      ? "Abrir as ações especiais de " + b.alvo.nome
                      : "Ações especiais: escolha antes para quem é a coluna"
                  }
                  aria-label={
                    b.alvo
                      ? "Abrir as ações especiais de " + b.alvo.nome
                      : "Ações especiais: escolha antes para quem é a coluna"
                  }
                  onClick={() => {
                    if (b.alvo) ctl.abrirAcoes(b);
                  }}
                >
                  <IconePerm p={p} />
                </button>
              ) : (
                <span
                  key={p.id}
                  className="acessos-tl-cel acessos-tl-cab-ic"
                  title={p.nome}
                  role="img"
                  aria-label={p.nome}
                >
                  <IconePerm p={p} />
                </span>
              ),
            )}
          </BlocoCel>
        ))}
      </div>
      {aberto
        ? g.secoes.map((s) => {
            if (!s.telas.length) return null;
            const chaveSec = g.n + "|" + s.n;
            const secAberta = estado.secAbertas.has(chaveSec);
            return (
              <Fragment key={s.n}>
                <CabecaSecao ctl={ctl} g={g} s={s} aberta={secAberta} chaveSec={chaveSec} />
                {secAberta ? s.telas.map((t) => <LinhaTela key={t.chave} ctl={ctl} g={g} t={t} />) : null}
              </Fragment>
            );
          })
        : null}
    </section>
  );
}

/** Cabeça de uma seção (Lançamentos, Relatórios…): o ícone do submenu, o nome e a contagem. */
function CabecaSecao({
  ctl,
  g,
  s,
  aberta,
  chaveSec,
}: {
  ctl: Controle;
  g: GrupoDoMenu;
  s: SecaoDoMenu;
  aberta: boolean;
  chaveSec: string;
}) {
  const desenho = daTela().CicluzMenu!.subIcone[s.n];
  return (
    <div className="acessos-tl acessos-tl-sec">
      <div className="acessos-tl-esq">
        <button
          className="acessos-tl-sec-nome"
          type="button"
          aria-expanded={aberta}
          aria-label={(aberta ? "Recolher " : "Expandir ") + s.n + " de " + g.n}
          onClick={() => {
            if (ctl.estado.secAbertas.has(chaveSec)) ctl.estado.secAbertas.delete(chaveSec);
            else ctl.estado.secAbertas.add(chaveSec);
            ctl.desenhar();
          }}
        >
          <span className="acessos-tl-subic">
            <Svg miolo={desenho || U().ICONES["lista"]} />
          </span>
          <span>{s.n}</span>
          <small>{String(s.telas.length)}</small>
          <span className={"acessos-tl-seta" + (aberta ? " aberta" : "")}>
            <Svg d={G.seta} />
          </span>
        </button>
      </div>
      {ctl.estado.blocos.map((b) => (
        <BlocoCel key={b.id} ctl={ctl} b={b} />
      ))}
    </div>
  );
}

/** Uma linha de tela: à esquerda o ícone da origem e o nome; para cada coluna, os mesmos sete interruptores mais o "!". */
function LinhaTela({ ctl, g, t }: { ctl: Controle; g: GrupoDoMenu; t: TelaDoMenu }) {
  const { estado, regs } = ctl;
  const [, tocar] = useReducer((x: number) => x + 1, 0);
  const nova = regs.some((r) => r && !r.conhecidas.has(t.chave));
  const s = sigla(t.rotulo);
  const det: Detalhe | undefined = DETALHE[t.chave.split("/").pop()!];
  const detAberto = Boolean(det) && estado.detAbertos.has(t.chave);
  const linha = (
    <div className={"acessos-tl acessos-tl-tela" + (nova ? " nova" : "")} data-chave={t.chave}>
      <div className="acessos-tl-esq">
        <span className="acessos-tl-nome">
          <span className="compras-linha-icones">
            <span className="compras-linha-icone" style={{ "--menu-accent": g.c } as CSSProperties}>
              {s ? <span className="sigla-text">{s[1]}</span> : <Svg miolo={U().ICONES["lista"]} />}
            </span>
          </span>
          <b>{t.rotulo}</b>
          {det ? (
            <button
              className="acessos-tl-sec-nome acessos-tl-det-abre"
              type="button"
              data-detalhe={t.chave}
              aria-expanded={detAberto}
              aria-label={(detAberto ? "Recolher " : "Expandir ") + "os itens de " + t.rotulo}
              onClick={() => {
                if (estado.detAbertos.has(t.chave)) estado.detAbertos.delete(t.chave);
                else estado.detAbertos.add(t.chave);
                ctl.desenhar();
              }}
            >
              <small>{String(det.itens().length)}</small>
              <span className={"acessos-tl-seta" + (detAberto ? " aberta" : "")}>
                <Svg d={G.seta} />
              </span>
            </button>
          ) : null}
        </span>
        {nova ? <span className="compras-situacao tom-atencao acessos-tl-novo">Novo · desligado</span> : null}
      </div>
      {colunas(estado).map((col, i) => {
        const reg = regs[i] ?? null;
        const quem = col.alvo ? col.alvo.nome : "coluna sem escolha";
        return (
          <BlocoCel key={col.id} ctl={ctl} b={col}>
            {PERMS.map((p) => (
              <span key={p.id} className="acessos-tl-cel">
                <Interruptor
                  rotulo={p.nome + " — " + t.rotulo + " (" + quem + ")"}
                  ligado={Boolean(reg) && (reg!.telas[t.chave] || new Set()).has(p.id)}
                  desligado={!reg}
                  titulo={p.nome}
                  aoMudar={(liga) => {
                    const r = reg!;
                    const conj = r.telas[t.chave] || (r.telas[t.chave] = new Set());
                    if (liga) conj.add(p.id);
                    else conj.delete(p.id);
                    r.conhecidas.add(t.chave);
                    guardar(r);
                    if (liga && p.id === "esp") return ctl.abrirAcoes(col);
                    tocar();
                    ctl.atualizarResumos();
                  }}
                />
              </span>
            ))}
          </BlocoCel>
        );
      })}
    </div>
  );
  if (!detAberto) return linha;
  const nomes = det!.itens();
  return (
    <>
      {linha}
      {!nomes.length ? (
        <div className="acessos-tl acessos-tl-item">
          <div className="acessos-tl-esq">{"Nenhum item cadastrado em " + t.rotulo + "."}</div>
          {estado.blocos.map((b) => (
            <BlocoCel key={b.id} ctl={ctl} b={b} />
          ))}
        </div>
      ) : null}
      {nomes.map((nome) => (
        <LinhaItem key={nome} ctl={ctl} g={g} t={t} det={det!} nome={nome} />
      ))}
    </>
  );
}

/** Um item do grupo (uma conta, um grupo de vendas…): o nome e, em cada coluna, a marcação de cada permissão (com lado nas contas). */
function LinhaItem({
  ctl,
  g,
  t,
  det,
  nome,
}: {
  ctl: Controle;
  g: GrupoDoMenu;
  t: TelaDoMenu;
  det: Detalhe;
  nome: string;
}) {
  const chaveTela = t.chave.split("/").pop()!;
  const s = sigla(t.rotulo);
  const [, tocar] = useReducer((x: number) => x + 1, 0);
  return (
    <div className="acessos-tl acessos-tl-item">
      <div className="acessos-tl-esq">
        <span className="acessos-tl-nome">
          <span className="compras-linha-icones">
            <span className="compras-linha-icone" style={{ "--menu-accent": g.c } as CSSProperties}>
              <span className="sigla-text">{s ? s[1] : ""}</span>
            </span>
          </span>
          <span>{nomeDoItem(nome)}</span>
        </span>
      </div>
      {colunas(ctl.estado).map((col, i) => {
        const reg = ctl.regs[i] ?? null;
        const quem = col.alvo ? col.alvo.nome : "coluna sem escolha";
        return (
          <BlocoCel key={col.id} ctl={ctl} b={col}>
            {PERMS.map((p) => {
              if (p.id === "esp") return <span key={p.id} className="acessos-tl-cel" />;
              const valor = () => reg?.itens?.[chaveTela]?.[nome]?.[p.id] || "";
              const gravar = (v: string) => {
                const r = reg!;
                const it = (r.itens = r.itens || {});
                const doTela = (it[chaveTela] = it[chaveTela] || {});
                const porItem = (doTela[nome] = doTela[nome] || {});
                if (v) porItem[p.id] = v;
                else delete porItem[p.id];
                if (!Object.keys(porItem).length) delete doTela[nome];
                guardar(r);
                tocar();
              };
              const rotulo = p.nome + " — " + nome + " (" + quem + ")";
              if (!det.lados)
                return (
                  <span key={p.id} className="acessos-tl-cel">
                    <Interruptor
                      rotulo={rotulo}
                      ligado={valor() === "s"}
                      desligado={!reg}
                      aoMudar={(liga) => gravar(liga ? "s" : "")}
                    />
                  </span>
                );
              const v = valor();
              return (
                <span key={p.id} className="acessos-tl-cel">
                  <button
                    className="acessos-marca acessos-marca-lado"
                    type="button"
                    disabled={!reg}
                    data-lado={v}
                    aria-checked={Boolean(v)}
                    aria-label={rotulo + ": " + NOME_LADO[v] + ". Toque para trocar."}
                    title={p.nome + ": " + NOME_LADO[v]}
                    role="checkbox"
                    onClick={() => gravar(proximoLado(valor()))}
                  >
                    {v ? <Svg d={DESENHO_LADO[v]} /> : null}
                  </button>
                </span>
              );
            })}
          </BlocoCel>
        );
      })}
    </div>
  );
}

/** Cada grupo de ações leva o ícone e a cor da origem a que pertence (a mesma do menu): Lançamentos é o lápis neutro (roxo). */
function origemDoGrupo(nome: string): [string, string] {
  const M = daTela().CicluzMenu!;
  const marca = (i: number) => M.marcaOrigem(i);
  const lapis = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (M.subIcone["Lançamentos"] || "") + "</svg>";
  const caixa = () => {
    try {
      return daTela().CicluzCaixa!.icone();
    } catch {
      return marca(0);
    }
  };
  const mapa: Record<string, [string, string]> = {
    Lançamentos: [M.cores[5]!, lapis],
    Caixa: [M.cores[0]!, caixa()],
    "Transferências e lacres": [M.cores[1]!, marca(1)],
    "Compras e estoque": [M.cores[3]!, marca(3)],
    "Pessoas e DP": [M.cores[2]!, marca(2)],
    Administração: [M.cores[6]!, marca(6)],
  };
  return mapa[nome] || [M.cores[6]!, marca(6)];
}

/**
 * Visão "Ações especiais" (aberta pelo "!" de uma coluna): as permissões que não são lançar, discriminar, editar, visualizar nem pagar.
 * Mesmo desenho das telas: o grupo é uma linha com o ícone quadrado da origem; cada ação é uma linha de 52 px (nome e descrição em uma
 * linha cada, "Sensível" em texto âmbar), com a marcação redonda por coluna. Valem para a ÁREA inteira, como hoje.
 */
function Acoes({ ctl }: { ctl: Controle }) {
  const cols = colunas(ctl.estado);
  const [, tocar] = useReducer((x: number) => x + 1, 0);
  return (
    <>
      {ACOES.map((g) => {
        const [cor, glifo] = origemDoGrupo(g.n);
        return (
          <section key={g.n} className="compras-secao acessos-telas-grupo" style={cores(cor)}>
            <div className="acessos-tl acessos-tl-grupo-lin">
              <div className="acessos-tl-esq acessos-tl-esq-grupo">
                <h3>
                  <span className="acessos-tl-marca" dangerouslySetInnerHTML={{ __html: glifo }} />
                  <span className="acessos-tl-grupo-nome">
                    <b>{g.n}</b>
                  </span>
                  <span className="compras-conta">{String(g.i.length)}</span>
                </h3>
              </div>
              {cols.map((b) => (
                <BlocoCel key={b.id} ctl={ctl} b={b} />
              ))}
            </div>
            {g.aviso ? <p className="profiles-note">{g.aviso}</p> : null}
            {g.i.map(([chave, rotulo, desc, sensivel]) => (
              <div key={chave} className="acessos-tl acessos-tl-tela">
                <div className="acessos-tl-esq acessos-tl-esq-acao">
                  <span className="acessos-tl-nome acessos-tl-nome-acao">
                    <span className="acessos-tl-acao-txt">
                      <b>{rotulo}</b>
                      <small
                        title={
                          (sensivel
                            ? "Sensível: mexe em dinheiro já registrado, em dado do DP ou no acesso dos outros. "
                            : "") + desc
                        }
                      >
                        {sensivel ? (
                          <>
                            <span
                              className="compras-alerta-texto"
                              title="Mexe em dinheiro já registrado, em dado do DP ou no acesso dos outros"
                            >
                              Sensível
                            </span>
                            {" · "}
                          </>
                        ) : null}
                        {desc}
                      </small>
                    </span>
                  </span>
                </div>
                {cols.map((col, i) => {
                  const reg = ctl.regs[i] ?? null;
                  const quem = col.alvo ? col.alvo.nome : "coluna sem escolha";
                  return (
                    <BlocoCel key={col.id} ctl={ctl} b={col}>
                      <span className="acessos-tl-cel">
                        <Interruptor
                          rotulo={rotulo + " (" + quem + ")"}
                          ligado={Boolean(reg) && reg!.acoes.has(chave)}
                          desligado={!reg}
                          aoMudar={(liga) => {
                            const r: Registro = reg!;
                            if (liga) r.acoes.add(chave);
                            else r.acoes.delete(chave);
                            guardar(r);
                            tocar();
                            ctl.atualizarResumos();
                          }}
                        />
                      </span>
                    </BlocoCel>
                  );
                })}
              </div>
            ))}
          </section>
        );
      })}
      <p className="profiles-note">{NOTA_ACOES}</p>
    </>
  );
}

/** O corpo da matriz, pela visão. Só se refaz quando a versão muda (desenhar); o toque redesenha a própria linha. */
export const CorpoDaVersao = memo(
  ({ ctl }: { ctl: Controle; versao: number }) => <Corpo ctl={ctl} />,
  (a, b) => a.versao === b.versao,
);
function Corpo({ ctl }: { ctl: Controle }) {
  if (ctl.estado.modo === "acoes") return <Acoes ctl={ctl} />;
  return (
    <>
      {ctl.menu.map((g) => (
        <GrupoDeTelas key={g.n} ctl={ctl} g={g} />
      ))}
    </>
  );
}
