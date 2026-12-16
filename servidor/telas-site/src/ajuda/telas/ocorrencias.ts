import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "ocorrencias",
  nome: "DES - Ocorrências",
  rota: "#/saidas-despesas/lancamentos-colaboradores/occurrences",
  vistas: [{ id: "occurrences-view" }],
  serve:
    "Aqui se registra o que acontece com o colaborador fora da rotina: declarações, faltas, advertências, suspensões, justa causa, férias, afastamentos, licenças e reconhecimentos. O gerente ou o DP lança, confere o resumo antes de salvar e acompanha o histórico de cada pessoa.",
  passos: [
    "A tela tem três abas: Ocorrências (os atestados pendentes e a lista), Resumo do mês (por nível, com as setas para trocar o mês, e a Reincidência pela escada) e Por pessoa (o histórico de quem você escolher).",
    "Toque em “Lançamento de Ocorrência” (ou em “Nova ocorrência” no cabeçalho). O lançamento vem em cinco etapas, com o anel no alto mostrando onde você está.",
    "Etapa 1, Quem e o quê: o colaborador, a data da ocorrência e o tipo; o texto abaixo do tipo diz o que registrar.",
    "Etapa 2, Categoria e dias: a categoria e a subcategoria cadastradas para o tipo, a quantidade de dias (com os atalhos) e os avisos da escada.",
    "Etapa 3, Motivo e documentos: o motivo declarado, a observação, o áudio e o anexo (“Selecionar arquivo” ou “Usar câmera”); o sistema lê o documento e sugere data, dias e dados médicos, que você confere antes de aplicar.",
    "Etapa 4, Situação e aviso: o status e se foi comunicado; na falta, o aviso recebido e, se a pessoa vai trazer atestado, a ciência do prazo.",
    "Etapa 5, Revisar e salvar: confira cada bloco (“Editar” volta à etapa) e toque em “Salvar Ocorrência”. Se faltar algo, o “Avançar” para na etapa e diz o que corrigir.",
    "Na lista, toque na ocorrência para ver tudo dela e o que fazer: editar, cancelar, ver o documento, lançar a medida pela falta de aviso ou lembrar o atestado pelo WhatsApp.",
    "Em Por pessoa, escolha o nome: “Ver” abre a ocorrência e “Nova ocorrência para …” abre o lançamento já com ela.",
  ],
  dicas: [
    "Nenhuma penalidade, desconto ou desligamento é aplicado sozinho: a sugestão da escada e os avisos (atestado que abona a falta, INSS, exame de retorno, medida lançada muitos dias depois do fato) só orientam.",
    "Suspensão e justa causa só chegam à formalização depois de passar pela análise do DP; a justa causa, e as linhas que exigem revisão jurídica, passam também pela análise jurídica.",
    "Da formalização em diante, suspensão e justa causa são do DP: só quem tem a permissão “Formalizar suspensão e justa causa” leva a medida a essa fase ou mexe nela depois.",
    "A suspensão vai até 30 dias, a justa causa exige a fundamentação no motivo e o sistema não aceita duas medidas ativas para a mesma pessoa, na mesma data e subcategoria.",
    "Na falta sem aviso ou avisada fora do prazo dos Parâmetros de DES - Tipos de Ocorrência, aparece “Lançar medida pela falta de aviso”, que só abre uma advertência para o DP conferir; nada é gravado antes de salvar.",
    "A Reincidência mostra quem já tem medida contada na escada e a próxima que ela sugere; o destaque fica só para suspensão e justa causa. Medida em tipo sem nível não entra na escada: o aviso leva a DES - Tipos de Ocorrência.",
    "Clínica, CID, médico e CRM são dado de saúde: só quem tem “Dado de saúde” liberado na conta vê e preenche.",
    "Cancelar não apaga: a ocorrência fica no histórico como cancelada. Os anexos ainda não ficam guardados no sistema (somem ao atualizar a página) e o áudio fica só neste aparelho.",
  ],
  ligadas: ["tipos-ocorrencia", "exames", "cadastro-colaborador", "mapa-loja"],
};
