import {
  MODELOS_LOCAL,
  TRATAMENTOS_VINCULO,
  VINCULOS_EMPRESA,
  chaveDoCargo,
  localProducaoSchema,
  unidadesAtendidas,
  type LocaisProducaoResposta,
  type LocalProducao,
  type LocalProducaoEntrada,
  type TratamentoVinculo,
  type VinculoEmpresa,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { EscolhaNaArvore, nosDaArvoreDeLocais, type NoArvore } from "../componentes/Arvore";
import { Campo, EscolhaUnica, Interruptor } from "../componentes/Campos";
import { unidadesDoCompras, type Unidade } from "../componentes/unidades";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Locais de Produção (migração para React, entrega 2, 08/12/2026; tabelas da 0054). Três partes, como na tela de antes:
// as cozinhas (onde ficam, a unidade dona e quem atendem), a regra por vínculo (transferência ou compra e venda; só configuração,
// nada é emitido aqui) e a equipe da produção (quantas pessoas de cada cargo; o cronograma do Mapa espera a pessoa ficar livre).
type Dados = LocaisProducaoResposta & { nos: NoArvore[]; unidades: Unidade[]; cargos: string[] };
type Carga = { situacao: "carregando" } | { situacao: "erro"; mensagem: string } | { situacao: "pronta"; d: Dados };
type Modo =
  | null
  | { tipo: "local"; id: string | null; versao: number; e: LocalProducaoEntrada }
  | { tipo: "regras"; valores: Record<VinculoEmpresa, TratamentoVinculo | ""> }
  | { tipo: "equipe"; valores: Record<string, string> };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const nomeDe = (lista: readonly (readonly [string, string])[], k: string) => lista.find(([v]) => v === k)?.[1] ?? "";

async function carregar(): Promise<Dados> {
  const chaves = ["cicluz-location-tree-v1", "cicluz-compras-v1"].join(",");
  const [locais, { documentos }, cargos] = await Promise.all([
    chamarApi<LocaisProducaoResposta>("/producao/locais"),
    chamarApi<{ documentos: { chave: string; valor: string }[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
    // Os nomes do cadastro de Cargos (sem eles, a equipe mostra só os cargos que já tem).
    chamarApi<{ cargos: { nome?: string | null }[] }>("/cargos").catch(() => ({ cargos: [] })),
  ]);
  const ler = (k: string): unknown => {
    const d = documentos.find((x) => x.chave === k);
    try {
      return d ? (JSON.parse(d.valor) as unknown) : null;
    } catch {
      return null;
    }
  };
  return {
    ...locais,
    nos: nosDaArvoreDeLocais(ler("cicluz-location-tree-v1")),
    unidades: unidadesDoCompras(ler("cicluz-compras-v1")),
    cargos: [...new Set(cargos.cargos.map((c) => chaveDoCargo(c.nome ?? "")).filter(Boolean))],
  };
}

export function LocaisProducao() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);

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

  async function executar(acao: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      // O aviso de sucesso só aparece com a lista já atualizada (antes, "excluído" aparecia com a cozinha ainda na lista).
      await recarregar();
      setModo(null);
      setConfirmando(null);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      // Outra pessoa salvou antes: mostra o que vale agora (a mensagem pede para conferir e salvar de novo).
      if (e instanceof ErroApi && e.status === 409) {
        setModo(null);
        await recarregar();
      }
    } finally {
      setOcupado(false);
    }
  }

  function salvar() {
    if (!modo) return;
    if (modo.tipo === "local") {
      const v = localProducaoSchema.safeParse(modo.e);
      if (!v.success) {
        setAviso({ tipo: "erro", texto: v.error.issues[0]?.message ?? "Confira os campos." });
        return;
      }
      void executar(
        () =>
          modo.id
            ? chamarApi(`/producao/locais/${encodeURIComponent(modo.id)}`, {
                metodo: "PUT",
                corpo: { ...v.data, versao: modo.versao },
              })
            : chamarApi("/producao/locais", { metodo: "POST", corpo: v.data }),
        `${v.data.nome} salvo.`,
      );
    } else if (modo.tipo === "regras") {
      void executar(
        () => chamarApi("/producao/regras-vinculo", { metodo: "PUT", corpo: { regras: modo.valores } }),
        "Regras salvas.",
      );
    } else {
      const equipe: Record<string, number> = {};
      for (const [k, t] of Object.entries(modo.valores)) {
        if (t.trim() === "") continue;
        const n = Number(t);
        if (!(Number.isInteger(n) && n >= 0 && n <= 200)) {
          setAviso({ tipo: "erro", texto: `A quantidade de pessoas de ${k} deve ser um número inteiro (0 a 200).` });
          return;
        }
        equipe[k] = n;
      }
      void executar(() => chamarApi("/producao/equipe", { metodo: "PUT", corpo: { equipe } }), "Equipe salva.");
    }
  }

  function excluir(l: LocalProducao) {
    if (confirmando !== l.id) {
      setConfirmando(l.id);
      setAviso({ tipo: "erro", texto: `"${l.nome}" será excluído. Toque em Excluir de novo para confirmar.` });
      return;
    }
    void executar(
      () => chamarApi(`/producao/locais/${encodeURIComponent(l.id)}`, { metodo: "DELETE" }),
      "Local de produção excluído.",
    );
  }

  const d = carga.situacao === "pronta" ? carga.d : null;
  const nomeUnidade = useMemo(() => {
    const m = new Map((d?.unidades ?? []).map((u) => [u.id, u.nome]));
    return (id: string | null) => (id ? (m.get(id) ?? "Empresa não encontrada") : "");
  }, [d]);
  const nomeLugar = (id: string) =>
    !id
      ? "sem lugar: edite para escolher onde fica"
      : (d?.nos.find((n) => n.id === id)?.caminho.join(" › ") ?? "Lugar fora da árvore");

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Locais de Produção"
      subtitulo="Cozinhas, unidades que atendem e regra por vínculo"
      acoes={
        modo ? (
          <>
            <button type="button" className="botao" onClick={() => setModo(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : d?.podeEditar ? (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              setAviso(null);
              setModo({
                tipo: "local",
                id: null,
                versao: 0,
                e: {
                  nome: "",
                  localId: "",
                  unidadeId: d.unidades[0]?.id ?? null,
                  modelo: "individual",
                  atende: [],
                  ativo: true,
                },
              });
            }}
          >
            Novo local
          </button>
        ) : null
      }
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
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
      ) : modo?.tipo === "local" ? (
        <FormLocal modo={modo} d={carga.d} mudar={(e) => setModo({ ...modo, e: { ...modo.e, ...e } })} />
      ) : modo?.tipo === "regras" ? (
        <Secao titulo="Regra por vínculo" sub="Como a produção passa de uma unidade para outra, pelo tipo de vínculo.">
          {VINCULOS_EMPRESA.map(([v, nome]) => (
            <Campo key={v} rotulo={nome}>
              {(p) => (
                <Select
                  id={p.id}
                  valor={modo.valores[v]}
                  vazio="A definir"
                  opcoes={TRATAMENTOS_VINCULO}
                  aoMudar={(t) => setModo({ ...modo, valores: { ...modo.valores, [v]: t as TratamentoVinculo | "" } })}
                />
              )}
            </Campo>
          ))}
          <p className="texto-suave">
            Exemplo da especificação: filial = transferência interna; franquia e loja parceira = compra e venda com nota
            fiscal. &quot;A definir&quot; fica até alguém decidir.
          </p>
        </Secao>
      ) : modo?.tipo === "equipe" ? (
        <Secao
          titulo="Equipe da produção"
          sub="Quantas pessoas de cada cargo. Vazio ou 0: o cargo não limita o cronograma."
        >
          {Object.keys(modo.valores).length ? null : (
            <p className="texto-suave">Nenhum cargo cadastrado (Configurações › Cargos).</p>
          )}
          {Object.entries(modo.valores).map(([k, t]) => (
            <Campo key={k} rotulo={k}>
              {(p) => (
                <input
                  {...p}
                  inputMode="numeric"
                  placeholder="0"
                  value={t}
                  onChange={(e) =>
                    setModo({
                      ...modo,
                      valores: { ...modo.valores, [k]: e.target.value.replace(/\D/g, "").slice(0, 3) },
                    })
                  }
                />
              )}
            </Campo>
          ))}
        </Secao>
      ) : (
        <>
          <Secao
            titulo="Locais de produção"
            sub={
              "A cozinha fica num lugar da árvore de locais e pertence a uma unidade (Configurações › Empresa). Unificada atende várias unidades; individual, só a própria." +
              (carga.d.unidades.length
                ? ""
                : " Nenhuma empresa cadastrada ainda: cadastre em Configurações › Empresa para escolher a unidade.")
            }
          >
            {!carga.d.locais.length ? (
              <p className="texto-suave">Nenhum local de produção cadastrado. Use &quot;Novo local&quot;.</p>
            ) : (
              <ul className="lista" aria-label="Locais de produção">
                {[...carga.d.locais]
                  .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"))
                  .map((l) => {
                    const atende = unidadesAtendidas(l).map(nomeUnidade).filter(Boolean);
                    const completar = carga.d.unidades.length > 0 && !l.unidadeId;
                    return (
                      <li key={l.id} className={l.ativo ? "item" : "item item-inativo"}>
                        <div className="item-principal">
                          <strong>{l.nome}</strong>
                          <small>
                            {[
                              nomeLugar(l.localId),
                              nomeUnidade(l.unidadeId),
                              nomeDe(MODELOS_LOCAL, l.modelo).replace(/ \(.*/, ""),
                              atende.length ? "atende " + atende.join(", ") : "",
                              l.usos ? (l.usos === 1 ? "1 produto" : `${l.usos} produtos`) : "",
                              l.ativo ? (completar ? "sem unidade: edite para escolher" : "") : "inativo",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </div>
                        {carga.d.podeEditar ? (
                          <div className="item-acoes">
                            <button
                              type="button"
                              className="botao"
                              aria-label={`Editar ${l.nome}`}
                              onClick={() => {
                                setAviso(null);
                                setConfirmando(null);
                                setModo({
                                  tipo: "local",
                                  id: l.id,
                                  versao: l.versao,
                                  e: {
                                    nome: l.nome,
                                    localId: l.localId,
                                    unidadeId: l.unidadeId,
                                    modelo: l.modelo,
                                    atende: l.atende,
                                    ativo: l.ativo,
                                  },
                                });
                              }}
                            >
                              Editar
                            </button>
                            {l.usos ? null : (
                              <button
                                type="button"
                                className="botao botao-perigo"
                                aria-label={`Excluir ${l.nome}`}
                                disabled={ocupado}
                                onClick={() => excluir(l)}
                              >
                                Excluir
                              </button>
                            )}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
              </ul>
            )}
          </Secao>
          <Secao
            titulo="Regra por vínculo"
            sub="Transferência interna ou compra e venda com nota fiscal. Só configuração: nenhum documento é emitido aqui."
          >
            <ul className="lista" aria-label="Regra por vínculo">
              {VINCULOS_EMPRESA.map(([v, nome]) => (
                <li key={v} className="item">
                  <div className="item-principal">
                    <strong>{nome}</strong>
                    <small>{nomeDe(TRATAMENTOS_VINCULO, carga.d.regras[v]) || "A definir"}</small>
                  </div>
                </li>
              ))}
            </ul>
            {carga.d.podeEditar ? (
              <button
                type="button"
                className="botao"
                onClick={() => {
                  setAviso(null);
                  setModo({ tipo: "regras", valores: { ...carga.d.regras } });
                }}
              >
                Editar regras
              </button>
            ) : null}
          </Secao>
          <Secao
            titulo="Equipe da produção"
            sub="Quantas pessoas de cada cargo trabalham na produção. O cronograma do Mapa de Produção espera a pessoa (do cargo ou do cargo alternativo da ficha) ficar livre."
          >
            {Object.keys(carga.d.equipe).length ? (
              <ul className="lista" aria-label="Equipe da produção">
                {Object.entries(carga.d.equipe).map(([k, n]) => (
                  <li key={k} className="item">
                    <div className="item-principal">
                      <strong>{k}</strong>
                      <small>{n === 1 ? "1 pessoa" : `${n} pessoas`}</small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-suave">
                Equipe não cadastrada. Sem a equipe, o cronograma só espera pelas máquinas, não pelas pessoas.
              </p>
            )}
            {carga.d.podeEditar ? (
              <button
                type="button"
                className="botao"
                onClick={() => {
                  setAviso(null);
                  const nomes = [...new Set([...carga.d.cargos, ...Object.keys(carga.d.equipe)])].sort((a, b) =>
                    a.localeCompare(b, "pt-BR"),
                  );
                  setModo({
                    tipo: "equipe",
                    valores: Object.fromEntries(
                      nomes.map((k) => [k, carga.d.equipe[k] ? String(carga.d.equipe[k]) : ""]),
                    ),
                  });
                }}
              >
                Editar equipe
              </button>
            ) : null}
          </Secao>
        </>
      )}
    </Tela>
  );
}

function FormLocal({
  modo,
  d,
  mudar,
}: {
  modo: { id: string | null; e: LocalProducaoEntrada };
  d: Dados;
  mudar: (e: Partial<LocalProducaoEntrada>) => void;
}) {
  const e = modo.e;
  const titulo = modo.id ? "Editar local de produção" : "Novo local de produção";
  return (
    <Secao titulo={titulo}>
      {modo.id ? (
        <Interruptor rotulo="Este local está ativo?" ligado={e.ativo} aoMudar={(v) => mudar({ ativo: v })} />
      ) : null}
      <Campo rotulo="Nome" dica="Ex.: Cozinha Central.">
        {(p) => <input {...p} maxLength={60} value={e.nome} onChange={(x) => mudar({ nome: x.target.value })} />}
      </Campo>
      <Campo rotulo="Onde fica">
        {() => (
          <EscolhaNaArvore
            rotulo="Onde fica"
            titulo="Onde fica a cozinha"
            nos={d.nos}
            valor={e.localId}
            vazio="Escolha na árvore de locais"
            semNos="Nenhum local cadastrado na árvore de áreas e setores."
            aoEscolher={(v) => mudar({ localId: v })}
          />
        )}
      </Campo>
      {d.unidades.length ? (
        <>
          <Campo rotulo="Unidade (empresa) dona da cozinha">
            {(p) => (
              <Select
                id={p.id}
                valor={e.unidadeId ?? ""}
                vazio="Escolha a unidade"
                opcoes={d.unidades.map((u) => [u.id, u.nome] as const)}
                aoMudar={(v) => mudar({ unidadeId: v || null })}
              />
            )}
          </Campo>
          <EscolhaUnica
            rotulo="Modelo"
            valor={e.modelo}
            aoEscolher={(v) => mudar({ modelo: v })}
            opcoes={MODELOS_LOCAL.map(([valor, t]) => ({ valor, titulo: t }))}
          />
          {e.modelo === "unificada" ? (
            <div className="campo" role="group" aria-label="Unidades que esta cozinha atende">
              <span className="rotulo">Unidades que esta cozinha atende</span>
              {d.unidades.map((u) => (
                <Interruptor
                  key={u.id}
                  rotulo={u.nome}
                  ligado={e.atende.includes(u.id)}
                  aoMudar={(v) => mudar({ atende: v ? [...e.atende, u.id] : e.atende.filter((x) => x !== u.id) })}
                />
              ))}
              <p className="texto-suave">
                A regra entre a cozinha e cada unidade segue o vínculo da unidade (Regra por vínculo, nesta tela).
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <EscolhaUnica
            rotulo="Modelo"
            valor={e.modelo}
            aoEscolher={(v) => mudar({ modelo: v })}
            opcoes={MODELOS_LOCAL.map(([valor, t]) => ({ valor, titulo: t }))}
          />
          <p className="texto-suave">
            Nenhuma empresa cadastrada em Configurações › Empresa: o local fica sem unidade até a empresa ser
            cadastrada.
          </p>
        </>
      )}
    </Secao>
  );
}
