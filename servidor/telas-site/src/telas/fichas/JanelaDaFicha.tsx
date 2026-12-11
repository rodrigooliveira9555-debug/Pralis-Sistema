import { Chave, Linha, LinhaDe, Quadro, Secao, valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { site } from "../../site/globais.ts";
import type { Controle } from "./controle.ts";
import { abrir } from "./Janelas.tsx";
import * as R from "./regras.ts";
import type { Vinculo } from "./tipos.ts";

// A janela "Ficha do cargo" (saiu de Janelas.tsx, que passava de 400 linhas). A ficha da vaga se edita em JanelasDaVaga.tsx.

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
