import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "exames-resultado",
  nome: "DES - Resultado de Exames",
  rota: "#/saidas-despesas/lancamentos-colaboradores/exams-result",
  vistas: [{ id: "exams-result-view" }],
  serve:
    "Aqui o DP registra o que vem depois da guia: apto ou não apto, o recebimento e a conferência do ASO, e quando cada pessoa vence. A guia é feita em DES - Emissão da Guia.",
  passos: [
    "A tela tem duas abas: Resultados (o que fazer agora e a lista dos exames) e Vencimentos (o vencimento de cada pessoa).",
    "Na lista, toque no exame para abri-lo: ali estão “Registrar resultado”, “Receber ASO” e “Conferir ASO”.",
    "Em “Registrar resultado”, mude o status para Realizado e escolha APTO ou NÃO APTO, conforme o documento recebido.",
    "Em Para fazer agora, veja os exames vencidos, os que vencem no prazo do aviso e os ASO para conferir; “Ver” abre a aba Vencimentos já filtrada.",
    "Em Vencimentos, toque em “Linha do tempo” para ver todos os exames da pessoa e em “Lançar exame periódico” para abrir a guia já com ela.",
    "Na lista, use Buscar e, em “Filtrar por tipo e andamento”, o Tipo e o Andamento; “Limpar os filtros” volta a lista inteira.",
  ],
  dicas: [
    "Em “Parâmetros: Exames ocupacionais”, no fim da tela, fica com quantos dias de antecedência o periódico aparece como a vencer. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "O exame que já tem resultado é editado e excluído aqui; o que ainda espera resultado, em DES - Emissão da Guia.",
    "A aptidão só vale depois que o DP confere o ASO; sem a conferência, ele fica aguardando conferência. No recebimento físico, o médico e o CRM são obrigatórios.",
    "O APTO do admissional libera o Período de Teste ou o link do Cadastro Completo; depois disso esse exame não pode ser excluído nem ter o resultado trocado.",
    "O vencimento é o próximo periódico do ASO ou, sem ele, a periodicidade do cargo em DES - Tipos de Exame. Quem já tem o periódico lançado depois do exame que venceu aparece como Periódico já lançado.",
    "O resultado do demissional não conclui o desligamento: quem conclui é o DP, em DES - Demissão / Desligamento.",
    "Quem não tem a permissão “Dado de saúde” na conta não vê os exames; ela é ligada em Configurações › Usuários › Pessoas com Acesso.",
  ],
  ligadas: ["exames", "tipos-exame", "exames-relatorio", "periodo-teste", "demissao"],
};
