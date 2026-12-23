import { vagasPorCargo } from "@cicluz/shared/dp/lotacao.ts";
import { lerPessoasEVagas } from "../../api/vagas.ts";
import { criarLoja } from "../../site/loja.ts";
import type { Vagas } from "./Painel.tsx";
import * as R from "./regras.ts";
import type { CargoDaLista, PecasDosCargos } from "./site.ts";

// Estado e ações da lista DES - Cargos C/Salários. Cada desenho troca as linhas inteiras (a geração), como o renderJobs antigo.
// Lista vazia ("Nenhum cargo encontrado."): o cabeçalho da seção fica o do último desenho com cargos, com a contagem dele, como no antigo
// (que só trocava o cabeçalho quando havia linha).

export type Confirmacao = { aberta: boolean; titulo: string; mensagem: string; botao: string };
export type EstadoCargos = {
  geracao: number;
  /** Troca só quando há cargos: o cabeçalho da seção é refeito (contagem e o botão das colunas). */
  geracaoDoCabecalho: number;
  total: number;
  /** Já houve um desenho com cargos (a lista entra na seção "Cargos"). */
  comSecao: boolean;
  vazio: boolean;
  linhas: CargoDaLista[];
  confirmacao: Confirmacao;
  /** Todos os ativos e quantos inativos, sem a busca: o Resumo e as faixas por categoria. */
  ativos: CargoDaLista[];
  inativos: number;
  /** Vagas previstas e pessoas de cada cargo (GET /api/dp/postos e /colaboradores), lidas a cada abertura. */
  vagas: Vagas;
};

export function criarControle(p: PecasDosCargos, abrirCadastro: (cargo: CargoDaLista | null) => void) {
  const loja = criarLoja<EstadoCargos>({
    geracao: 0,
    geracaoDoCabecalho: 0,
    total: 0,
    comSecao: false,
    vazio: false,
    linhas: [],
    confirmacao: { aberta: false, titulo: "Excluir cargo?", mensagem: "", botao: "Continuar" },
    ativos: [],
    inativos: 0,
    vagas: { tipo: "lendo" },
  });
  /** A busca e o filtro da barra: o site leva a barra para o cabeçalho, então ficam com a tela e são lidos a cada desenho. */
  const barra: { busca: HTMLInputElement | null; filtro: HTMLSelectElement | null } = { busca: null, filtro: null };
  let pendente: { cargo: CargoDaLista; inativo: boolean; fase: 1 | 2 } | null = null;

  /** Refaz as categorias do filtro mantendo a escolhida, se ainda existe (refreshJobFilter). */
  function refazerFiltro() {
    const sel = barra.filtro;
    if (!sel) return;
    const antes = sel.value;
    const cats = R.categorias(p.ativos());
    sel.replaceChildren(new Option("Todas as categorias", ""));
    cats.forEach((c) => sel.add(new Option(c, c)));
    sel.value = cats.includes(antes) ? antes : "";
  }

  function desenhar() {
    refazerFiltro();
    const filtro = R.passa(barra.busca?.value || "", barra.filtro?.value || "");
    const todosAtivos = p.ativos();
    const todosInativos = p.inativos();
    const ativos = todosAtivos.filter(filtro);
    const inativos = todosInativos.filter(filtro);
    const e = loja.ler();
    const contas = { ativos: todosAtivos, inativos: todosInativos.length };
    if (!ativos.length && !inativos.length) {
      loja.mudar({ geracao: e.geracao + 1, vazio: true, linhas: [], ...contas });
      return;
    }
    loja.mudar({
      geracao: e.geracao + 1,
      geracaoDoCabecalho: e.geracaoDoCabecalho + 1,
      total: ativos.length,
      comSecao: true,
      vazio: false,
      linhas: [...ativos, ...inativos],
      ...contas,
    });
  }

  let leitura = 0;
  /** Lê as vagas e as pessoas de novo (a cada abertura da tela). Sem acesso ou sem rede, a lista continua; só a coluna fica "—". */
  async function carregarVagas() {
    const minha = ++leitura;
    if (loja.ler().vagas.tipo !== "pronto") loja.mudar({ vagas: { tipo: "lendo" } });
    const r = await lerPessoasEVagas();
    if (minha !== leitura) return;
    if (r.dados)
      loja.mudar({ vagas: { tipo: "pronto", porCargo: vagasPorCargo(r.dados.postos.postos, r.dados.colaboradores) } });
    else loja.mudar({ vagas: { tipo: "falha", erro: r.erro } });
  }

  const mostrar = (c: Partial<Confirmacao>) => loja.mudar({ confirmacao: { ...loja.ler().confirmacao, ...c } });

  return {
    loja,
    barra,
    desenhar,
    carregarVagas,
    novo: () => abrirCadastro(null),
    abrir: (c: CargoDaLista) => abrirCadastro(c),
    /** Desativar (dois passos) ou reativar (um passo). Reativar com um ativo do mesmo nome é recusado. */
    pedirMudanca(cargo: CargoDaLista) {
      const inativo = !!cargo.inativo;
      if (inativo && p.nomeRepetidoAtivo(cargo.j.nome)) {
        alert("Já existe um cargo ativo chamado " + cargo.j.nome + ". Mude o nome de um dos dois antes de reativar.");
        return;
      }
      pendente = { cargo, inativo, fase: inativo ? 2 : 1 };
      mostrar({ ...R.textosDaConfirmacao(cargo.j.nome, inativo, 1), aberta: true });
    },
    cancelar() {
      pendente = null;
      mostrar({ aberta: false });
    },
    avancar() {
      if (!pendente) return;
      if (pendente.fase === 1) {
        pendente.fase = 2;
        mostrar(R.textosDaConfirmacao(pendente.cargo.j.nome, false, 2));
        return;
      }
      try {
        p.mudarSituacao(pendente.cargo.key, !pendente.inativo);
        pendente = null;
        mostrar({ aberta: false });
        desenhar();
      } catch {
        alert("Não foi possível salvar a alteração neste navegador.");
      }
    },
  };
}
export type ControleCargos = ReturnType<typeof criarControle>;
