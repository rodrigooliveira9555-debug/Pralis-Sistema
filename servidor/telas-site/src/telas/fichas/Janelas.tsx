import { useLayoutEffect, useRef, useState } from "react";
import { abrirJanela, Chave, Linha, LinhaDe, Quadro, Secao, valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { site } from "../../site/globais.ts";
import type { Controle } from "./controle.ts";
import * as R from "./regras.ts";
import type { Cargo, Exigencia, Grupo, Vinculo } from "./tipos.ts";

// Janelas da Ficha de Cargos: nova área, vincular / editar o cargo, exigência, itens de um grupo, a ficha do cargo e a cópia da ficha.
// Os campos guardam o que a pessoa escreve (o valor é lido no Salvar); só os nós que ficam mudam depois de abrir.

function abrir(ctl: Controle, o: Parameters<typeof abrirJanela>[0]) {
  if (!abrirJanela(o)) ctl.mudar({ aviso: "A tela não carregou por completo. Recarregue a página." });
}

export function novaArea(ctl: Controle) {
  let campo: HTMLInputElement | null = null;
  abrir(ctl, {
    titulo: "Nova área",
    corpo: (
      <Secao titulo="Dados da área">
        <Quadro>
          <LinhaDe rotulo="Nome da área *">
            <input required maxLength={100} ref={(n) => void (campo = n)} />
          </LinhaDe>
        </Quadro>
      </Secao>
    ),
    salvar: () => {
      const nome = campo!.value.trim();
      const erro = R.erroDaArea(nome, ctl.areas());
      if (erro) return erro;
      const nova = { id: "profile:" + ctl.novoId(), name: nome };
      if (!ctl.gravar(() => ctl.dados().areas.push(nova))) return "Não foi possível salvar a área.";
      ctl.mudar({ areaId: nova.id });
      return null;
    },
    depois: ctl.mostrarQuadro,
  });
}

/** Cargo da janela de vincular: a busca filtra as opções; o CBO acompanha o cargo escolhido. */
function EscolhaDoCargo({ cargos, inicial, campos }: { cargos: Cargo[]; inicial: string; campos: { cargo: string } }) {
  const [busca, mudarBusca] = useState("");
  const [escolhido, escolher] = useState(inicial);
  const cbo = useRef<HTMLInputElement>(null);
  campos.cargo = escolhido;
  useLayoutEffect(() => {
    if (cbo.current) cbo.current.value = cargos.find((e) => e.sourceId === escolhido)?.j.cbo || "";
  }, [cargos, escolhido]);
  return (
    <Secao titulo="Cargo">
      <Quadro>
        <LinhaDe rotulo="Buscar cargo por nome reduzido ou CBO">
          <input type="search" onInput={(e) => mudarBusca(e.currentTarget.value)} />
        </LinhaDe>
        <LinhaDe rotulo="Cargo *">
          <select required value={escolhido} onChange={(e) => escolher(e.currentTarget.value)}>
            <option value="">Selecione o cargo</option>
            {cargos
              .filter(
                (e) =>
                  e.sourceId === escolhido || R.dobrar([e.name, e.j.nome, e.j.cbo].join(" ")).includes(R.dobrar(busca)),
              )
              .map((e) => (
                <option key={e.sourceId} value={e.sourceId}>
                  {e.name + " · " + e.j.nome + (e.j.cbo ? " · CBO " + e.j.cbo : "")}
                </option>
              ))}
          </select>
        </LinhaDe>
        <LinhaDe rotulo="CBO do cadastro">
          <input readOnly placeholder="Não informado no cadastro" ref={cbo} />
        </LinhaDe>
      </Quadro>
    </Secao>
  );
}
function Contador({ inicial, aoLigar }: { inicial: number; aoLigar: (f: (n: number) => void) => void }) {
  const [n, mudar] = useState(inicial);
  aoLigar(mudar);
  return <small className="profiles-note">{n + "/" + R.LIMITE_DA_FUNCAO + " caracteres"}</small>;
}

/** Vincular cargo à área (novo) ou editar a identificação e a função (existente). */
export function vincularCargo(ctl: Controle, existente?: Vinculo) {
  const cargos = ctl.catalogo();
  const campos = { cargo: existente?.sourceId || "" };
  let funcao: HTMLTextAreaElement | null = null;
  let autonomia: HTMLTextAreaElement | null = null;
  let contar: (n: number) => void = () => {};
  const missao = existente?.mission || "";
  abrir(ctl, {
    titulo: existente ? "Editar ficha do cargo" : "Vincular cargo à área",
    corpo: (
      <>
        <EscolhaDoCargo cargos={cargos} inicial={campos.cargo} campos={campos} />
        <Secao titulo="Função do cargo">
          <Quadro>
            <LinhaDe rotulo="Principal função do cargo">
              <textarea
                rows={2}
                maxLength={R.LIMITE_DA_FUNCAO}
                ref={(n) => {
                  funcao = n;
                  valorInicial(missao)(n);
                }}
                onInput={(e) => contar(e.currentTarget.value.length)}
              />
            </LinhaDe>
          </Quadro>
        </Secao>
        <Contador inicial={missao.length} aoLigar={(f) => (contar = f)} />
        <p className="profiles-note">Limite inicial de 240 caracteres; pode ser revisto.</p>
        <Secao titulo="Autonomia">
          <Quadro>
            <LinhaDe rotulo="Autonomia — decisões e autorizações">
              <textarea
                rows={3}
                ref={(n) => {
                  autonomia = n;
                  valorInicial(existente?.autonomy || "")(n);
                }}
              />
            </LinhaDe>
          </Quadro>
        </Secao>
      </>
    ),
    salvar: () => {
      const e = cargos.find((x) => x.sourceId === campos.cargo);
      if (!e) return "Selecione um cargo existente.";
      const areaId = ctl.loja.ler().areaId;
      const d = ctl.dados();
      if (d.roles.some((r) => r.areaId === areaId && r.sourceId === e.sourceId && r.id !== existente?.id))
        return "Este cargo já está vinculado à área.";
      const dados = {
        sourceId: e.sourceId,
        jobName: e.name,
        cbo: e.j.cbo || "",
        mission: funcao!.value.trim(),
        autonomy: autonomia!.value.trim(),
      };
      const areaName = ctl.nomeDaAreaEscolhida();
      const ok = ctl.gravar(() => {
        const r = existente && ctl.dados().roles.find((x) => x.id === existente.id);
        if (r) Object.assign(r, dados);
        else ctl.dados().roles.push({ id: ctl.novoId(), areaId, areaName, required: [], ...dados });
      });
      return ok ? null : "Não foi possível salvar a ficha.";
    },
    depois: existente ? () => ctl.mostrarPerfil(existente.id) : ctl.mostrarQuadro,
  });
}

/** Adicionar exigência à área escolhida, ou editar uma. */
export function exigencia(ctl: Controle, existente?: Exigencia, grupoInicial?: Grupo) {
  let grupo: HTMLSelectElement | null = null;
  let texto: HTMLTextAreaElement | null = null;
  abrir(ctl, {
    titulo: existente ? "Editar exigência" : "Adicionar exigência",
    corpo: (
      <Secao titulo="Exigência">
        <Quadro>
          <LinhaDe rotulo="Grupo">
            <select
              ref={(n) => {
                grupo = n;
                valorInicial(existente?.group || grupoInicial || "technical")(n);
              }}
            >
              {R.GRUPOS.map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </LinhaDe>
          <LinhaDe rotulo="Exigência ou entrega *">
            <textarea
              rows={3}
              required
              ref={(n) => {
                texto = n;
                valorInicial(existente?.text || "")(n);
              }}
            />
          </LinhaDe>
        </Quadro>
      </Secao>
    ),
    salvar: () => {
      const t = texto!.value.trim();
      const g = grupo!.value as Grupo;
      if (!t) return "Descreva a exigência ou entrega.";
      const areaId = ctl.loja.ler().areaId;
      const d = ctl.dados();
      if (
        d.requirements.some(
          (r) => r.areaId === areaId && r.group === g && R.dobrar(r.text) === R.dobrar(t) && r.id !== existente?.id,
        )
      )
        return "Este item já existe neste grupo da área.";
      const ok = ctl.gravar(() => {
        const q = existente && ctl.dados().requirements.find((x) => x.id === existente.id);
        if (q) Object.assign(q, { text: t, group: g });
        else ctl.dados().requirements.push({ id: ctl.novoId(), areaId, group: g, text: t });
      });
      return ok ? null : "Não foi possível salvar a exigência.";
    },
    depois: ctl.mostrarQuadro,
  });
}

/** Itens de um grupo para o cargo (Sim/Não) e uma exigência ou entrega nova, opcional. */
export function selecionar(ctl: Controle, r: Vinculo, g: Grupo) {
  const marcados = new Set(r.required);
  const itens = ctl.exigenciasDoGrupo(r.areaId, g);
  let nova: HTMLTextAreaElement | null = null;
  abrir(ctl, {
    titulo: R.nomeDoGrupo(g),
    corpo: (
      <>
        {!itens.length ? <p className="profiles-note">Nenhum item cadastrado neste grupo.</p> : null}
        {itens.length ? (
          <Secao titulo="Itens exigidos">
            <Quadro>
              {itens.map((q) => (
                <Linha key={q.id} rotulo={q.text}>
                  <Chave
                    titulo={q.text}
                    ligada={marcados.has(q.id)}
                    textos={["Sim", "Não"]}
                    aoMudar={(on) => (on ? marcados.add(q.id) : marcados.delete(q.id))}
                  />
                </Linha>
              ))}
            </Quadro>
          </Secao>
        ) : null}
        <Secao titulo="Nova exigência">
          <Quadro>
            <LinhaDe rotulo="Nova exigência ou entrega (opcional)">
              <textarea rows={2} ref={(n) => void (nova = n)} />
            </LinhaDe>
          </Quadro>
        </Secao>
      </>
    ),
    salvar: () => {
      const t = nova!.value.trim();
      const ok = ctl.gravar(() => {
        const v = ctl.dados().roles.find((x) => x.id === r.id)!;
        v.required = [...marcados];
        if (t) {
          const d = ctl.dados();
          let q = d.requirements.find(
            (x) => x.areaId === v.areaId && x.group === g && R.dobrar(x.text) === R.dobrar(t),
          );
          if (!q) {
            q = { id: ctl.novoId(), areaId: v.areaId, group: g, text: t };
            d.requirements.push(q);
          }
          v.required = [...new Set([...v.required, q.id])];
        }
      });
      return ok ? null : "Não foi possível salvar os itens.";
    },
    depois: () => ctl.mostrarPerfil(r.id),
  });
}

/** O campo "Áreas e setores do cargo" do site, posto depois da seção do salário. */
function Locais({ box, depoisDe }: { box: HTMLElement; depoisDe: { current: HTMLElement | null } }) {
  useNosDoSite(
    () => [box],
    (nos) => depoisDe.current?.after(...nos),
  );
  return null;
}

/** Preencher ou editar a ficha do cargo. */
export function ficha(ctl: Controle, r: Vinculo) {
  const sid = r.sourceId;
  const atual = ctl.ficha(sid) || {};
  const nome = ctl.nomeDoCargo(r);
  const w = site();
  const locais = w.CicluzUniformUI!.unitPicker(atual.unitIds, "Áreas e setores do cargo");
  const J = w.CicluzJornada;
  const modelos = (J?.get().jornadas || [])
    .filter((s) => s.active || atual.jornadaIds?.includes(s.id))
    .map((s) => ({ id: s.id, label: s.name + " · " + J!.jornadaText(s) }));
  const jornadas = new Set(atual.jornadaIds || []);
  const outros = ctl.catalogo().filter((x) => x.sourceId !== sid);
  const campos: Record<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null> = {};
  const guardar =
    (k: string, valor: string, semFormatar = true) =>
    (n: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null) => {
      campos[k] = n;
      valorInicial(valor, semFormatar)(n);
    };
  const salario = { current: null as HTMLElement | null };
  const contratacoes = [
    ...R.TIPOS_DE_CONTRATACAO,
    ...(atual.contractType && !R.TIPOS_DE_CONTRATACAO.includes(atual.contractType) ? [atual.contractType] : []),
  ];
  // As seções da janela: Identificação (os textos e o líder), Contratação (tipo e documentos), as listas (em três seções) e o salário.
  const listas = R.CAMPOS_DE_LISTA.reduce<[string, [string, string][]][]>((s, c) => {
    if (R.SECAO_DA_LISTA[c[0]]) s.push([R.SECAO_DA_LISTA[c[0]]!, []]);
    s[s.length - 1]![1].push(c);
    return s;
  }, []);
  abrir(ctl, {
    titulo: "Ficha do cargo — " + nome,
    corpo: (
      <>
        <Secao titulo="Identificação do cargo">
          <Quadro>
            {R.CAMPOS_DE_TEXTO.map(([k, n]) =>
              k === "leaderDirect" ? (
                <LinhaDe key={k} rotulo={n}>
                  <select ref={guardar(k, atual.leaderDirectJobId || "", false)}>
                    <option value="">
                      {atual.leaderDirect && !atual.leaderDirectJobId
                        ? "Escolha o cargo (texto antigo: " + atual.leaderDirect + ")"
                        : "Não definido"}
                    </option>
                    {outros.map((e, i) => (
                      <option key={i} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </LinhaDe>
              ) : (
                <LinhaDe key={k} rotulo={n}>
                  {k === "values" || k === "autonomyLevel" ? (
                    <textarea rows={2} ref={guardar(k, R.textoDa(atual, k))} />
                  ) : (
                    <input ref={guardar(k, R.textoDa(atual, k))} />
                  )}
                </LinhaDe>
              ),
            )}
          </Quadro>
        </Secao>
        <Secao titulo="Contratação">
          <Quadro>
            <LinhaDe rotulo="Tipo de contratação">
              <select ref={guardar("contractType", atual.contractType || "", false)}>
                <option value="">Não definido</option>
                {contratacoes.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </LinhaDe>
            {R.DOCUMENTOS.map(([k, n]) => (
              <LinhaDe key={k} rotulo={n}>
                <select ref={guardar(k, R.textoDa(atual, k), false)}>
                  {["", "Exigido", "Não exigido"].map((o) => (
                    <option key={o} value={o}>
                      {o || "Não definido"}
                    </option>
                  ))}
                </select>
              </LinhaDe>
            ))}
          </Quadro>
        </Secao>
        {listas.map(([titulo, itens]) => (
          <Secao key={titulo} titulo={titulo}>
            <Quadro>
              {itens.map(([k, n]) => (
                <LinhaDe key={k} rotulo={n + " (uma por linha)"}>
                  <textarea rows={2} ref={guardar(k, R.listaDa(atual, k).join("\n"))} />
                </LinhaDe>
              ))}
            </Quadro>
          </Secao>
        ))}
        <section className="transferencia-secao" ref={(n) => void (salario.current = n)}>
          <h4 className="transferencia-secao-titulo">Salário de referência</h4>
          <Quadro>
            <LinhaDe rotulo="Salário de referência (somente quando autorizado)">
              <input
                placeholder="Deixe em branco se não autorizado"
                ref={guardar("salaryRef", atual.salaryRef || "")}
              />
            </LinhaDe>
          </Quadro>
        </section>
        <Locais box={locais.box} depoisDe={salario} />
        <Secao titulo="Horários / Escalas compatíveis (cadastros de DES - Horário / Escala)">
          {modelos.length ? (
            <Quadro>
              {modelos.map((m) => (
                <Linha key={m.id} rotulo={m.label}>
                  <Chave
                    titulo={m.label}
                    ligada={jornadas.has(m.id)}
                    textos={["Sim", "Não"]}
                    aoMudar={(on) => (on ? jornadas.add(m.id) : jornadas.delete(m.id))}
                  />
                </Linha>
              ))}
            </Quadro>
          ) : (
            <p className="profiles-note">Nenhum modelo cadastrado.</p>
          )}
        </Secao>
        <p className="profiles-note">
          Os itens de Hard Skills, Soft Skills, formação, experiência e certificações são marcados no quadro do cargo
          (mesma fonte da Matriz de Exigências). Valores e salário só quando autorizados pela empresa.
        </p>
      </>
    ),
    salvar: () => {
      const v = (k: string) => campos[k]?.value || "";
      const liderId = v("leaderDirect");
      const lider = liderId ? ctl.catalogo().find((x) => x.id === liderId) || null : null;
      const agora = new Date().toISOString();
      const next = R.fichaNova(
        atual,
        {
          textos: Object.fromEntries(R.CAMPOS_DE_TEXTO.map(([k]) => [k, v(k)])),
          lider,
          contratacao: v("contractType"),
          documentos: Object.fromEntries(R.DOCUMENTOS.map(([k]) => [k, v(k)])),
          listas: Object.fromEntries(R.CAMPOS_DE_LISTA.map(([k]) => [k, v(k)])),
          salario: v("salaryRef"),
          unidades: [...locais.chosen],
          jornadas: [...jornadas],
          nome,
        },
        agora,
      );
      const ok = ctl.gravar(() => {
        const d = ctl.dados();
        const antes = d.cards[sid];
        // O histórico guarda a versão anterior sem o próprio histórico (JSON não grava o undefined do antigo).
        const anterior = antes ? { ...antes } : null;
        if (anterior) delete anterior.history;
        next.history = [...(antes?.history || []), ...(anterior ? [{ at: agora, before: anterior }] : [])];
        d.cards[sid] = next;
      });
      return ok ? null : "Não foi possível salvar neste navegador.";
    },
    depois: () => ctl.mostrarPerfil(r.id),
  });
}

/** Duplicar a ficha como modelo de outro cargo (que ainda não tem ficha). */
export function duplicar(ctl: Controle, r: Vinculo) {
  const origem = ctl.ficha(r.sourceId);
  if (!origem) return;
  const cargos = ctl.catalogo().filter((e) => e.sourceId !== r.sourceId && !ctl.ficha(e.sourceId));
  let escolha: HTMLSelectElement | null = null;
  abrir(ctl, {
    titulo: "Duplicar ficha como modelo",
    corpo: (
      <Secao titulo="Cópia da ficha">
        <Quadro>
          <LinhaDe rotulo="Cargo que recebe a cópia *">
            <select ref={(n) => void (escolha = n)}>
              <option value="">Selecione o cargo</option>
              {cargos.map((e) => (
                <option key={e.sourceId} value={e.sourceId}>
                  {e.name + (e.j.cbo ? " · CBO " + e.j.cbo : "")}
                </option>
              ))}
            </select>
          </LinhaDe>
        </Quadro>
      </Secao>
    ),
    salvar: () => {
      const e = ctl.catalogo().find((x) => x.sourceId === escolha!.value);
      if (!e) return "Selecione um cargo sem ficha.";
      const ok = ctl.gravar(() => {
        ctl.dados().cards[e.sourceId] = {
          ...structuredClone(origem),
          jobName: e.name,
          salaryRef: "",
          // A anotação antiga de riscos (DP bloco 13, D2) não passa para o outro cargo: os riscos dele vêm do PGR.
          [R.CAMPO_ANTIGO_RISCOS]: [],
          history: [],
          copiedFrom: r.sourceId,
          updatedAt: new Date().toISOString(),
        };
      });
      return ok ? null : "Não foi possível salvar neste navegador.";
    },
    depois: () => ctl.mostrarPerfil(r.id),
  });
}
