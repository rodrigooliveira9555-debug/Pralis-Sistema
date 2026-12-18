import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "tipos-ocorrencia",
  nome: "DES - Tipos de Ocorrência",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/occurrence-catalog",
  vistas: [{ id: "occurrence-catalog-view" }],
  serve:
    "Aqui o DP monta a lista do que pode ser lançado em Ocorrências: cada linha liga um tipo de ocorrência a um grupo, uma categoria, uma subcategoria, um nível e um documento. É essa lista que aparece depois na hora de lançar. Também fica aqui a escada por reincidência, que sugere a próxima medida.",
  passos: [
    "No alto, confira o Resumo: cadastros ativos, sem nível e repetidos (o que precisa de acerto aparece em destaque) e, abaixo, um quadro por grupo A a E com as categorias e a escada de cada nível.",
    "Toque em “Novo Cadastro” para criar uma linha nova.",
    "Escolha o tipo de ocorrência e o grupo: os grupos A a D são de medidas com punição e o grupo E é de registros sem punição.",
    "Escolha a categoria e a subcategoria na lista ou use “+ Cadastrar nova categoria” e “+ Cadastrar nova subcategoria” para criar uma.",
    "Escolha o tipo de documento entre os modelos de Documentações ou marque “Sem documento associado (anexar o assinado)”.",
    "Em Configurações adicionais, escolha o nível, diga se exige revisão pelo DP e revisão jurídica, escreva a orientação recomendada e toque em “Salvar”.",
    "Toque numa linha para ver os detalhes; pela seta da linha você edita, desativa ou ativa o cadastro.",
    "Abra o painel Escada por reincidência, abaixo da lista (ou toque em “Ver a escada” no Como funciona), para ver ou editar a sequência de medidas de cada nível.",
  ],
  dicas: [
    "Em “Parâmetros”, acima da escada, ficam os prazos do aviso de atraso, do aviso de falta e do atestado, a imediatidade e o período de reincidência de cada nível. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "Nada aqui aplica penalidade: a escada só sugere a próxima medida no lançamento e a decisão é sempre do Departamento Pessoal.",
    "O sistema não deixa ter dois cadastros ativos com o mesmo tipo, categoria e subcategoria: edite o que já existe.",
    "Cadastro sem nível não entra na escada: o lançamento não sugere a próxima medida. Repetidos são linhas com o mesmo tipo, categoria e subcategoria pelo nome (códigos diferentes): deixe uma e desative as outras.",
    "Cadastro não se exclui, só se desativa: ele some dos lançamentos novos, mas as ocorrências já registradas e o histórico continuam como estão.",
    "Nos grupos A a D o nível é Leve, Médio ou Grave; no grupo E é Registro ou Positiva. Férias, afastamento, retorno de afastamento, licença, falta legal e reconhecimento só existem no grupo E.",
    "A escada conta as medidas da mesma pessoa, na mesma categoria e no mesmo nível, dentro do período de reincidência definido nos Parâmetros da reincidência, nesta tela; medidas canceladas não contam e, depois do último passo, a sugestão repete o último.",
    "Cadastrar e alterar linhas é de quem tem a permissão de editar pessoas; editar a escada é de quem edita os Parâmetros do DP.",
    "Com a lista vazia, quem pode editar vê o botão “Criar a carga inicial”, que cria advertência, suspensão e justa causa para cada subcategoria ativa, mais as duas faltas, sem nível e sem documento.",
  ],
  ligadas: ["ocorrencias"],
};
