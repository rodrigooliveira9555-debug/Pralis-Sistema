import type { CargoAcessoResposta } from "@cicluz/shared/acessos.ts";
import type { UsuarioResposta } from "@cicluz/shared/usuarios.ts";

// Configurações › Usuários › Pessoas com Acesso: as regras da tela (sem DOM), as mesmas de dist/acessos/usuarios.js (removido nesta
// migração, 22/12/2026). Quem grava e confere de verdade é a API (servidor/api/src/usuarios e acessos); a tela só mostra e monta o pedido.

/** Conta como a tela recebe de GET /api/usuarios. */
export type Conta = Pick<
  UsuarioResposta,
  "id" | "nome" | "email" | "papel" | "ativo" | "posto" | "cargos" | "legado" | "colaboradorId"
>;
/** Cargo de acesso como a tela recebe de GET /api/cargos-acesso. */
export type CargoAcesso = Pick<CargoAcessoResposta, "id" | "nome" | "descricao" | "ativo" | "permissoes">;
export type Turno = { id: string; nome: string };
export type PostoConta = { pdv: number; turno: string };
export type Filtro = "todas" | "pessoas" | "postos" | "sem-acesso";

/** Tira acento e põe em minúsculas (o dobrar de dist/compras/ui.js), para a busca e para achar o cargo "Caixa". */
export const dobrar = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

/** Iniciais para o círculo da pessoa (o mesmo cálculo do menu lateral, CicluzAcessos.iniciais). */
export const iniciais = (nome: string) =>
  String(nome || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export const rotuloPosto = (p: PostoConta, turnos: Turno[]) =>
  "PDV" + p.pdv + " · " + (turnos.find((t) => t.id === p.turno)?.nome || p.turno);

/** As contas que a lista mostra, pelo filtro e pela busca (nome, e-mail ou cargo). */
export function filtrar(contas: Conta[], filtro: Filtro, busca: string): Conta[] {
  const termo = dobrar(busca);
  return contas.filter((u) => {
    if (filtro === "pessoas" && u.posto) return false;
    if (filtro === "sem-acesso" && u.ativo) return false;
    if (filtro !== "sem-acesso" && filtro !== "todas" && !u.ativo) return false;
    if (!termo) return true;
    return dobrar(u.nome + " " + u.email + " " + u.cargos.map((c) => c.nome).join(" ")).includes(termo);
  });
}

/** As etiquetas da linha da conta: [texto, tom]. */
export function etiquetas(u: Conta, turnos: Turno[]): [string, string][] {
  const t: [string, string][] = [];
  if (!u.ativo) t.push(["Sem acesso", "negativo"]);
  if (u.posto) t.push([rotuloPosto(u.posto, turnos), "info"]);
  if (u.papel === "administrador") t.push(["Administrador", "marca"]);
  else if (u.cargos.length) u.cargos.forEach((c) => t.push([c.nome, "neutro"]));
  else if (u.legado) t.push(["Acesso de antes", "atencao"]);
  else t.push(["Sem cargo · não acessa nada", "negativo"]);
  return t;
}

/*
 * Liberações por pessoa (gravadas como ajuste da pessoa em PUT /usuarios/:id/acessos; a API troca o mapa inteiro de ajustes,
 * então manda os outros como vieram). Uma peça só para as três:
 * - Dado de saúde (DP bloco 02, Marco 08/12/2026): exames, ASO, atestado e CID. Aparece para quem monta permissões e já tem a de
 *   saúde (ninguém libera o que não tem).
 * - Dados pessoais de clientes e de fornecedores (Rodrigo, 13/12/2026: "Quem tem acesso a cadastra, e depois o acesso à
 *   informação só com o administrador autorizando."): aparece só para o administrador (o servidor também recusa outro autor).
 */
export type PerfilDaTela = { papel: string; usuarioId: string; tem(chave: string): boolean };
export type Liberacao = { chave: string; titulo: string; dica: string; pode(perfil: PerfilDaTela): boolean };
export const SAUDE = "dp_saude_visualizar";
export const LIBERACOES: Liberacao[] = [
  {
    chave: SAUDE,
    titulo: "Dado de saúde",
    dica: "Exames, ASO, atestado e CID (LGPD art. 11). Só para quem faz o DP. Cada leitura fica registrada.",
    pode: (perfil) => perfil.tem("permissoes_gerenciar") && perfil.tem(SAUDE),
  },
  {
    chave: "clientes_dados_pessoais",
    titulo: "Dados pessoais dos clientes",
    dica: "CPF, WhatsApp, e-mail, razão social e dados do responsável. Quem cadastra digita, mas só vê depois de gravado quem o administrador liberar.",
    pode: (perfil) => perfil.papel === "administrador",
  },
  {
    chave: "fornecedores_dados_pessoais",
    titulo: "Dados pessoais dos fornecedores",
    dica: "CPF, WhatsApp, e-mail e dados do responsável. Só passa a valer quando os fornecedores forem gravados no servidor.",
    pode: (perfil) => perfil.papel === "administrador",
  },
];

/** Os ajustes da conta (lidos uma vez) e as escolhas feitas na janela (sem escolha = não mexeu no grupo). */
export type Ajustes = { carregado: boolean; escolhas: Record<string, boolean>; excecoes: Record<string, boolean> };

/** Cargos MARCADOS na janela (não os salvos) que dão a chave: a tela mostra o que vai valer ao salvar. */
export const cargosCom = (chave: string, ids: Iterable<string>, cargos: CargoAcesso[]) =>
  [...ids]
    .map((id) => cargos.find((c) => c.id === id))
    .filter((c): c is CargoAcesso => !!c && c.ativo && (c.permissoes || []).includes(chave as never))
    .map((c) => c.nome);

/**
 * Ajuste que fica na conta; sem escolha aqui, o que a conta já tem. "Não vê" grava sempre o bloqueio (se um cargo ganhar a chave
 * depois, ou se a troca de cargo falhar, a pessoa continua sem ver); "Vê" só vira ajuste quando nenhum cargo marcado a dá.
 */
export function ajusteDe(lib: Liberacao, ajustes: Ajustes, marcados: Iterable<string>, cargos: CargoAcesso[]) {
  const escolha = ajustes.escolhas[lib.chave];
  if (escolha === undefined) return ajustes.excecoes[lib.chave];
  if (!escolha) return false;
  return cargosCom(lib.chave, marcados, cargos).length > 0 ? undefined : true;
}

/** O que vale ao salvar: o ajuste da pessoa vence o cargo. */
export function valeAoSalvar(lib: Liberacao, ajustes: Ajustes, marcados: Iterable<string>, cargos: CargoAcesso[]) {
  const ajuste = ajusteDe(lib, ajustes, marcados, cargos);
  return ajuste === undefined ? cargosCom(lib.chave, marcados, cargos).length > 0 : ajuste;
}

/** A linha que diz de onde vem o acesso (vazia quando não há o que dizer). */
export function textoDaOrigem(lib: Liberacao, ajustes: Ajustes, marcados: Iterable<string>, cargos: CargoAcesso[]) {
  const nomes = cargosCom(lib.chave, marcados, cargos);
  const cargo = (nomes.length > 1 ? "os cargos " : "o cargo ") + nomes.join(", ");
  const ajuste = ajusteDe(lib, ajustes, marcados, cargos);
  if (ajuste === false)
    return nomes.length ? "Bloqueado nesta conta, mesmo com " + cargo + "." : "Bloqueado nesta conta.";
  if (ajuste === true) return "Liberado nesta conta.";
  return nomes.length ? (nomes.length > 1 ? "Vem dos cargos " : "Vem do cargo ") + nomes.join(", ") + "." : "";
}

/** Alguma liberação mudou em relação ao que a conta já tem? */
export const liberacaoMudou = (
  libs: Liberacao[],
  ajustes: Ajustes,
  marcados: Iterable<string>,
  cargos: CargoAcesso[],
) =>
  ajustes.carregado &&
  libs.some(
    (lib) =>
      ajustes.escolhas[lib.chave] !== undefined &&
      ajusteDe(lib, ajustes, marcados, cargos) !== ajustes.excecoes[lib.chave],
  );

/** Mapa inteiro de ajustes a gravar (a API troca todos): os outros como vieram, os das liberações como ficaram. */
export function excecoesComLiberacoes(
  libs: Liberacao[],
  ajustes: Ajustes,
  marcados: Iterable<string>,
  cargos: CargoAcesso[],
) {
  const excecoes = { ...ajustes.excecoes };
  libs.forEach((lib) => {
    const ajuste = ajusteDe(lib, ajustes, marcados, cargos);
    if (ajuste === undefined) delete excecoes[lib.chave];
    else excecoes[lib.chave] = ajuste;
  });
  return excecoes;
}

/** O que muda numa conta (PATCH /usuarios/:id), como a API recebe (editarUsuarioSchema). */
export type Mudancas = {
  nome?: string;
  papel?: string;
  ativo?: boolean;
  posto?: PostoConta | null;
  cargos?: string[];
  colaboradorId?: string | null;
};

/** O que a janela tem na hora de salvar. */
export type Valores = {
  tipo: "pessoa" | "posto";
  posto: PostoConta;
  papel: string;
  ativo: boolean;
  colaboradorId: string;
  cargos: Set<string>;
};

/**
 * Confere a janela e monta o pedido. Devolve o erro (texto e campo a focar) ou o pedido: criar (POST /usuarios) ou alterar (o que mudou,
 * PATCH /usuarios/:id), e se precisa mandar antes os colaboradores ao servidor (conta ligada a um colaborador).
 */
export function montarPedido(o: {
  conta: Conta | null;
  v: Valores;
  nome: string;
  email: string;
  senha: string;
  senhaMinima: number;
  contas: Conta[];
  turnos: Turno[];
}):
  | { erro: string; foco?: "email" | "senha" }
  | { criar: Record<string, unknown>; sincronizar: boolean }
  | { mudou: Mudancas; sincronizar: boolean } {
  const { conta: u, v } = o;
  const nome = o.nome.trim();
  if (nome.length < 2) return { erro: "Informe o nome." };
  const posto = v.tipo === "posto" && v.papel !== "administrador" ? { pdv: v.posto.pdv, turno: v.posto.turno } : null;
  const dono = posto && donoDoPosto(o.contas, posto, u);
  if (posto && dono)
    return {
      erro:
        "O posto " +
        rotuloPosto(posto, o.turnos) +
        " já é da conta " +
        dono.nome +
        ". Escolha outro ou edite a conta dele.",
    };
  const cargos = v.papel === "administrador" ? [] : [...v.cargos];
  const precisaColab =
    v.tipo !== "posto" && v.papel !== "administrador" && !(u && !u.colaboradorId && !v.colaboradorId);
  if (precisaColab && !v.colaboradorId) return { erro: "Escolha o colaborador dono desta conta." };
  // Administrador também pode ligar o colaborador (P-66: o Caixa acha o gerente do fechamento por ele); só o posto não tem.
  const colaboradorId = v.tipo === "posto" ? null : v.colaboradorId || null;
  const sincronizar = !!colaboradorId;
  if (!u) {
    const email = o.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return { erro: "Informe um e-mail válido.", foco: "email" };
    if (o.senha.length < o.senhaMinima)
      return { erro: "A senha inicial precisa ter pelo menos " + o.senhaMinima + " caracteres.", foco: "senha" };
    return { criar: { nome, email, papel: v.papel, senha: o.senha, cargos, posto, colaboradorId }, sincronizar };
  }
  const mudou: Mudancas = {};
  if (nome !== u.nome) mudou.nome = nome;
  if (v.papel !== u.papel) mudou.papel = v.papel;
  if (v.ativo !== u.ativo) mudou.ativo = v.ativo;
  if (JSON.stringify(posto) !== JSON.stringify(u.posto)) mudou.posto = posto;
  if (
    v.papel !== "administrador" &&
    [...v.cargos].sort().join() !==
      u.cargos
        .map((c) => c.id)
        .sort()
        .join()
  )
    mudou.cargos = cargos;
  if (colaboradorId !== (u.colaboradorId || null)) mudou.colaboradorId = colaboradorId;
  return { mudou, sincronizar };
}

/** A outra conta que já é dona do posto (PDV × turno), fora a própria. */
export const donoDoPosto = (contas: Conta[], posto: PostoConta, propria: Conta | null) =>
  contas.find(
    (x) => x.posto && x.posto.pdv === posto.pdv && x.posto.turno === posto.turno && (!propria || x.id !== propria.id),
  );
