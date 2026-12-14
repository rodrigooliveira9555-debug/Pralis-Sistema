# Relatório — chamada com o Rodrigo de 11/12/2026 (feito até 14/12/2026)

## Onde está documentado
| O quê | Onde |
| ----- | ---- |
| Transcrição resumida, por horário da gravação, com os prints da chamada | `docs/ficha-produto/call-rodrigo-20261211.md` |
| Decisões da chamada | `PROJECT_BRAIN/11_DECISOES_PENDENTES.md` › **P-92** (chamada) e **P-96** (o que faltava, pela recomendação) |
| Nível profissional no cargo (Bloco E) | **P-95** e `docs/ficha-produto/estrutura-e-processos.md` |
| Prints da chamada (vídeo) | `docs/ficha-produto/call-20261211/01..06-*.jpg` |
| Prints do que foi feito (dados fictícios, ambiente de teste) | `docs/ficha-produto/call-20261211/feito-*.png` |
| Prints reais (produção, 14/12/2026) | `docs/ficha-produto/call-20261211/real-*.png` |

A transcrição bruta (Whisper local) não entra no repositório por ser conversa.

## Publicado (merge + Redeploy)
| PR | O quê |
| -- | ----- |
| #321 | Quatro caminhos do produto, ordem do cadastro básico, equipamento chave, ingrediente da TACO e peso da unidade no cadastro |
| #322 | Pede ao estoque em dois blocos, com os dias e o horário da loja (0081); ficha técnica discriminada com o "ligar à TACO" |
| #320 | (Bloco E, outra sessão) Nível profissional no cargo (0080); mão de obra pelo maior salário dos cargos do nível |
| #324 | P-96: peso drenado no custo, margem pontual por canal, pedido da loja na Agenda, coluna Nível nos cargos, coluna Corte (0082), densidade dos líquidos, teste de Compras |
| (este PR) | Preço e margem do canal lado a lado; este relatório |

## Dados gravados em produção (14/12/2026, autorizado pelo Zé)
**Custos dos ingredientes:** são estimativas de mercado. Troque pelo valor da nota fiscal.

| Produto | Custo | De onde veio |
| ------- | ----- | ------------ |
| Fermento Mauri seco 500 g | R$ 36,91 | Fleischmann 500 g, Magazine Luiza |
| Óleo de soja ABC 900 ml | R$ 17,15 | kit com 20 da própria ABC, Mercado Livre |
| Cenoura (kg) | R$ 4,32 | Ceagesp São Paulo, agosto de 2026 (Conab) |
| Leite condensado Itambé 5 kg | R$ 88,99 | o quilo da caixa de 395 g (R$ 7,03) vezes 5 |
| Sal Almirante 1 kg | R$ 2,69 | estava R$ 0,10; Qualitá 1 kg, Pão de Açúcar |
| Farinha de trigo pão de sal (kg) | R$ 3,55 | mediana das farinhas de 25 kg do próprio cadastro (R$ 88,68 ÷ 25) |
| Água filtrada da rede (kg) — produto novo, código 13215 | R$ 0,02 | tarifa comercial de água e esgoto, por volta de R$ 20/m³ |

**Outros cadastros:**
- **Melhorador Gradina:** conteúdo de 4 kg (antes vazio, e a conta não convertia).
- **Ovos:** 50 g por unidade.
- **Óleo:** densidade 0,92 g/ml.
- **Ingredientes da TACO:** a farinha do pão de sal entrou em "Farinha de trigo". Foram criados:
  - "Margarina" (TACO 264);
  - "Água" (a TACO não tem);
  - "Melhorador de farinha" (a TACO não tem).
- **Nível dos 11 cargos de produção** (gravado pelo próprio cadastro do site, sem mexer no resto do cargo):

  | Nível | Cargos |
  | ----- | ------ |
  | Ajudante | Ajudante |
  | Iniciante | Operador de Alimentos e Máq., Masseiro |
  | Intermediário | Padeiro, Confeiteiro, Salgadeiro, Cozinheiro, Forneiro |
  | Avançado | Gerente de Produção |
  | Especialista | Mestre Padeiro, Mestre Doceiro |
- **Equipamento chave:** "Não" no armário de alumínio e na câmara climática. Os dois guardam e fermentam, mas não definem o tamanho do pedido. Nenhum produto usava um deles como principal.
- **Parâmetros de custo:**
  - horas por mês: 220 (jornada CLT de 44 h por semana);
  - encargos: 35% (estimativa para o Simples Nacional).
- **Ficha técnica nova e padrão do PAO DE SAL PRALIS:** "Pão de sal 50 g (10 kg de farinha)".
  - **Estrutura:**
    - farinha peneirada, 10 kg;
    - água gelada, 6 kg;
    - sal, 0,2 kg;
    - fermento, 0,1 kg;
    - açúcar, 0,1 kg;
    - melhorador, 0,1 kg;
    - margarina em pomada, 0,2 kg.
  - **Rendimento:** 15 kg, ou 300 pães de 50 g.
  - **Etapas:**
    1. pré-pesar;
    2. misturar na masseira, 12 min;
    3. dividir;
    4. modelar na modeladora;
    5. fermentar na câmara, 3 h;
    6. assar no forno lastro, 18 min;
    7. armazenar.
  - **Custo:** ingredientes R$ 46,65 mais energia R$ 5,31, total R$ 51,96, ou R$ 3,46 o quilo.
  - **Nutrição:** 253 kcal por 100 g.
- **Fichas da pizza e do bolo:**
  - **Massa de pizza:** ingredientes completos, R$ 70,57 para 17 kg; nutrição completa, 371 kcal por 100 g.
  - **Bolo no pote de cenoura:** R$ 73,42 para 30 potes, ou R$ 2,59 o pote; nutrição completa, 321 kcal por 100 g.
  - **Cortes:** peneirada, ralada fina, inteiros, pomada, gelada.

## Prints reais
| | |
| - | - |
| Ficha discriminada do pão de sal (corte, % do custo, valor, TACO) | ![](call-20261211/real-01-pao-de-sal-ficha-discriminada.png) |
| Custo e etapas do pão de sal | ![](call-20261211/real-02-pao-de-sal-custo-e-etapas.png) |
| Coluna Nível em DES - Cargos C/Salários | ![](call-20261211/real-03-cargos-coluna-nivel.png) |
| Óleo: ingrediente da TACO e densidade | ![](call-20261211/real-04-oleo-ingrediente-densidade.png) |
| Preço por canal com a margem pontual (antes do ajuste lado a lado) | ![](call-20261211/real-05-preco-por-canal-margem.png) |
| Armário: não é equipamento chave | ![](call-20261211/real-06-armario-nao-e-chave.png) |

## Checklist
### Feito
- [x] Transcrição das duas gravações, documentação e prints da chamada
- [x] Os quatro caminhos do produto (pode ser os dois), com as frases do Rodrigo
- [x] Ordem do cadastro: código de barras → como se compra → marca → nome
- [x] Equipamento chave no Patrimônio; só ele é o principal do Como se pede
- [x] Ingrediente da TACO e peso da unidade no cadastro do produto
- [x] Pede ao estoque em dois blocos, com os dias e o horário da loja
- [x] Os dias e o horário viram compromisso na Agenda ("Pedidos ao estoque")
- [x] Nível profissional no cargo e mão de obra pelo maior salário do nível (#320)
- [x] Coluna Nível na lista de cargos
- [x] Ficha técnica discriminada (ingrediente, corte, quantidade, % do custo, valor, TACO e etapas)
- [x] Coluna Corte na ficha
- [x] Peso drenado no custo
- [x] Densidade dos líquidos na nutrição
- [x] Margem pontual por canal de venda
- [x] Custos dos ingredientes das fichas, níveis dos cargos, equipamentos chave, parâmetros de custo
- [x] Ficha completa do pão de sal; pizza e bolo com ingredientes e nutrição completos
- [x] Teste de Compras que falhava na CI por corrida

### Falta (quem resolve)
- [ ] **Salários no DP (Atualização Salários):** em produção não há vigência de salário lançada. Sem ela a mão de obra fica R$ 0,00 em todas as fichas. A faixa que aparece na lista de cargos é a da tabela de referência de 2025, e o próprio site pede para conferir antes do uso. Responsável: DP (Marco/Rodrigo).
- [ ] **Confirmar a P-96 com o Rodrigo:**
  - peso drenado no custo;
  - margem pontual;
  - nome sem a marca;
  - o nível não muda o tempo (pergunta 3a);
  - unidade do pedido pelo cadastro;
  - dias e horário viram Agenda;
  - corte;
  - densidade.
- [ ] **Encargos de 35%:** confirmar o regime tributário. Se não for Simples Nacional, fica entre 70% e 80%. Responsável: Rodrigo e contador.
- [ ] **Trocar os custos estimados pelo valor da nota fiscal:** fermento, óleo, cenoura, leite condensado, sal, farinha e água. Responsável: compras.
- [ ] **Água e melhorador sem TACO:** a nutrição do pão de sal sai como estimativa e avisa o que falta. A TACO não tem esses dois itens.
- [ ] **Custo do produto fabricado no cadastro:** o BOLO NO POTE CENOURA está com custo R$ 0,00. A ficha calcula R$ 2,59, mas esse valor não passa sozinho para o cadastro do produto. Fica como observação para decidir.
- [ ] **"FICHA TESTE" do pão de sal:** continua cadastrada, sem ser a padrão. Pode ser excluída.
- [ ] **Pedido da loja na Agenda:** nenhum produto tem "pede ao estoque" com dias e horário ainda. O compromisso aparece quando alguém configurar.
- [ ] **Doc 11 com dois P-92:** a da chamada e a de Vendas/Faturamento. Ficou uma nota no título; renumerar é decisão do Zé.
- [ ] **CI de telas:** o `cartao-api-telas` (tela de outra pessoa) falha também na `main`. Aqui, `dp-pessoas-rico` e `avaliacao-setor` falham só porque a pasta `D:\DevCaches\tmp` não existe nesta máquina.
