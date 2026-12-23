import type { Leitura } from "./dados.ts";
import { abrirBlocos, esquecerArrastados, redesenhar, selecionar } from "./estado.ts";
import {
  arvoreDeLugares,
  confirmar,
  cores,
  NAO_SALVOU,
  nomeDoCargo,
  nomeNivel,
  ui,
  type Lugar,
} from "./site.ts";

// Os lugares do organograma são os de DES - Área / Setor: criar e editar abre a janela daquele cadastro; tirar e mostrar só mexe no desenho.

export function novoLugar(pai: Lugar | null | undefined) {
  arvoreDeLugares().editarLugar({
    paiId: pai?.id ?? null,
    aoSalvar: (id) => {
      if (pai) abrirBlocos("l:" + pai.id);
      selecionar("l:" + id);
      redesenhar();
    },
  });
}
export const editarLugar = (l: Lugar) =>
  arvoreDeLugares().editarLugar({
    id: l.id,
    aoSalvar: () => redesenhar(),
    excluir: {
      legenda: "Excluir do organograma",
      rotulo: "Tirar " + l.nome + " e tudo abaixo dele",
      acao: () => tirarDoOrganograma(l),
    },
  });
export function tirarDoOrganograma(l: Lugar) {
  confirmar(
    "Tirar " + l.nome + " do organograma?",
    'Some só deste desenho, com o que está abaixo dele. O cadastro DES - Área / Setor e os vínculos (cargos, patrimônio, produtos, pessoas) não mudam; "Mostrar" no tópico de cima traz de volta.',
    "Tirar",
    () => {
      if (!arvoreDeLugares().definirNoOrganograma(l.id, false)) return NAO_SALVOU;
      selecionar(l.paiId ? "l:" + l.paiId : "raiz");
      ui().avisar(l.nome + " saiu do organograma.");
      redesenhar();
      return null;
    },
  );
}
/** Os lugares do cadastro que estão fora do organograma, logo abaixo de paiId. */
export const escondidosEm = (paiId: string | null, d: Leitura) => d.todos.filter((x) => x.paiId === paiId && x.fora);
export function mostrarEscondidos(fora: Lugar[], nivel: number) {
  ui().seletorArvore({
    titulo: "Mostrar no organograma",
    cores: cores(),
    rotuloBusca: "Buscar " + nomeNivel(nivel).toLowerCase(),
    vazio: "Nada escondido.",
    nos: () =>
      fora.map(({ id, nome, sigla, cor }) => ({ id, nome, sigla, cor, ativo: true, folha: true, semEstado: true })),
    marcados: new Set(),
    aoConfirmar: (ids) => {
      const falhou = [...ids].filter((id) => !arvoreDeLugares().definirNoOrganograma(id, true));
      if (falhou.length) ui().avisar(NAO_SALVOU);
      redesenhar();
    },
  });
}
export const arrumarSozinho = () =>
  confirmar(
    "Arrumar o organograma sozinho?",
    "Os tópicos arrastados voltam para a arrumação automática e para a ordem do cadastro. Nada muda nos cadastros.",
    "Arrumar",
    () => {
      esquecerArrastados();
      redesenhar();
      return null;
    },
  );

/** Cargo que estava ligado direto na ÁREA (antes do organograma real): vai para um setor ou subsetor dela, como cargo sem horário. */
export function moverCargoDaArea(area: Lugar, cargoId: string, d: Leitura) {
  const L = arvoreDeLugares();
  if (!d.todos.some((x) => x.paiId === area.id)) {
    ui().avisar("Cadastre um setor em " + area.nome + " primeiro.");
    return;
  }
  type NoDaEscolha = ReturnType<Parameters<ReturnType<typeof ui>["seletorArvore"]>[0]["nos"]>[number];
  const montar = (paiId: string): NoDaEscolha[] =>
    d.todos
      .filter((x) => x.paiId === paiId)
      .map(({ id, nome, sigla, cor }) => ({ id, nome, sigla, cor, ativo: true, semEstado: true, filhos: montar(id) }));
  ui().seletorArvore({
    titulo: "Mover " + nomeDoCargo(cargoId) + " para",
    cores: cores(),
    rotuloBusca: "Buscar lugar",
    vazio: "Nenhum setor.",
    unico: true,
    nos: () => montar(area.id),
    marcados: new Set(),
    aoConfirmar: (ids) => {
      const [destino] = ids;
      if (!destino) return;
      const postos = L.postosDe(destino);
      const novos = postos.some((x) => String(x.cargoId) === String(cargoId))
        ? postos
        : [...postos, { cargoId, horarioId: "" }];
      const ficam = L.cargosDaArea(area.id).filter((x) => String(x) !== String(cargoId));
      if (!L.definirPostos(destino, novos) || !L.definirCargosDaArea(area.id, ficam)) {
        ui().avisar(NAO_SALVOU);
        return;
      }
      abrirBlocos("l:" + destino, "g:" + destino + ":cargos");
      selecionar("l:" + destino);
      ui().avisar(
        nomeDoCargo(cargoId) +
          " foi para " +
          (d.porId.get(destino)?.nome ?? "o setor") +
          ", sem horário: escolha o horário em Editar cargo.",
      );
      redesenhar();
    },
  });
}
