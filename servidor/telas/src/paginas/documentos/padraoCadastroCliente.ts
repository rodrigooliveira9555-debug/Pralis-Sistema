// Documentação Técnica: Design System — padrão do cadastro de cliente (Rodrigo, 11/12/2026).
// Tudo o que foi decidido no piloto VND - Clientes (lista e cadastro), organizado tópico por tópico para ser aplicado em todas as
// telas. Os números vêm do código real (ui-foundation.css, compras.css, stepper.js, ui.js) e das decisões anotadas no
// DESIGN_SYSTEM.md, que continua sendo o registro completo com datas. Blocos: h2, h3, rotulo, p, ul, ol, tabela, codigo.
// Migração para React (frente 2, entrega 24, 22/12/2026): o texto veio de dist/documentacao/ sem mudar uma palavra; só passou a ser
// TypeScript, com o tipo dos blocos conferido na compilação.
import type { Documento } from "./tipos";

export const PADRAO_CADASTRO_CLIENTE: Documento = {
  titulo: "Design System — Padrão do Cadastro de Cliente",
  fonte:
    "Referência viva: VND - Clientes (lista e cadastro). Toda tela nova ou migrada segue estas regras; o que mudar aqui muda no DESIGN_SYSTEM.md do repositório na mesma entrega.",
  blocos: [
    {
      t: "h2",
      x: "1. Princípios",
    },
    {
      t: "ul",
      x: [
        "Uma tela, um padrão: o que vale no cadastro de cliente vale em toda tela equivalente (lista, cadastro, revisão, folha de escolha).",
        "Fonte única: cores, letras, cantos e espaços saem dos tokens do ui-foundation.css; nenhum valor solto, nenhum !important novo, nenhum <style> dentro da tela.",
        "A cor é da origem: cada menu tem a sua cor (tópico 2) e a tela inteira usa só ela e as variações claras dela.",
        "Nada é cortado e nada rola para o lado: 320, 390, 1024 e 1280 px, tema claro e escuro.",
        "Ao migrar uma tela, o caminho antigo é apagado na mesma entrega.",
      ],
    },
    {
      t: "h2",
      x: "2. Cores",
    },
    {
      t: "h3",
      x: "2.1 Cor da origem (cor da tela)",
    },
    {
      t: "tabela",
      cab: ["Menu", "Cor", "Token"],
      linhas: [
        ["Entradas · Vendas / Faturamento (VND)", "Amarelo #eab308", "--menu-accent"],
        ["Transferências · Contas / Locais", "Laranja #f97316", "--menu-accent"],
        ["Saídas · Despesas / Custos (DES)", "Vermelho #ef4444", "--menu-accent"],
        ["Saídas · Mercadorias / CMV (MER)", "Verde #22c55e", "--menu-accent"],
        ["Saídas · Retiradas / Investimentos (RET)", "Azul #2563eb", "--menu-accent"],
        ["Resultados, Configurações, Desenvolvimento", "Roxo #7c3aed", "--menu-accent"],
      ],
    },
    {
      t: "h3",
      x: "2.2 Variações da cor da tela",
    },
    {
      t: "tabela",
      cab: ["Uso", "Valor", "Onde aparece"],
      linhas: [
        [
          "Cor cheia",
          "100% da cor",
          "Cabeçalho, faixa da esquerda dos quadros, barrinha feita, botão principal (Avançar, Salvar)",
        ],
        [
          "Cartão claro",
          "14% da cor sobre o fundo do quadro (--cartao-fundo)",
          "Cartão de etapas do cadastro e cartão de botões da lista",
        ],
        [
          "Botão do cabeçalho",
          "30% da cor sobre branco; cor cheia ao passar o mouse",
          "Círculos Voltar e Mais atalhos no topo",
        ],
        ["Linha sob o mouse", "6% da cor", "Linha de lista e linha de campo com foco"],
        ["Divisória dentro do cartão claro", "35% da cor", "Separação entre a explicação do ⓘ e os botões"],
      ],
    },
    {
      t: "h3",
      x: "2.3 Neutros",
    },
    {
      t: "ul",
      x: [
        "Fundo da página: --layout-gap (cinza claro #f5f5f7 no tema claro).",
        "Fundo dos quadros e campos: --theme-card (branco no claro).",
        "Texto do cabeçalho e do cartão: --layout-ink (o mesmo cinza nos dois).",
        "Divisórias e bordas: --layout-line (#dedee3).",
        "Cinza das coisas a fazer (barrinha pendente): 16% de --layout-ink sobre o cartão.",
        "Apagar / perigo: --cicluz-danger (vermelho), sempre vazado.",
      ],
    },
    {
      t: "h2",
      x: "3. Letras",
    },
    {
      t: "tabela",
      cab: ["Uso", "Tamanho / peso", "Token"],
      linhas: [
        ["Família", "Montserrat", "--ui-font"],
        ["Nome da tela no cabeçalho e nome da etapa", "16 px / 600, linha 20 px", "--ui-title"],
        ['Caminho embaixo do nome, "Etapa N de M", "Próxima: …"', "11 px / 400, linha 14 px", "--ui-subtitle"],
        ['Título do bloco ("Dados pessoais", "Endereço")', "15 px / 500", "—"],
        ["Nome do campo (vazio) e nome da chave", "15 px / 500", "—"],
        ["Nome do campo preenchido ou com foco", "10 px, na linha de cima", ".campo-aberto"],
        ["Informação digitada", "16 px", "—"],
        ["Frase de ajuda e nota embaixo da linha", "10 px", "—"],
        ["Título da seção da lista", "14 px / 600", "--ui-section-title"],
      ],
    },
    {
      t: "h2",
      x: "4. Cantos (padrão Apple)",
    },
    {
      t: "ul",
      x: [
        "Forma: canto contínuo, corner-shape: var(--ui-canto) (squircle). Navegador sem suporte (Safari do iPad, por enquanto) mostra o arredondado comum.",
        "Tamanho: o canto de cada peça vezes --ui-canto-escala (1,6).",
        "Quadro, cartão de etapas, cartão de botões e faixa do cabeçalho: 14 px × 1,6 ≈ 22 px (--quadro-canto).",
        "Campo: 8 px × 1,6 ≈ 13 px. Botão retangular: 10 px × 1,6 = 16 px.",
        "Botões com círculo do rodapé e da lista: pílula (pontas em meio círculo, border-radius 999px, corner-shape round).",
        "O que é redondo continua círculo: bolinhas, chaves, ícones, anel do andamento.",
      ],
    },
    {
      t: "h2",
      x: "5. Espaços e afastamentos",
    },
    {
      t: "tabela",
      cab: ["Entre", "Medida"],
      linhas: [
        ["Borda da tela e lateral dos quadros", "14 px (respiro do conteúdo)"],
        ["Borda de cima do cabeçalho e o nome da tela", "12 px"],
        ["Caminho (embaixo do nome) e o cartão de etapas / cartão de botões", "14 px"],
        ["Cartão de botões da lista e o quadro da tabela", "14 px"],
        ["Quadro de cima e o título do bloco seguinte", "35 px"],
        ["Título do bloco e o próprio quadro", "6 px"],
        ["Círculos do cabeçalho e a beira da tela", "14 px (mesma linha da lateral dos quadros)"],
        ["Ícone dentro do botão pílula e a ponta", "6 px por igual em volta (círculo de 28 px num botão de 40 px)"],
        ["Folha que sobe de baixo: conteúdo e a borda", "12 px"],
      ],
    },
    {
      t: "h2",
      x: "6. Cabeçalho da tela",
    },
    {
      t: "h3",
      x: "6.1 Cabeçalho principal",
    },
    {
      t: "ul",
      x: [
        "Vai de ponta a ponta, na cor cheia da tela, sem canto em cima.",
        "Ordem da esquerda para a direita: círculo Voltar, ícone da origem (o mesmo do cartão do menu de onde a tela foi aberta), nome da tela com o caminho embaixo; à direita, o círculo Mais atalhos.",
        "Círculos de 34 px em 30% da cor; ficam na cor cheia ao passar o mouse. Eles acionam os botões de mesmo nome da barra de baixo (U.topoDoCartao).",
        "Nome e caminho em --layout-ink (tema claro) no amarelo e no verde; em branco no laranja, vermelho, azul e roxo, no tema claro e no escuro. A escolha é pelo contraste (ui.js > corEscura), não por lista de telas.",
        "A cor do cabeçalho desce por trás do cartão secundário e termina a 2/3 dele, na linha do meio das barrinhas, com os cantos de baixo arredondados como os quadros.",
        "A área de rolagem logo abaixo não arredonda os cantos de cima (senão o fundo aparece nas beiras).",
        "Janela sem cartão de etapas (ex.: tipo de contrato): o cabeçalho fecha embaixo com o canto dos quadros, e o caminho não se repete abaixo dele.",
        "Tela que usa a janela compartilhada dos menus (#sector-view, ex.: Grupos): U.topoDoCartao ao abrir e U.desfazerTopoDoCartao ao sair, para a próxima tela voltar ao cabeçalho dela.",
        "Lista de tela de Compras: U.faixaDaLista(seção, { botoes, quantidade }) põe o cartão claro com o botão de criar e a contagem; janela: U.dialogo({ padrao: true }).",
      ],
    },
    {
      t: "h3",
      x: "6.2 Cabeçalho secundário (cartão claro)",
    },
    {
      t: "ul",
      x: [
        "Cartão em 14% da cor, sem sombra e sem borda, com a faixa de 5 px da cor à esquerda contornando o canto.",
        "Fica preso no topo ao rolar, sem andar.",
        "No cadastro: é o cartão de etapas (tópico 7).",
        "Na lista: é a barra de botões — ⓘ, Novo …, Enviar à esquerda; contagem e colunas à direita. No celular os botões quebram linha dentro do cartão.",
        "A explicação do ⓘ abre dentro do próprio cartão, acima dos botões, separada por uma divisória em 35% da cor; o ✕ fecha e o ⓘ volta.",
      ],
    },
    {
      t: "h2",
      x: "7. Etapas do cadastro (anel — referência definitiva de 13/12/2026)",
    },
    {
      t: "ul",
      x: [
        'Peça: CicluzStepper.create({ layout: "anel" }), como no Novo cliente (referência definitiva, Rodrigo 13/12/2026). O modelo das barrinhas abaixo está SUPERADO e fica só no cadastro de fornecedor até ele ir para React.',
        'Em cima, à esquerda: "Etapa N de M" (11 px) e o nome da etapa (16 px / 600). À direita: anel com o andamento (N/M × 100%).',
        "No meio: uma barrinha por etapa, lado a lado, 6 px de altura e 18 px de área de toque. Cinza = a fazer; cor da tela = feita ou atual. Tocar leva à etapa (se já liberada).",
        'Embaixo: "Próxima: …" ou "Última etapa".',
        "Todos os textos do cartão no mesmo cinza (--layout-ink).",
        'PILOTO no cadastro de cliente (11/12/2026), modelo B, layout "anel": cartão branco com sombra por cima da faixa da cor; selo "Etapa N de M"; "Agora", o nome e a próxima, com anel de 52 px; bolinhas numeradas (feita cheia, atual contornada, a fazer cinza) e a última etapa à direita ("Revisão no fim"). Aprovado, substitui as barrinhas em todos os cadastros.',
      ],
    },
    {
      t: "h2",
      x: "8. Quadro (bloco de campos)",
    },
    {
      t: "ul",
      x: [
        "Fundo branco, borda de 1 px (--layout-line), canto de quadro (≈ 22 px, formato Apple).",
        "Faixa da cor de 5 px à esquerda, desenhada pelo próprio quadro (::after com box-shadow inset 5px): contorna o canto e afina pela borda de cima e de baixo. As linhas não desenham faixa.",
        "Linha com cor própria (associação MER/DES/RET, incluso/não incluso) desenha a sua faixa por cima da do quadro.",
        "Quadro sem faixa: classe compras-sem-faixa (ex.: folha do Enviar).",
        "Título do bloco fora do quadro: 15 px / 500, 35 px abaixo do quadro de cima e 6 px acima do próprio quadro.",
        "Botões de dentro do quadro (Editar, Adicionar, Remover): cinza, ganham a cor ao passar o mouse; apagar em vermelho vazado.",
      ],
    },
    {
      t: "h2",
      x: "9. Linha de campo",
    },
    {
      t: "ul",
      x: [
        "Altura fixa de 52 px (--linha-altura), vazia ou preenchida. Nota embaixo numa faixa de 22 px (linha com nota = 74 px).",
        "Ícone sempre presente, centro a 25 px da borda; texto começa a 57 px (--divisao-inicio), em todas as linhas.",
        "Vazia e sem foco: nome à esquerda (15 px / 500) e o exemplo à direita.",
        "Ao tocar ou preenchida: o nome encolhe para 10 px na linha de cima e a informação (16 px) fica embaixo, alinhada ao nome.",
        "Ao digitar não aparece moldura no campo: só o cursor e a faixa sombreada da linha (6% da cor).",
        "Ícones da direita (calendário, setinha) parados no meio dos 52 px, a 14 px da borda.",
        'Obrigatório: asterisco depois do nome. Pendente: aviso embaixo da linha pela peça única U.avisoNoCampo ("Preencha este campo.").',
        "Caixa de texto vazia também tem 52 px e só cresce ao entrar nela.",
        "Divisória entre linhas começa onde começa o nome.",
      ],
    },
    {
      t: "h3",
      x: "9.1 Linha com chave (Sim/Não, Ativo/Inativo)",
    },
    {
      t: "ul",
      x: [
        "52 px, ícone e chave no meio da linha; nome em cima (15 px) e frase de ajuda embaixo (10 px).",
        "Texto ao lado da chave com largura fixa de 44 px (a chave não anda).",
        "Tocar em qualquer parte da linha liga/desliga a chave.",
        "Em tela estreita o texto quebra e a linha cresce; nada é cortado.",
      ],
    },
    {
      t: "h2",
      x: "10. Escolhas (folha que sobe de baixo)",
    },
    {
      t: "ul",
      x: [
        "Toda escolha (lista, UF, país, MER/DES/RET, dia e mês, data, hora) abre uma folha na largura inteira, que sobe de baixo em 0,26 s (só transform) e escurece o fundo; tocar no fundo fecha.",
        "Altura: no mínimo metade da tela (50dvh), no máximo 3/4 (75dvh); o que passar rola por dentro.",
        "Cabeçalho da folha: X à esquerda, nome do campo no meio, check à direita, em bolinhas cinza de 36 px que ficam na cor da tela ao passar o mouse.",
        "Escolher um item já grava e fecha: o item fica marcado na cor da tela por 280 ms e a folha fecha.",
        "Lista: busca branca parada em cima (canto 10 px × escala) com o botão de expandir ao lado; só o quadro das opções rola; linhas de 40 px.",
        "Escolha em níveis (tipo de despesa MER/DES/RET e afins): o mesmo desenho da lista, com busca e expandir parados e o quadro das opções embaixo, a 12 px da borda.",
        'Escolha com selo (ex.: bandeira da UF): o selo na mesma linha, antes do texto. Estados como "SP - São Paulo"; grava só a sigla.',
        "Nunca a lista nativa do navegador.",
      ],
    },
    {
      t: "h2",
      x: "11. Datas, calendário e hora",
    },
    {
      t: "ul",
      x: [
        "Formato na tela: DD/MM/AA. Data de nascimento: DD/MM/AAAA. O dado gravado é sempre AAAA-MM-DD.",
        "Fonte única: date-fields.js (campoData) e campoHora; nenhuma tela faz a própria máscara.",
        "A folha da data tem dois modelos: grade (calendário) e roleta (dia, mês e ano; anos de 1920 até 30 à frente). O seletor grade/roleta é uma chave no cabeçalho da folha; a última escolha fica guardada no aparelho (cicluz-preferencia-modo-data-v1).",
        'Aniversário: só dia e mês, painel com "Dia" e "Mês" (15 px / 500), 6 px até a grade, 35 px entre a grade do dia e o "Mês".',
        "Hora: a mesma roleta (ui.js › roletaDeColunas).",
        "Data exige todas as partes: só o dia ou só o mês fica inválido na hora, com o aviso embaixo da linha.",
      ],
    },
    {
      t: "h2",
      x: "12. Botões",
    },
    {
      t: "tabela",
      cab: ["Botão", "Formato", "Cor"],
      linhas: [
        [
          "Avançar / Salvar (principal)",
          "Pílula 40 px, texto à esquerda, círculo do ícone à direita",
          "Cor cheia, texto branco",
        ],
        [
          "Cancelar / Voltar (secundário)",
          "Pílula 40 px, círculo do ícone à esquerda, texto à direita",
          "Vazado: borda, texto e círculo na cor",
        ],
        [
          "Novo …, Enviar (barra da lista)",
          "Pílula 40 px, círculo do ícone à esquerda",
          "Cinza 18%; cor cheia ao passar o mouse",
        ],
        ["Círculos do cabeçalho", "Círculo 34 px", "30% da cor; cor cheia ao passar o mouse"],
        [
          "Redondos da linha / da barra",
          "Círculo 32 px (--row-action-size)",
          "Cinza; cor ao passar o mouse; perigo em vermelho",
        ],
        ["Botões da folha (X, check)", "Círculo 36 px", "Cinza; cor ao passar o mouse"],
      ],
    },
    {
      t: "ul",
      x: [
        "Largura mínima dos botões de ação: 128 px (--acao-largura). Folga do círculo até a ponta: --acao-respiro (5 px + 1 px de borda = 6 px).",
        "Espaço interno pelas variáveis --acao-pad-esq e --acao-pad-dir (para trocar o lado do ícone sem !important).",
      ],
    },
    {
      t: "h2",
      x: "13. Lista (tabela)",
    },
    {
      t: "ul",
      x: [
        "Quadro próprio, 14 px abaixo do cartão de botões, fundo branco, borda de 1 px, canto de quadro.",
        "Faixa da cor de 4 px pela borda esquerda do quadro, acompanhando os cantos de cima e de baixo.",
        "Sem barra de rolagem visível; colunas que não cabem aparecem arrastando para o lado.",
        "Cabeçalho das colunas em maiúsculas; coluna que pode ser recolhida tem a setinha ao lado do título; a bolinha ‹ › recolhe ou mostra todas.",
        "Cada linha: ícone do tipo (quadrado na cor), nome, dados e a setinha no fim. Passar o mouse sombreia a linha (6%); um toque mostra os dados, dois toques abrem o cadastro (na Revisão).",
        "Contagem do total numa bolinha à direita da barra.",
      ],
    },
    {
      t: "h2",
      x: "14. Revisão dos dados",
    },
    {
      t: "ul",
      x: [
        "Peça única U.listaDaRevisao: cada dado é uma linha no padrão do campo preenchido (ícone, nome de 10 px em cima, informação embaixo, 52 px no mínimo).",
        "Mesmos títulos de bloco e espaços do formulário (35 px / 6 px).",
        "Todo bloco tem o seu Editar dentro do quadro, na última linha.",
      ],
    },
    {
      t: "h2",
      x: "15. Tema escuro e celular",
    },
    {
      t: "ul",
      x: [
        "Todas as regras valem no escuro trocando os neutros pelos tokens do tema; a cor da tela não muda.",
        "No escuro, os círculos do cabeçalho seguem o desenho do escuro (não ficam no amarelo claro).",
        "Em 320 px: botões quebram linha dentro do cartão, textos longos quebram e a linha cresce; nada passa da borda.",
      ],
    },
    {
      t: "h2",
      x: "16. Roteiro para aplicar numa tela",
    },
    {
      t: "ol",
      x: [
        "Ler a tela atual e listar o que ela tem: cabeçalho, etapas, quadros, campos, escolhas, datas, botões, lista.",
        "Trocar o cabeçalho por U.topoDoCartao (cadastro e lista) e, na lista, marcar a seção com secao-faixa.",
        'Cadastro com etapas: CicluzStepper.create({ layout: "anel" }).',
        "Campos: nome dentro do quadro (U.rotuloNoCampo), 52 px, ícone em toda linha, aviso por U.avisoNoCampo.",
        "Escolhas e datas: folha que sobe de baixo, campoData / campoHora, nunca a lista do navegador.",
        "Botões do rodapé e da barra em pílula, com o lado do ícone do tópico 12.",
        "Revisão por U.listaDaRevisao.",
        "Apagar o caminho antigo da tela (classes, regras e funções que só ela usava).",
        "Conferir em 320, 390, 1024 e 1280 px, claro e escuro, sem rolagem para o lado; rodar os testes; um commit por tela.",
      ],
    },
    {
      t: "p",
      x: "Pendente de conferir: Safari do iPad (o canto contínuo ainda não tem suporte lá e aparece arredondado comum).",
    },
  ],
};
