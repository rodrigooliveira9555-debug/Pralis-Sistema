# Produção Inteligente — especificação de 01/12/2026, o que já existe e o plano

Fonte: PDF "Especificação – Módulo de Produção Inteligente" (versão "(1)", 4 páginas, recebida do Zé em 01/12/2026). A versão "(1)"
tem tudo da outra e acrescenta **canais de venda e preço** (item 1) e **ingrediente × matéria-prima × tabela nutricional** (item 3.1).
Complementa `docs/PRODUCAO_ESPECIFICACAO.md` (base de 05/11/2026), que continua valendo onde não foi mudado aqui.

Objetivo do documento: "Uber da produção" — a loja pede; o sistema calcula as quantidades viáveis, as etapas, os recursos e o tempo, e
manda para o local de produção certo. Interface simples (perguntas sim/não), complexidade no motor.

## Decisões do Zé (01/12/2026)

| # | Pergunta | Decisão |
|---|---|---|
| 1 | Massa base | **Produto intermediário** com ficha e estoque próprios (grupo FAB. PRÓPRIA BASE, como a decisão 1 de 05/11). Os produtos que usam a massa apontam para ela; o motor soma os pedidos pela massa. |
| 2 | Filiais, franquias, parceiros | **Mesmo sistema**: as unidades são a lista de empresas de Configurações › Empresa (`cicluz-compras-v1` › `empresas[]`, com `vinculo`). Pedido de uma unidade para a cozinha de outra acontece dentro da mesma conta. |
| 3 | Canais de venda com preço próprio | **Os subgrupos de venda (VND) que já existem**: CAIXA PDV, NFE (EMPRESAS), DELIVERY (IFOOD); subgrupo novo vira canal novo. Custo único; CMV % = custo ÷ preço do canal; margem por canal. |
| 4 | Nível do profissional | **Manter os 5** de hoje (ajudante, iniciante, intermediário, avançado, especialista); os 3 da especificação estão dentro deles. |
| 5 | "Sócio" | É a **"Empresa do mesmo grupo"** que já existe (mesmos donos); nada novo. |
| 6 | Mínimo e máximo de estoque | **Só o do cadastro do produto (Compras).** A Produção lê de lá e arredonda a reposição para o passo do utensílio; a configuração da Produção não guarda cópia (no ar não havia nenhuma em 01/12/2026). Fica na Produção só a produção máxima por pedido. |
| 7 | TBCA | **Alguém da empresa se cadastra na TBCA (USP) e baixa o arquivo; o sistema importa** (com a fonte e reimportação). Até lá vale a TACO. |
| 8 | "Estou ciente" abaixo do mínimo da máquina | **Só administrador ou quem gerencia a produção** libera; fica gravado quem e o motivo. |

## O que já existe × o que falta (levantamento de 01/12/2026, main 9e22e23)

| Item da especificação | Hoje | Falta |
|---|---|---|
| 1 Empresa/unidade e vínculo | `empresas[]` com vínculo matriz/filial/grupo/franquia/parceira/associado (`dist/acessos/empresa.js:71`) | "Sócio" não existe (o mais perto é "grupo"); empresa não ligada a locais, pedidos nem ordens; tratamento por vínculo (transferência × compra e venda) |
| 1 Locais de venda e de produção | Árvore Área › Setor › Subsetor (`cicluz-location-tree-v1`); produto com `localId` (estoque) e `lugarIds[]`; etapa da ficha com `localId` | Tipo do local (venda/exposição × produção); local de produção no produto; modelo UNIFICADA × INDIVIDUAL |
| 1 Produto | Mínimo/máximo no Compras **e** na config da Produção (duplicado); um preço `precoVenda` | Preço por canal, CMV e margem por canal; acabar com o mínimo/máximo em dois lugares |
| 2 Equipamentos e utensílios | Bem "usado na produção" com **uma** capacidade {valor, unidade}; utensílios usados; medidas do utensílio; capacidade repete o lote (`dominio.js lotes`) | **Ciclos** (vários por equipamento: discreto/contínuo, unidade incl. utensílio, mín./máx., tempo por ciclo ou por unidade); **equivalência** entre utensílios; faixa de peso por pedaço (divisora) |
| 2 Equipamento principal (gargalo) | — | Marcar na ficha; arredondar a quantidade aos múltiplos dele |
| 3 Ficha técnica por etapas | Etapas com processo, ingredientes, equipamentos, tempo, cargo e nível, faixas; rendimento bruto/líquido; quanto cabe no utensílio fica no produto (`formato`) | Peso unitário na ficha (hoje vem do produto); massa base ligando ficha a ficha; "um OU outro" cargo; a ficha puxar os ciclos do equipamento e validar |
| 3.1 Ingrediente × compra × nutrição | Ingrediente com TACO e produtos de compra (`produtoIds`); estimativa nutricional por 100 g (consulta) | Marca principal; TBCA (e USDA opcional) com fonte e reimportação; tabela por porção com perda de cocção, no formato de rótulo |
| 4 Fluxo de pedido | Agenda → pedido → ordens; estoque livre; reposição abaixo do mínimo (aprovada); conferência 0/1/2 etapas | Destino/unidade do pedido; modelo com/sem estoque por produto **e loja**; assistente sim/não |
| 5 Motor de ciclo | Lotes por capacidade | Agrupar por massa base; masseira mín./máx. e batidas; forno em múltiplos ou meia; sugestão de quantidade; abaixo do mínimo completar com a mesma massa ou "estou ciente" (usuário e motivo) |
| 6 Tempo e alocação | Tempo por etapa × lotes; mapa por horário/turno/processo/setor/cargo/produto | Cronograma respeitando sequência e disponibilidade de equipamentos e pessoas; prazo de entrega para a loja |

## Plano (a ordem da especificação)

- **F1 — Ciclos dos equipamentos e equivalência dos utensílios (Patrimônio).** O bem de produção passa de uma capacidade para uma
  lista de ciclos; o utensílio ganha "1 deste = N daquele". Sem migração em massa: o bem antigo com `capacidade` é lido como um ciclo
  (por batida, mesma unidade, máximo = a capacidade) até ser editado; ao salvar, grava só `ciclos`.
  **Feita (01/12/2026):** no cadastro do bem de produção, "Ciclos de produção" com Adicionar/Excluir ciclo (tipo Batida/fornada ou
  Contínuo; unidade kg, g, litro, unidade ou utensílio; mínimo, máximo, tempo por ciclo ou por unidade; peso do pedaço quando a unidade é
  unidade); no utensílio, "Equivalência com outros utensílios" (1 deste vale N daquele; vale nos dois sentidos). Regras em
  `dist/producao/patrimonio-dominio.js` (`ciclosDoBem`, `validarCiclo`, `fatorUtensilio`, `maximoNoUtensilio`, `textoCiclo`); os lotes da
  Produção leem o primeiro ciclo por batida em peso ou unidade (`dominio.js capacidadeDoBem`). O ciclo em utensílio e o contínuo ficam
  guardados para o motor (F5).
- **F2 — Locais e vínculos:** **Feita (01/12/2026):** tela **MER - Locais de Produção** (Cadastros Geral Produção): cozinha (nó da árvore de
  locais), unidade dona (empresa de Configurações › Empresa), modelo unificada/individual e unidades atendidas; **Regra por vínculo**
  (transferência interna × compra e venda com nota fiscal; padrão do exemplo da especificação: matriz e filial = transferência, franquia
  e loja parceira = compra e venda; grupo e associado a definir). O produto da Produção ganhou **Local de produção**. Mínimo/máximo só no
  Compras (decisão 6). Pedido entre unidades usando a regra fica para a F4. Texto do plano de antes: tipo do local (venda/exposição, produção), local de produção no produto, unidade (empresa) do local, regra
  por vínculo (transferência × compra e venda — só a configuração; documento fiscal fica fora).
- **F3 — Ficha técnica:** **Feita (01/12/2026):** bloco "Massa e peso" (massa base = produto intermediário; peso por unidade cru, sugerido
  pela gramatura do produto); em cada equipamento da etapa, o ciclo dele aparece ao escolher, a chave "Equipamento principal (gargalo)"
  (um só por ficha) e "Ou também (cargo)"; o Resumo mostra a massa da quantidade-base, "1 assadeira = N un × g = kg de massa", quanto
  o principal faz por ciclo (com a equivalência das assadeiras) e os avisos pelos ciclos (peso fora da divisora, massa abaixo do mínimo
  ou acima do máximo da masseira, massa base fora dos ingredientes). Só avisa: bloquear e arredondar é do motor (F5). Texto do plano: massa base (ficha que usa produto intermediário), peso unitário, equipamento principal, cargo "um OU outro",
  validação pelos ciclos.
- **F4 — Pedido, estoque e ordem:** **Feita (01/12/2026):** agendamento, pedido e pedido extra têm **Unidade que pede** (obrigatória
  quando há empresas cadastradas); a cozinha do produto precisa atender a unidade; cada item guarda a cozinha e a **regra entre as
  partes** (regra adotada: vale o vínculo da parte que não é a matriz; mesma unidade = sem regra; sem regra gravada = "a definir");
  o produto da Produção ganhou perguntas sim/não ("Este produto tem estoque?", "Precisa de conferência no recebimento?") e o bloco
  **Por unidade** (pede do estoque? conferência?), que vale por cima do padrão; o abastecimento usa o modelo gravado no pedido.
- **F5 — Motor de ciclo:** **Feita (01/12/2026):** no pedido, o painel "Motor de ciclo" soma a massa por massa base, mostra as batidas
  pela masseira (procurada na ficha da massa base, senão na do produto), sugere ciclos cheios do equipamento principal no passo do
  produto (botão "Usar") e, abaixo do mínimo da masseira (mesmo somando a mesma massa), **bloqueia** o envio até "Estou ciente" com
  motivo, liberado só por administrador ou quem tem "Lançar pedido e ordem de produção" (`producao_lancar`). Fica gravado no pedido.
- **F6 — Tempo e cronograma:** **Feita (01/12/2026):** cronograma pelas etapas em sequência e um equipamento por vez (a etapa espera o
  equipamento ficar livre), com a ordem pela janela; no Mapa de Produção, "Cronograma estimado" (início–fim, ordem, etapa, equipamento,
  cargo); no pedido, "Pronto por volta de". Hoje começa agora; outro dia, às 05:00. **Não conta a quantidade de pessoas por cargo**
  (não está cadastrada).
- Texto do plano de antes (F4): destino do pedido, modelo com/sem estoque por produto e loja, assistente sim/não.
- **F5 — Motor de ciclo** (itens 1 a 6 do motor).
- **F6 — Tempo e cronograma.**
- **Canais e preço (item 1):** **Feito (01/12/2026):** no cadastro do produto (MER - Produtos, bloco do preço), "Preço por canal de venda":
  um preço por subgrupo ativo de VND - Grupos de Vendas (vazio = o V. Venda); ao lado, CMV % (custo ÷ preço do canal, decisão do Zé) e
  margem (preço ÷ custo − 1, a mesma conta da margem do produto, regra adotada). Custo = custo da embalagem ÷ quantidade da embalagem (o
  do Compras). Guardado em `precosCanal` do produto (no servidor, dentro de `dados`). **Não há exportação/integração de produtos com
  preço** no sistema hoje: quando houver, cada canal leva o seu preço (`precoNoCanal`).
- Texto do plano de antes: **Canais e preço (item 1)** e **3.1 nutrição** entram como entregas próprias depois de F3 (dependem da ficha).

- **Pendências fechadas (01/12/2026, tarde):** equipe por cargo no cronograma (MER - Locais de Produção › Equipe da produção); opção
  "Produzir esta massa junto com os pedidos" no produto intermediário (desligada por padrão; gera a ordem da massa em kg antes das ordens
  do pedido); reposição de estoque pelo motor de ciclo; botão "Preços por canal" em MER - Produtos (planilha CSV com uma coluna por
  canal); o prazo em dias úteis do link do fornecedor pula os feriados cadastrados.
- **3.1 Ingrediente × compra × nutrição:** **Parte feita (01/12/2026):** **marca principal** do ingrediente (entre os produtos ligados) e
  **porção da tabela** na ficha (estimativa por 100 g e por porção, sobre o rendimento líquido, que já desconta a perda de cocção). Continua
  **estimativa de consulta** (P-31), não rótulo oficial. **Falta:** importar a **TBCA** (aguarda o arquivo que a empresa vai baixar) e o
  USDA (opcional); formato completo de rotulagem (açúcares, gordura trans e %VD não existem na TACO).

Pontos que ainda precisam de resposta estão no doc 11 (P-71).
