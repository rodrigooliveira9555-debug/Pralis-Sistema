import { comoContratacao, CONTRATACOES, contasDoCargo, PAGAMENTOS } from "./clt.ts";
import { horarioPorId, lerTudo, pessoasDoPosto, todosHorarios, vagasDoPosto } from "./dados.ts";
import { abrirBlocos, redesenhar, selecionar } from "./estado.ts";
import { textoDoHorario } from "./horario-regras.ts";
import { editarHorario } from "./janela-horario.ts";
import { linhaChips, quadro } from "./pecas-da-janela.ts";
import {
  arvoreDeLugares,
  cargosReais,
  confirmar,
  cores,
  itemDoCargo,
  NAO_SALVOU,
  nomeDoCargo,
  ui,
  type Lugar,
  type Posto,
} from "./site.ts";

// A janela do cargo num setor ou subsetor (o posto): o cargo do cadastro, UM horário / escala, as vagas previstas (DP bloco 03b, o DES - Quadro de
// Lotação compara com as ocupadas), a contratação e a forma de pagamento, com as contas de horas embaixo (nenhum valor em dinheiro).

export function editarPosto(l: Lugar, posto: Posto | null) {
  const U = ui();
  const reais = cargosReais();
  let horarioId = posto?.horarioId ?? "";
  let contratacao = comoContratacao(posto?.contratacao);
  let pagamento = posto?.pagamento || "mensalista";

  const seletor = U.escolhaNaLinha({
    rotulo: "Cargo *",
    itens: () => reais.map(itemDoCargo),
    valor: posto ? String(posto.cargoId) : "",
    textoVazio: reais.length ? "Selecione um cargo" : "Nenhum cargo cadastrado",
    vazio: "Nenhum cargo cadastrado em DES - Cargos C/Salários.",
  });
  const vagas = U.roletaNumero({
    rotulo: "Vagas previstas",
    titulo: "Vagas previstas",
    min: 0,
    max: 99,
    valor: String(posto && Number.isInteger(posto.vagas) ? vagasDoPosto(posto) : 1),
  });

  /* As contas de horas do cargo com o horário marcado. */
  const contas = U.el("div", "org-contas");
  contas.setAttribute("role", "status");
  const atualizarContas = () => {
    const h = horarioPorId(horarioId);
    const r = contasDoCargo(contratacao, pagamento, h ? [h] : []);
    const nota = (texto: string) => U.el("small", "profiles-note", texto);
    contas.replaceChildren(
      ...r.linhas.map(nota),
      ...r.avisos.map((x) => U.el("small", "profiles-note org-aviso", x)),
      ...(r.linhas.length || r.avisos.length ? [] : [nota("Marque o horário / escala para ver as horas.")]),
    );
  };
  const horarios = U.el("div", "compras-vinculos-lista");
  horarios.setAttribute("role", "group");
  horarios.setAttribute("aria-label", "Horário / escala do cargo");
  const marcar = (id: string) => {
    horarioId = id;
    pintarHorarios();
  };
  function pintarHorarios() {
    const lista = todosHorarios().filter((h) => h.ativo || h.id === horarioId);
    horarios.replaceChildren(
      ...lista.map((h) => {
        const x = U.interruptor(h.nome, h.id === horarioId, textoDoHorario(h));
        x.input.classList.add("compras-selecao-bolinha");
        x.input.onchange = () => marcar(h.id); // escolha única: tocar no marcado não desmarca
        return x;
      }),
      ...(lista.length ? [] : [U.nota('Nenhum horário / escala cadastrado. Use "Novo Horário / Escala".')]),
    );
    atualizarContas();
  }
  const formas = U.el("div", "org-pagamento");
  const pintarFormas = () => {
    const chips = U.chips(PAGAMENTOS[contratacao], pagamento, (v) => {
      pagamento = v;
      atualizarContas();
    });
    chips.setAttribute("aria-label", "Forma de pagamento");
    formas.replaceChildren(chips);
    atualizarContas();
  };

  function montar(form: HTMLFormElement) {
    const q = quadro("Cargo", "org-cargo-bloco");
    const listaDeHorarios = U.el("div", "org-horarios");
    listaDeHorarios.append(horarios);
    const tipos = U.chips(CONTRATACOES, contratacao, (v) => {
      contratacao = comoContratacao(v);
      pagamento = PAGAMENTOS[contratacao][0]![0];
      pintarFormas();
    });
    tipos.setAttribute("aria-label", "Contratação");
    pintarHorarios();
    pintarFormas();
    const linha = (rotulo: string, ...nos: HTMLElement[]) => {
      const x = linhaChips(rotulo, ...nos);
      x.classList.add("compras-largo");
      return x;
    };
    q.append(
      U.notaNaLinha(
        seletor,
        U.el("small", "profiles-note", "A lista vem de DES - Cargos C/Salários; cargo novo se cria lá."),
      ),
      linha("Horário / Escala *", listaDeHorarios),
      linha("Vagas previstas *", vagas.input, vagas.painel),
      linha("Contratação *", tipos),
      linha("Forma de pagamento *", formas),
      linha("Horas", contas),
    );
    const rodape = U.el("div", "compras-form-rodape");
    rodape.append(
      U.botaoTitulo("Novo Horário / Escala", "Criar horário / escala para este cargo", () =>
        editarHorario(null, (h) => marcar(h.id)),
      ),
    );
    form.append(
      q,
      rodape,
      U.nota("Cada cargo tem um horário / escala. Para outro turno, vincule o cargo de novo com o outro horário."),
    );
    U.iconarLinhas(q);
    U.rotuloNoCampo(form); // padrão do cadastro (Design System): nome dentro do quadro e cabeçalho de ponta a ponta
    U.topoDoCartao(form);
    if (!posto) return;
    const tirar = quadro("Tirar deste lugar");
    const campo = U.el("div", "compras-campo");
    campo.append(
      U.el("span", "compras-rotulo", "Tirar o cargo de " + l.nome),
      U.botaoRemover("Tirar " + nomeDoCargo(posto.cargoId) + " de " + l.nome, () =>
        tirarPosto(l, posto, form.closest("dialog")),
      ),
    );
    tirar.append(campo);
    form.append(tirar);
  }

  function salvar(): string | undefined {
    const cargoId = String(seletor.value);
    if (!reais.some((r) => r.id === cargoId)) {
      seletor.focus();
      return "Escolha o cargo.";
    }
    if (!horarioPorId(horarioId)) return "Escolha o horário / escala do cargo.";
    const L = arvoreDeLugares();
    const atuais = L.postosDe(l.id);
    if (atuais.some((x) => x.id !== posto?.id && String(x.cargoId) === cargoId && x.horarioId === horarioId))
      return nomeDoCargo(cargoId) + " com este horário já está em " + l.nome + ".";
    const texto = vagas.input.value.trim();
    if (!/^\d{1,2}$/.test(texto)) {
      vagas.input.focus();
      return "Informe as vagas previstas: um número de 0 a 99.";
    }
    const novo = { id: posto?.id ?? "", cargoId, horarioId, contratacao, pagamento, vagas: Number(texto) };
    if (!L.definirPostos(l.id, posto ? atuais.map((x) => (x.id === posto.id ? novo : x)) : [...atuais, novo]))
      return NAO_SALVOU;
    abrirBlocos("l:" + l.id, "g:" + l.id + ":cargos");
    U.avisar((posto ? "Alterado: " : "Vinculado: ") + nomeDoCargo(cargoId) + " em " + l.nome + ".");
    redesenhar();
    return undefined;
  }

  U.dialogo({ titulo: (posto ? "Cargo" : "Vincular cargo") + " em " + l.nome, ...cores(), montar, salvar });
}

function tirarPosto(l: Lugar, posto: Posto, janela: HTMLDialogElement | null) {
  const cargo = nomeDoCargo(posto.cargoId);
  const gente = pessoasDoPosto(posto, lerTudo().pessoas).length;
  confirmar(
    "Tirar " + cargo + " de " + l.nome + "?",
    "O cargo sai deste lugar." +
      (gente
        ? " " +
          gente +
          (gente === 1 ? " pessoa continua" : " pessoas continuam") +
          " com o cargo e o lugar no cadastro dela — ligue-as a outro cargo depois."
        : ""),
    "Tirar",
    () => {
      const L = arvoreDeLugares();
      const ficam = L.postosDe(l.id).filter((x) => x.id !== posto.id);
      if (!L.definirPostos(l.id, ficam)) return NAO_SALVOU;
      janela?.close();
      selecionar("l:" + l.id);
      ui().avisar(cargo + " saiu de " + l.nome + ".");
      redesenhar();
      return null;
    },
  );
}
