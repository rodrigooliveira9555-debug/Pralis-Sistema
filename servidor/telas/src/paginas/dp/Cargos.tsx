import {
  Cargos as C,
  podeGravarDocumento,
  podeLerDocumento,
  ReajusteSalarios as R,
  type PostosDpResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { useSessao } from "../../sessao/sessao";
import { carregarIcones, type IconeBiblioteca } from "./cargos/icones";
import { JanelaCargo } from "./cargos/JanelaCargo";
import { LinhaCargoCadastro } from "./cargos/LinhaCargoCadastro";

// DES - Cargos C/Salários (Gestão de Pessoas, bloco 03d). Fica onde a tela antiga ficava: DES › Cadastros Geral Colaboradores.
// Grava nos mesmos documentos que o site lê em jobsCurrent() (fonte única; sem migration). Decisões do Marco (03/12/2026):
// excluir vira desativar e cargo novo entra no fim da lista, para nenhum cargo mudar de posição (a posição é a chave do salário).

const BIBLIOTECA = "cicluz-icon-library-v1";
type Documento = { chave: string; valor: string; versao: number };
type Dados = {
  catalogo: C.DadosCargo[];
  locais: unknown[];
  alteracoes: C.AlteracoesReferencia;
  versoes: Record<string, number>;
  historico: R.AtualizacaoSalarial[] | null;
  postos: PostosDpResposta | null;
  biblioteca: string | null;
};
type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; dados: Dados } | { situacao: "erro"; mensagem: string };

const hojeLocal = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
const novoId = () => crypto.randomUUID();

async function carregarDados(lerSalarios: boolean): Promise<Dados> {
  const chaves = [C.CHAVE_CARGOS, C.CHAVE_CARGOS_REFERENCIA, BIBLIOTECA, ...(lerSalarios ? [R.CHAVE_SALARIOS] : [])];
  const [{ cargos }, { documentos }, postos] = await Promise.all([
    chamarApi<{ cargos: C.DadosCargo[] }>("/dp/cargos-referencia"),
    chamarApi<{ documentos: Documento[] }>(`/documentos?chaves=${chaves.join(",")}`),
    // Os lugares de cada cargo vêm dos postos do Organograma; quem não vê o quadro de lotação fica sem a coluna.
    chamarApi<PostosDpResposta>("/dp/postos").catch(() => null),
  ]);
  const doc = (chave: string) => documentos.find((d) => d.chave === chave);
  return {
    catalogo: cargos,
    locais: C.lerLocais(doc(C.CHAVE_CARGOS)?.valor),
    alteracoes: C.lerAlteracoes(doc(C.CHAVE_CARGOS_REFERENCIA)?.valor),
    versoes: Object.fromEntries(documentos.map((d) => [d.chave, d.versao])),
    historico: lerSalarios ? R.lerHistorico(doc(R.CHAVE_SALARIOS)?.valor) : null,
    postos,
    biblioteca: doc(BIBLIOTECA)?.valor ?? null,
  };
}

const mensagemDe = (e: unknown) =>
  e instanceof ErroApi && e.status === 409
    ? "Outro aparelho mudou os cargos agora. Toque em Recarregar e confira antes de gravar de novo."
    : e instanceof Error
      ? e.message
      : "Não foi possível falar com o servidor.";

export function CargosTela() {
  const perfil = useSessao();
  const podeGravar = podeGravarDocumento(perfil, C.CHAVE_CARGOS);
  const lerSalarios = podeLerDocumento(perfil, R.CHAVE_SALARIOS);
  const hoje = useMemo(hojeLocal, []);
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [icones, setIcones] = useState<IconeBiblioteca[]>([]);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [verInativos, setVerInativos] = useState(false);
  const [ordemAZ, setOrdemAZ] = useState(false);
  const [editando, setEditando] = useState<C.Cargo | "novo" | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const dados = await carregarDados(lerSalarios);
      setEstado({ situacao: "pronta", dados });
      setIcones(await carregarIcones(dados.biblioteca));
    } catch (e) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, [lerSalarios]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const dados = estado.situacao === "pronta" ? estado.dados : null;
  const cargos = useMemo(() => (dados ? C.montarCargos(dados.catalogo, dados.locais, dados.alteracoes) : []), [dados]);
  const mapaIcones = useMemo(() => new Map(icones.map((i) => [i.id, i])), [icones]);
  const lugaresPorCargo = useMemo(() => {
    const nomes = new Map((dados?.postos?.lugares ?? []).map((l) => [l.id, l.nome]));
    const mapa = new Map<string, string[]>();
    for (const p of dados?.postos?.postos ?? []) {
      const nome = nomes.get(p.localId);
      if (!nome) continue;
      const lista = mapa.get(p.cargoId) ?? [];
      if (!lista.includes(nome)) mapa.set(p.cargoId, [...lista, nome]);
    }
    return mapa;
  }, [dados]);
  const daVez = cargos.filter((c) => c.inativo === verInativos);
  const visiveis = useMemo(() => {
    const lista = C.filtrarCargos(daVez, busca, categoria);
    return ordemAZ ? [...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })) : lista;
  }, [daVez, busca, categoria, ordemAZ]);
  const salarioDe = (c: C.Cargo) =>
    dados?.historico ? R.salarioVigente(dados.historico, c.chave, c.nome, hoje) : ("sem-acesso" as const);

  async function gravar(g: C.Gravacao, aviso: string) {
    if (!dados) return false;
    const itens = [
      ...(g.mudouLocais ? [{ chave: C.CHAVE_CARGOS, valor: JSON.stringify(g.locais) }] : []),
      ...(g.mudouAlteracoes ? [{ chave: C.CHAVE_CARGOS_REFERENCIA, valor: JSON.stringify(g.alteracoes) }] : []),
    ].map((i) => ({ ...i, versaoBase: dados.versoes[i.chave] ?? 0 }));
    if (!itens.length) return true;
    setOcupado(true);
    setErro(null);
    try {
      await chamarApi("/documentos", { metodo: "PUT", corpo: { itens } });
      setFeito(aviso);
      await carregar();
      return true;
    } catch (e) {
      setErro(mensagemDe(e));
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function salvar(dadosCargo: C.DadosCargo) {
    if (!dados || !editando) return;
    const chave = editando === "novo" ? null : editando.chave;
    const g = C.gravarCargo(dados.catalogo, dados.locais, dados.alteracoes, chave, dadosCargo, novoId);
    if (await gravar(g, `Cargo ${String(dadosCargo.nome)} ${chave ? "salvo" : "criado"}.`)) setEditando(null);
  }

  async function mudarSituacao(c: C.Cargo) {
    if (!dados) return;
    const g = C.mudarSituacao(dados.locais, dados.alteracoes, c.chave, !c.inativo);
    await gravar(g, `Cargo ${c.nome} ${c.inativo ? "reativado" : "desativado"}.`);
    setConfirmando(null);
  }

  return (
    <Tela
      origem="despesas"
      titulo="DES - Cargos C/Salários"
      subtitulo="Cargos com CBO, identificador e salário de referência"
      acoes={
        podeGravar && dados ? (
          <button type="button" className="botao botao-cheio" onClick={() => (setFeito(null), setEditando("novo"))}>
            Novo cargo
          </button>
        ) : null
      }
    >
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <p>{estado.mensagem}</p>
          <button type="button" className="botao" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <div className="bloco">
          <div className="lista-topo">
            <div className="campo lista-busca">
              <input
                type="search"
                aria-label="Buscar cargo, CBO ou categoria"
                placeholder="Buscar cargo, CBO ou categoria"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <div className="campo-linha">
              <div className="campo">
                <select aria-label="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                  <option value="">Todas as categorias</option>
                  {C.categoriasDe(daVez).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <button type="button" className="botao" aria-pressed={ordemAZ} onClick={() => setOrdemAZ((o) => !o)}>
                {ordemAZ ? "Ordem do cadastro" : "Ordenar A–Z"}
              </button>
              <button
                type="button"
                className="botao"
                aria-pressed={verInativos}
                onClick={() => (setVerInativos((v) => !v), setCategoria(""), setConfirmando(null))}
              >
                {verInativos ? "Ativos" : "Inativos"}
              </button>
            </div>
          </div>
          <p className="texto-suave lista-conta" role="status">
            {visiveis.length} {visiveis.length === 1 ? "cargo" : "cargos"}
            {verInativos ? " inativos" : ""}
          </p>
          {erro ? (
            <div className="aviso aviso-erro" role="alert">
              <p>{erro}</p>
              {erro.startsWith("Outro aparelho") ? (
                <button type="button" className="botao" onClick={() => (setErro(null), void carregar())}>
                  Recarregar
                </button>
              ) : null}
            </div>
          ) : null}
          {feito ? (
            <p className="aviso aviso-ok" role="status">
              {feito}
            </p>
          ) : null}
          {visiveis.length === 0 ? (
            <p className="texto-suave">{verInativos ? "Nenhum cargo inativo." : "Nenhum cargo encontrado."}</p>
          ) : (
            <ul className="lista" aria-label={verInativos ? "Cargos inativos" : "Cargos"}>
              {visiveis.map((c) => (
                <LinhaCargoCadastro
                  key={c.chave}
                  cargo={c}
                  icones={mapaIcones}
                  lugares={dados?.postos ? (lugaresPorCargo.get(c.id) ?? []) : null}
                  salario={salarioDe(c)}
                  podeGravar={podeGravar}
                  confirmando={confirmando === c.chave}
                  ocupado={ocupado}
                  aoEditar={() => (setFeito(null), setErro(null), setEditando(c))}
                  aoPedirSituacao={() => (setFeito(null), setConfirmando(c.chave))}
                  aoCancelar={() => setConfirmando(null)}
                  aoConfirmar={() => void mudarSituacao(c)}
                />
              ))}
            </ul>
          )}
        </div>
      )}

      {editando && dados ? (
        <JanelaCargo
          cargo={editando === "novo" ? null : editando}
          outros={cargos}
          icones={icones}
          salario={editando === "novo" ? null : salarioDe(editando)}
          ocupado={ocupado}
          erro={erro}
          aoFechar={() => (setEditando(null), setErro(null))}
          aoSalvar={(d) => void salvar(d)}
        />
      ) : null}
    </Tela>
  );
}
