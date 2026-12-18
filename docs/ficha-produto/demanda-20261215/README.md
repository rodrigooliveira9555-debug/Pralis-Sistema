# Demanda do Zé — Cadastro de Produto e Ficha de Produção (Rodrigo, 14/12/2026)

**Fontes:**
- o PDF do Rodrigo, [demanda-rodrigo-20261214.pdf](demanda-rodrigo-20261214.pdf);
- três áudios da conversa, transcritos em [transcricao.md](transcricao.md);
- as anotações do Zé (15/12/2026);
- o print de referência do bloco "Retornos novos", [referencia-retornos-novos.png](referencia-retornos-novos.png).

**Teste completo (17/12/2026):** [apresentacao-ficha-producao.pdf](apresentacao-ficha-producao.pdf) percorre as 8 entregas no navegador, clicando nas telas com dados fictícios (46 conferências, 35 prints; `node tests/apresentacao-ficha-producao.mjs`). O que falta resolver fora do código: [pendencias-para-resolver.pdf](pendencias-para-resolver.pdf).

**Situação:** documentado e comparado com o sistema publicado (main em 15/12/2026). Nenhum código foi mudado. As perguntas que faltam estão na **P-97** (`PROJECT_BRAIN/11_DECISOES_PENDENTES.md`).

---

## 1. O que o Rodrigo pediu, organizado

### 1.1 Nome comum e marcas (PDF 1 e 2; áudio 6, 15:16–16:47)
- **Nome comum.** Cada produto comprado se liga à ficha técnica por um nome comum, como "Leite UHT" ou "Leite em pó". Várias marcas ficam sob o mesmo nome: Lac, Nestlé e Piracanjuba são todos "Leite UHT".
- **Na ficha.** O ingrediente aparece como **nome comum + marca**.
- **Qual marca.** É a da **última compra mais barata** entre as marcas ligadas àquele nome comum.

### 1.2 Tabela nutricional (PDF 3; áudio 6, 16:50–17:29)
- As marcas ficam ligadas ao nome comum, e o nome comum à **TACO ou à TBCA**. A TBCA é mais completa.
- Essa ligação gera a ficha técnica do produto, com nutrição e rótulo.

### 1.3 Etapas e o 5S (PDF 4; áudio 5, 3:40–19:40; áudio 6, 17:35–18:37; anotações do Zé)
- **As etapas vêm antes do layout:** pré-pesar, misturar, fermentar, fornear e outras.
- **O 5S de cada etapa** é a "primeira coisa da etapa". Rodrigo chama de **UOHPD**: senso de **U**tilização, **O**rganização, **H**igiene (limpeza), **P**adronização e **D**isciplina. Em cada etapa escolhe-se:
  - a **ação**, que é um dos 5 sensos;
  - **onde ela é feita**: no **ambiente**, nos **equipamentos** ou nos **utensílios**, escolhendo quais;
  - o **tempo** do processo.
- **Tempo proporcional.** Lavar 10 assadeiras não leva o mesmo que lavar 30. O tempo de higienizar utensílios cresce com a quantidade. Organizar o ambiente leva o mesmo tempo para 10 ou 50 receitas (áudio 5, 11:04–11:14 e 18:21–18:25).
- **5S final.** Pode haver um 5S no fim da produção que lista todos os utensílios usados para higienizar (áudio 5, 18:42–19:03).
- **Por quê.** Com tudo à mão a pessoa não se desloca nem procura ferramenta. O tempo de cada etapa já inclui separar, organizar e higienizar, e daí sai a carga horária real (áudio 5, 7:08–7:44 e 12:04–12:18).

### 1.4 Tempo e acompanhamento por equipamento e utensílio (áudio 4, 2:53–3:50; áudio 6, 7:38–9:14; anotação do Zé)
- **Bloco próprio.** Cada equipamento ou utensílio da etapa é um bloco que abre. Dentro dele ficam:
  - o **acompanhamento**, em uma barra de três botões lado a lado: com acompanhamento, sem acompanhamento ou parcial;
  - o **tempo**, contado **por ciclo** do pedido ou **independente** do pedido.
- **Acompanhamento parcial em dois jeitos:**
  - em **porcentagem**, numa barra de 5% a 100% que mostra os minutos equivalentes;
  - **direto em minutos**, por exemplo 3 de 5 minutos.
- **Anotação do Zé:** "pensar na questão dos tempos de ciclos e acompanhamentos de cada máquina, equipamento e utensílio".

### 1.5 Layout da ficha (PDF 5; áudio 6, 0:00–12:10; anotações do Zé)
- **Numeração das etapas:**
  - **1** Pré-pesagem: **1.1** o 5S da pré-pesagem, **1.2** os ingredientes;
  - **2** Misturar: **2.1** o 5S, **2.2** os ingredientes da etapa, **2.3** equipamentos e utensílios numa lista só.
- **Blocos que abrem**, como no "Retornos novos" da Transferência (print de referência):
  - uma linha com ícone, título e explicação;
  - botões redondos de "Adicionar" e de contagem, como "4 retornos", que abrem a lista.
  - Rodrigo não quer as etapas todas abertas uma embaixo da outra.
- **Resumo no alto da ficha**, aberto ou só com o total:
  - quantas etapas há;
  - ingredientes e custo dos ingredientes;
  - custo de energia;
  - custo de tempo e de pessoas: com acompanhamento, sem acompanhamento e parcial, por tipo de profissional;
  - tabela nutricional;
  - custo do produto.
  - Ao abrir, mostra o **custo por etapa**: pessoas, tempo e processo.
  - Rodrigo: *"essa mesma tabela de um produto seria um exemplo da mesma tabela que eu tenho do mês inteiro, ou do dia, ou do profissional"* (áudio 6, 11:37–11:55).
- **Anotação do Zé:** "quantidade e custo por ingrediente: cada dado desse aparecer em cada etapa também, assim como na ficha completa". A ficha discriminada já mostra isso para a ficha inteira; falta mostrar por etapa.
- **Símbolos e máscara de tempo** (áudio 5, 0:00–0:28; anotação do Zé):
  - um ícone diz o que cada campo é: relógio no tempo, clipe no anexo, câmera na foto;
  - o campo de minutos tem máscara.
- **Campo que abre** (áudio 5, 0:40–1:13):
  - a tela rola para ele ficar a cerca de 3/4 da altura e ele se expande para baixo;
  - ao salvar, a tela fica na mesma altura e a pessoa continua dali.

### 1.6 Lista de pedidos da produção (PDF 6; áudio 6, 19:44–20:04 e 20:47–20:55)
- "Como o produto é pedido, como funciona o pedido."
- O Rodrigo acrescentou esse item no fim. Disse que ainda não estava no produto.

### 1.7 Relatórios (PDF 7; áudio 6, 18:49–19:10)
- **Relatório diário ou por profissional:** tudo o que cada um produziu e o tempo gasto.
- **Estimativas** de tempo e de consumo, feitas a partir dos pedidos de produção.

### 1.8 Fechamento (PDF 8)
- Refino final, incluir o que faltar e encerrar a ficha de produção.

---

## 2. O que já existe e o que falta

| Pedido | Já existe (main de 15/12) | Falta |
| ------ | ------------------------- | ----- |
| 1.1 Nome comum | **MER - Ingredientes** é o nome comum: uma lista com nome único e as marcas (produtos) ligadas; cada produto fica em um ingrediente só, e há uma **marca principal** escolhida à mão (`producao_ingredientes`, `producao_ingrediente_produtos`). | A linha da estrutura da ficha aponta para um **produto**, ou seja, uma marca, e não para o nome comum. A marca não é escolhida pela **última compra mais barata**. |
| 1.2 TACO / TBCA | A TACO oficial (4ª edição) vem no sistema e pode ser trocada por um CSV importado. O ingrediente guarda o código TACO, e a ficha calcula a nutrição e mostra o vínculo na discriminada. | **TBCA** não existe. Falta de onde tirar os dados e como escolher entre as duas tabelas (P-97, pergunta 4). |
| 1.3 5S na etapa | **Tarefas de apoio** da etapa (`producao_ficha_etapa_apoio`). A tarefa é texto livre, com sugestões Organizar, Higienizar e Separar. Cada uma tem escopo (equipamento, utensílio ou ingrediente) e tempo em minutos, que entra no tempo da pessoa. | Os **5 sensos** como escolha, o **ambiente**, escolher **quais** equipamentos e utensílios, o **tempo proporcional** à quantidade, o 5S como **x.1** de cada etapa e o **5S final** com todos os utensílios. |
| 1.4 Tempo e acompanhamento | Por **etapa**: tempo por ciclo, acompanhamento com/sem/parcial e minutos presos no parcial. A etapa guarda equipamentos e utensílios, com um principal que dá a capacidade. | Tempo e acompanhamento por **equipamento e utensílio**, a escolha **por ciclo ou independente**, e o parcial em **%** além de minutos. |
| 1.5 Layout | Ficha Técnica em React com as etapas em sequência, e a **ficha discriminada** com ingrediente, componente, corte, quantidade, unidade, % do custo, valor e TACO. | Etapas numeradas que abrem e fecham, os subitens x.1, x.2 e x.3, quantidade e custo dos ingredientes **por etapa**, o resumo no alto com abertura por etapa, os ícones, a máscara de tempo e o campo que rola para 3/4. |
| 1.6 Pedidos da produção | **MER - Pedidos de Produção**, ainda na tela antiga do site (`dist/producao/telas-pedidos.js`). O pedido vira ordem, e a ordem guarda uma cópia das etapas da ficha. | Saber o que muda em relação à tela de hoje (P-97, pergunta 8). |
| 1.7 Relatórios | **MER - Produção** (relatório) e **MER - Mapa de Produção**, nas telas antigas. Cada etapa da ordem já tem campos de **início, fim e responsável**. | Relatório por dia e por profissional (produzido e tempo gasto), estimativa de tempo e consumo pelos pedidos, e a mesma tabela de custos da ficha (P-97, pergunta 9). |

---

## 3. Plano proposto (uma entrega por vez, cada uma com teste e SQL mostrado antes)

**Andamento:** a entrega 1 foi **feita em 15/12/2026**, com a regra corrigida pelo Zé (P-97, "Entrega 1 — RESPONDIDA") e a migration 0083 (SQL aprovado). O que mudou:
- O nome comum é o item da TACO. Sem item, vale o nome digitado.
- A ficha escolhe o nome comum, não a marca.
- O custo é a compra recebida mais barata dos últimos 90 dias. O número de dias fica em Parâmetros de Custo. Sem compra nesse período, vale a mais recente; sem compra nenhuma, o custo do cadastro.
- A ordem de produção guarda a marca e dá baixa dela no estoque.
- Marca inativa não é escolhida.
- O nome comum que está em alguma ficha não se exclui.

A entrega 2 (TBCA) foi **preparada em 15/12/2026** (migration 0084):
- O ingrediente liga à TACO, à TBCA ou às duas. Com a TBCA, a nutrição e o nome comum vêm dela.
- A TBCA entra por arquivo, na aba "Tabela TBCA" de MER - Ingredientes.
- **Nenhum dado da TBCA vem no sistema:** os termos da USP não permitem reproduzir os dados sem autorização. O pedido vai para tbca.contato@usp.br (P-97, pergunta 4).

A entrega 3 (5S) foi **feita em 15/12/2026** (migration 0085). As "tarefas de apoio" viraram o **5S da etapa**, o primeiro bloco de cada etapa (x.1). Em cada 5S:
- **o senso (UOHPD):** utilização, organização, higiene, padronização ou disciplina;
- **onde:** ambiente, equipamentos, utensílios ou ingredientes, e quais bens;
- **o tempo:** fixo, ou por ciclo da etapa (cresce com o pedido); o ambiente é só fixo;
- **uma descrição** opcional.

O botão "5S final" higieniza os utensílios da ficha. O tempo do 5S entra no tempo da pessoa (P-97, perguntas 5 e 6).

A entrega 4 (tempo por equipamento) foi **feita em 15/12/2026** (migration 0086). Cada equipamento e cada utensílio da etapa tem:
- o tempo, por ciclo ou independente do pedido;
- o acompanhamento: com, sem ou parcial, com o parcial em % (barra) ou em minutos;
- a opção "roda junto com o anterior". Os que rodam juntos contam pelo maior tempo; os outros somam.

O tempo da pessoa é a soma do tempo em que ela fica presa em cada equipamento. A energia conta cada equipamento pelo tempo dele. O tempo de hoje das etapas passou para o equipamento principal, sem mudar as contas (P-97, pergunta 7).

A entrega 5 (layout) foi **feita em 15/12/2026**:
- as etapas viram blocos que abrem e fecham: 5S em x.1, ingredientes com quantidade e custo em x.2, equipamentos com tempo em x.3;
- o resumo de custos fica no alto e abre o custo de cada etapa;
- os campos ganharam ícones e máscara de tempo (1:30);
- ao abrir, a etapa sobe para deixar 3/4 da tela livres;
- a ficha discriminada mostra o custo de cada ingrediente nas etapas.

Não teve migration. A regra visual está no topo do `DESIGN_SYSTEM.md`.

A entrega 6 (Pedidos de Produção em React) começou em 15/12/2026, com plano em 6 partes em `entrega6-plano.md`. A parte 1 (tabelas e servidor, 0087) foi publicada em 15/12/2026 (PR #335) e conferida no ar. A parte 2 (as regras da Produção numa fonte só, em TypeScript) foi publicada (PR #337) e conferida no ar. A parte 3 (MER - Agenda de Produção em React, com os pedidos agendados nascendo no servidor) foi publicada (PR #341, com o ajuste #342) e testada no ar com o Zé. A parte 4 (MER - Pedidos de Produção em React, com o envio, o pedido extra, o cancelamento e a reposição no servidor; a tela antiga saiu) foi publicada (PR #344) e conferida no ar. A parte 5 (MER - Abastecimento em React, com o servidor gravando o pedido e o estoque do Compras juntos; a parte 6, tirar o antigo, foi feita junto) foi publicada (PR #347) e conferida no ar. A entrega 6 está completa. A entrega 7 (relatórios em React: por produto, por dia, por profissional e as estimativas; o Mapa grava quem fez cada etapa, pergunta 9 respondida pelo Zé em 17/12) foi publicada em 17/12/2026 (PR #351) e conferida no ar. A entrega 8 (refino) foi escolhida pelo Zé em 17/12 em quatro partes: 8.1 a etapa e a baixa da ordem pronta no servidor, 8.2 o Mapa de Produção em React, 8.3 o aviso da Agenda e o ícone de agendar nas telas React e 8.4 o roteiro de teste para o Rodrigo (`roteiro-teste-rodrigo.pdf`). As quatro foram publicadas em 17/12/2026 num PR só (PR #352) e conferidas no ar, só olhando (sem marcar etapa nem mexer no estoque). As 8 entregas do plano estão no ar; a próxima é o refino que sair do teste do Rodrigo com o roteiro.

A ordem segue o PDF. As entregas 3 e 4 mudam o formato da etapa, por isso vêm antes do layout, e o layout (5) é feito uma vez só, já com tudo.

| # | Entrega | O que muda | Banco |
| - | ------- | ---------- | ----- |
| 1 | **Nome comum + marca** | A linha da ficha passa a apontar para o **ingrediente** (nome comum). A marca é escolhida pela regra da pergunta 1 e aparece "Leite UHT · Piracanjuba". O custo segue essa marca (pergunta 2). Produto base (massa, recheio) continua como hoje. | Migration: coluna do ingrediente na estrutura e cópia das linhas atuais (produto → o ingrediente dele). |
| 2 | **TBCA** | O ingrediente pode ligar à TACO **ou** à TBCA. A nutrição usa a que estiver ligada (pergunta 4). | Migration: tabela da TBCA e o código no ingrediente. |
| 3 | **5S na etapa** | As tarefas de apoio viram o **5S da etapa**: senso (U/O/H/P/D), onde (ambiente, equipamentos ou utensílios, escolhendo quais) e tempo fixo ou por unidade. Há também o 5S final opcional. O caminho antigo (texto livre) sai e os dados de hoje são convertidos. | Migration: colunas novas no apoio e a conversão. |
| 4 | **Tempo e acompanhamento por equipamento** | Cada equipamento ou utensílio da etapa tem seu tempo, por ciclo ou independente, e seu acompanhamento, com o parcial em % ou minutos. O tempo da etapa sai deles (pergunta 7). | Migration: colunas em `producao_ficha_etapa_bens` e cópia do tempo atual da etapa para o equipamento principal. |
| 5 | **Layout da ficha** | Etapas numeradas que abrem e fecham. Dentro de cada uma: x.1 5S, x.2 ingredientes com quantidade e custo, x.3 equipamentos e utensílios. No alto, o resumo de custos, que abre por etapa. Entram também os ícones, a máscara de tempo e o campo que rola para 3/4. A discriminada também ganha a visão por etapa. | Não muda. |
| 6 | **Pedidos da produção** | Passar MER - Pedidos de Produção (com a Agenda e o Abastecimento) para React, mantendo o funcionamento de hoje (Zé, 15/12/2026). Os dados vão para tabelas. | A migration é mostrada antes. |
| 7 | **Relatórios** | Relatório por dia e por profissional, e estimativa de tempo e consumo pelos pedidos, com a mesma tabela do resumo da ficha. | Conforme a pergunta 9. |
| 8 | **Refino final** | O que faltar depois de usar com produtos reais. | — |

Nas entregas 1 a 4 entra migration: o SQL será mostrado antes de aplicar (regra 3.6). Nas entregas 1 e 4 muda a conta de custo, que é fórmula de dinheiro: só depois do sim nas perguntas 2 e 7.

---

## 4. Pedidos de interface dos áudios que não são da ficha

Ficam registrados para não se perderem. As telas citadas não são nossas: a Transferência e os campos de data foram feitos por outra pessoa, que o Rodrigo diz já ter recebido o pedido.

- **Campo de data com dois jeitos:** calendário ou rolagem de dia, mês e ano. O sistema lembra a escolha de cada usuário e abre sempre do jeito dele (áudio 4, 0:00–0:44; áudio 6, 3:24–3:50). As telas React da ficha devem usar a mesma peça quando ela existir.
- **Cabeçalho fixo opcional:** um botão fixa ou solta o cabeçalho da tela (áudio 4, 1:43–2:16).
- **Lista de várias escolhas** (Múltiplos destinos da Transferência):
  - ao voltar, os selecionados aparecem primeiro e o resto vem em ordem alfabética;
  - passar o mouse mostra quais foram escolhidos, sem precisar abrir (áudio 6, 5:11–7:30).
- **Botões redondos de verdade:** as "bolinhas" dos botões arredondados não devem ficar achatadas (áudio 6, 4:02–4:15).

## 5. Ideias para depois (o Rodrigo contou, mas não pediu agora)
- **Pagar pela entrega**, e não só pela produção. O salário-base é a obrigação; o resto vem do que passou na conferência de qualidade ou foi vendido. Para isso é preciso medir tudo (áudio 5, 12:34–14:52).
- **Prioridade da lista de produção:** primeiro o que mais vende, o que mais dá lucro e o que vende em cada horário (áudio 5, 15:12–15:30).
- **Mapa de produção montado por IA** a partir das fichas, incluindo produzir em volume, ultracongelar e montar conforme a loja pede (áudio 5, 15:38–16:33).
- **Trabalho por empreitada**, como "60 kg de brigadeiro por semana, pago por bisnaga de 1,2 kg", com a conferência no fim do dia (áudio 5, 16:36–17:36).

## 6. Vendas: a troca de linguagem foi feita? (anotação do Zé; áudio 6, 12:40–14:18)

O Rodrigo pediu, na P-92 de 12/12/2026, que toda a área **Entradas · Vendas / Faturamento** passasse a React + TypeScript, só nas telas. A situação na main de 15/12/2026:

| Parte (ordem da P-92) | Em React? | Onde |
| --------------------- | --------- | ---- |
| API Vendas Geral (PDV) | **Sim** | `servidor/telas-site/src/telas/vendas-pdv` |
| Cartões Stone (API Cartões TNP/HORA/LI) | **Sim** | `servidor/telas-site/src/telas/cartao-api` |
| Comandas Creare | **Sim** | `servidor/telas-site/src/telas/comandas-creare` |
| Horário de Funcionamento | **Sim** | `servidor/telas-site/src/telas/horario-funcionamento` |
| Motor dos cadastros (Grupos de todas as origens) | **Sim** (`groups.js` saiu) | `servidor/telas-site/src/telas/grupos` |
| Clientes | **Sim** (14/12) | `servidor/telas-site/src/telas/clientes` |
| Fornecedores (mesmo cadastro de Clientes) | **Não** | ainda em `dist/compras` |
| Caixa: Abertura, Turno, Fechamento, Fechamentos, Gerência e Tesouraria | **Não** | 31 arquivos JavaScript em `dist/caixa`, ainda carregados pelo `index.html` |
| Pastas Documentos e relatório "VND - Vendas" | não encontrei versão React | a conferir |

Falta portanto **Fornecedores** e todo o **Caixa**, que é a maior parte. No áudio, o Rodrigo conta que a pessoa que fazia a troca sugeriu fechar o **layout** antes de trocar a linguagem, para não fazer o serviço duas vezes. Essas telas não são nossas: aqui só se registra a situação.
