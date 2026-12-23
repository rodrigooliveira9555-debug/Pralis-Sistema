# Produção Inteligente — roteiro da apresentação e checklist da especificação

> **A demonstração (`npm run demo`) saiu em 23/12/2026.** Ela gravava no aparelho e a Produção passou para o servidor (telas em `/novo`). Este
> roteiro fica como registro da apresentação de 02/12. Para mostrar as telas de hoje com dados fictícios: `node tests/local-com-api.mjs` (Docker).

Para apresentar ao Rodrigo (02/12/2026). Tudo com **dados fictícios**, só no notebook. Nada vai para o sistema publicado.

## 1. Como abrir a demonstração (5 minutos antes)

1. No notebook, na pasta do projeto, rode no terminal:

   ```powershell
   npm run demo
   ```

2. No Chrome, abra **http://localhost:8000/demo-producao.html**. O sistema abre já com os dados de demonstração e mostra o aviso "Dados de demonstração carregados".
3. Para recomeçar do zero (por exemplo, depois de um ensaio), abra **http://localhost:8000/demo-producao.html?refazer=1**.

**O que a demonstração já traz:**
- **Empresas:** 3 unidades — Matriz, Filial Centro e a Franquia Bairro Novo.
- **Cozinha Central:** atende as três.
- **Máquinas, com os ciclos da especificação:**
  - masseira de 3 a 40 kg;
  - forno turbo com 8 assadeiras 60x70;
  - divisora de 30 pedaços, de 20 a 100 g;
  - modeladora contínua.
- **Assadeiras:** 60x70 = 2 × 35x70.
- **Produtos:** massa do pão de sal (massa base), pão de sal (65 g) e bisnaga de queijo (65 g). Cada um com ficha, cargo, nível e equipamento principal.
- **Equipe:** 1 padeiro e 2 ajudantes.
- **Preço por canal** no pão de sal.
- **Pedidos:**
  - pedido da Filial "para fazer" (240 pães + 30 bisnagas);
  - pedido da Franquia já na produção (480 pães, que gerou sozinho 31,2 kg de massa).

## 2. Roteiro tela por tela (cerca de 20 minutos)

O caminho está no menu à esquerda: **Saídas · Mercadorias → Cadastros Geral Produção / Lançamentos Produção**, e **Saídas · Retiradas → Cadastros Geral → RET - Patrimônios**.

### Passo 1 — Máquinas e assadeiras (RET - Patrimônios) · *spec item 2*
- Abra a **Masseira 40 kg (demo)** → Editar → **Ciclos de produção**: "Batida/fornada: 3 a 40 kg · 12 min por ciclo".
- Abra o **Forno turbo**: o ciclo é em **utensílio**, "até 8 Assadeira 60x70".
- Abra a **Divisora**: 30 pedaços, **peso do pedaço de 20 a 100 g**. Abra a **Modeladora**: **contínuo**, 60 por minuto.
- Abra a **Assadeira 60x70** → Dados técnicos → **Equivalência**: 1 = 2 assadeiras 35x70.
- *Fala:* "Cada máquina diz quanto faz por vez; a assadeira grande vale duas pequenas. O sistema usa isso para calcular tudo."

![Patrimônio](apresentacao-producao/demo-01-patrimonio.png)

### Passo 2 — Cozinha, unidades e regra por vínculo (MER - Locais de Produção) · *spec item 1*
- **Cozinha Central (demo)**: da Matriz, **unificada**, atende Matriz, Filial e Franquia.
- **Regra por vínculo**: Matriz e Filial = transferência interna; Franquia e Loja parceira = compra e venda com nota; Grupo e Associado = a definir.
- **Equipe da produção**: Padeiro 1, Ajudante 2.
- *Fala:* "A loja pede, e o sistema sabe qual cozinha faz e se é transferência ou venda."

![Locais](apresentacao-producao/demo-02-locais.png)

### Passo 3 — Produtos da produção (MER - Produtos da Produção) · *spec itens 1 e 4*
- **Pão de sal (demo)** → Editar:
  - "**Este produto tem estoque?** Sim";
  - mínimo 120 e máximo 480, que vêm do cadastro do produto;
  - assadeira 60x70, 6 × 5 = 30 por assadeira;
  - **Local de produção**: Cozinha Central;
  - **Por unidade**: a Franquia pede **direto da produção** e confere em 2 etapas.
- **Massa do pão de sal** → "**Produzir esta massa junto com os pedidos**": ligado.
- *Fala:* "Perguntas de sim/não, que viram configuração (item 7 da especificação)."

![Produtos](apresentacao-producao/demo-03-produtos.png)

### Passo 4 — Ficha técnica inteligente (MER - Ficha Técnica de Produtos) · *spec item 3*
- **Pão de sal → Editar**:
  - **Massa e peso**: massa base = Massa do pão de sal; 65 g por unidade; porção de 50 g.
  - Em cada equipamento aparece **o ciclo dele**. O **forno é o equipamento principal**. O cargo é **Padeiro ou Ajudante**, com o nível.
  - **Resumo**: "1 assadeira 60x70 = 30 un × 65 g = **1,95 kg** de massa · Equipamento principal (forno): **240 un por ciclo = 15,6 kg**". São os números da especificação.
  - Estimativa nutricional por 100 g e por porção (consulta).

![Ficha](apresentacao-producao/demo-08-ficha.png)

### Passo 5 — Pedido com o motor de ciclo (MER - Pedidos de Produção) · *spec itens 4 e 5*
- **Repor estoque**: o pão de sal está abaixo do mínimo (60 de 120) → sugestão de reposição.
- **Para fazer** → **Pedido nº 1 (Filial)** → **Fazer o pedido**. O painel **Motor de ciclo** mostra:
  - massa somada pela massa base: "13,65 kg em 1 batida (masseira 3 a 40 kg)";
  - **forno**: 1 ciclo, ocupação 0,88. **Pão e bisnaga dividem a fornada**;
  - "cabem mais 30 para completar o ciclo" → botão **Usar**.
- **Demonstração ao vivo do bloqueio:** no **+** (pedido extra), peça **15 pães** da Franquia. Isso dá 0,98 kg, abaixo do mínimo da masseira, e o pedido é bloqueado. Marque **Estou ciente** e escreva o motivo para liberar (só administrador ou quem lança a produção).
- Envie o pedido da Filial. A massa é gerada sozinha antes do pão.

![Pedido](apresentacao-producao/demo-06-fazer-pedido.png)

### Passo 6 — Mapa e cronograma (MER - Mapa de Produção) · *spec item 6*
- **Cronograma estimado**:
  - mostra a hora de cada etapa, a máquina e quem faz (Padeiro ou Ajudante);
  - a massa vem antes do pão;
  - a máquina e a pessoa esperam ficar livres;
  - no fim, "tudo pronto por volta de…".
- No pedido: "**Pronto por volta de**", que é o prazo para a loja.
- Os cartões por etapa podem ser vistos por horário, turno, processo, setor, cargo ou produto. Iniciar e concluir marcam a hora.

![Mapa](apresentacao-producao/demo-07-mapa.png)

### Passo 7 — Preço por canal (MER - Produtos) · *spec item 1*
- Abra o **Pão de sal (demo)** → bloco do preço → **Preço por canal de venda**: um preço por canal (subgrupos de VND), com **CMV %** e **margem** de cada um.
- Na lista, o botão **Preços por canal** baixa a planilha com uma coluna por canal.

### Passo 8 — Perguntas para o Rodrigo
Use a mensagem pronta em `docs/MENSAGEM_RODRIGO_PRODUCAO_20261201.md`. São as decisões e, f, g, i, j e k.

## 3. Checklist da especificação ("Especificação – Módulo de Produção Inteligente")

Legenda: ✅ feito e publicado · 🟡 feito em parte · ⏳ depende de vocês (decisão, dado ou arquivo)

### 1. Entidades estruturais
| Item | Situação | Onde / observação |
|---|---|---|
| Empresa/unidade com nome, razão social, CNPJ e tipo de vínculo (reaproveitar o que existe) | ✅ | Configurações › Empresa. "Sócio" = "Empresa do mesmo grupo" (decisão do Zé). ⏳ Falta cadastrar as empresas reais |
| Local de venda/exposição (ponto A); produto em vários locais | ✅ | Lugares do produto no Compras (vários) |
| Local de produção (ponto B): unidade, vínculo, modelo unificada/individual | ✅ | MER - Locais de Produção |
| Regra por vínculo configurável (transferência × compra e venda) | ✅ | MER - Locais de Produção › Regra por vínculo. Só configuração: emitir nota fiscal está fora do escopo |
| Produto com locais de venda, local de produção, ficha e mínimo/máximo | ✅ | Mínimo e máximo só no Compras (decisão do Zé) |
| Canais de venda e preço; custo único; CMV % e margem por canal; exportar com o preço do canal | ✅ | MER - Produtos (preço por canal) e a planilha "Preços por canal". ⏳ Confirmar a fórmula da margem (j) e o custo usado (k) |

### 2. Equipamentos e utensílios
| Item | Situação | Onde / observação |
|---|---|---|
| Equipamento × utensílio (o utensílio é unidade de capacidade) | ✅ | RET - Patrimônios (categoria UTS) |
| Vários ciclos por equipamento: discreto/contínuo, unidade (kg, g, litro, un, utensílio), mín./máx., tempo por ciclo ou por unidade | ✅ | Bloco "Ciclos de produção" |
| Utensílio com dimensões e equivalência (1 de 60x70 = 2 de 35x70) | ✅ | Medidas e "Equivalência" |
| Exemplos: masseira, forno turbo, divisora (peso do pedaço), modeladora contínua | ✅ | Todos cadastráveis; estão na demonstração. ⏳ Falta cadastrar as máquinas reais |
| Equipamento principal (gargalo); quantidades em múltiplos dele | ✅ | Chave na ficha; o motor sugere ciclos cheios |

### 3. Ficha técnica por etapas
| Item | Situação | Onde / observação |
|---|---|---|
| Ingredientes, rendimento, peso unitário, capacidade por utensílio | ✅ | Ficha (peso e massa) e Produto da produção (assadeira) |
| Massa base que liga vários produtos | ✅ | Massa base = produto intermediário (decisão do Zé) |
| Etapas ordenáveis (pré-pesagem, corte, higienização, separação, mistura, modelagem, fermentação, forno/fritura) | ✅ | 9 processos; subir e descer etapa |
| Por etapa: equipamentos, utensílios, tempo, mín./máx., profissionais (cargo "um OU outro" e nível) | ✅ | Níveis: os 5 de hoje (decisão do Zé) |
| A ficha interpreta sozinha: ao escolher o equipamento, puxa o ciclo e valida | ✅ | O ciclo aparece; avisos de peso da divisora e de mínimo/máximo da masseira |

### 3.1 Ingrediente × matéria-prima × tabela nutricional
| Item | Situação | Onde / observação |
|---|---|---|
| Ingrediente técnico ligado ao produto de compra e à tabela | ✅ | MER - Ingredientes |
| Várias marcas por ingrediente, com uma principal | ✅ | "Marca principal" |
| TACO | ✅ | Já está no sistema |
| TBCA (principal) | ⏳ | **Falta o arquivo**: alguém se cadastra no site da USP e baixa; eu importo |
| USDA (opcional) | ⏳ | Não feito (opcional); dá para importar se quiserem |
| Guardar a fonte e permitir reimportar/atualizar | 🟡 | A tabela importada guarda o nome e a data; reimportar substitui. A fonte por item entra junto com a TBCA |
| Tabela nutricional por porção e por 100 g, com rendimento e perda de cocção | 🟡 | Por 100 g e por porção (estimativa, sobre o rendimento líquido). **Formato oficial de rótulo** (açúcares, gordura trans, %VD) não sai da TACO: depende da TBCA |

### 4. Fluxo de pedido
| Item | Situação | Onde / observação |
|---|---|---|
| Modelo A (com estoque): loja → estoque → abaixo do mínimo, ordem até o máximo | ✅ | "Repor estoque" (aprovada por alguém, como decidido em 05/11) |
| Modelo B (sem estoque): loja → produção → entrega | ✅ | |
| Abastecimento com ou sem conferência | ✅ | Nenhuma, 1 ou 2 etapas |
| Configurável por produto **e loja**, com perguntas simples | ✅ | Perguntas sim/não e o bloco "Por unidade" |

### 5. Motor de ciclo inteligente
| Item | Situação | Onde / observação |
|---|---|---|
| 1. Agrupar por massa base | ✅ | |
| 2. Converter em massa e em utensílios | ✅ | |
| 3. Somar e validar na masseira; acima do máximo, várias batidas | ✅ | Mínimo conferido por batida |
| 4. Validar no forno: múltiplos do ciclo ou meia assadeira | ✅ | Passo da assadeira (meia); o forno repete a fornada |
| 5. Sugerir a quantidade ideal | ✅ | Soma a fornada entre os produtos; "Usar" |
| 6. Abaixo do mínimo: completar com a mesma massa; senão bloquear e liberar com "estou ciente" (quem e motivo) | ✅ | ⏳ Confirmar quem libera (f) |
| Gerar sozinho a ordem da massa base | ✅ (opção) | Desligado por padrão. ⏳ Rodrigo decide (i) e se desconta a massa em estoque |

### 6. Estimativa de tempo e alocação
| Item | Situação | Onde / observação |
|---|---|---|
| Ciclos por etapa × tempo, em sequência | ✅ | |
| Disponibilidade de equipamentos | ✅ | Um por vez |
| Disponibilidade de profissionais (cargo + nível) | 🟡 | Por cargo (equipe) e com cargo alternativo; o **nível não entra na conta** (a equipe é cadastrada por cargo). ⏳ Falta cadastrar a equipe real |
| Tempo total e cronograma por etapa | ✅ | Mapa de Produção |
| Para o gerente da loja (prazo) e para a produção (o que, em que ordem, com quem) | ✅ | "Pronto por volta de" no pedido; cronograma no mapa |

### 7. Princípios de UX
| Item | Situação | Observação |
|---|---|---|
| Assistentes com perguntas sim/não | 🟡 | As perguntas estão nos cadastros ("Este produto tem estoque?", "Precisa de conferência…?", "Produzir esta massa junto…?"). **Não há um assistente passo a passo separado** (estilo "próximo, próximo") |
| Sugestões automáticas em vez de erros | ✅ | Motor com "Usar" |
| Cadastro simples, complexidade no motor | ✅ | |

### 8. Ordem de desenvolvimento
F1 → F6 seguidas na ordem: ✅ (PRs #162, #163, #166, #171, #173 e #178).

## 4. O que falta para os 100%

**Depende de vocês:**
1. **Decisões do Rodrigo:** (e) regra entre a cozinha e a loja; (f) quem libera "estou ciente"; (g) início do cronograma às 05:00; (i) ligar a massa automática e se ela desconta o estoque da massa; (j) fórmula da margem por canal; (k) custo da ficha × custo de compra. A mensagem está pronta.
2. **TBCA:** baixar o arquivo. Só depois dá para fazer a fonte por item e o rótulo completo.
3. **Cadastros reais:** empresas, máquinas com ciclos, fichas com peso e equipamento principal, equipe e feriados.

**Pode ser feito por mim, se quiserem (não estava pedido como obrigatório):**
4. Um **assistente passo a passo** de configuração do produto (as mesmas perguntas, em sequência).
5. O **nível do profissional** no cronograma (exige cadastrar a equipe por cargo **e** nível).
6. A importação da **USDA** (opcional na especificação).

**Fora do sistema:** emitir a nota fiscal da venda entre unidades (a especificação pede só a configuração).

**Testes:** tudo verde no Chrome (o notebook). No motor do Safari (o iPad) encontrei e corrigi o defeito da escolha em árvore (a setinha fechava a lista).
