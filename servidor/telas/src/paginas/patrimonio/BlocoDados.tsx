import { PatrimonioDominio as PD } from "@cicluz/shared";
import { Interruptor } from "../../componentes/Campos";
import { Secao } from "../produto/Partes";
import { Bloco, CampoArea, CampoData, CampoLista, CampoNumero, CampoTexto, Pilulas } from "./campos";
import type { CicloForm } from "./estado";
import type { Ctx } from "./FormBem";

// Bloco 1 do cadastro do bem (sempre aberto e obrigatório, P-65): dados do patrimônio, fotos, produção e outras informações.

const txt = (v: unknown) => (v == null ? "" : String(v));
const nomeDe = (lista: readonly PD.Opcao[], id: unknown) => lista.find(([x]) => x === id)?.[1] ?? "";
const rotuloBem = (b: PD.Bem) => txt(b.nome) + (b.numeroPatrimonio ? " · " + txt(b.numeroPatrimonio) : "");

export function BlocoDados(ctx: Ctx) {
  const { r, mudar, d, bem } = ctx;
  const grupos = d.tipos.grupos;
  const grupoAtivo = (id: string) => {
    const g = grupos.find((x) => x.id === id);
    return Boolean(g && g.ativo && g.usaPatrimonio);
  };
  const opcGrupo: [string, string][] = grupos
    .filter((g) => (g.ativo && g.usaPatrimonio) || g.id === r.grupo)
    .map((g) => [g.id, g.nome + (g.ativo && g.usaPatrimonio ? "" : " (inativo)")]);
  if (r.grupo && !opcGrupo.some(([k]) => k === r.grupo)) opcGrupo.push([r.grupo, "Grupo removido"]);
  // Tipos do grupo escolhido (ativos), mais o que o bem já tem; sem grupo, os sem grupo e os de grupo ativo (como o site: SV.tiposDoBem).
  const tipos = d.tipos.tipos.filter(
    (t) => t.id === r.tipoId || (t.ativo && (r.grupo ? t.grupoId === r.grupo : !t.grupoId || grupoAtivo(t.grupoId))),
  );
  const grupoDoTipo = (id: string) => d.tipos.tipos.find((t) => t.id === id)?.grupoId ?? "";
  const informatica = r.grupo === PD.SUBGRUPO_INFORMATICA;
  const prodCat = PD.CATEGORIAS_PRODUCAO.includes(r.categoria);
  const opcCategoria: [string, string][] = [...PD.CATEGORIAS_PATRIMONIO];
  if (r.categoria && !opcCategoria.some(([k]) => k === r.categoria))
    opcCategoria.push([
      r.categoria,
      (nomeDe(PD.CATEGORIAS_TODAS, r.categoria) || r.categoria) + " (cadastro anterior)",
    ]);
  const opcUnidade: [string, string][] = [...PD.UNIDADES_MEDIDA];
  if (r.unidade && !opcUnidade.some(([k]) => k === r.unidade))
    opcUnidade.push([r.unidade, r.unidade + " (cadastro anterior)"]);
  const opSit = PD.SITUACOES.filter(([k]) => k !== "baixado" || r.situacao === "baixado");
  const outros = d.bens.filter((x) => x.id !== bem.id);
  const utensiliosAtivos = outros
    .filter(
      (x) =>
        PD.CATEGORIAS_UTENSILIO.includes(txt(x.categoria)) && x.ativo !== false && x.situacaoPatrimonial !== "baixado",
    )
    .sort((a, c) => txt(a.nome).localeCompare(txt(c.nome), "pt-BR"));
  const nomeBem = (id: string) => txt(d.porId.get(id)?.nome);
  const baixa = bem.baixa as Record<string, unknown> | null | undefined;
  const imagens = PD.normalizar(bem).imagens;

  const mudarCiclo = (i: number, m: Partial<CicloForm>) =>
    mudar({ ciclos: r.ciclos.map((c, k) => (k === i ? { ...c, ...m } : c)) });

  return (
    <Bloco titulo="1. Dados do patrimônio">
      <Secao titulo="Dados do patrimônio">
        <CampoTexto
          rotulo="Nome simplificado *"
          max={120}
          placeholder="Ex.: Notebook, Forno industrial, Geladeira"
          valor={r.nome}
          aoMudar={(v) => mudar({ nome: v })}
        />
        <CampoLista
          rotulo="Grupo *"
          valor={r.grupo}
          vazio={opcGrupo.length ? "Selecione" : "Cadastre em RET - Grupos de Retiradas › Investimento"}
          opcoes={opcGrupo}
          aoMudar={(v) => mudar({ grupo: v, tipoId: r.tipoId && (!v || grupoDoTipo(r.tipoId) === v) ? r.tipoId : "" })}
        />
        <CampoLista
          rotulo="Tipo *"
          valor={r.tipoId}
          vazio={
            tipos.length ? "Selecione" : r.grupo ? "Nenhum tipo neste grupo" : "Cadastre em RET - Tipos de Patrimônio"
          }
          opcoes={tipos.map((t) => [t.id, t.nome + (t.ativo ? "" : " (inativo)")] as const)}
          aoMudar={(v) => {
            const g = grupoDoTipo(v);
            mudar({ tipoId: v, ...(g && g !== r.grupo && opcGrupo.some(([k]) => k === g) ? { grupo: g } : {}) });
          }}
        />
        <div className="campo-com-botao">
          <CampoTexto
            rotulo="Número do patrimônio (plaqueta) *"
            max={40}
            dica="Único entre os bens; digite o da plaqueta ou gere o próximo."
            valor={r.numero}
            aoMudar={(v) => mudar({ numero: v })}
          />
          <button type="button" className="botao" onClick={() => mudar({ numero: PD.proximoNumero(outros) })}>
            Gerar
          </button>
        </div>
        <CampoArea rotulo="Descrição *" linhas={3} valor={r.descricao} aoMudar={(v) => mudar({ descricao: v })} />
        <CampoTexto rotulo="Marca" valor={r.marca} aoMudar={(v) => mudar({ marca: v })} />
        <CampoTexto rotulo="Modelo" valor={r.modelo} aoMudar={(v) => mudar({ modelo: v })} />
        <CampoTexto rotulo="Número de série" max={80} valor={r.serie} aoMudar={(v) => mudar({ serie: v })} />
        <CampoTexto
          rotulo="Ano de fabricação"
          max={120}
          valor={r.tecnicas["anoFabricacao"] ?? ""}
          aoMudar={(v) => mudar({ tecnicas: { ...r.tecnicas, anoFabricacao: v } })}
        />
        <CampoTexto
          rotulo={informatica ? "Nome da máquina *" : "Nome da máquina"}
          max={60}
          placeholder="Ex.: TNP-PC-CXPDV-1"
          dica="O nome configurado no computador, o mesmo do histórico de vendas."
          valor={r.nomeMaquina}
          aoMudar={(v) => mudar({ nomeMaquina: v })}
        />
        <Pilulas
          rotulo="Estado de conservação *"
          valor={r.conservacao}
          opcoes={[["", "Não informado"], ...PD.CONSERVACAO]}
          aoMudar={(v) => mudar({ conservacao: v })}
        />
        <Pilulas
          rotulo="Situação patrimonial *"
          valor={r.situacao}
          opcoes={opSit}
          aoMudar={(v) => mudar({ situacao: v })}
        />
        <p className="texto-suave">
          Situação não é exclusão: o cadastro e o histórico continuam. Para dar baixa, use o botão Baixar da lista ou da
          ficha.
        </p>
        {baixa ? (
          <p className="texto-suave">
            Baixado em {PD.dataValida(baixa["data"]) ? txt(baixa["data"]).split("-").reverse().join("/") : ""} (
            {nomeDe(PD.MOTIVOS_BAIXA, baixa["motivo"])}).
            {baixa["observacao"] ? " " + txt(baixa["observacao"]) : ""}
          </p>
        ) : null}
      </Secao>
      <Secao
        titulo="Fotos"
        sub="Frente, verso, laterais, etiqueta do fabricante e plaqueta. Ficam só no aparelho onde foram anexadas."
      >
        <p className="texto-suave">
          {imagens.length
            ? imagens.length === 1
              ? "1 imagem anexada."
              : `${imagens.length} imagens anexadas.`
            : "Nenhuma imagem anexada."}{" "}
          Fotos, documentos, a ficha técnica e o áudio ainda são anexados no formulário do site.
        </p>
        {ctx.novo ? (
          <p className="texto-suave">Salve o patrimônio e depois anexe as fotos pelo formulário do site.</p>
        ) : (
          <div className="botoes">
            <button type="button" className="botao" onClick={ctx.abrirNoSite}>
              Fotos, documentos e áudio
            </button>
          </div>
        )}
      </Secao>
      {prodCat ? (
        <Secao titulo="Produção">
          <Interruptor
            rotulo="Este equipamento ou mobiliário é utilizado na produção?"
            ligado={r.usoProd}
            aoMudar={(v) => mudar({ usoProd: v })}
          />
          {r.usoProd ? (
            <>
              <div className="campo" role="group" aria-label="Processos que este equipamento faz">
                <span className="rotulo">Quais processos este equipamento faz?</span>
                {d.tiposProcesso.filter((t) => t.ativo || r.processos.includes(t.id)).length ? (
                  d.tiposProcesso
                    .filter((t) => t.ativo || r.processos.includes(t.id))
                    .map((t) => (
                      <label key={t.id} className="marcar">
                        <input
                          type="checkbox"
                          checked={r.processos.includes(t.id)}
                          onChange={(e) =>
                            mudar({
                              processos: e.target.checked
                                ? [...r.processos, t.id]
                                : r.processos.filter((x) => x !== t.id),
                            })
                          }
                        />
                        <span>
                          {t.nome}
                          {t.ativo ? "" : " (inativo)"}
                        </span>
                      </label>
                    ))
                ) : (
                  <p className="texto-suave">Nenhum tipo de processo cadastrado ainda (assa, frita, cozinha…).</p>
                )}
                <a
                  className="link"
                  href={`/novo/tipos-processo?volta=${encodeURIComponent(window.location.pathname + window.location.search)}`}
                >
                  Cadastrar tipos de processo
                </a>
              </div>
              <span className="rotulo">Ciclos de produção</span>
              {r.ciclos.map((c, i) => {
                const continuo = c.tipo === "continuo";
                const opcUt: [string, string][] = utensiliosAtivos.map((x) => [txt(x.id), rotuloBem(x)]);
                if (c.utensilioId && !opcUt.some(([k]) => k === c.utensilioId))
                  opcUt.push([c.utensilioId, (nomeBem(c.utensilioId) || "Utensílio") + " (inativo ou baixado)"]);
                const resumo = PD.textoCiclo(
                  PD.normalizarCiclo({
                    ...c,
                    utensilioId: c.unidade === "UTS" ? c.utensilioId : "",
                    minimo: c.minimo.replace(",", "."),
                    maximo: c.maximo.replace(",", "."),
                    tempoMin: c.tempoMin.replace(",", "."),
                  }),
                  nomeBem,
                );
                return (
                  <div key={i} className="bloco-bem-item" role="group" aria-label={`Ciclo ${i + 1}`}>
                    <strong>Ciclo {i + 1}</strong>
                    <CampoLista
                      rotulo="Tipo do ciclo *"
                      valor={c.tipo}
                      opcoes={PD.TIPOS_CICLO}
                      aoMudar={(v) => mudarCiclo(i, { tipo: v })}
                    />
                    <CampoLista
                      rotulo="Unidade *"
                      valor={c.unidade}
                      vazio="Escolha"
                      opcoes={PD.UNIDADES_CICLO}
                      aoMudar={(v) => mudarCiclo(i, { unidade: v })}
                    />
                    {c.unidade === "UTS" ? (
                      <CampoLista
                        rotulo="Utensílio *"
                        valor={c.utensilioId}
                        vazio={opcUt.length ? "Escolha o utensílio" : "Nenhum utensílio cadastrado (UTS)"}
                        opcoes={opcUt}
                        aoMudar={(v) => mudarCiclo(i, { utensilioId: v })}
                      />
                    ) : null}
                    <CampoNumero
                      rotulo="Mínimo por ciclo"
                      placeholder="Ex.: 3"
                      valor={c.minimo}
                      aoMudar={(v) => mudarCiclo(i, { minimo: v })}
                    />
                    <CampoNumero
                      rotulo={continuo ? "Quanto produz no tempo *" : "Máximo por ciclo *"}
                      placeholder="Ex.: 40"
                      valor={c.maximo}
                      aoMudar={(v) => mudarCiclo(i, { maximo: v })}
                    />
                    <CampoNumero
                      rotulo={continuo ? "Em quantos minutos *" : "Tempo (minutos)"}
                      placeholder="minutos"
                      valor={c.tempoMin}
                      aoMudar={(v) => mudarCiclo(i, { tempoMin: v })}
                    />
                    {continuo ? null : (
                      <CampoLista
                        rotulo="O tempo vale"
                        valor={c.tempoPor}
                        opcoes={PD.TEMPO_POR}
                        aoMudar={(v) => mudarCiclo(i, { tempoPor: v })}
                      />
                    )}
                    {c.unidade === "UN" ? (
                      <>
                        <CampoNumero
                          rotulo="Peso do pedaço: de (g)"
                          placeholder="g"
                          valor={c.pesoPecaMinG}
                          aoMudar={(v) => mudarCiclo(i, { pesoPecaMinG: v })}
                        />
                        <CampoNumero
                          rotulo="Peso do pedaço: até (g)"
                          placeholder="g"
                          valor={c.pesoPecaMaxG}
                          aoMudar={(v) => mudarCiclo(i, { pesoPecaMaxG: v })}
                        />
                      </>
                    ) : null}
                    <p className="texto-suave" aria-live="polite">
                      {resumo}
                    </p>
                    <button
                      type="button"
                      className="botao botao-perigo"
                      onClick={() => mudar({ ciclos: r.ciclos.filter((_, k) => k !== i) })}
                    >
                      Excluir ciclo
                    </button>
                  </div>
                );
              })}
              <div className="botoes">
                <button
                  type="button"
                  className="botao"
                  onClick={() =>
                    mudar({
                      ciclos: [
                        ...r.ciclos,
                        {
                          id: "",
                          tipo: "discreto",
                          unidade: "",
                          utensilioId: "",
                          minimo: "",
                          maximo: "",
                          tempoMin: "",
                          tempoPor: "ciclo",
                          pesoPecaMinG: "",
                          pesoPecaMaxG: "",
                        },
                      ],
                    })
                  }
                >
                  Adicionar ciclo
                </button>
              </div>
              <p className="texto-suave">
                Ciclo: quanto o equipamento faz de uma vez (masseira 3 a 40 kg; forno 8 assadeiras) ou, no contínuo,
                quanto produz em X minutos (modeladora). Pode ter mais de um ciclo; a Produção usa o ciclo em peso ou
                unidade para repetir o processo quando a carga passa do máximo.
              </p>
              <Interruptor
                rotulo="Este equipamento utiliza algum utensílio?"
                ligado={r.usaUt}
                aoMudar={(v) => mudar({ usaUt: v })}
              />
              {r.usaUt ? (
                <>
                  <CampoLista
                    rotulo="Adicionar utensílio"
                    valor=""
                    vazio={
                      utensiliosAtivos.some((x) => !r.utensilios.includes(txt(x.id)))
                        ? "Selecione o utensílio"
                        : "Nenhum utensílio disponível"
                    }
                    opcoes={utensiliosAtivos
                      .filter((x) => !r.utensilios.includes(txt(x.id)))
                      .map((x) => [txt(x.id), rotuloBem(x)] as const)}
                    aoMudar={(v) => v && mudar({ utensilios: [...r.utensilios, v] })}
                  />
                  <ul className="lista" aria-label="Utensílios utilizados">
                    {r.utensilios.map((uid) => {
                      const x = d.porId.get(uid);
                      return (
                        <li key={uid} className="item">
                          <div className="item-principal">
                            <strong>{x ? rotuloBem(x) : "Utensílio não encontrado"}</strong>
                          </div>
                          <div className="item-acoes">
                            <button
                              type="button"
                              className="botao"
                              aria-label={`Remover utensílio ${txt(x?.nome)}`}
                              onClick={() => mudar({ utensilios: r.utensilios.filter((y) => y !== uid) })}
                            >
                              Remover
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="texto-suave">
                    A lista vem de UTS - Utensílios e Ferramentas. Utensílio novo: cadastre como Novo patrimônio, na
                    categoria UTS.
                  </p>
                </>
              ) : null}
            </>
          ) : null}
        </Secao>
      ) : null}
      <Secao titulo="Outras informações">
        <CampoLista
          rotulo="Categoria"
          valor={r.categoria}
          vazio="Selecione"
          opcoes={opcCategoria}
          aoMudar={(v) =>
            mudar({
              categoria: v,
              ...(r.tipoBemTocado
                ? {}
                : { tipoBem: ["imovel", "instalacao", "CIS"].includes(v) ? "imovel" : v ? "movel" : "" }),
            })
          }
        />
        <CampoTexto
          rotulo="Nome técnico"
          max={200}
          placeholder="Ex.: Notebook Dell Latitude 5440"
          valor={r.nomeTecnico}
          aoMudar={(v) => mudar({ nomeTecnico: v })}
        />
        <CampoNumero
          rotulo="Valor do Patrimônio (R$)"
          placeholder="0,00"
          valor={r.valor}
          aoMudar={(v) => mudar({ valor: v })}
        />
        <CampoLista
          rotulo="Tipo de bem"
          valor={r.tipoBem}
          vazio="Selecione"
          opcoes={PD.TIPOS_BEM}
          aoMudar={(v) => mudar({ tipoBem: v, tipoBemTocado: true })}
        />
        <CampoLista
          rotulo="Natureza"
          valor={r.natureza}
          opcoes={PD.NATUREZAS}
          aoMudar={(v) => mudar({ natureza: v })}
        />
        <CampoData rotulo="Data de cadastro" valor={r.dataCadastro} aoMudar={(v) => mudar({ dataCadastro: v })} />
        <CampoLista
          rotulo="Unidade de medida"
          valor={r.unidade}
          vazio="Unidade"
          opcoes={opcUnidade}
          aoMudar={(v) => mudar({ unidade: v })}
        />
        <CampoNumero
          rotulo="Quantidade de unidades"
          inteiro
          placeholder="Ex.: 1"
          valor={r.quantidade}
          aoMudar={(v) => mudar({ quantidade: v })}
        />
        <Interruptor
          rotulo="Individual ou conjunto"
          textos={["Conjunto", "Individual"]}
          ligado={r.conjunto}
          aoMudar={(v) => mudar({ conjunto: v })}
        />
        <p className="texto-suave">Conjunto: um cadastro que representa várias unidades iguais.</p>
      </Secao>
    </Bloco>
  );
}
