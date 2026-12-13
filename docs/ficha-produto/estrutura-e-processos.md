# Ficha do Produto — Estrutura do Produto e Processos Produtivos (plano de implementação)

> **Fonte:** PDF "Ficha do Produto - Estrutura e Processos (Conceito)" (decisões de 09/12/2026), complemento do conceito da Etapa 1.
> **Onde o PDF conflitar com o código ou com especificações anteriores, vale o PDF** (exceto os pontos marcados "pergunta" abaixo).
> **Aprovado pelo Zé em 10/12/2026** ("pegue isso em blocos pra resolver tudo"), para implementar em blocos, cada um em sua sessão, ramo e PR.
> Este arquivo é a **fonte única** do trabalho: cada sessão lê ele inteiro antes de começar e marca aqui o andamento do seu bloco.

Princípio do PDF: **lógica complexa por trás, interface simples na frente** — perguntas curtas, listas para selecionar, cadastros encadeados sem
pontas soltas, cada informação vindo do lugar certo. A ficha **não duplica** dado do cadastro do produto: ela lê e mostra.

---

## 1. Retrato de hoje (confronto com a `main` em 10/12/2026, commit 9bc1235b)

Duas "fichas" no código:
- **Ficha do Produto, Etapa 1** — React + Postgres: `servidor/telas/src/paginas/FichaForm.tsx`, `servidor/shared/src/ficha.ts`, `ficha-regras.ts`,
  `servidor/api/src/fichas/`, tabelas `produtos_regra_pedido`, `produtos_utensilios`, `produtos_producao`, `produtos_estoques_horario`
  (`servidor/db/src/schema/fichas.ts`). Hoje **cria** o produto fabricado (o cadastro de produtos recusa fabricado: `FABRICADO_NA_FICHA`).
- **Ficha Técnica** (etapas, ingredientes, equipamentos, tempos, cargo, nível, rendimento, custo, nutrição) — **site antigo, sem tabela**:
  `dist/producao/telas-fichas.js`, `dominio.js`, `servico.js`, documento `cicluz-producao-v1 › fichas`. É a **entrega 6** da migração
  React (`docs/PLANO_MIGRACAO_REACT_ZE.md`): a Ficha Técnica nova já nasce no formato deste plano.

Outros pontos do confronto que importam:
- Processos: **duas listas** — tabela `tipos_processo` (empresa cadastra; vazia; ligada aos bens por `patrimonio_bem_processos`; usada só na
  Etapa 1, que filtra o equipamento pelo processo) e **9 processos fixos** no código da Ficha Técnica (`dominio.js:14-24`, sem filtro).
- Acompanhamento hoje é **percentual** (0 a 1); nível tem **5 valores** (ajudante, iniciante, intermediário, avançado, especialista) e a etapa
  guarda **cargo + cargo alternativo + nível**. O custo de mão de obra (salário do cargo) e o cronograma (equipe por cargo, `producao_equipe`)
  dependem do cargo da etapa.
- Rendimento: peso bruto **digitado** (o PDF quer a soma dos ingredientes); perda calculada como **líquido − bruto** (sinal invertido).
- Valor sugerido da ficha: `custo × (1 + margem) + 0,01`, **sem** o arredondamento da loja (que já existe em `produto/regras.ts` › `arredondamentoPreco`).
- Ficha salva **sem ingrediente**; ciclo de bases só barra a auto-referência; custo e nutrição **não sobem** da ficha da base (o custo do
  ingrediente é o de compra).
- Ficha pendente barra **todo** pedido à produção (`ficha-regras.ts:163-166`), inclusive o manual.
- Situação da ficha: só `pendente | completa`; **sem prazo**.
- Estoque: **um nível só** (estoqueMin/Max do produto); a base fica fora da reposição; não há cascata.
- Embalagem: o produto tem `materialUso`, a Produção não lê; não há componente "embalagem".
- Nome final: desde 09/12/2026 **sem a marca** (PR #276); o PDF pede "nome + marca da empresa + gramatura" para a **base** (pergunta 6).

---

## 2. Checklist (o que fazer, por assunto)

Legenda da situação: ✅ já existe · 🟡 em parte · 🔄 existe de outro jeito (corrigir) · ⬜ novo. **Bloco** = onde é feito (seção 4).

### 2.1 Cadastro do produto (o que deixa de ser da ficha) — Bloco B
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| B1 | Fabricado nasce no **cadastro de produto / grupo** e pode ser vendido antes de ter ficha | 🔄 nasce na Ficha | Cadastro de produtos aceita fabricado (final ou base); a Ficha deixa de criar produto e passa a **escolher um produto já cadastrado**. Sai o `FABRICADO_NA_FICHA` e o caminho de criar pela Ficha (sem dois caminhos). Produtos fabricados existentes continuam como estão. |
| B2 | **Nome** vem do produto ao selecioná-lo | 🔄 digitado na Ficha | Nome, marca, foto, grupo e gramatura passam a ser do cadastro do produto; a Ficha mostra (só leitura). |
| B3 | **"Como se pede"** (equipamento principal + utensílio, mínimo, múltiplo, máximo, capacidade/hora, só montagem) no cadastro do produto | 🟡 lógica certa, mora na Etapa 1 da Ficha | Levar a seção para o cadastro do produto (etapa própria do fabricado), mesmas tabelas (`produtos_regra_pedido`, `produtos_utensilios`); a Ficha herda e mostra. |
| B4 | **Modelo de pedido** (estoque / direto / estoque de horário + modo) no cadastro do produto | 🟡 mora na Etapa 1 | Mesmo movimento de B3. |
| B5 | **Situação da ficha**: pendente → básica → completa | 🟡 só pendente/completa | Incluir "básica" (CHECK no banco + regra de quando é cada uma: ver pergunta 5). |
| B6 | **Prazo para completar a ficha** de produto já vendido | ⬜ | Campo de prazo + aviso; comportamento ao vencer: **pergunta 5** (não implementar bloqueio sem resposta). |
| B7 | Ficha incompleta: **não gera ordem automática**; pedido manual continua, com aviso | 🔄 barra todo pedido | Corrigir `motivoSemPedido`/RN02 para barrar só a ordem automática. |

### 2.2 Processos e Patrimônio — Bloco A
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| A1 | **Catálogo único de processos** (tabela de domínio, o usuário só seleciona) com a lista inicial: pré-pesar, separar bases, picar, temperar, misturar, dividir, modelar, fermentar, refogar, cozinhar, assar, fritar, aquecer, resfriar, porcionar, montar, decorar, embalar, armazenar | 🔄 duas listas (tabela vazia + 9 fixos no código) | Uma lista só: `tipos_processo` com a carga inicial dos 19 (por empresa, sem apagar o que já existe; casar os 9 grupos antigos com os novos para as fichas antigas). A Ficha Técnica antiga passa a ler da tabela até ser substituída (bloco C). |
| A2 | Cada processo ligado aos **equipamentos** que o executam (no Patrimônio) | ✅ `patrimonio_bem_processos` | Conferir a tela (Patrimônio › "Quais processos este equipamento faz?") com a lista nova. |
| A3 | **Utensílios ligados ao equipamento** (panela 20 L, bowl, balança) | 🟡 `utensiliosIds` no bem e "em quais equipamentos o utensílio entra" | Garantir que a etapa possa listar os utensílios **do equipamento escolhido** (API de leitura para a ficha). |
| A4 | Capacidade mín./máx. de **cada produto** no utensílio/equipamento (panela 20 L → X a Y kg de arroz) | 🟡 ciclos do bem + "quanto cabe em 1" na Etapa 1 | Definir onde mora a capacidade por produto da etapa (proposta: na própria etapa da ficha, campo da etapa — bloco C — lendo o ciclo do bem como sugestão). |
| A5 | Equipamento/utensílio/processo usado em ficha: não exclui, só inativa | ✅ | Manter; estender a regra para a ficha nova (bloco C). |
| A6 | Mudança de capacidade **avisa as fichas afetadas** | 🟡 só aparece ao abrir a ficha | Ao salvar o bem com ciclo/capacidade diferente: listar as fichas que o usam e avisar (aviso na tela do Patrimônio e na lista de fichas). |

#### O que o Bloco A fez (10/12/2026, ramo `claude/ficha-bloco-a-processos-e0b81c`)
- **A1 feito.** Migration **0067** (só `INSERT … ON CONFLICT DO NOTHING`): os 19 processos em cada empresa, com ids fixos
  (`proc-pre-pesar` … `proc-armazenar`); id ou nome (sem diferença de maiúsculas) que a empresa já tem fica como está. Empresa criada
  depois recebe a mesma carga (`inserirProcessosIniciais`). Lista na ordem da produção (os 19 na ordem do PDF; os da empresa depois, por
  nome). A Ficha Técnica antiga lê da tabela (resumo do Patrimônio); a lista fixa de 9 saiu de `dominio.js`. **Par dos 9 grupos antigos**
  (`patrimonio-dominio.ts › PROCESSOS_ANTIGOS`, o 1º nome de cada grupo): pré-pesar → Pré-pesar, picar → Picar, misturar → Misturar,
  assar → Assar, finalizar → Decorar, armazenar → Armazenar, embalar → Embalar; **receber e higienizar não têm par** (pergunta 9). A etapa
  salva **não é regravada**: o valor antigo é lido pelo par e só muda se alguém escolher outro processo. O aparelho que nunca recebeu o
  resumo usa a carga inicial (mesmos ids). Substitui a resposta 7 da P-72 (duas listas).
- **A2 feito.** "Quais processos este equipamento faz?" mostra o catálogo (19 + os da empresa) em colunas, na ordem da produção; o inativo
  marcado continua à vista. Link "Editar o catálogo de processos".
- **A3 feito.** `GET /api/patrimonio/bens/:id/utensilios` (tipos em `shared/patrimonio.ts › UtensiliosDoEquipamento`): os utensílios
  ligados ao equipamento e os que os ciclos dele contam, com a situação e os ciclos do equipamento em cada um. Login e empresa da sessão.
- **A4 proposto** (implementação no bloco C): ver "Capacidade por produto" logo abaixo.
- **A5 mantido e estendido.** Processo continua sem excluir (só inativa; a tela avisa quantas Fichas do Produto e Fichas Técnicas o usam).
  O bem usado só na Ficha Técnica do site antigo também deixou de ser excluído pela lista nova (antes só o site conferia).
- **A6 feito (no Patrimônio).** Salvar o bem com ciclo ou equivalência diferente devolve as fichas que o usam (Ficha do Produto:
  equipamento principal ou utensílio; Ficha Técnica: equipamento de uma etapa) e a lista do Patrimônio mostra o aviso em amarelo. **Não
  feito:** o aviso na lista de fichas (a lista é a de MER - Produtos, do bloco B, e a Ficha Técnica nova é do bloco C): fica para o C, que
  pode comparar a data da última mudança do ciclo com a da ficha.

#### A4 — Capacidade por produto (proposta para o bloco C)
- **Onde mora:** na **etapa** da Ficha Técnica nova (tabela das etapas do bloco C): `capacidade_min`, `capacidade_max`, `capacidade_unidade`
  (kg, l, un ou "utensílio") e o `utensilio_id` da etapa. A ficha é de um produto, então a etapa já é "por produto": panela 20 L → 8 a 12 kg
  de arroz nesta ficha, outro valor na ficha do feijão.
- **De onde vem a sugestão:** ao escolher o equipamento e o utensílio, a tela preenche com o ciclo do bem
  (`GET /api/patrimonio/bens/:id/utensilios › ciclos`; ciclo em kg ou litro: o do próprio bem) e a pessoa ajusta para o produto.
- **Sem campo repetido:** na etapa cujo equipamento e utensílio são os do "Como se pede" (B3, `produtos_regra_pedido` +
  `produtos_utensilios.quantidade`), a capacidade vem de lá, só leitura.
- **Quem lê:** o motor de ciclo (C15) lê da etapa; sem valor na etapa, cai no ciclo do bem (como hoje). Mudar o ciclo do bem avisa (A6) e
  não reescreve a etapa.

### 2.3 Estrutura do produto (componentes) — Bloco C
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| C1 | **Componentes**: ingrediente (obrigatório), massa, recheio, cobertura, embalagem; **tabela de domínio extensível** | 🔄 "parte" fixa de 4 valores na etapa | Tabela `ficha_componentes` (domínio por empresa, carga inicial dos 5) + estrutura da ficha `ficha_estrutura` (componente, item = insumo comprado ou produto base, quantidade, unidade kg/l/un). |
| C2 | **Embalagem** entra no custo e **não** na nutrição | ⬜ | Componente embalagem; custo soma, nutrição ignora (pergunta 4). |
| C3 | **Decoração** não é componente (é etapa); **calda/molho** é base que entra como recheio ou cobertura | ⬜ | Só regra de tela/ajuda. |
| C4 | Alvo **"produto montado"** nas etapas depois da montagem | ⬜ | Valor do alvo da etapa. |
| C5 | **Base dentro de base** em qualquer profundidade; custo, peso e nutrição **sobem** das fichas de baixo | 🟡 só o peso sobe | Custo do item que é base = custo da ficha da base (por kg/unidade de rendimento); nutrição idem; a ordem de produção desce todos os níveis. |
| C6 | **Bloquear referência circular** (direta ou indireta) ao salvar | 🟡 só auto-referência | Regra no shared + conferência no servidor (percorre a estrutura). |
| C7 | **Ficha sem ingrediente não salva** | 🔄 salva | Regra no shared + servidor. |
| C8 | **Nome da base** = nome + marca da empresa + gramatura ("Arroz Pralis 200 g") | 🔄 nome final sem marca (09/12) | **Pergunta 6 respondida (10/12): com a marca, só na base.** Montar o nome da base com a marca da empresa e a gramatura da ficha. |

### 2.4 Ordem da ficha, etapas e bloco da etapa — Bloco C
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| C9 | **Ordem**: produto → estoque → estrutura → etapas → rendimento → resumo | 🔄 3 telas, sem "estrutura", rendimento antes | Ficha Técnica nova (React + tabelas) nessa ordem; a Etapa 1 e a Ficha Técnica antiga viram uma Ficha só. Sai a tela antiga `telas-fichas.js` (entrega 6 da migração). |
| C10 | **Etapas automáticas**: pré-pesagem (gerada dos insumos, sempre a 1ª) e "separar as bases" (produto final montado com bases, puxando do estoque de bases) | ⬜ | Geradas pela regra ao salvar/abrir; não editáveis no processo, só no tempo/acompanhamento. |
| C11 | Bloco da etapa: **processo** (catálogo; filtra equipamentos) | 🔄 lista fixa, sem filtro | Ler do catálogo (A1) e filtrar equipamentos pelo processo. |
| C12 | **Componente alvo** | ⬜ | Do C1/C4. |
| C13 | **Ingredientes da etapa** = subconjunto da estrutura | 🔄 ingredientes moram na etapa | Estrutura é a lista; a etapa só marca quais itens entram nela. |
| C14 | **Equipamentos** (filtrados pelo processo) e **utensílios** (ligados ao equipamento) | 🟡 qualquer bem | A3 + C11. |
| C15 | **Capacidade** mín./máx. do produto no utensílio/equipamento principal da etapa; converter o pedido em quantidade e mostrar quantos ciclos/panelas — **só informa, não arredonda** | 🟡 motor de ciclo (P-71 F5) e avisos da masseira | Capacidade na etapa; o motor de ciclo lê dela; contínuo por hora (incluir `capacidadeHora` no motor). |
| C16 | **Acompanhamento** com / sem / parcial (+ minutos presos no parcial) | 🔄 percentual | Trocar; converter os dados antigos (100% = com; 0% = sem; resto = parcial). Minutos presos: **pergunta 2**. |
| C17 | **Tempo da etapa** | ✅ `tempoMin` | **Pergunta 1 respondida (10/12): por ciclo.** Tempo e capacidade do ciclo vêm do bem no Patrimônio; a quantidade dá o nº de ciclos. Etapa sem equipamento de ciclo: pergunta 1a. |
| C18 | **Tarefas de apoio** (organizar, higienizar, separar…, cada uma com tempo e escopo equipamento/utensílio/ingrediente), separadas do tempo de produção | ⬜ | Lista na etapa; entra no tempo da pessoa e no custo de mão de obra. |
| C19 | **Nível profissional mínimo** (iniciante / intermediário / avançado) — sem cargo na etapa | 🔄 5 níveis + cargo na etapa | Depende do bloco E (nível no cargo). **Pergunta 7** (5 → 3). |

### 2.5 Rendimento, resumo e preço — Bloco C
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| C20 | **Peso bruto** = soma dos ingredientes (calculado) | 🔄 digitado | Calcular da estrutura. |
| C21 | **Peso final / drenado, já frio** (informado) e **unidades de pedido** que rende | ✅ | Manter, no final da ficha. |
| C22 | **Perda de cocção** = bruto − final | 🔄 sinal invertido | Corrigir. |
| C23 | **Resumo**: tempo total (produção + apoio) **separado por acompanhamento**; **todos** os equipamentos e utensílios | 🟡 tempo total e principal | Completar. |
| C24 | **Custo e valor de venda por unidade de pedido e por quilo** | 🟡 por unidade | Incluir por quilo (regra de 3 pela gramatura). |
| C25 | **Valor de venda** = custo + margem pontual do produto, senão do grupo, **com o arredondamento da loja** | 🔄 custo × (1+margem) + 0,01 | Usar `calcularPrecoVenda` / `arredondamentoPreco` do cadastro de produtos (fonte única). Fórmula de dinheiro: mostrar ao Zé antes. |

### 2.6 Estoque da base e estoque em cascata — Bloco D
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| D1 | Primeira pergunta da base: **trabalha com estoque ou é produzido direto?** | ⬜ base sempre com estoque | Pergunta na ficha da base (e caminho "base direto" no motor de pedidos). |
| D2 | **Estoque em cascata**: níveis com ordem, nome (congelado, resfriado…), mín./máx., patrimônio onde fica, setor, tempo de alimentação (descongelamento) | ⬜ um nível só | Tabela de níveis por produto; o mín./máx. do produto vira o do último nível (sem perder o que existe). |
| D3 | Regras: resfriado abaixo do mín. → **pede transferência** do congelado; congelado abaixo do mín. → **ordem de produção** da base; a transferência considera tempo de alimentação e **consumo por hora** | ⬜ | Motor de pedidos/reposição; consumo por hora depende da RN14 (P-75) — sem ela, usar a venda média já existente ou deixar a antecedência só pelo tempo de alimentação (decidir no bloco). |
| D4 | **Avisar** se o máximo do nível não cabe na capacidade do equipamento | ⬜ | Aviso ao salvar. |

### 2.7 Nível profissional e quem executa — Bloco E
| # | Item | Hoje | O que fazer |
| - | ---- | ---- | ----------- |
| E1 | **Nível no cargo** (ajudante = iniciante, cozinheiro = intermediário, chef = avançado) | ✅ feito (0079) | Campo no cadastro de cargos. **Cadastro de cargos é do DP (Marco): alinhar com ele antes.** |
| E2 | **Quem pode executar** = cargos ligados ao produto/setor (ficha do cargo, organograma) × nível ≥ mínimo da etapa | ✅ feito | Regra no shared; cronograma e custo de mão de obra passam a escolher o cargo por ela (sem cargo fixo na etapa). |
| E3 | Custo de mão de obra sem cargo na etapa | 🟡 "Cargo para o custo" até a pergunta 8 | Definir qual salário vale (menor cargo apto? média?) — **pergunta 8**. |
| E4 | Nível ajusta o tempo da etapa | ⬜ | **Pergunta 3 respondida (10/12): sim, o nível muda o tempo.** Falta o tamanho do ajuste (pergunta 3a); sem ele, não altera. |

#### O que o Bloco E fez (11 e 13/12/2026, ramo `claude/ficha-bloco-e-nivel-cargo-a2a1ef`; decisão registrada na P-92)
- **E1 feito** (proposta aprovada pelo Zé em 11/12 e pelo Marco em 13/12; SQL aprovado pelo Zé em 13/12): linha **"Nível profissional"** no
  cadastro do cargo, depois de "Categoria" (vazio = "Não se aplica"; os 5 de hoje), gravada na chave `nivel` do cargo (documento de sempre,
  sem migração no aparelho). Migration **0079** (`cargos.nivel` com CHECK e `cargos.cargo_id` = o id que os postos do DP guardam, para ligar
  por id); a projeção de cargos passou para a versão 2 e refaz a tabela na subida. A coluna "Nível" na lista de cargos não entrou (o Marco decide).
- **Uma escala só:** `servidor/shared/src/producao/quem-executa.ts` (`NIVEIS_PROFISSIONAIS`, `NOMES_NIVEL_PROFISSIONAL`); a etapa da Ficha
  Técnica (`NIVEIS_ETAPA`) e o cadastro do cargo (pela cópia `dist/dp/cargos-regras.js`) leem dela. Saiu a lista `NIVEIS` do `dominio.js`.
- **E2 feito:** regra `quemPodeExecutar` + `cargosLigados` (posto no setor responsável ou nos `lugarIds` do produto, pelo id; só o próprio
  lugar). A lista das fichas técnicas devolve `cargosPorProduto`. Na Ficha Técnica, cada etapa mostra **"Quem pode fazer: …"** (ou o aviso
  quando ninguém ligado tem o nível). No site, a ficha do motor leva `cargosAptos` (sem cargo fixo), a ordem nova os copia, o **cronograma**
  escolhe a pessoa entre eles (equipe por cargo, como antes) e o **Mapa** mostra "nível: cargos". A ordem gravada antes continua com o cargo dela.
- **E3 até onde a pergunta 8 deixa:** o custo continua com o salário do cargo da etapa, agora chamado **"Cargo para o custo"** (só serve ao
  custo); quem faz a etapa sai do nível. Nenhuma fórmula de dinheiro mudou. Com a resposta da 8, o campo sai e o custo passa a usar a regra dela.
- **E4 aguardando** a pergunta 3a: o nível não muda nenhum tempo.
- Decisões técnicas, para o Zé conferir: etapa sem mínimo = qualquer cargo ligado faz; com mínimo, cargo sem nível não faz; ninguém ligado =
  o cronograma não espera por gente; o produto antigo sem `lugarIds` fica só com o setor responsável (o site também acha lugares pelo nome; o
  servidor liga só por id).

#### E1 — Proposta para o Marco: nível profissional no cargo (ok do Zé em 11/12/2026; **aprovada pelo Marco em 13/12/2026**, pelo Zé: "o Marco aprovou a proposta do nível no cargo, pode seguir")
- **O campo:** "Nível profissional" no cargo, **opcional**. Vazio = "não se aplica" (caixa, gerente, limpeza: quem não executa etapa de
  ficha). Valores: a escala que a etapa usa — **hoje os 5** (ajudante, profissional iniciante, intermediário, avançado, especialista; P-71
  (4)). Se o Rodrigo responder a pergunta 7 com 3 níveis, a lista do cargo encolhe junto, e os cargos que estiverem em ajudante ou
  especialista entram na resposta da pergunta 7 (nada se perde: o valor fica guardado).
- **Na tela:** cadastro do cargo (Cadastros Geral Colaboradores › DES - Cargos C/Salários › abrir cargo), seção **Dados do cargo**, uma
  linha nova **"Nível profissional"** (lista para escolher) logo depois de "Categoria". Na lista dos cargos, **opcional**: uma coluna
  "Nível" das recolhíveis (o Marco decide se entra).
- **No banco e no aparelho:**
  - o cargo continua no documento de sempre (`cicluz-cargos-v1`; os 32 de referência pela alteração em `cicluz-cargos-referencia-v1`):
    só ganha a chave `nivel` (texto). Cargo sem a chave = sem nível. **Nenhum dado existente muda; sem migração no aparelho** (a gravação
    `gravarCargo` já guarda campo novo);
  - na tabela `cargos` (a projeção do documento): **uma coluna nova** `nivel text` (pode ficar vazia) com CHECK dos valores, lida em
    `projecoes/estrutura.leitura.ts › lerCargos`. Valor fora da lista vira vazio na tabela (não derruba a projeção dos outros cargos; o
    documento guarda o que veio). Migration de 2 linhas (`ALTER TABLE "cargos" ADD COLUMN "nivel" text;` + o CHECK), número livre no dia
    (hoje seria 0073; o C usa a 0072 e o D pega outro), **SQL mostrado ao Zé antes**.
- **Não muda:** quem edita cargos (o mesmo de hoje), o salário (continua do cargo, P-80), nomes, ids e postos.
- **Pergunta para o Marco (P-80):** o nível é **separado do degrau da carreira** (proposta: sim — a carreira tem de 1 a 10 degraus livres,
  nem todo cargo está numa carreira e o nível só serve à produção). Se ele preferir tirar o nível do degrau, a proposta muda.

---

## 3. Perguntas abertas (para o Rodrigo; o Zé encaminha). Nenhum bloco inventa a resposta.
1. **Tempo da etapa**: por ciclo/lote (20 min por panela), por quantidade (min/kg) ou os dois conforme o equipamento?
   - **RESPONDIDA (Zé, 10/12/2026): por ciclo.** "Ciclo é cadastrado no patrimônio e a quantidade define o número de ciclos." O ciclo (a
     capacidade e o tempo) é do bem no Patrimônio (`ciclos[].minimo`, `maximo`, `tempoMin`); a quantidade da etapa diz quantos ciclos;
     tempo da etapa = nº de ciclos × tempo de um ciclo. Como o mesmo forno assa produtos em tempos diferentes, a etapa guarda o tempo e a
     capacidade **deste produto** por ciclo, já preenchidos com os do bem (proposta A4); é o que o motor já faz (`tempoMin × lotes`).
   - **1a (aberta):** e a etapa **sem equipamento de ciclo** (pré-pesar, picar, montar)? O tempo é informado na etapa, por lote, como hoje?
2. **Acompanhamento parcial**: informar os minutos em que a pessoa fica presa?
3. **Nível profissional** altera o tempo da etapa?
   - **RESPONDIDA (Zé, 10/12/2026): sim.** "Um profissional iniciante demora mais a fazer algo que um experiente."
   - **3a (aberta):** quanto muda? Falta o tamanho do ajuste por nível (ex.: iniciante +X%, avançado −Y%) e de qual nível é o tempo
     cadastrado (o do nível mínimo da etapa?). Sem esse número, o Bloco E guarda o nível e **não** altera o tempo.
   - **Aguardando (Bloco E, 11/12/2026).** E4 não foi feito: nenhum tempo muda pelo nível até a resposta.
4. **Embalagem**: fica na estrutura (decisão atual do PDF) ou só numa etapa "embalar"?
5. **Prazo da ficha** de produto já vendido: valor padrão e o que acontece quando vence (alerta? bloqueio da ordem automática?). E quando a ficha é "básica" (o mínimo para produzir) × "completa"?
   - **Aguardando (Bloco B, 10/12/2026).** Feito sem inventar: o banco e as telas aceitam "básica" (0066), mas **nenhum produto fica
     básica** até a resposta (Zé, 10/12: "só preparar"); continua completa = Como se pede + ficha técnica ativa, senão pendente. O prazo é
     um campo opcional, **sem valor padrão**, no Como se pede do cadastro; vencer o prazo **só avisa** (lista, cadastro e Ficha), não trava.
   - Sugestão para o Rodrigo decidir: básica = tem o Como se pede e falta a ficha técnica (é o que hoje já deixa pedir à mão, B7).
6. **Nome com a marca da empresa** ("Arroz Pralis 200 g"): vale o PDF ou a decisão do Zé de 09/12 (nome final sem marca)? Só para o produto base?
   - **RESPONDIDA (Zé, 10/12/2026): pode ser com a marca** no produto base: "Arroz Pralis 200 g" = nome + marca da empresa + gramatura
     (seção 2.3 do PDF). O nome continua sem número; a gramatura vem do rendimento/porcionamento da ficha. **Substitui**, só para o produto
     base, a regra de 09/12 (nome final sem a marca, PR #276), que continua valendo para o produto comprado e o fabricado final.
     Implementação: Bloco C (C8), junto da gramatura que sai da ficha.
7. **Níveis**: passar de 5 (ajudante, iniciante, intermediário, avançado, especialista) para 3 — como ficam as fichas que usam ajudante e especialista?
   - **Aguardando (Bloco E, 11/12/2026).** A regra "quem executa" compara pela posição na escala e vale para os 5 e para os 3; o nível do
     cargo (E1) nasce com os 5 de hoje (P-71 (4)). Com a resposta: só a lista encolhe e as fichas e cargos em ajudante/especialista seguem a regra dela.
8. **Custo de mão de obra** sem cargo na etapa: qual salário entra (o menor cargo apto, a média dos aptos, outro)?
   - **Aguardando (Bloco E, 13/12/2026).** O custo continua com o salário do cargo da etapa ("Cargo para o custo") até a resposta. A
     regra já devolve a lista dos aptos com o nível de cada um; a fórmula de dinheiro será mostrada ao Zé antes de aplicar.
9. **Receber / conferir** e **Higienizar / organizar** (dois dos 9 grupos antigos da Ficha Técnica) não estão entre os 19 processos do PDF.
   Viram **tarefas de apoio** (C18), processos novos do catálogo, ou saem? *(Bloco A, 10/12/2026: aguardando. Até lá, a etapa antiga com
   um deles guarda o valor e aparece como "lista antiga"; nada se perde.)*

10. **Consumo por hora da cascata (RN14, P-75)**: de onde sai o consumo por hora que antecipa a transferência (venda média, histórico
    do mesmo dia da semana, a soma das fichas dos finais pedidos)? *(Bloco D, 11/12/2026: aguardando. Sem ele o consumo conta zero: a
    transferência sai quando o nível fica abaixo do mínimo, contando o que já está chegando. A regra já aceita o número quando vier.)*
11. **Cascata no produto final** com estoque (ex.: pão congelado → assado)? *(Bloco D: hoje só a base, como diz o PDF, seção 6.)*
12. **Quem faz a transferência** entre níveis: vira tarefa na Agenda de alguém (setor do produto)? *(Bloco D: hoje aparece em
    MER - Pedidos de Produção, "Transferir entre níveis", e a pessoa registra a feita em MER - Estoque em Cascata.)*
13. **Modo da ordem de produção da base** com cascata (automático, semiautomático ou manual, resposta 9 da P-72)? *(Bloco D: a base não
    tem a escolha do modo no Como se pede; vale o padrão de hoje para "sem modo", o semiautomático: a sugestão espera o aval.)*
14. **Freezer com vários produtos**: o aviso de capacidade (D4) confere produto a produto. Deve somar os máximos de todos os produtos
    guardados no mesmo bem?
15. **Contagem da base com cascata**: o Compras guarda o total da base (todos os níveis). A contagem de um nível de cima (ex.: o
    congelado) diz quanto do total está nele, e a perda é lançada no Compras (o total). É assim, ou a perda contada no congelado sai sozinha
    do total? *(Bloco D: hoje a contagem só redistribui entre os níveis e a tela avisa "perda se lança no Compras".)*

Enquanto não houver resposta, cada bloco implementa o que não depende dela e deixa o ponto anotado aqui como "aguardando".

---

## 4. Blocos (cada um: sessão própria, ramo próprio, PR, testes; publicar só com autorização)

| Bloco | Conteúdo | Depende de | Pode rodar junto com |
| ----- | -------- | ---------- | -------------------- |
| **A — Processos e Patrimônio** | A1–A6 | — | B |
| **B — Cadastro do produto** | B1–B7 | — | A |
| **C — Ficha Técnica nova (React + tabelas) = entrega 6 da migração** | C1–C25 (pode virar C1 dados/servidor, C2 tela, C3 ligar a Produção do site) | A e B publicados | — |
| **D — Estoque em cascata** | D1–D4 | C | E |
| **E — Nível no cargo e quem executa** | E1–E4 | C (e alinhamento com o Marco) | D |

Ordem do PDF: patrimônio → catálogo de processos → cadastro de produto → ficha (A e B em paralelo, depois C, depois D e E).

### 4.1 Regras para toda sessão de bloco
- Ler **este arquivo inteiro**, o `CLAUDE.md` (inclusive a seção 7), `DESIGN_SYSTEM.md`, `UI_CHANGE_PROCESS.md` e `PROJECT_BRAIN/11` (P-71 a P-76) antes de codar.
- Trabalhar **só no seu ramo / pasta** (worktree própria). Não mexer na pasta `Pralis-Sistema` (ramo do Zé) nem em `Pralis-Sistema-fix` (entrega 5).
- Tela nova em **React + TypeScript**; regra no `servidor/shared` (fonte única; o site usa cópia gerada quando precisar); dado novo em **tabela**; Zod no servidor; toda rota confere login, cargo e empresa.
- **SQL de migration: mostrar ao Zé e esperar o "aprovo"** antes de aplicar. Antes do PR, `git fetch` e conferir se o **número da migration** ainda está livre (outras sessões e o DP pegam números no mesmo dia); se não, renumerar.
- **Fórmula de dinheiro** (custo, preço): mostrar ao Zé antes.
- Nada de dois caminhos: o caminho antigo sai na mesma entrega. Dados do aparelho são sagrados: mudou formato ⇒ migração sem perder nada.
- Testes: vitest do servidor (inteiro, em segundo plano), testes de navegador do que tocou, 320/390/1024 claro e escuro.
- **Publicar (merge + Redeploy no Coolify) só com autorização do Zé**, uma PR por vez.
- Ao terminar, **marcar o andamento na seção 5 deste arquivo** (no próprio PR do bloco).
- Linguagem simples com o Zé, em português, começando pelo resultado.

---

## 5. Andamento
| Bloco | Situação | Sessão / ramo / PR |
| ----- | -------- | ------------------ |
| Documentação | feita (10/12/2026) | ramo `docs/ficha-estrutura-processos` |
| A | **publicado** (10/12/2026). A1, A2, A3, A5, A6 feitos; A4 proposto; pergunta 9 aguardando. Migration 0067 | ramo `claude/ficha-bloco-a-processos-e0b81c`, PR #290 |
| B | **publicado** (10/12/2026). B1–B4 e B7 feitos; B5 e B6 feitos até onde a pergunta 5 deixa (ver 5.1) | ramo `claude/ficha-bloco-b-cadastro-faea45`, PR #291, migration 0066 |
| C | **C1 publicada** (#304, 0072). **C2 (#306) e C3 feitas, PRs abertas**, para publicar juntas (Zé). Ver 5.4 | ramos `feat/ficha-bloco-c2` e `feat/ficha-bloco-c3` |
| D | **D2, D3 e D4 feitos** (11/12/2026), PR aberta, falta publicar com o aval do Zé. **D1 aguarda** a combinação com o Bloco C (a C1 já está na `main`; a pergunta entra na tela da C2). Migration 0073; perguntas 10 a 15 (ver 5.2) | ramo `claude/ficha-bloco-d-cascata-3e025c` |
| E | **feito, PR aberta** (13/12/2026). E1 (0079) e E2 feitos; E3 até onde a pergunta 8 deixa ("Cargo para o custo"); E4 aguarda a 3a; pergunta 7 anotada. Ver 2.7 e P-92 | ramo `claude/ficha-bloco-e-nivel-cargo-a2a1ef` |

### 5.1 Bloco B — o que foi feito, o que foi decidido no caminho e o que fica aguardando (10/12/2026)
**Feito:**
- **B1** — o fabricado (final ou base) nasce em MER - Produtos (Novo produto › Produto de fabricação própria): "final ou base?" escolhe o
  grupo FAB. PRÓPRIA PROD FINAL ou BASE; pode ser salvo **sem o Como se pede** (vendido antes de ter a ficha). Saíram o `POST /api/fichas`,
  o `PUT /api/fichas/item/:id`, o `FABRICADO_NA_FICHA`, o `CAMPO_DA_FICHA` e o "modo Ficha" do cadastro (Etapas 2 a 4 abertas pela Ficha).
  A Ficha (`/novo/fichas/nova`) abre **escolhendo um fabricado já cadastrado** e `/novo/fichas/<id>` só mostra. Os fabricados que já
  existiam continuam como estão (nenhum dado mudou).
- **B2** — nome, marca, foto, situação, grupo (pelo papel) e peso da unidade (gramatura) se editam no cadastro; a Ficha mostra.
- **B3/B4** — etapa **Como se pede** no cadastro do fabricado (como fica pronto, equipamento e utensílios, mínimo, múltiplo, máximo,
  capacidade por hora, só montagem; setor responsável, modelo de pedido e modo, estoque mín./máx., pedido da loja, janela, horário limite,
  estoques de horário). Gravado **na mesma transação do produto** (`POST/PUT /api/produtos` com `comoSePede`), nas mesmas tabelas.
- **B5** — situação com três valores no banco e nas telas (pendente, básica, completa); quando vale "básica" espera a pergunta 5.
- **B6** — `produtos.prazo_ficha` (opcional) no Como se pede; aviso na lista, no cadastro e na Ficha; vencer **não trava** (pergunta 5).
- **B7** — `motivoSemPedido` só barra quem não tem o Como se pede; `motivoSemOrdemAutomatica` barra a ficha incompleta na ordem que o
  sistema gera sozinho (reposição automática e semiautomática, pedido fixo do estoque de horário, ordem da massa do base); o pedido manual
  mostra `avisoFichaIncompleta`.

**Decidido no caminho (regra técnica, sem inventar regra de negócio — o Zé confere na PR):**
- Comprado ↔ fabricado continua **sem trocar pelo grupo** (era assim antes: `ORIGEM_NAO_MUDA`); o fabricado troca só entre final e base,
  com o Como se pede revisado junto e, para base, sem local de venda e promoção (`BASE_COM_VENDA`, como na Ficha).
- A **agenda de pedidos** conta como pedido manual (nasce "para fazer" e uma pessoa envia).
- A ordem de produção ainda **precisa da ficha técnica** (é dela que saem as etapas): com a ficha pendente o pedido manual passa, mas o que
  tiver de ser produzido sem ficha técnica continua recusado com "ainda não tem ficha técnica" (só o que sai do estoque segue). Muda no Bloco C.
- A unidade de estoque do fabricado novo com o Como se pede é a do pedido (kg → KG, un → UN), como nascia na Ficha; sem o Como se pede, a
  do "Em quê?" do peso.
- O setor responsável passou a ser conferido pelo cadastro (tem de existir na árvore de áreas e setores), como a Ficha fazia.
- E2.04 (o final tem preço maior que zero) continua valendo só quando alguém troca o preço; "sem preço" (vazio) e 0 contam igual, para o final ainda sem preço poder salvar o Como se pede.

**Aguardando:** pergunta 5 (quando é básica; valor padrão do prazo e o que acontece ao vencer). A pergunta 6 foi respondida em 10/12
(nome da base com a marca) e vai para o Bloco C.

### 5.2 Bloco C — plano (10/12/2026, ramo `feat/ficha-bloco-c`; aguarda o "aprovo" do Zé no SQL e nas fórmulas)
**Três PRs, nesta ordem** (cada uma com testes; a tela antiga sai na C2, junto com a nova — sem dois caminhos):
1. **C1 — Dados e servidor.** Migration **0072** (7 tabelas + carga dos 5 componentes); regras no `servidor/shared` (`ficha-tecnica.ts`:
   Zod, validação, etapas automáticas, peso bruto, perda, ciclos, conversão do formato antigo e o adaptador para o motor do site); API
   `/api/producao/fichas-tecnicas` (listar, ler, criar, editar, duplicar, padrão, inativar/excluir sem uso) e `/api/producao/componentes`;
   cópia única das fichas do documento na primeira leitura; a situação da Ficha do Produto ("completa") e o uso do processo passam a ler a
   tabela; empresa nova recebe os componentes.
2. **C2 — Tela React e a Produção do site.** `/novo/fichas/<produto>/tecnica` na ordem do PDF: produto (só leitura) → estrutura → etapas →
   rendimento → resumo (a pergunta do estoque é do Bloco D). Porta `dist/producao/fichas-api.js` (cache por empresa): ordens, cronograma,
   motor de ciclo, custo e nutrição do site leem a tabela pelo adaptador. Saem `telas-fichas.js` e o salvar/duplicar/padrão/excluir do
   `servico.js`.
3. **C3 — Contas novas.** Custo, peso e nutrição sobem das bases (C5); preço com o arredondamento da loja (C25); custo e valor por unidade e
   por quilo (C24); resumo por acompanhamento e com as tarefas de apoio (C23); capacidade por produto na etapa no motor (C15); o aviso da A6
   na lista de fichas.

**Tabelas (0072):** `producao_componentes` (lista por empresa, ids `comp-*`); `producao_fichas_tecnicas` (produto, nome, padrão, ativa,
rende, faixa de produção, peso final frio, peso por unidade, porção; uma padrão por produto no banco); `producao_ficha_estrutura`
(componente, produto, quantidade, unidade); `producao_ficha_etapas` (automática, processo do catálogo ou chave antiga, alvo = componente
ou vazio para "produto montado", local, instrução, faixa, gargalo — um por ficha no banco —, capacidade mín./máx./unidade, tempo por
ciclo, acompanhamento com/sem/parcial, minutos presos, nível, cargo); `producao_ficha_etapa_itens` (que linhas da estrutura entram na
etapa); `producao_ficha_etapa_bens` (equipamentos e utensílios, um principal por etapa); `producao_ficha_etapa_apoio` (tipo, escopo, tempo).

**Cópia das fichas antigas (nada se perde; o documento fica):**
- Cada ingrediente de cada etapa vira uma linha da **estrutura** (componente Ingrediente; o produto que é a massa base vira Massa) e fica
  marcado na etapa de onde veio.
- Etapa com **vários equipamentos/tempos** (ex.: masseira 5 min na velocidade 1 e 10 min na 2) vira **uma etapa por linha**, na mesma ordem,
  com o mesmo processo; a faixa de cada uma é a da etapa cruzada com a da linha. Assim cada tempo, acompanhamento, cargo e nível continua igual.
- **Acompanhamento:** 100% → com; 0% → sem; o resto → parcial com **minutos presos = tempo × percentual** (o tempo da equipe fica igual).
- "Parte do produto" vira o **alvo** (massa, recheio, cobertura, ingrediente); "não se aplica" vira produto montado.
- Processo: pelo par do catálogo (Bloco A); receber e higienizar ficam como chave antiga (pergunta 9).
- Massa base fora dos ingredientes (o aviso que a ficha antiga já dava): fica anotada na ficha como pendência, sem inventar quantidade.

**Regras novas (C1):** ficha sem ingrediente não salva; base que usa a si mesma, direta ou indiretamente, não salva; o equipamento da etapa
tem de fazer o processo dela (o de antes, gravado, continua até alguém trocar); **pré-pesagem** automática quando há insumo comprado (1ª
etapa, com os insumos) e **separar as bases** quando há produto base (com as bases); na automática só se mexe em tempo, acompanhamento,
nível e apoio. Perda de cocção = bruto − final (positiva). Peso bruto = soma da estrutura em kg, sem a embalagem (que também não entra na
nutrição, só no custo).

**Fórmulas de dinheiro (mostrar ao Zé antes — C3):**
- Custo do item **insumo** = quantidade na unidade do estoque × custo da unidade (C1, como hoje). Custo do item **base** = quantidade × custo
  por unidade da ficha padrão da base (custo total ÷ rende), descendo quantos níveis houver.
- Mão de obra = Σ minutos da pessoa × custo do minuto do cargo (C2, como hoje); minutos da pessoa = tempo (com) | minutos presos
  (parcial) | 0 (sem), por ciclo × nº de ciclos, **mais as tarefas de apoio**.
- Energia = como hoje (C3). Total = C1 + C2 + C3 (C4).
- **Valor de venda sugerido** = custo por unidade × (1 + margem), margem do produto ou, sem ela, a do grupo, **arredondado para cima no
  passo da loja** (`calcularPrecoVenda`, a mesma do cadastro de produtos). Sai o "+ R$ 0,01" da planilha.
- **Por quilo** = valor por unidade × 1000 ÷ gramatura da unidade em g (peso final ÷ rende; sem peso final, o peso por unidade).

### 5.3 Bloco D — estoque da base e estoque em cascata (11/12/2026, ramo `claude/ficha-bloco-d-cascata-3e025c`)
**Feito:**
- **D2** — migration **0073**: `produtos_estoque_niveis` (ordem, nome, mínimo, máximo, bem do Patrimônio, setor da árvore, tempo de
  alimentação em horas) e `produtos_estoque_niveis_movimentos` (saldo por nível). Os níveis são gravados **com o produto**
  (`POST/PUT /api/produtos`, campo `estoqueNiveis`, mesma transação do Como se pede). Tela: Como se pede do **produto base**, bloco
  **Estoque da base** ("Usar estoque em cascata", um quadro por nível, "+ Nível antes do …", "Tirar a cascata").
  **O mínimo e o máximo do produto viram os do último nível sem mover nada:** o último nível não guarda mínimo e máximo na tabela, lê os
  do cadastro (`dados.estoqueMin/estoqueMax`, fonte única da P-71 b, os mesmos campos de antes). Produto sem cascata não muda.
- **D3** — regras em `servidor/shared/src/estoque-cascata-regras.ts` (cópia do site `dist/producao/estoque-cascata-regras.js`):
  saldo por nível (os de cima pelos movimentos; o último = saldo do Compras − os de cima; o que entrou por transferência fica "chegando"
  até o fim do tempo de alimentação); nível abaixo do mínimo pede **transferência** do anterior até o máximo, no máximo o disponível; o
  **nível 1** abaixo do mínimo pede a **ordem de produção** (reposição, contando o que já está em produção). Ligado ao motor do site
  (`servico.js`): a reposição do nível 1 aparece em MER - Pedidos de Produção › Repor estoque (no modo da Ficha), a seção
  **Transferir entre níveis** lista as transferências pedidas e a ordem pronta entra no nível 1 no servidor (`/api/estoque-cascata/entradas`,
  sem internet manda depois). Tela nova **MER - Estoque em Cascata** (`/novo/estoque-cascata`, Lançamentos Produção): saldo de cada
  nível, "Transferi" e a contagem dos níveis de cima. **Consumo por hora: aguardando a RN14 (pergunta 10)** — conta zero.
- **D4** — aviso (não trava) no quadro do nível quando o máximo não cabe no bem: capacidade pelos ciclos do bem (kg, g, unidade,
  utensílio pelo "quanto cabe" do Como se pede; un ↔ kg pelo peso da unidade). Litro ou bem sem capacidade: avisa que não deu para conferir.

**Decidido no caminho (regra técnica, sem inventar regra de negócio — o Zé confere na PR):**
- A cascata é **só do produto base** (PDF, seção 6) e tem **2 níveis ou mais** (um só é o estoque de sempre); até 9.
- O último nível é sempre o estoque do produto: nível novo entra **antes** dele. Nível de cima só sai da cascata com **saldo zero**
  (transferir ou contar zero antes). O nível 1 não tem tempo de alimentação (é a produção que abastece).
- A **base com cascata trabalha com estoque**: a massa não sai mais junto do pedido dos finais (`criarOrdensDaMassa` pula); quem a produz é
  a reposição do nível 1. A base sem cascata continua exatamente como antes. *(Isso encosta no D1: a pergunta "trabalha com estoque ou
  é produzido direto?" da ficha vai formalizar os dois caminhos.)*
- Transferir, contar e registrar a entrada: quem vê as fichas, menos a conta de posto do caixa (como o estoque de horário do dia).
- **Pré-mortem (revisor sênior, 11/12) corrigido:** a cascata conta na **unidade de estoque** (KG ou UN; o Como se pede na mesma
  unidade, senão o servidor recusa); a entrada da reposição no nível 1 é marcada sem depender da cópia do aparelho e só desiste quando o
  servidor recusa pela regra (sessão vencida, rede ou servidor ocupado tentam de novo); a transferência usa o mesmo id em cada tentativa;
  a mesma origem não entra duas vezes por tipo (0073) e o banco confere o sinal por tipo; o bem que guarda um nível não é excluído;
  produto que deixou de ser base sai da lista da cascata.
- **Limite conhecido:** num aparelho que ainda não leu a cascata do servidor (primeiro acesso sem internet), o pedido dos finais ainda gera a
  ordem da massa junto, como antes; a reposição da base espera o aval (semiautomático), então dá para ver antes de produzir duas vezes.

**Aguardando:**
- ~~**D1** — a primeira pergunta da ficha da base e o caminho "base direto" no motor de pedidos~~ **FEITO em 11/12/2026** (ver abaixo).
- Perguntas 10 a 15 da seção 3.

### 5.4 Bloco C — o que foi feito (11/12/2026)
- **C1** (#304, publicada): tabelas (0072), regras no shared, API e a cópia das fichas antigas (uma etapa por linha de tempo; % de
  acompanhamento → com/sem/parcial com os minutos presos; a pré-pesagem de antes vira a automática).
- **C2** (#306): a Ficha Técnica em React dentro da Ficha do Produto, na ordem do PDF; a Produção do site lê a ficha da tabela pela porta
  `fichas-tecnicas-api.js` (formato do motor por `fichaParaMotor`); situação da ficha, Patrimônio (A5/A6) e uso dos processos leem as fichas
  que valem agora (tabela depois da cópia; documento convertido antes dela). A cópia só acontece quando alguém abre ou grava a ficha técnica.
- **C3**: contas no shared (`ficha-tecnica-contas.ts`) e a rota `/api/producao/fichas-tecnicas/:id/contas`: custo C1–C4 (a base sobe da ficha
  padrão dela; as tarefas de apoio entram na mão de obra), valor de venda com o passo da loja, por quilo, tempos para o que rende e nutrição
  (sobe da base). O teste prova a mesma conta do site antigo. C15: a capacidade da etapa vale antes do ciclo do equipamento (no servidor e no
  motor do site). A6: a tela avisa quando a capacidade gravada na etapa ficou diferente do ciclo do equipamento. Saíram do site as contas
  antigas (`servico.js`, `dominio.js`), as portas `ingredientes-api.js` e `parametros-custo-api.js` e as cópias da TACO (o gerador saiu; os
  casos da TACO passaram para o vitest).
- **Não feito / aguardando:** D1 (estoque da base) e a cascata (Bloco D); nível no cargo (Bloco E); perguntas 1a, 2, 3a, 4, 5, 7, 8 e 9.

### 5.5 D1 — a base trabalha com estoque ou é produzida direto (11/12/2026)
- A pergunta mora no **Como se pede do produto base** (junto da cascata, um lugar só; vale para todas as fichas técnicas dele), no campo`n  `modelo` da regra de pedido (`estoque` | `direto`; **sem migration**). Vazio = como antes (com cascata, estoque; sem, direto).
- A ficha técnica mostra a resposta no **passo 2 (Estoque)** e leva ao cadastro para mudar (o PDF: a ficha lê e exibe).
- **Com estoque:** a base não sai junto do pedido dos finais; a produção a repõe pelo nível 1 da cascata ou, sem cascata, pelo mínimo e máximo do
  cadastro (modo automático, semiautomático ou manual). **Produzida direto:** sai junto do pedido dos produtos que a usam; não usa cascata
  (o servidor recusa).
