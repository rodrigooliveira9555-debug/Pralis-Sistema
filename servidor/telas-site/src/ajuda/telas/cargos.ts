import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "cargos",
  nome: "DES - Cargos C/Salários",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/jobs",
  vistas: [{ id: "jobs-view" }, { id: "job-edit" }],
  serve:
    "É a lista de todos os cargos da padaria (Padeiro, Atendente, Caixa…), com categoria, CBO, setor e o salário que vale hoje. O DP usa esta tela para cadastrar um cargo novo, corrigir os dados de um cargo ou tirar de uso o que não existe mais.",
  passos: [
    "Use o campo “Buscar cargo ou CBO” ou o filtro “Todas as categorias” para achar o cargo.",
    "Toque em “Novo Cargo” para cadastrar um cargo, ou toque na linha de um cargo para abrir o “Cadastro do cargo”.",
    "Preencha “Nome do cargo”, “Nome reduzido”, “Categoria” e “Descrição resumida”, e escolha o ícone e a cor no “Identificador”.",
    "Em CBO, toque em “Buscar CBO no site do governo”, copie o código e o título e cole em “Código CBO” e “Título CBO”.",
    "Toque em “Salvar” para gravar, ou em “Cancelar” para voltar à lista sem mudar nada.",
    "Para tirar um cargo de uso, toque na seta no fim da linha e escolha “Desativar”; para trazer de volta, escolha “Reativar”.",
  ],
  dicas: [
    "O salário e o ano de referência não se digitam aqui: vêm da DES - Atualização Salários Dissídio Coletivo, conforme a vigência.",
    "Não pode haver dois cargos ativos com o mesmo nome: o sistema avisa no campo do nome e não salva.",
    "Desativar pede duas confirmações; o cargo sai das listas, mas o histórico e os salários ficam guardados.",
    "O cargo inativo aparece no fim da lista com “Inativo” no lugar do ano; editar um inativo não o reativa.",
    "Reativar é recusado se já existe outro cargo ativo com o mesmo nome: mude o nome de um dos dois antes.",
    "O nome reduzido aparece na lista e guarda no máximo 15 letras.",
    "A coluna Setor mostra os setores marcados na ficha do cargo, em DES - Ficha de Cargos; sem ficha, aparece “—”.",
    "No topo, “Como funciona” mostra o passo a passo com atalhos para as telas ligadas, e o “Resumo” conta cargos ativos, faixa de salário, pessoas nas vagas, cargos sem CBO e sem salário.",
    "A coluna “Pessoas” mostra quantas pessoas ativas estão nas vagas previstas do cargo no Organograma (ex.: “2 de 3”); em âmbar quando falta ou passa gente em algum posto, e com os nomes ao parar o mouse.",
  ],
  ligadas: ["dissidio", "plano-cargos", "ficha-cargos", "organograma"],
};
