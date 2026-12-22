import { useState } from "react";
import { dobrar } from "../pessoas/regras.ts";
import { G, GLIFO_TIPO, PERMS, ROTULO_GRUPO, ROTULO_PERM, TIPOS, type Tipo } from "./dados.ts";
import {
  colunas,
  idsDasAreasEscolhidas,
  novoBloco,
  ocultaCol,
  ordenarBlocos,
  resumo,
  temAreaEscolhida,
  type Bloco,
} from "./estado.ts";
import { corDES, H, LINHAS, paraBusca, U, type Opcao } from "./leitura.ts";
import { BlocoCel, BotaoMais, Svg, type Controle } from "./Pecas.tsx";

// Acesso por Tela: o cabeçalho da matriz. Nas telas, três linhas de 52 px (Área, Cargo e Colaborador): à esquerda o "+" (abre uma coluna
// do tipo), o nome, a quantidade e a seta que contrai, oculta ou mostra as colunas dela; as colunas escolhidas aparecem na linha do seu
// tipo. Coluna ocultada: estreita, com o nome na vertical. Nas ações especiais, só a coluna aberta e o "Voltar às telas".

const rotuloMin = (t: Tipo) => ROTULO_GRUPO[t].toLocaleLowerCase("pt-BR");

/** O resumo da coluna (telas, própria, quem segue, novas desligadas). */
function Resumo({ ctl, b }: { ctl: Controle; b: Bloco }) {
  const i = colunas(ctl.estado).indexOf(b);
  const reg = ctl.regs[i] ?? null;
  const acoes = ctl.estado.modo === "acoes";
  const texto = resumo({
    modo: ctl.estado.modo,
    reg,
    quem: acoes ? undefined : b.alvo,
    menu: ctl.menu,
    seguem: ctl.seguem,
  });
  return (
    <small className="profiles-note acessos-bloco-resumo" title={acoes ? undefined : reg ? texto : ""}>
      {texto}
    </small>
  );
}

const Selo = ({ tipo }: { tipo: Tipo }) => (
  <span className="acessos-sel-selo" style={{ "--selo-cor": corDES() } as React.CSSProperties}>
    <Svg miolo={GLIFO_TIPO[tipo]} />
  </span>
);

/** Cabeça da coluna nas Ações especiais: o dono vem da coluna aberta (não se troca aqui). */
function CabecaFixa({ ctl, b }: { ctl: Controle; b: Bloco }) {
  return (
    <div className="acessos-bloco-cab">
      <div className="acessos-telas-trocar acessos-sel-fixo">
        <Selo tipo={b.alvo!.tipo} />
        <span className="acessos-sel-texto">
          <span className="acessos-telas-valor">{b.alvo!.nome}</span>
          <Resumo ctl={ctl} b={b} />
        </span>
      </div>
    </div>
  );
}

/** Coluna recolhida: o selo do tipo e, acima dele, o nome na vertical. Tocar mostra a coluna. */
function NomeVertical({ ctl, b, soIcone }: { ctl: Controle; b: Bloco; soIcone: boolean }) {
  const nome = b.alvo ? b.alvo.nome : "Escolher " + rotuloMin(b.tipo);
  const titulo = "Mostrar a coluna: " + nome;
  return (
    <button
      className={"acessos-nome-vert" + (soIcone ? " so-icone" : "")}
      type="button"
      title={titulo}
      aria-label={titulo}
      aria-expanded="false"
      onClick={() => {
        const { estado } = ctl;
        const irmaos = estado.blocos.filter((x) => x.tipo === b.tipo);
        if (estado.linhas[b.tipo] >= 1) {
          estado.linhas[b.tipo] = 0;
          irmaos.forEach((x) => {
            x.recolhida = x !== b;
          });
        } else b.recolhida = false;
        ctl.desenhar();
      }}
    >
      <Selo tipo={b.tipo} />
      {soIcone ? null : <span className="acessos-nome-vert-txt">{nome}</span>}
    </button>
  );
}

/** Uma escolha da lista (U.linhaLista): o selo, o nome, o detalhe e "Escolhida". */
function OpcaoDaLista({
  o,
  tipo,
  marcado,
  escondida,
  escolher,
}: {
  o: Opcao;
  tipo: Tipo;
  marcado: boolean | null;
  escondida: boolean;
  escolher: () => void;
}) {
  // As opções seguem as listas dos cadastros, em tamanho menor: colaborador e cargo levam o selo vermelho de DES com o ícone do cadastro;
  // a área leva a sigla e a cor dela, recuada pelo nível (Área › Setor › Subsetor), com a quantidade de itens.
  const cor = !o.id ? corDES() : tipo === "area" ? o.cor : corDES();
  const html = !o.id
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
    : tipo === "area"
      ? '<span class="sigla-text">' + o.sigla + "</span>"
      : '<svg viewBox="0 0 24 24" aria-hidden="true">' + GLIFO_TIPO[tipo] + "</svg>";
  return (
    <button
      className={"compras-linha uniforms-escolha" + (marcado ? " marcado" : "")}
      type="button"
      onClick={escolher}
      style={o.nivel ? ({ "--recuo": String(o.nivel) } as React.CSSProperties) : undefined}
      role="radio"
      aria-checked={String(marcado) as "true" | "false"}
      data-busca={paraBusca(o)}
      hidden={escondida}
    >
      <span className="compras-linha-icones">
        <span
          className="compras-linha-icone"
          style={cor ? ({ "--menu-accent": cor } as React.CSSProperties) : undefined}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </span>
      <span className="compras-linha-texto">
        <b>{o.nome}</b>
        {o.detalhe ? <small>{o.detalhe}</small> : null}
      </span>
      {marcado ? (
        <span className="compras-linha-direita">
          <span className="account-list-state">Escolhida</span>
        </span>
      ) : null}
    </button>
  );
}

/** A lista de escolhas da coluna, num painel por cima da tabela; some ao escolher. Com mais de 8, a busca. */
function Painel({ ctl, b }: { ctl: Controle; b: Bloco }) {
  const [busca, setBusca] = useState("");
  const { estado } = ctl;
  const id = b.tipo;
  const usados = new Set(estado.blocos.filter((x) => x !== b && x.alvo).map((x) => x.alvo!.tipo + ":" + x.alvo!.id));
  const [, rotulo, , ler, semItens] = LINHAS.find(([x]) => x === id)!;
  const doTipo = b.alvo && b.alvo.tipo === id;
  const itens = ler(idsDasAreasEscolhidas(estado)).filter((o) => !usados.has(id + ":" + o.id));
  const opcoes: Opcao[] = [];
  if (b.alvo) opcoes.push({ id: "", nome: "Limpar a escolha", detalhe: "" });
  opcoes.push(...itens);
  const termo = dobrar(busca.trim());
  return (
    <div className="acessos-telas-painel">
      {itens.length > 8 ? (
        <input
          type="search"
          placeholder="Buscar"
          className="acessos-telas-busca-quem"
          aria-label={"Buscar em " + rotulo.toLocaleLowerCase("pt-BR")}
          onInput={(e) => setBusca(e.currentTarget.value)}
        />
      ) : null}
      <div className="acessos-telas-opcoes uniforms-options" role="radiogroup" aria-label={rotulo}>
        {!itens.length ? (
          <p className="profiles-note acessos-telas-vazio">
            {id !== "area" && !temAreaEscolhida(estado)
              ? "Escolha primeiro a área. Cargo e colaborador se escolhem dentro dela."
              : semItens}
          </p>
        ) : null}
        {opcoes.map((o) => (
          <OpcaoDaLista
            key={o.id || "limpar"}
            o={o}
            tipo={id}
            marcado={doTipo && b.alvo!.id === o.id}
            escondida={Boolean(termo) && !paraBusca(o).includes(termo)}
            escolher={() => {
              b.quem = "";
              b.alvo = o.id
                ? { tipo: id, id: o.id, nome: o.nome, areaId: o.areaId, cargoId: o.cargoId, areaNome: o.areaNome }
                : null;
              ctl.desenhar();
            }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * A célula de uma coluna, na linha do seu tipo: o selo do tipo, o nome escolhido e o resumo, com o × para fechar. Tocar no nome troca a
 * escolha.
 */
function CabecaDaColuna({ ctl, b }: { ctl: Controle; b: Bloco }) {
  const aberto = Boolean(b.quem);
  const titulo = b.alvo ? "Trocar a escolha desta coluna" : "Escolher " + rotuloMin(b.tipo);
  const remover = () => {
    const fechar = () => {
      if (b.alvo) {
        const k = b.alvo.tipo + ":" + b.alvo.id;
        ctl.registros.delete(k);
        H()?.removerConfig(k);
      }
      ctl.estado.blocos = ctl.estado.blocos.filter((y) => y !== b);
      ctl.desenhar();
    };
    if (!b.alvo) return fechar();
    U().confirmar(
      "Remover a configuração",
      "A configuração de " +
        b.alvo.nome +
        " será apagada. " +
        (b.tipo === "area"
          ? "Quem seguia esta área fica sem permissão até ter outra configuração."
          : "Quem seguia esta configuração volta a seguir a de cima."),
      "Remover",
      () => {
        fechar();
        return undefined;
      },
      { cor: corDES(), corTexto: "#a11c1c" },
    );
  };
  return (
    <div className="acessos-bloco-cab">
      <button
        className="acessos-telas-trocar"
        type="button"
        aria-expanded={aberto}
        title={titulo}
        aria-label={titulo}
        onClick={() => {
          b.quem = aberto ? "" : b.tipo;
          ctl.desenhar();
        }}
      >
        <Selo tipo={b.tipo} />
        <span className="acessos-sel-texto">
          <span className={"acessos-telas-valor" + (b.alvo ? "" : " vazio")}>
            {b.alvo ? b.alvo.nome : "Escolher " + rotuloMin(b.tipo)}
          </span>
          <Resumo ctl={ctl} b={b} />
        </span>
      </button>
      {aberto ? <Painel ctl={ctl} b={b} /> : null}
      {b.alvo ? (
        <button
          className="compras-coluna-seta acessos-bloco-seta"
          type="button"
          title={"Recolher a coluna de " + b.alvo.nome}
          aria-label={"Recolher a coluna de " + b.alvo.nome}
          aria-expanded="true"
          onClick={() => {
            b.recolhida = true;
            b.quem = "";
            ctl.desenhar();
          }}
        >
          <Svg d="m9 5 7 7-7 7" />
        </button>
      ) : null}
      <button
        className="acessos-bloco-x"
        type="button"
        title="Remover esta coluna e a configuração dela"
        aria-label={"Remover a coluna" + (b.alvo ? " de " + b.alvo.nome : "")}
        onClick={remover}
      >
        <Svg d="M6 6l12 12M18 6 6 18" />
      </button>
    </div>
  );
}

/** O fim da primeira linha: a quantidade de telas, "expandir todos os menus" e "recolher todas as colunas". */
function FimDoCabecalho({ ctl }: { ctl: Controle }) {
  const { estado, menu } = ctl;
  const totalTelas = menu.reduce((n, g) => n + g.secoes.reduce((m, s) => m + s.telas.length, 0), 0);
  const tudoAberto =
    menu.length > 0 &&
    menu.every((g) => estado.abertos.has(g.n) && g.secoes.every((s) => estado.secAbertas.has(g.n + "|" + s.n)));
  const todas = estado.blocos;
  const algumaAberta = todas.some((b) => !ocultaCol(estado, b));
  const tituloTudo = tudoAberto ? "Recolher todos os menus (para cima)" : "Expandir todos os menus (para baixo)";
  const tituloLado = algumaAberta ? "Recolher todas as colunas" : "Mostrar todas as colunas";
  return (
    <div className="acessos-quem-fim">
      <span className="compras-conta" title={totalTelas + (totalTelas === 1 ? " tela" : " telas")}>
        {String(totalTelas)}
      </span>
      <button
        className="shortcut-circle compras-redondo acessos-expandir-tudo"
        type="button"
        aria-expanded={tudoAberto}
        title={tituloTudo}
        aria-label={tituloTudo}
        onClick={() => {
          if (tudoAberto) {
            estado.abertos.clear();
            estado.secAbertas.clear();
          } else
            menu.forEach((g) => {
              estado.abertos.add(g.n);
              g.secoes.forEach((s) => estado.secAbertas.add(g.n + "|" + s.n));
            });
          ctl.desenhar();
        }}
      >
        <Svg d={G.niveis2} />
      </button>
      <button
        className="shortcut-circle compras-redondo acessos-expandir-tudo acessos-colunas-geral"
        type="button"
        disabled={!todas.length}
        aria-expanded={algumaAberta}
        title={tituloLado}
        aria-label={tituloLado}
        onClick={() => {
          if (algumaAberta)
            TIPOS.forEach((t) => {
              estado.linhas[t] = 1;
            });
          else {
            TIPOS.forEach((t) => {
              estado.linhas[t] = 0;
            });
            todas.forEach((b) => {
              b.recolhida = false;
            });
          }
          estado.blocos
            .filter((b) => b.alvo)
            .forEach((b) => {
              b.quem = "";
            });
          ctl.desenhar();
        }}
      >
        <Svg d="m9 5-6 7 6 7M15 5l6 7-6 7" />
      </button>
    </div>
  );
}

/** Uma das três linhas do cabeçalho (Área, Cargo ou Colaborador). */
function LinhaDoTipo({ ctl, t, primeira }: { ctl: Controle; t: Tipo; primeira: boolean }) {
  const { estado } = ctl;
  const bs = estado.blocos.filter((b) => b.tipo === t);
  const semArea = t !== "area" && !temAreaEscolhida(estado);
  const linhaDef = LINHAS.find((x) => x[0] === t)!;
  const semOpcao = !semArea && t !== "area" && !linhaDef[3](idsDasAreasEscolhidas(estado)).length;
  const motivo = semArea ? "Escolha primeiro a área." : semOpcao ? linhaDef[4] : "";
  const fase = estado.linhas[t];
  const tituloSeta = ["Contrair", "Ocultar", "Mostrar"][fase] + " os nomes de " + rotuloMin(t);
  return (
    <div className="acessos-tl acessos-quem-row">
      <div className="acessos-tl-esq">
        <div className="acessos-quem-linha">
          <BotaoMais
            rotulo={motivo || "Abrir uma coluna de " + rotuloMin(t)}
            aberto={false}
            semOpcao={Boolean(motivo)}
            acao={() => {
              if (motivo) {
                U().avisar(motivo);
                return;
              }
              estado.linhas[t] = 0;
              estado.blocos.push(novoBloco(t));
              ordenarBlocos(estado);
              ctl.desenhar(true);
            }}
          />
          <b>{ROTULO_GRUPO[t]}</b>
          <small>{bs.length ? String(bs.length) : ""}</small>
          <button
            className={"acessos-gt-seta" + (fase === 0 ? " aberta" : fase === 2 ? " oculta" : "")}
            type="button"
            disabled={!bs.length}
            aria-expanded={fase === 0}
            title={tituloSeta}
            aria-label={tituloSeta}
            onClick={() => {
              estado.linhas[t] = (fase + 1) % 3;
              if (estado.linhas[t] === 0)
                bs.forEach((b) => {
                  b.recolhida = false;
                });
              bs.forEach((b) => {
                b.quem = "";
              });
              ctl.desenhar();
            }}
          >
            <Svg d={G.niveis} />
          </button>
        </div>
      </div>
      {estado.blocos.map((b) => (
        <BlocoCel key={b.id} ctl={ctl} b={b} extra="acessos-tl-bloco-cab">
          {b.tipo !== t ? null : ocultaCol(estado, b) ? (
            <NomeVertical ctl={ctl} b={b} soIcone={estado.linhas[t] === 2} />
          ) : (
            <CabecaDaColuna ctl={ctl} b={b} />
          )}
        </BlocoCel>
      ))}
      {primeira ? <FimDoCabecalho ctl={ctl} /> : null}
    </div>
  );
}

export function Cabecalho({ ctl }: { ctl: Controle }) {
  const { estado } = ctl;
  if (estado.modo === "acoes")
    return (
      <div className="acessos-cabecalho">
        <div className="acessos-tl acessos-quem-row">
          <div className="acessos-tl-esq">
            <div className="acessos-quem-linha">
              <button
                className="shortcut-circle compras-redondo acessos-telas-mais"
                type="button"
                title="Voltar às telas"
                aria-label="Voltar às telas"
                onClick={() => {
                  estado.focar = "esp:" + estado.foco;
                  estado.modo = "telas";
                  ctl.desenhar();
                }}
              >
                <Svg d="M15 5 8 12l7 7" />
              </button>
              <b>Voltar às telas</b>
            </div>
          </div>
          {colunas(estado).map((b) => (
            <BlocoCel key={b.id} ctl={ctl} b={b} extra="acessos-tl-bloco-cab">
              <CabecaFixa ctl={ctl} b={b} />
            </BlocoCel>
          ))}
        </div>
      </div>
    );
  return (
    <div className="acessos-cabecalho">
      {TIPOS.map((t, ti) => (
        <LinhaDoTipo key={t} ctl={ctl} t={t} primeira={ti === 0} />
      ))}
      {/* Entre as três linhas e o menu: o cabeçalho das colunas, no padrão dos cabeçalhos de lista (título em maiúsculas, 32 px). */}
      <div className="acessos-tl acessos-cab-colunas">
        <div className="acessos-tl-esq">
          <span className="acessos-cab-titulo">Menu e telas</span>
        </div>
        {estado.blocos.map((b) => (
          <BlocoCel key={b.id} ctl={ctl} b={b}>
            {PERMS.map((p) => (
              <span key={p.id} className="acessos-tl-cel">
                <span className="acessos-cab-rotulo">{ROTULO_PERM[p.id]}</span>
              </span>
            ))}
          </BlocoCel>
        ))}
      </div>
    </div>
  );
}
