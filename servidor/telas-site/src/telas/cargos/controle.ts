import { criarLoja } from "../../site/loja.ts";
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
};

export function criarControle(p: PecasDosCargos) {
  const loja = criarLoja<EstadoCargos>({
    geracao: 0,
    geracaoDoCabecalho: 0,
    total: 0,
    comSecao: false,
    vazio: false,
    linhas: [],
    confirmacao: { aberta: false, titulo: "Excluir cargo?", mensagem: "", botao: "Continuar" },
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
    const ativos = p.ativos().filter(filtro);
    const inativos = p.inativos().filter(filtro);
    const e = loja.ler();
    if (!ativos.length && !inativos.length) {
      loja.mudar({ geracao: e.geracao + 1, vazio: true, linhas: [] });
      return;
    }
    loja.mudar({
      geracao: e.geracao + 1,
      geracaoDoCabecalho: e.geracaoDoCabecalho + 1,
      total: ativos.length,
      comSecao: true,
      vazio: false,
      linhas: [...ativos, ...inativos],
    });
  }

  const mostrar = (c: Partial<Confirmacao>) => loja.mudar({ confirmacao: { ...loja.ler().confirmacao, ...c } });

  return {
    loja,
    barra,
    desenhar,
    novo: () => p.abrirCadastro(null),
    abrir: (c: CargoDaLista) => p.abrirCadastro(c),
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
