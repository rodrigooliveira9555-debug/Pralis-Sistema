# Chamada com o Rodrigo — 11/12/2026 (cadastro de produtos, Como se pede, Patrimônio e Ficha Técnica)

Fonte: duas gravações de tela do Meet de 11/12/2026 (15h40, 6 min; 17h41, 1h37), transcritas com Whisper local (a transcrição bruta
fica fora do repositório, por ser conversa). Os horários abaixo são da 2ª gravação, salvo quando dito "1ª". Entre 37 e 51 min a
gravação está em silêncio. Os prints estão em `docs/ficha-produto/call-20261211/`. Decisões registradas como **P-92** no
`PROJECT_BRAIN/11_DECISOES_PENDENTES.md`.

## 1. Os quatro caminhos do produto (1ª 02:00–05:00; 00:00–23:45)
![Novo produto](call-20261211/01-novo-produto.jpg)

- Primeira escolha: **Produto de terceiros** ou **Produto de fabricação própria**, com a frase de cada um:
  - terceiros: **compra e vende** sem mudar a forma (a estrutura) do produto;
  - fabricação própria: **fabrica**, criando a estrutura do produto.
- Segunda escolha, logo abaixo (pode marcar **os dois**):
  - terceiros: **Venda / final** (aviso "compra → vende") ou **Transformação / ingrediente** ("compra → transforma");
  - fabricação própria: **Venda / final** ("fabrica → vende") ou **Transformação / base** ("fabrica → transforma").
- Exemplo do Rodrigo: o abacaxi comprado é ingrediente; a polpa de abacaxi feita aqui pode ser vendida (final) **e** ser base de um
  suco: "ele pode ser os dois".

## 2. Ordem do cadastro básico (27:20–33:50)
![Ordem do cadastro](call-20261211/02-cadastro-basico-ordem.jpg)

- 1ª pergunta: **código de barras**; 2ª: **a embalagem de como se compra o produto** (o "Como se compra"); depois **marca** e
  **nome**, e embaixo do nome o sistema já vai montando o nome estruturado ("CX DE OVOS YANA…").
- "É só ordenar, não muda nada da estrutura."

## 3. Equipamento chave no Patrimônio e o principal do Como se pede (55:40–62:00)
![Como se pede](call-20261211/03-como-se-pede-equipamentos.jpg)

- No Patrimônio, junto dos utensílios do equipamento, uma pergunta: **"Este equipamento entra na matriz de seleção da ficha
  técnica (Como se pede)? Sim ou não."** Só os marcados "sim" (os equipamentos chave, que determinam a quantidade mínima e máxima
  por ciclo) aparecem em "Qual é o equipamento principal?".
- No Como se pede escolhe-se **um só** equipamento principal entre os chave: ele é a referência do pedido ("senão vai bugar").
- Hoje aparecem o armário e a mesa como opção de principal (print): é o que o Rodrigo quer evitar.

## 4. Pede ao estoque em dois blocos (62:40–66:00)
![Pede ao estoque](call-20261211/04-pede-ao-estoque.jpg)

- O Como se pede é **como se pede à produção** (o pão de sal sai de 30 em 30, tenha estoque ou não).
- No "pede ao estoque", dois blocos de preenchimento:
  1. **Como o estoque pede à produção**: de 30 em 30 (o mínimo e os múltiplos), automático, semiautomático ou manual;
  2. **Como a loja pede ao estoque**: de quanto em quanto (de 1 em 1, de 10 em 10…) e **quando**: dias da semana (até 7) e horário.

## 5. Custo, como se compra e preço (68:00–72:50)
![Preços por canal](call-20261211/05-precos-por-canal.jpg)

- "O custo é o custo": o como se compra só serve para **dividir o custo** da embalagem até a unidade; chegou no custo, acabou.
- Preço automático = custo + margem do grupo. Para cada **local/ponto de venda** pode haver outro preço, com **margem pontual**
  (hoje: "Preços por canal" com o preço por canal e o CMV/margem calculados).

## 6. Ingrediente: nome comum, peso da unidade e peso drenado (83:00–86:15)

- No cadastro do produto que é ingrediente, perguntar até achar o "núcleo": o **nome comum do ingrediente** (ex.: "Ovo"), ligado
  à Tabela TACO, e **quanto pesa cada unidade** (o ovo tem 50 g). Assim a ficha já traz o custo, a unidade e o peso.
- No como se compra, quando o fim é **KG ou LT**, perguntar o **peso drenado** (o volume útil, sem a embalagem e sem o líquido):
  lata de milho, de ervilha, tomate seco, abacaxi.

## 7. Nível profissional ligado aos cargos (88:30–95:10)
![Ficha técnica](call-20261211/06-ficha-tecnica-nivel.jpg)

- Ficam os **5 níveis** (ajudante, iniciante, intermediário, avançado, especialista).
- Em Cargos, um cadastro novo: **"Vinculação de nível profissional (ficha de produção)"**: para cada nível, os cargos que o fazem
  (ex.: iniciante → cozinheiro, padeiro, confeiteiro). Um nível pode ter vários cargos; **vale sempre o maior salário** como base do
  custo de mão de obra.
- Critério de nível é plano de cargos e salários (com métrica de produtividade), não "de trás da orelha".

## 8. Ficha técnica funcionando (77:00–87:30)
- O Rodrigo quer ver uma ficha completa funcionando (pão de sal: farinha, fermento, sal…), com custo dos ingredientes, ligação à
  TACO e a mão de obra pelo nível.

## Plano de implementação (ordem)
| # | O quê | Onde | Banco |
| - | ----- | ---- | ----- |
| 1 | Novo produto: frases dos dois caminhos e a 2ª escolha (final / ingrediente ou base, ou os dois) | cadastro de produtos (React) | não |
| 2 | Ordem do cadastro básico: código de barras → como se compra → marca → nome | cadastro de produtos | não |
| 3 | Equipamento chave (Patrimônio) e só os chave no "equipamento principal" do Como se pede | Patrimônio + Como se pede | não (dados do bem) |
| 4 | Nível profissional → cargos (maior salário) e a mão de obra da ficha pelo nível | Cargos (DP) + Ficha Técnica | a ver |
| 5 | Ingrediente: nome comum (TACO) e peso da unidade no cadastro; peso drenado no como se compra | cadastro de produtos | não |
| 6 | Pede ao estoque em dois blocos, com os dias e o horário da loja | Como se pede | sim (SQL para aprovar) |

## O que já foi feito (publicado em 13/12/2026, PR #321)
Prints tirados com a API de teste e dados fictícios, da mesma versão publicada.

| # | Feito | Print |
| - | ----- | ----- |
| 1 | Frases dos dois caminhos no Novo produto | ![](call-20261211/feito-01-novo-produto.png) |
| 1 | "Para que é este produto? (pode marcar os dois)"; o fabricado final que também é base entra como base na ficha técnica | ![](call-20261211/feito-04-fabricado-os-dois.png) |
| 2 | Ordem: código de barras → como se compra → marca e nome | ![](call-20261211/feito-02-terceiros-cadastro-basico.png) |
| 3 | Patrimônio: "entra na matriz de seleção da ficha técnica?"; bem de antes = Sim | ![](call-20261211/feito-06-patrimonio-equipamento-chave.png) |
| 3 | Como se pede: só o equipamento chave como principal; o servidor recusa os outros | ![](call-20261211/feito-05-como-se-pede-equipamento-chave.png) |
| 5 | Ingrediente (nome comum, TACO) pela mesma ligação do MER - Ingredientes. Peso da unidade (entra no peso e na nutrição da ficha). Peso drenado (só registrado) | ![](call-20261211/feito-03-ingrediente.png) |

Falta: 4 (nível → cargos) e 6 (dois blocos com os dias e o horário da loja), que dependem da migration 0078.

## O que ficou para confirmar (não inventado)
- **Peso drenado no custo:** hoje ele só fica registrado. Usar o peso drenado para dividir o custo (custo por quilo útil) muda uma fórmula de
  dinheiro e precisa de decisão.
- **Preço por ponto de venda com margem pontual**: os preços por canal já existem; falta confirmar se o pedido é digitar a margem
  (e o sistema calcular o preço) em vez do preço.
- **Nome estruturado com a marca**: no print aparece "CX DE OVOS YANA"; a regra de 09/12 é o nome final **sem** a marca (com a marca só
  no produto base, P-85). Mantida a regra até confirmar.
- **"Pode ser pedido por unidade?"** (55:40–57:30): entendido como a unidade do pedido vir do cadastro (o produto vendido por quilo já
  diz quilo), sem pergunta repetida.
