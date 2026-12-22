# 05 — Regras de design vigentes (03/11/2026)

> Resumo das regras **em vigor**. A fonte completa e histórica é o `DESIGN_SYSTEM.md` do repositório
> (regras de 03/11 no topo). Em conflito, vale a regra mais recente do `DESIGN_SYSTEM.md`.

## Referências definitivas (Rodrigo, 13/12/2026) — vencem tudo o que está abaixo
- Três telas são o padrão do sistema inteiro: **menu Cadastros Geral** (Entradas), **VND - Clientes** (lista) e **Novo cliente**
  (formulário com o anel de etapas). As medidas tiradas no navegador estão no topo do `DESIGN_SYSTEM.md`, com fotos em
  `PROJECT_BRAIN/fotos-design-system-2026-12-13/`.
- Resumo: cabeçalho de 60 de ponta a ponta (12 de respiro, ícone 24, título 16/700 em uma linha); letra Montserrat 14/400;
  cartão de botões colado no cabeçalho, com as pílulas de 144 × 36 e o "!" da explicação; lista num quadro de fio fino, canto 30,
  linhas de 60 e ícone de 36; formulário com o nome dentro do campo e chaves em pílula; medidas em múltiplos de 36 ou 18; cantos
  concêntricos.
- **Supera** aqui: cabeçalho de 58 com ícone de 30; linhas de 52; cartão de etapas "barrinhas" (agora é o anel; o fornecedor ainda usa
  as barrinhas até ir para React).
- **Onde se liga:** `U.topoDoCartao` (`dist/compras/ui.js`) e o `openSection` de `dist/groups.js` (submenus). Nenhuma tela liga à mão.

## Telas do DP por etapas (Marco, 15/12/2026)
- Pedido do Marco: as telas do DP tinham informação demais numa página só. Molde aprovado no piloto **DES - Exames Ocupacionais**:
  abas para separar o que é diferente (lista · vencimentos · por cargo), lista em linhas que abrem o registro com as ações em botões
  grandes, e lançamento em etapas com o anel e a revisão do Novo cliente (uma etapa à vista; "Avançar" só passa com a etapa certa).
- Regras de negócio e API não mudam com o molde. As próximas telas do DP vão para ele uma por PR. Detalhe no `DESIGN_SYSTEM.md`.
- **DES - Completo Colaborador no molde (16/12/2026):** o formulário vai em 6 etapas com o anel, colado no cabeçalho (Identificação ·
  Origem e família · Endereço e contato · Outros documentos · Dependentes · Revisar e salvar); a etapa 1 antiga (16 campos) virou duas.
  Os campos, as opções e os obrigatórios são os do contrato. A lista de entrada (padrão de VND - Clientes) não muda. Saíram o assistente
  antigo do `dist/index.html`, `dist/dp/cadastro-completo.js` e `dist/complete-registration.js`.
- **DES - Ficha de Cargos no molde (16/12/2026):** a janela da ficha do cargo vai em 7 etapas com o anel (Identificação ·
  Contratação e horários · Atividades · Respeito e qualidade · Premiações, benefícios e carreira · Salário e locais · Revisar e salvar).
  Mesmos campos e mesma gravação; saiu a janela de uma página com os 7 quadros abertos.
- **DES - Ocorrências no molde (16/12/2026):** abas Ocorrências · Resumo do mês · Por pessoa; lista em linhas que abrem a ocorrência
  com as ações (Editar, Cancelar, Visualizar documento, Lançar medida pela falta de aviso, Ouvir áudio); lançamento em 5 etapas (Quem e o
  quê · Categoria e dias · Motivo e documentos · Situação e aviso · Revisar e salvar). Categoria, histórico da pessoa, aviso da falta,
  atestado e WhatsApp também em React (PR seguinte, mesmo dia); o histórico virou linhas, sem tabela.
- **Admissão e Desligamento no molde (16/12/2026):** duas abas (Em aberto · Por pessoa); pessoas, itens do checklist e devoluções em
  linhas; tocar no item abre a janela dele com "Abrir a tela de …". Sem tabela e sem botões de ícone por linha.

## Cor por origem
- VND (vendas, tipos, bandeiras, operadoras) = amarelo `#eab308`
- CNT (contas, transferências) = laranja `#f97316`
- DES (despesas) = vermelho `#ef4444` · Quadro de taxas por bandeira = vermelho
- MER (mercadorias) = verde `#22c55e`
- RET (retiradas) = azul `#2563eb`
- Resultados, Configuração, Formulários, Gestão de Pessoas = roxo `#7c3aed`
- Filtros de métrica: VND amarelo, COM verde, LUC azul, RES roxo
- **A cor do menu atual vence a do ancestral.** Ações herdam `--menu-accent` / `--panel-color`.
  **Roxo não é cor universal.**
- **Excluir é sempre vermelho.** Editar segue a cor da aba.
- Cinza da navegação só pelo token `--navigation-ink` (#a2a0aa claro / #9896a1 escuro).
- Logomarca de banco/cartão mantém cor original; logomarca desconhecida **nunca** vira uma parecida.

## Tipografia (tokens em `dist/ui-foundation.css` — fonte única)
- Montserrat, só ela.
- Título principal 16/20 peso 600 · título interno 14 · subtítulo 11/14 (9 px eliminado).
- Rótulo 12/18 peso 400 · valor 14/20 · botão 12 peso 600 · nota 11/16.
- **Não ajustar medidas tela a tela.**

## Campos e formulários
- Campo 42 px, raio 8, borda 1 px. Fonte 16 px até 1024 px (iPhone não dá zoom).
- **Enter avança para o próximo campo e nunca salva.** Exceção única: o campo de mensagem do chat da Agenda (compromisso e grupo), onde Enter envia, como no WhatsApp (DESIGN_SYSTEM, 24/11/2026).
- Cancelar/Voltar transparentes; Salvar/Avançar preenchidos no acento.
- Nome passa por `formatSystemName` (exceções: PDV, 1M–4T).
- CPF, moeda (centavos) e data validados em `field-validation.js` — nunca validar por tela.
- Todo cadastro com identificador oferece "Ícone ou 3 caracteres", com prévia.

## Datas
- Exibição **DD/MM/AA**, **sem ícone de calendário**. Valor guardado em ISO.
- Data nova: 00–49 → 2000–2049; 50–99 → 1950–1999. Data existente mantém o século.
- Calendário do rodapé só filtra registros com data explícita; bloqueia intervalo invertido.
- **Campo de data com calendário (24 e 25/11/2026) — é o MODELO DE DATA do Design System (confirmado pelo Washington em 25/11/2026; amostra ao vivo no Manual de Design, Campos de Preenchimento):** peça única `U.campoData` (`dist/compras/campo-data.js`): máscara `DD/MM/AA` + botão redondo do calendário + painel do mês (título "novembro de 2026" que abre Mês e Ano, setas ‹ ›, D S T Q Q S S, dia escolhido na cor da origem, hoje com contorno, Limpar e Hoje). Valor ISO. Vale em Vendas dos PDVs, Extrato TNP e nas telas de Lançamentos de Saídas; **os demais campos de data (cerca de 20 arquivos com `<input type=date>`) seguem só com a máscara**; a troca pela peça ainda não foi feita. Detalhe no `DESIGN_SYSTEM.md`.

## Hora (24/11/2026, Washington)
- Hora é a peça única `U.campoHora` (`dist/compras/ui.js`), no desenho do campo de aniversário: máscara `HH:MM` + botão redondo do relógio + roleta
  de duas colunas (horas 00–23, minutos 00–59). Valor guardado `HH:MM`; fora de 00:00–23:59 o campo fica inválido.
- **Uma única faixa** na cor do menu, contínua nas duas colunas, fica parada no meio; os números rolam por baixo e nenhuma célula troca de cor ao rolar
  (sem piscar). Rolar só o minuto com o campo vazio escolhe a hora 00 (e o inverso). Detalhe e histórico no `DESIGN_SYSTEM.md` (seção "Campo de hora")
  e no Manual de Design (Campos de Preenchimento).
- **Ainda não vale nos outros campos de hora** (seguem com o seletor nativo do navegador): vínculo e intervalo de Horário / Escala (`servidor/telas-site/src/telas/horarios/Pecas.tsx`), Ponto (horário informado no ajuste, `servidor/telas-site/src/telas/ponto/JanelaAjuste.tsx`), Agenda, Compras (conferência, pedido, produto, prazo da cotação), Produção (pedidos) e Caixa (início das vendas).
  A troca não muda o dado; está à espera da decisão do Washington.

## Layout
- Três retângulos independentes — cabeçalho, conteúdo, rodapé — raio 12, separados por 6 px,
  largura integral. **Só o centro rola.**
- Cabeçalho superior na cor intensa do módulo; texto na cor da superfície do tema.
- Rodapé 58 px: marca à esquerda, ações em círculos de 32 px à direita; recuo 14 px desktop / 8 px
  até 600 px.
- Seta sem círculo oculta o cabeçalho; ele reabre sempre que se entra na tela.
- Menu de personalização sempre abre compacto (60 px).
- Até 600 px: tela inteira. **Nunca rolagem horizontal.**
- O menu principal fica fora do padrão interno (ajustes nele só com autorização explícita).

## Ícones
- SVG da biblioteca `CicluzBakeryIcons` (48). Acrescentar sem mudar IDs/índices.
- Ícones de menu e conteúdo **maciços** na própria cor, símbolo na cor da superfície.
- Identificador do cabeçalho em círculo de 30 px, sem placa.
- A tela seguinte repete o ícone da opção que a abriu.

## Diálogos
- Herdam o acento da aba (`unified-dialogs.js`).
- Continuar/Cancelar em duas colunas de 44 px.
- Remover pede confirmação **no próprio quadro** — nunca `confirm()` nativo.

## Tema escuro
- O botão Luz/Sombra governa todas as telas e diálogos. Superfície `rgb(34,33,40)`, campos
  `rgb(48,47,55)`. Seletores sincronizam `color-scheme`.
