import {
  chaveDaConta,
  contaCadastroSchema,
  DOCUMENTOS_CONTA,
  formatarNomeSistema,
  siglaDaConta,
  type ContaCadastro,
  type ContasCadastroResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Interruptor } from "../../componentes/Campos";
import { Tela } from "../../moldura/Tela";
import { Barra } from "../lancamentos/Pecas";
import { CampoTexto } from "../patrimonio/campos";
import { Secao } from "../produto/Partes";
import { iconesDaConta, SeloDaConta, type Icone } from "./icones";
import "../../tema/lancamentos.css";

// CNT - Grupos de Contas (/novo/grupos-contas), em React desde 22/12/2026 (antes dentro do dist/index.html, showTiGroup e editAccount). As
// contas são as da Transferência, dos Lançamentos, das taxas e do Acesso por Tela. O servidor grava nos documentos de sempre e refaz a tabela
// `contas` (api/src/contas). Conta não se exclui: fica Inativa, para preservar o histórico. A ordem é A–Z ou a minha ordem (a preferência é
// de cada aparelho; a ordem é da empresa), sempre com as ativas primeiro.

const CAMINHO = "Transferências · Contas / Locais / Cadastros Geral / CNT - Grupos de Contas";
const CHAVE_ORDEM = "cicluz-account-sort";
const mensagemDe = (e: unknown) =>
  e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.";
type Ordem = "name" | "manual";
type Form = {
  original: string | null;
  nome: string;
  documento: string;
  ativa: boolean;
  modo: "icon" | "text";
  sigla: string;
  icone: string;
};
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; d: ContasCadastroResposta };

function ordemSalva(): Ordem {
  try {
    return localStorage.getItem(CHAVE_ORDEM) === "manual" ? "manual" : "name";
  } catch {
    return "name";
  }
}
/** As ativas primeiro; dentro de cada parte, A–Z ou a ordem gravada. */
export function ordenadas(contas: ContaCadastro[], ordem: Ordem) {
  return [...contas].sort(
    (a, b) =>
      Number(b.situacao === "ATIVA") - Number(a.situacao === "ATIVA") ||
      (ordem === "manual" ? 0 : a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base", numeric: true })),
  );
}
/** Sobe ou desce uma conta dentro da parte dela (ativas ou inativas). Devolve os nomes na ordem nova, ou null na ponta. */
export function mover(lista: ContaCadastro[], nome: string, passo: -1 | 1): string[] | null {
  const i = lista.findIndex((c) => c.nome === nome);
  const j = i + passo;
  if (i < 0 || !lista[j] || lista[j].situacao !== lista[i]!.situacao) return null;
  const nomes = lista.map((c) => c.nome);
  [nomes[i], nomes[j]] = [nomes[j]!, nomes[i]!];
  return nomes;
}

export function GruposContas() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [form, setForm] = useState<Form | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>(ordemSalva);

  const carregar = useCallback(() => {
    chamarApi<ContasCadastroResposta>("/contas/cadastro")
      .then((d) => setCarga({ situacao: "pronta", d }))
      .catch((e: unknown) => setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
  }, []);
  useEffect(carregar, [carregar]);

  const d = carga.situacao === "pronta" ? carga.d : null;
  const icones = useMemo(() => iconesDaConta(d?.biblioteca ?? []), [d]);
  const todas = useMemo(() => ordenadas(d?.contas ?? [], ordem), [d, ordem]);
  const k = chaveDaConta(busca.trim());
  const lista = todas.filter((c) => !k || chaveDaConta(c.nome).includes(k));

  async function gravar(caminho: string, corpo: unknown, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      setCarga({ situacao: "pronta", d: await chamarApi<ContasCadastroResposta>(caminho, { metodo: "PUT", corpo }) });
      setForm(null);
      if (ok) setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      // Outro aparelho gravou no meio: a lista volta com o que vale agora (o formulário aberto continua como está).
      if (e instanceof ErroApi && e.status === 409) carregar();
    } finally {
      setOcupado(false);
    }
  }
  function abrir(c: ContaCadastro | null) {
    const texto = c?.icone.startsWith("text:") ? c.icone.slice(5) : "";
    setAviso(null);
    setForm({
      original: c?.nome ?? null,
      nome: c ? formatarNomeSistema(c.nome) : "",
      documento: c?.documento ?? "",
      ativa: c?.situacao !== "INATIVA",
      modo: texto ? "text" : "icon",
      sigla: texto,
      icone: texto ? "transfer" : (c?.icone ?? "transfer"),
    });
  }
  function salvar() {
    if (!form || !d) return;
    const v = contaCadastroSchema.safeParse({
      original: form.original,
      nome: form.nome,
      documento: form.documento || null,
      situacao: form.ativa ? "ATIVA" : "INATIVA",
      icone: form.modo === "text" ? "text:" + siglaDaConta(form.sigla) : form.icone,
    });
    if (!v.success) return setAviso({ tipo: "erro", texto: v.error.issues[0]?.message ?? "Confira os campos." });
    if (d.contas.some((c) => c.nome !== form.original && chaveDaConta(c.nome) === chaveDaConta(v.data.nome)))
      return setAviso({ tipo: "erro", texto: "Esta conta já existe." });
    void gravar("/contas/cadastro", v.data, "Conta salva.");
  }
  function trocarOrdem(nova: Ordem) {
    setOrdem(nova);
    try {
      localStorage.setItem(CHAVE_ORDEM, nova);
    } catch {
      /* só nesta visita */
    }
  }

  return (
    <Tela
      padrao={Boolean(form)}
      origem="transferencias"
      titulo={form ? "Cadastro da conta" : "CNT - Grupos de Contas"}
      subtitulo={CAMINHO}
      acoes={
        form ? (
          <>
            <button type="button" className="botao" onClick={() => setForm(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </>
        ) : d?.podeEditar ? (
          <button type="button" className="botao botao-cheio" onClick={() => abrir(null)}>
            Adicionar grupo
          </button>
        ) : null
      }
    >
      {form ? <FormConta form={form} icones={icones} mudar={(p) => setForm({ ...form, ...p })} /> : null}
      {aviso ? (
        <p className={"aviso aviso-" + aviso.tipo} role={aviso.tipo === "erro" ? "alert" : "status"}>
          {aviso.texto}
        </p>
      ) : null}
      {form ? null : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : !d ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : (
        <Secao titulo="Contas" sub="Conta não se exclui: deixe Inativa para tirar das escolhas e guardar o histórico.">
          <div className="campo">
            <input
              type="search"
              aria-label="Buscar conta"
              placeholder="Buscar conta"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          <Barra
            rotulo="Ordem"
            opcoes={[
              ["name", "A–Z"],
              ["manual", "Minha ordem"],
            ]}
            valor={ordem}
            aoMudar={(v) => v && trocarOrdem(v)}
          />
          {!lista.length ? (
            <p className="texto-suave">{busca ? "Nenhuma conta encontrada." : "Nenhuma conta cadastrada."}</p>
          ) : null}
          <ul className="lista" aria-label="Contas">
            {lista.map((c) => {
              const nome = formatarNomeSistema(c.nome);
              return (
                <li key={c.nome} className={c.situacao === "ATIVA" ? "item" : "item item-inativo"}>
                  <SeloDaConta icone={c.icone} lista={icones} />
                  <div className="item-principal">
                    <strong>{nome}</strong>
                    <small>
                      {(c.documento ?? "Referência não definida") +
                        " · " +
                        (c.situacao === "ATIVA" ? "Ativa" : "Inativa")}
                    </small>
                  </div>
                  {d.podeEditar ? (
                    <div className="item-acoes">
                      {ordem === "manual" && !k
                        ? ([-1, 1] as const).map((passo) => {
                            const nomes = mover(todas, c.nome, passo);
                            return (
                              <button
                                key={passo}
                                type="button"
                                className="lancamento-redondo"
                                aria-label={(passo < 0 ? "Subir " : "Descer ") + nome}
                                disabled={ocupado || !nomes}
                                onClick={() => nomes && void gravar("/contas/cadastro/ordem", { nomes }, "")}
                              >
                                {passo < 0 ? "↑" : "↓"}
                              </button>
                            );
                          })
                        : null}
                      <button type="button" className="botao" aria-label={"Editar " + nome} onClick={() => abrir(c)}>
                        Editar
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Secao>
      )}
    </Tela>
  );
}

function FormConta({ form, icones, mudar }: { form: Form; icones: Icone[]; mudar: (p: Partial<Form>) => void }) {
  const trocouNome =
    form.original !== null && formatarNomeSistema(form.nome.trim()) !== formatarNomeSistema(form.original);
  // Um ícone gravado fora das listas (ex.: apagado da biblioteca) continua escolhido até a pessoa trocar.
  const fora = form.modo === "icon" && !icones.some((i) => i.id === form.icone);
  return (
    <>
      <Secao titulo="Dados da conta">
        <CampoTexto
          rotulo="Nome da conta *"
          valor={form.nome}
          max={100}
          dica={
            trocouNome
              ? "Os lançamentos e transferências já gravados, e as contas liberadas no Acesso por Tela, continuam com o nome antigo."
              : undefined
          }
          aoMudar={(nome) => mudar({ nome })}
        />
        <Barra
          rotulo="Referência documental"
          opcoes={DOCUMENTOS_CONTA.map((v) => [v, v] as const)}
          valor={form.documento as (typeof DOCUMENTOS_CONTA)[number] | ""}
          aoMudar={(documento) => mudar({ documento })}
        />
        <Interruptor
          rotulo="Situação da conta"
          textos={["Ativa", "Inativa"]}
          ligado={form.ativa}
          aoMudar={(ativa) => mudar({ ativa })}
        />
      </Secao>
      <Secao titulo="Identificador">
        <Barra
          rotulo="Tipo"
          opcoes={[
            ["icon", "Ícone"],
            ["text", "Texto"],
          ]}
          valor={form.modo}
          aoMudar={(v) => v && mudar({ modo: v })}
        />
        {form.modo === "text" ? (
          <CampoTexto
            rotulo="Caracteres *"
            valor={form.sigla}
            placeholder="Até 3"
            aoMudar={(v) => mudar({ sigla: siglaDaConta(v) })}
          />
        ) : null}
        <div className="conta-previa">
          <SeloDaConta icone={form.modo === "text" ? "text:" + form.sigla : form.icone} lista={icones} />
          <strong>{form.nome || "Prévia"}</strong>
        </div>
        {form.modo === "icon" ? (
          <div className="conta-icones" role="radiogroup" aria-label="Ícone da conta">
            {fora ? (
              <span className="texto-suave">
                O ícone gravado não está mais na biblioteca; continua até você trocar.
              </span>
            ) : null}
            {icones.map((i) => (
              <button
                key={i.id}
                type="button"
                role="radio"
                aria-checked={form.icone === i.id}
                aria-label={i.label}
                title={i.label}
                className="conta-icone"
                onClick={() => mudar({ icone: i.id })}
              >
                <SeloDaConta icone={i.id} lista={icones} />
              </button>
            ))}
          </div>
        ) : null}
      </Secao>
    </>
  );
}
