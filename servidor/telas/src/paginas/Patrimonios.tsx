import {
  PatrimonioDominio as PD,
  PatrimonioFicha as PF,
  Qr,
  type BemResposta,
  type ResumoPatrimonio,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { arquivoComoDataUrl, baixarArquivo, enderecoDoArquivo } from "../componentes/arquivosDoAparelho";
import { nosDaArvoreDeLocais } from "../componentes/Arvore";
import { Campo } from "../componentes/Campos";
import { imprimir } from "../componentes/imprimir";
import { Tela } from "../moldura/Tela";
import { idDoCaminho, irPara } from "../navegacao";
import { FormBem, type ModoForm } from "./patrimonio/FormBem";
import { Secao, Select } from "./produto/Partes";

// RET - Patrimônios (migração para React, entrega 4, parte 2, 09/12/2026): a lista, a ficha, a etiqueta e a baixa, lendo do servidor
// (/api/patrimonio). "Novo", "Editar", a prévia e o link de cadastro abrem o formulário novo (patrimonio/FormBem.tsx, partes 3 a 6); o
// formulário do site foi apagado na parte 6 (09/12/2026).
// As regras e o texto da ficha são os do servidor/shared (patrimonio-dominio.ts e patrimonio-ficha.ts). Fotos e documentos ficam só no
// aparelho (decisão do Zé, 09/12/2026), no mesmo banco do site.

type Bem = PD.Bem;
type Linha = { api: BemResposta; b: Bem; busca: string };
type Dados = {
  linhas: Linha[];
  porId: Map<string, Linha>;
  nomeLocal: (id: string) => string;
  nomeFornecedor: (id: string) => string;
};
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Modo =
  | null
  | { tipo: "ficha"; id: string }
  | { tipo: "etiqueta"; id: string }
  | { tipo: "baixa"; id: string; motivo: string; data: string; observacao: string }
  | { tipo: "convite" };

/** Colunas que a pessoa pode esconder (as mesmas da lista antiga; a escolha continua guardada na mesma chave, neste aparelho). */
const COLUNAS = [
  ["maquina", "Nome da máquina"],
  ["numero", "Número do patrimônio"],
  ["imagem", "Imagem"],
  ["categoria", "Categoria"],
  ["marca", "Marca"],
  ["modelo", "Modelo"],
  ["serie", "Número de série"],
  ["empresa", "Empresa"],
  ["unidade", "Unidade"],
  ["setor", "Setor"],
  ["responsavel", "Responsável"],
  ["qtd", "Quantidade"],
  ["valor", "Valor"],
  ["conservacao", "Estado de conservação"],
  ["avisos", "Avisos"],
] as const;
type Coluna = (typeof COLUNAS)[number][0];
const CHAVE_COLUNAS = "cicluz-patrimonios-colunas";
const ocultasSalvas = (): Coluna[] => {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_COLUNAS) ?? "[]") as unknown;
    return Array.isArray(v) ? COLUNAS.map(([c]) => c).filter((c) => v.includes(c)) : [];
  } catch {
    return [];
  }
};

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const nomeDe = (lista: readonly PD.Opcao[], id: unknown) => lista.find(([x]) => x === id)?.[1] ?? "";
const txt = (v: unknown) => (v == null ? "" : String(v));
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const dobrar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const principal = (b: Bem): PD.Imagem | null => {
  const imgs = PD.normalizar(b).imagens;
  return imgs.find((i) => i.principal) ?? imgs[0] ?? null;
};
const setorDe = (b: Bem, d: Pick<Dados, "nomeLocal">) =>
  b["localId"] ? d.nomeLocal(txt(b["localId"])) : txt(obj(b.localizacao)["departamento"]);

async function carregar(): Promise<Dados> {
  const chaves = ["cicluz-location-tree-v1", "cicluz-compras-v1"].join(",");
  const [resumo, { documentos }] = await Promise.all([
    chamarApi<ResumoPatrimonio>("/patrimonio/resumo"),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
  ]);
  const ler = (k: string): unknown => {
    const doc = documentos.find((x) => x.chave === k);
    try {
      return doc ? (JSON.parse(doc.valor) as unknown) : null;
    } catch {
      return null;
    }
  };
  const locais = new Map(nosDaArvoreDeLocais(ler("cicluz-location-tree-v1")).map((n) => [n.id, n.caminho.join(" › ")]));
  const fornecedores = new Map(
    (Array.isArray(obj(ler("cicluz-compras-v1"))["fornecedores"])
      ? (obj(ler("cicluz-compras-v1"))["fornecedores"] as unknown[])
      : []
    )
      .map(obj)
      .map((f) => [txt(f["id"]), txt(f["nome"])] as const),
  );
  const base = {
    nomeLocal: (id: string) => (id ? (locais.get(id) ?? "Local não encontrado") : ""),
    nomeFornecedor: (id: string) => (id ? fornecedores.get(id) || "Fornecedor não encontrado" : ""),
  };
  const linhas = resumo.bens.map((api): Linha => {
    const b: Bem = { ...PD.bemDaApi(api), pendenciasFicha: api.faltas };
    const l = obj(b.localizacao);
    const r = obj(b.responsavel);
    const pecas = Array.isArray(b.pecas) ? (b.pecas as unknown[]).map(obj) : [];
    const busca = dobrar(
      [
        b.numeroPatrimonio,
        b.nome,
        b["nomeTecnico"],
        nomeDe(PD.CATEGORIAS_TODAS, b.categoria),
        b["marca"],
        b["modelo"],
        b["numeroSerie"],
        l["empresa"],
        l["unidade"],
        setorDe(b, base),
        r["nome"],
        nomeDe(PD.SITUACOES, PF.situacaoDoBem(b)),
        ...pecas.flatMap((p) => [p["nome"], p["marca"], p["modelo"]]),
      ]
        .map(txt)
        .join(" "),
    );
    return { api, b, busca };
  });
  return { ...base, linhas, porId: new Map(linhas.map((x) => [x.api.id, x])) };
}

/** Selo da lista: manutenções vencidas (atenção) ou, se não houver, as dos próximos dias (informação). */
function avisoManutencao(b: Bem): { texto: string; tom: "alerta" | "info" } | null {
  const hoje = hojeIso();
  const pecas = Array.isArray(b.pecas) ? (b.pecas as unknown[]).map(obj) : [];
  const datas = [
    ...pecas.map((p) => ["Substituir " + txt(p["nome"]), txt(p["proximaTroca"])] as const),
    ["Manutenção", txt(obj(b.revisao)["proxima"])] as const,
    // Manutenções agendadas no histórico (as corretivas abertas pela Avaliação do setor, DP 14c, entram assim): avisam pela data.
    ...(Array.isArray(b.manutencoes) ? b.manutencoes : [])
      .filter((m) => m.situacao === "agendada")
      .map((m) => ["Manutenção", txt(m.data)] as const),
  ].map(([rotulo, iso]) => ({ rotulo, iso, situacao: PD.situacaoManutencao(iso, hoje) }));
  for (const [situacao, tom, plural] of [
    ["vencida", "alerta", " manutenções vencidas"],
    ["proxima", "info", " manutenções próximas"],
  ] as const) {
    const l = datas.filter((x) => x.situacao === situacao).sort((a, c) => a.iso.localeCompare(c.iso));
    const primeira = l[0];
    if (!primeira) continue;
    const um =
      situacao === "vencida"
        ? primeira.rotulo === "Manutenção"
          ? "Manutenção vencida"
          : primeira.rotulo
        : primeira.rotulo + " em " + PF.dataBR(primeira.iso);
    return { texto: l.length > 1 ? l.length + plural : um, tom };
  }
  return null;
}

function Miniatura({ b }: { b: Bem }) {
  const im = principal(b);
  const [src, setSrc] = useState("");
  useEffect(() => {
    let vivo = true;
    if (im) void enderecoDoArquivo(im.id).then((u) => vivo && setSrc(u));
    return () => {
      vivo = false;
    };
  }, [im]);
  return (
    <span className="produto-foto produto-sem-foto" aria-hidden="true">
      {src ? <img src={src} alt="" /> : "▦"}
    </span>
  );
}

export function Patrimonios() {
  // /novo/patrimonios/<id> (ou /novo) abre o formulário do bem; sem id, a lista. A navegação entre os dois é sem recarregar (irPara).
  const [id, setId] = useState(() => idDoCaminho(window.location.pathname));
  useEffect(() => {
    const aoNavegar = () => setId(idDoCaminho(window.location.pathname));
    window.addEventListener("popstate", aoNavegar);
    return () => window.removeEventListener("popstate", aoNavegar);
  }, []);
  if (id) {
    // /novo/patrimonios/previa e /novo/patrimonios/link: a prévia e o Link de cadastro; ?janela=1: aba do "Novo bem" do VND, que ao
    // salvar avisa quem a abriu (postMessage, mesma origem) e fecha (parte 6, 09/12/2026).
    const janela = new URLSearchParams(window.location.search).get("janela") === "1";
    const modo: ModoForm = id === "previa" ? "previa" : id === "link" ? "link" : janela ? "janela" : "normal";
    return (
      <FormBem
        key={id}
        id={id}
        modo={modo}
        aoSair={(aviso, bemId) => {
          if (modo === "janela") {
            if (bemId && window.opener)
              (window.opener as Window).postMessage({ tipo: "cicluz-bem-salvo", id: bemId }, window.location.origin);
            window.close();
            return;
          }
          if (aviso)
            sessionStorage.setItem(
              CHAVE_AVISO,
              JSON.stringify(typeof aviso === "string" ? { tipo: "ok", texto: aviso } : aviso),
            );
          irPara("patrimonios");
        }}
      />
    );
  }
  return <ListaPatrimonios />;
}

/** Endereço do formulário novo (com a volta ao site, se houver). */
function enderecoDoForm(id: string) {
  const volta = new URLSearchParams(window.location.search).get("volta");
  return (
    `/novo/patrimonios/${encodeURIComponent(id)}` +
    (volta && !volta.startsWith("/novo/") ? `?volta=${encodeURIComponent(volta)}` : "")
  );
}
function abrirForm(e: MouseEvent, id: string) {
  e.preventDefault();
  irPara(`patrimonios/${encodeURIComponent(id)}`);
}
const CHAVE_AVISO = "cicluz-patrimonios-aviso";

function ListaPatrimonios() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok" | "alerta"; texto: string } | null>(() => {
    const salvo = sessionStorage.getItem(CHAVE_AVISO);
    sessionStorage.removeItem(CHAVE_AVISO);
    if (!salvo) return null;
    try {
      const a = JSON.parse(salvo) as { tipo?: unknown; texto?: unknown };
      return { tipo: a.tipo === "alerta" ? "alerta" : "ok", texto: String(a.texto ?? "") };
    } catch {
      return { tipo: "ok", texto: salvo };
    }
  });
  const [ocupado, setOcupado] = useState(false);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [situacao, setSituacao] = useState("");
  const [inativos, setInativos] = useState(false);
  const [ocultas, setOcultas] = useState<Coluna[]>(ocultasSalvas);

  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", d: await carregar() });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const nomeBem = useCallback((id: string) => d?.porId.get(id)?.b.nome?.toString() ?? "Bem não encontrado", [d]);
  const usadas = useMemo(() => new Set((d?.linhas ?? []).map((x) => txt(x.b.categoria)).filter(Boolean)), [d]);
  const visiveis = useMemo(() => {
    const k = dobrar(busca.trim());
    return (d?.linhas ?? [])
      .filter(
        ({ b }) =>
          (inativos || b.ativo !== false || b["statusCadastro"] === "recebido") &&
          (!categoria || b.categoria === categoria) &&
          (!situacao || PF.situacaoDoBem(b) === situacao),
      )
      .filter((x) => !k || x.busca.includes(k))
      .sort((a, c) => txt(a.b.nome).localeCompare(txt(c.b.nome), "pt-BR"));
  }, [d, busca, categoria, situacao, inativos]);
  const ativos = (d?.linhas ?? []).filter((x) => x.b.ativo !== false).length;

  function alternarColuna(c: Coluna) {
    const novas = ocultas.includes(c) ? ocultas.filter((x) => x !== c) : [...ocultas, c];
    setOcultas(novas);
    try {
      localStorage.setItem(CHAVE_COLUNAS, JSON.stringify(novas));
    } catch {
      /* vale só nesta visita */
    }
  }
  const mostra = (c: Coluna) => !ocultas.includes(c);

  async function registrarBaixa() {
    if (modo?.tipo !== "baixa" || !d) return;
    const l = d.porId.get(modo.id);
    if (!l) return;
    setOcupado(true);
    setAviso(null);
    try {
      await chamarApi(`/patrimonio/bens/${encodeURIComponent(modo.id)}/baixa`, {
        metodo: "POST",
        corpo: { motivo: modo.motivo, data: modo.data, observacao: modo.observacao, versao: l.api.versao },
      });
      await recarregar();
      setModo({ tipo: "ficha", id: modo.id });
      setAviso({ tipo: "ok", texto: "Baixa registrada." });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && e.status === 409) await recarregar();
    } finally {
      setOcupado(false);
    }
  }

  const titulo =
    modo?.tipo === "ficha" || modo?.tipo === "etiqueta" || modo?.tipo === "baixa"
      ? txt(d?.porId.get(modo.id)?.b.nome)
      : "";
  return (
    <Tela
      origem="retiradas"
      titulo="RET - Patrimônios"
      subtitulo={titulo || "Saídas · Retiradas / Cadastros Geral / RET - Patrimônios"}
      acoes={
        modo ? (
          <>
            <button
              type="button"
              className="botao"
              onClick={() =>
                setModo(modo.tipo === "ficha" || modo.tipo === "convite" ? null : { tipo: "ficha", id: modo.id })
              }
            >
              Voltar
            </button>
            {modo.tipo === "baixa" ? (
              <button
                type="button"
                className="botao botao-cheio"
                disabled={ocupado}
                onClick={() => void registrarBaixa()}
              >
                {ocupado ? "Registrando…" : "Registrar baixa"}
              </button>
            ) : null}
          </>
        ) : (
          <>
            <button type="button" className="botao" onClick={() => setModo({ tipo: "convite" })}>
              Link de cadastro
            </button>
            <a className="botao botao-cheio" href={enderecoDoForm("novo")} onClick={(e) => abrirForm(e, "novo")}>
              Novo patrimônio
            </a>
          </>
        )
      }
    >
      {aviso ? (
        <p className={`aviso aviso-${aviso.tipo}`} role={aviso.tipo === "ok" ? "status" : "alert"}>
          {aviso.texto}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : modo?.tipo === "convite" ? (
        <Convite />
      ) : modo && !carga.d.porId.get(modo.id) ? (
        <p className="texto-suave">Este patrimônio não existe mais.</p>
      ) : modo?.tipo === "ficha" ? (
        <Ficha
          l={carga.d.porId.get(modo.id)!}
          d={carga.d}
          nomeBem={nomeBem}
          etiqueta={() => setModo({ tipo: "etiqueta", id: modo.id })}
          baixar={() => {
            setAviso(null);
            setModo({ tipo: "baixa", id: modo.id, motivo: "", data: hojeIso(), observacao: "" });
          }}
          avisar={(texto) => setAviso({ tipo: "erro", texto })}
        />
      ) : modo?.tipo === "etiqueta" ? (
        <Etiqueta b={carga.d.porId.get(modo.id)!.b} />
      ) : modo?.tipo === "baixa" ? (
        <Secao titulo="Baixa patrimonial">
          <p>
            A baixa marca &quot;{titulo}&quot; como Baixado e o tira das escolhas da Produção. Nada é apagado: cadastro,
            localização, movimentações e histórico continuam. Não faz baixa contábil nem lançamento.
          </p>
          <Campo rotulo="Motivo da baixa *">
            {(p) => (
              <Select
                id={p.id}
                valor={modo.motivo}
                vazio="Selecione"
                opcoes={PD.MOTIVOS_BAIXA}
                aoMudar={(v) => setModo({ ...modo, motivo: v })}
              />
            )}
          </Campo>
          <Campo rotulo="Data da baixa *">
            {(p) => (
              <input
                {...p}
                type="date"
                max={hojeIso()}
                value={modo.data}
                onChange={(e) => setModo({ ...modo, data: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Observação">
            {(p) => (
              <textarea
                {...p}
                rows={3}
                maxLength={500}
                value={modo.observacao}
                onChange={(e) => setModo({ ...modo, observacao: e.target.value })}
              />
            )}
          </Campo>
        </Secao>
      ) : (
        <Secao
          titulo="Patrimônios"
          sub={
            "Utensílios, máquinas, equipamentos, mobiliário, veículos, imóveis e demais bens. As fichas técnicas da Produção usam estes bens. Toque em um bem para ver a ficha. " +
            (ativos === 1 ? "1 patrimônio ativo." : `${ativos} patrimônios ativos.`)
          }
        >
          <div className="lista-topo">
            <div className="campo lista-busca">
              <input
                type="search"
                aria-label="Buscar patrimônio"
                placeholder="Buscar patrimônio"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <label className="campo">
              <span className="rotulo">Categoria</span>
              <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                <option value="">Todas</option>
                {PD.CATEGORIAS_TODAS.filter(([k]) => usadas.has(k)).map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span className="rotulo">Situação</span>
              <select value={situacao} onChange={(e) => setSituacao(e.target.value)}>
                <option value="">Todas as situações</option>
                {PD.SITUACOES.map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="botoes">
              <label className="marcar">
                <input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} />
                <span>Mostrar inativos e baixados</span>
              </label>
              <details className="colunas">
                <summary className="botao">Colunas</summary>
                <div className="colunas-menu">
                  {COLUNAS.map(([c, rotulo]) => (
                    <label key={c} className="marcar">
                      <input type="checkbox" checked={mostra(c)} onChange={() => alternarColuna(c)} />
                      <span>{rotulo}</span>
                    </label>
                  ))}
                </div>
              </details>
            </div>
          </div>
          {!carga.d.linhas.length ? (
            <p className="texto-suave">
              Nenhum patrimônio cadastrado. Use &quot;Novo patrimônio&quot;: por exemplo, a masseira de 40 kg e as
              assadeiras.
            </p>
          ) : !visiveis.length ? (
            <p className="texto-suave">Nada neste filtro.</p>
          ) : (
            <ul className="produtos" aria-label="Patrimônios">
              {visiveis.map(({ api, b }) => {
                const l = obj(b.localizacao);
                const r = obj(b.responsavel);
                const man = avisoManutencao(b);
                const faltas = api.faltas;
                const estado =
                  b["statusCadastro"] === "recebido" ? "Recebido" : nomeDe(PD.SITUACOES, PF.situacaoDoBem(b));
                const valores: [Coluna, string, ReactNode][] = [
                  ["maquina", "Nome da máquina", txt(b.nomeMaquina) || "—"],
                  ["numero", "Número do patrimônio", txt(b.numeroPatrimonio)],
                  ["categoria", "Categoria", nomeDe(PD.CATEGORIAS_TODAS, b.categoria)],
                  ["marca", "Marca", txt(b["marca"])],
                  ["modelo", "Modelo", txt(b["modelo"])],
                  ["serie", "Número de série", txt(b["numeroSerie"])],
                  ["empresa", "Empresa", txt(l["empresa"])],
                  ["unidade", "Unidade", txt(l["unidade"])],
                  ["setor", "Setor", setorDe(b, carga.d)],
                  ["responsavel", "Responsável", txt(r["nome"])],
                  [
                    "qtd",
                    "Quantidade",
                    b.quantidade != null ? txt(b.quantidade) + (b.unidade ? " " + txt(b.unidade) : "") : "",
                  ],
                  ["valor", "Valor", PF.dinheiro(b.valor)],
                  ["conservacao", "Estado de conservação", nomeDe(PD.CONSERVACAO, b.conservacao)],
                  [
                    "avisos",
                    "Avisos",
                    man || faltas.length ? (
                      <>
                        {man ? (
                          <span className={man.tom === "alerta" ? "etiqueta etiqueta-alerta" : "etiqueta"}>
                            {man.texto}
                          </span>
                        ) : null}
                        {faltas.length ? (
                          <span className="etiqueta etiqueta-alerta">
                            Pendente para a Ficha: falta {faltas.join(", ")}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      ""
                    ),
                  ],
                ];
                return (
                  <li key={api.id} className={"produto produto-bem" + (b.ativo === false ? " produto-inativo" : "")}>
                    {mostra("imagem") ? <Miniatura b={b} /> : <span aria-hidden="true" />}
                    <div className="produto-principal">
                      <span className="produto-nome">
                        <button
                          type="button"
                          className="link"
                          aria-label={`Ver ficha de ${txt(b.nome)}`}
                          onClick={() => setModo({ tipo: "ficha", id: api.id })}
                        >
                          <strong>{txt(b.nome)}</strong>
                        </button>
                      </span>
                    </div>
                    <dl className="produto-colunas">
                      {valores
                        .filter(([c, , v]) => mostra(c) && v !== "")
                        .map(([c, rotulo, v]) => (
                          <div key={c}>
                            <dt>{rotulo}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                    </dl>
                    <div className="produto-acoes">
                      <span className="etiqueta">{estado}</span>
                      <a
                        className="botao"
                        href={enderecoDoForm(api.id)}
                        onClick={(e) => abrirForm(e, api.id)}
                        aria-label={`Editar ${txt(b.nome)}`}
                      >
                        Editar
                      </a>
                      {b.baixa ? null : (
                        <button
                          type="button"
                          className="botao"
                          aria-label={`Baixar ${txt(b.nome)}`}
                          onClick={() => {
                            setAviso(null);
                            setModo({ tipo: "baixa", id: api.id, motivo: "", data: hojeIso(), observacao: "" });
                          }}
                        >
                          Baixar
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      )}
    </Tela>
  );
}

function Ficha({
  l,
  d,
  nomeBem,
  etiqueta,
  baixar,
  avisar,
}: {
  l: Linha;
  d: Dados;
  nomeBem: (id: string) => string;
  etiqueta: () => void;
  baixar: () => void;
  avisar: (texto: string) => void;
}) {
  const b = l.b;
  const n = PD.normalizar(b);
  const nomes = { hoje: hojeIso(), local: d.nomeLocal, fornecedor: d.nomeFornecedor, bem: nomeBem };
  const secoes = PF.secoesDaFicha(b, nomes);
  const listas = PF.listasDaFicha(b);
  const im = principal(b);
  const [foto, setFoto] = useState("");
  useEffect(() => {
    let vivo = true;
    if (im) void enderecoDoArquivo(im.id).then((u) => vivo && setFoto(u));
    return () => {
      vivo = false;
    };
  }, [im]);
  const arquivos = [
    ...n.imagens.map((x) => ({
      ...x,
      rot: "Imagem" + (x.tipo ? " (" + nomeDe(PD.TIPOS_IMAGEM, x.tipo).toLowerCase() + ")" : ""),
      data: "",
      descricao: "",
    })),
    ...(n["fichaTecnica"]
      ? [
          {
            ...(obj(n["fichaTecnica"]) as unknown as PD.Arquivo),
            rot: "Ficha técnica do equipamento",
            data: "",
            descricao: "",
          },
        ]
      : []),
    ...n.documentos.map((x) => ({ ...x, rot: nomeDe(PD.TIPOS_DOCUMENTO, x.tipo) || "Documento" })),
  ];
  const totais = PD.totaisComponentes(n.pecas);

  async function imprimirFicha() {
    const dataUrl = im ? await arquivoComoDataUrl(im.id) : "";
    imprimir("Ficha do patrimônio", (doc, criar) => {
      doc.body.append(
        criar("h1", "Ficha do patrimônio — " + txt(b.nome), "font-size:20px;margin:0 0 4px"),
        criar(
          "p",
          "Gerada pelo sistema a partir do cadastro. Não é um relatório contábil oficial.",
          "margin:0 0 12px;color:#555",
        ),
      );
      if (dataUrl) {
        const img = criar(
          "img",
          null,
          "max-width:220px;max-height:160px;margin:0 0 8px;border:1px solid #999",
        ) as HTMLImageElement;
        img.src = dataUrl;
        doc.body.append(img);
      }
      for (const [t, linhas] of [...secoes, ...listas]) {
        doc.body.append(
          criar("h2", t, "font-size:14px;margin:14px 0 4px;border-bottom:1px solid #999;padding-bottom:2px"),
        );
        for (const [k, x] of linhas) {
          const p = criar("p", null, "margin:2px 0");
          p.append(criar("b", k + ": "), doc.createTextNode(x));
          doc.body.append(p);
        }
      }
    });
  }

  return (
    <>
      <div className="ficha-bem-topo">
        <span className="ficha-bem-foto">
          {foto ? <img src={foto} alt={`Imagem principal de ${txt(b.nome)}`} /> : "▦"}
        </span>
        <div className="produto-principal">
          <strong>{txt(b.nome)}</strong>
          <small>{b.numeroPatrimonio ? "Nº " + txt(b.numeroPatrimonio) : "Sem número de patrimônio"}</small>
          <span>
            <span className="etiqueta">{nomeDe(PD.SITUACOES, PF.situacaoDoBem(b))}</span>
          </span>
          <small>
            {[nomeDe(PD.CATEGORIAS_TODAS, b.categoria), txt(b["marca"]), txt(b["modelo"])].filter(Boolean).join(" · ")}
          </small>
        </div>
        <div className="botoes">
          <a className="botao botao-cheio" href={enderecoDoForm(l.api.id)} onClick={(e) => abrirForm(e, l.api.id)}>
            Editar
          </a>
          <button type="button" className="botao" onClick={() => void imprimirFicha()}>
            Imprimir
          </button>
          <button type="button" className="botao" onClick={etiqueta}>
            Etiqueta
          </button>
          {b.baixa ? null : (
            <button type="button" className="botao" onClick={baixar}>
              Baixar
            </button>
          )}
        </div>
      </div>
      {secoes.map(([t, linhas]) => (
        <Secao key={t} titulo={t}>
          <dl className="ficha-bem-linhas">
            {linhas.map(([k, x]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
        </Secao>
      ))}
      {n.pecas.length ? (
        <Secao
          titulo="Peças e componentes"
          sub={`${totais.tipos} tipo(s) de componente · ${totais.unidades} unidade(s) · ${totais.ativos} ativo(s)${totais.substituidos ? ` · ${totais.substituidos} substituído(s)` : ""}`}
        >
          <ul className="lista" aria-label="Peças e componentes">
            {n.pecas.map((p, i) => (
              <li key={txt(p["id"]) || i} className="item">
                <div className="item-principal">
                  <strong>{txt(p.nome) + (p.codigo ? ` (${p.codigo})` : "")}</strong>
                  <small>
                    {[
                      p.tipo,
                      txt(p["marca"]),
                      txt(p["modelo"]),
                      p.serie,
                      p.quantidade + (p.unidade ? " " + p.unidade : ""),
                      p.valor != null ? PF.dinheiro(p.valor) + " cada = " + PF.dinheiro(PD.totalPeca(p)) : "",
                      nomeDe(PD.SITUACOES_PECA, p.situacao),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}
      {arquivos.length ? (
        <Secao titulo="Imagens e documentos" sub="Ficam só no aparelho onde foram anexados.">
          <ul className="lista" aria-label="Imagens e documentos">
            {arquivos.map((x) => (
              <li key={x.id} className="item">
                <div className="item-principal">
                  <strong>{x.name}</strong>
                  <small>{[x.rot, PF.dataBR(x.data), x.descricao].filter(Boolean).join(" · ")}</small>
                </div>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Visualizar ${x.name}`}
                    onClick={() =>
                      void enderecoDoArquivo(x.id).then((u) =>
                        u ? void window.open(u, "_blank", "noopener") : avisar("O arquivo não está neste aparelho."),
                      )
                    }
                  >
                    Ver
                  </button>
                  <button
                    type="button"
                    className="botao"
                    aria-label={`Baixar ${x.name}`}
                    onClick={() =>
                      void baixarArquivo(x.id, x.name).then((ok) =>
                        ok ? undefined : avisar("O arquivo não está neste aparelho."),
                      )
                    }
                  >
                    Baixar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}
      {listas
        .filter(([t]) => ["Movimentações", "Histórico de manutenção", "Histórico de alterações"].includes(t))
        .map(([t, linhas]) => (
          <Secao key={t} titulo={t}>
            <dl className="ficha-bem-linhas">
              {linhas.map(([k, x], i) => (
                <div key={i}>
                  <dt>{k}</dt>
                  <dd>{x || "—"}</dd>
                </div>
              ))}
            </dl>
          </Secao>
        ))}
    </>
  );
}

/** Etiqueta patrimonial: o QR guarda só o identificador interno do bem (nada de valor, dado pessoal ou link público). */
function Etiqueta({ b }: { b: Bem }) {
  const l = obj(b.localizacao);
  const emp = [txt(l["empresa"]), txt(l["unidade"])].filter(Boolean).join(" · ");
  const qr = (() => {
    try {
      return Qr.svg(txt(b.id));
    } catch {
      return "";
    }
  })();
  const numero = txt(b.numeroPatrimonio) || "Sem número";
  function imprimirEtiqueta() {
    imprimir("Etiqueta " + (txt(b.numeroPatrimonio) || txt(b.nome)), (doc, criar) => {
      doc.body.style.margin = "8mm";
      const caixa = criar(
        "div",
        null,
        "display:flex;align-items:center;gap:10px;border:1px solid #000;padding:8px;width:80mm",
      );
      const q = criar("div", null, "width:28mm;height:28mm;flex:none");
      q.innerHTML = qr;
      const sv = q.querySelector("svg");
      if (sv) {
        sv.setAttribute("width", "100%");
        sv.setAttribute("height", "100%");
      }
      const t = criar("div", null, "min-width:0");
      t.append(
        criar("div", numero, "font:bold 16px Arial"),
        criar("div", txt(b.nome), "font-size:12px"),
        criar("div", emp, "font-size:10px;color:#444"),
      );
      caixa.append(q, t);
      doc.body.append(caixa);
    });
  }
  return (
    <Secao titulo="Etiqueta patrimonial">
      <div className="etiqueta-bem">
        {/* O SVG é montado aqui mesmo (shared/src/qr.ts) a partir do id do bem: não vem de fora. */}
        {qr ? (
          <div className="etiqueta-bem-qr" dangerouslySetInnerHTML={{ __html: qr }} />
        ) : (
          <small>QR Code indisponível.</small>
        )}
        <div className="produto-principal">
          <strong>{numero}</strong>
          <span>{txt(b.nome)}</span>
          <small>{emp || "—"}</small>
        </div>
      </div>
      <p className="texto-suave">
        O QR Code guarda só o identificador interno do cadastro: não contém valor nem dado pessoal e não abre link
        público.
      </p>
      <div className="botoes">
        <button type="button" className="botao botao-cheio" onClick={imprimirEtiqueta}>
          Imprimir etiqueta
        </button>
      </div>
    </Secao>
  );
}

/**
 * Link de cadastro (SIMULAÇÃO de teste, como no site: dist/compras/convite-link.js): ainda não existe servidor que receba cadastros de quem
 * abre o link (P-30). O endereço abre o formulário novo (/novo/patrimonios/link), NESTE navegador, e o cadastro fica "Recebido", inativo, à
 * espera de conferência.
 */
function Convite() {
  const [copiado, setCopiado] = useState(false);
  const link = `${window.location.origin}/novo/patrimonios/link`;
  return (
    <Secao
      titulo="Link de cadastro"
      sub="Cadastro de patrimônio: formulário em blocos (dados do patrimônio, dados técnicos, características, aquisição, depreciação, localização e manutenção periódica)."
    >
      <p className="aviso aviso-alerta">
        Link de teste (simulação): só funciona neste navegador, porque ainda não há servidor que receba o cadastro de
        fora. O cadastro enviado por ele fica salvo como &quot;Recebido&quot;, inativo, aguardando conferência.
      </p>
      <Campo rotulo="Link">{(p) => <input {...p} readOnly value={link} onFocus={(e) => e.target.select()} />}</Campo>
      <div className="botoes">
        <button
          type="button"
          className="botao"
          onClick={() =>
            void navigator.clipboard?.writeText(link).then(
              () => setCopiado(true),
              () => setCopiado(false),
            )
          }
        >
          {copiado ? "Copiado" : "Copiar link"}
        </button>
        <a className="botao" href="/novo/patrimonios/previa" onClick={(e) => abrirForm(e, "previa")}>
          Visualizar formulário
        </a>
      </div>
    </Secao>
  );
}
