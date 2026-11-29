# 03 — Domínio financeiro (cadastro mestre)

O protótipo descreve **para onde o dinheiro pode ir**; ainda não registra dinheiro andando.

## Origens (siglas do sistema)

| Sigla | Origem                         | Cor      |
| ----- | ------------------------------ | -------- |
| VND   | Vendas / Faturamento           | amarelo  |
| CNT   | Contas / Transferências        | laranja  |
| DES   | Despesas / Custos              | vermelho |
| MER   | Mercadorias / CMV              | verde    |
| RET   | Retiradas / Investimentos      | azul     |

Cada item de grupo tem: `{id, name, active, icon, children[], identityMode, sigla, color, doc}` —
`doc` é **DOC/F, DOC/NF ou DOC/F/NF**. Ativos aparecem antes dos inativos.

## VND — Vendas
- Grupo **CAIXA PDV** com subgrupos **1M 1T 2M 2T 3M 3T 4M 4T** (PDV 1–4 × Manhã/Tarde).
- **NFE (EMPRESAS)** e **DELIVERY (IFOOD)**.
- **Criar / Lançar de Entradas é o resultado de VND - Grupos de Vendas** (Rodrigo, 29/11/2026): o menu não cria cartões por conta própria;
  cada **grupo ativo** vira um cartão "VND - <grupo>" sozinho, na ordem do cadastro (só os grupos, não os subgrupos; grupo inativo não
  aparece). Dentro do grupo, o **primeiro campo é o subgrupo**. No subgrupo que é posto de PDV (1M…4T) segue o procedimento do caixa
  (Abertura, Turno, Fechamento), e a Abertura usa esse grupo e subgrupo sem perguntar de novo. Grupo sem tela de lançamento própria
  (NFE, DELIVERY) mostra "em construção" depois do subgrupo. O antigo cartão "VND - Vendas" saiu.
- **13 Tipos de Venda**, cada um com destino contábil:
  I-Dinheiro, D-Débito, C-Crédito, V-Voucher, P-Pix, P-Pix Banco (separado do Pix), R-Clientes,
  Crediário, E-Colaboradores (VND/DES), L-Alimentação −66,6%, F-Roubo/Furto, O-Sócios (VND/RET),
  S-Sobra/Perda (MER).
- **41 Bandeiras**, cada uma **obrigatoriamente** ligada a um Tipo de Venda pelo ID
  (`groups.js:1646`).

## Operadoras e taxas
- 10 operadoras: Stone, Getnet, Cielo, PagBank, SafraPay, Rede, Mercado Pago, SumUp, Ton, InfinitePay.
- Painel de taxas por bandeira (`groups.js:1658-1690`). Cada **regra de vigência**:
  início/fim · modalidade (débito, crédito à vista, parcelado lojista/emissor, voucher, pix…) ·
  faixa de parcelas · **MDR %** · **tarifa R$** · modo e taxa de **antecipação** · periodicidade ·
  prazo em dias (úteis/corridos) · observações.
- Cada regra liga um **Grupo de Despesa** (onde a taxa cai) e um **Grupo de Contas**
  ("Transferências Automáticas"). **Não gera lançamento.**
- Campo "Custos fixos da operadora" (aluguel/mensalidade).
- Regras: nada é preenchido automaticamente; vigências conflitantes são bloqueadas.
- **Taxas ficam na BANDEIRA, ligadas às operadoras** (Rodrigo, 28/11/2026 — supera, no mesmo dia, as taxas por bandeira dentro da
  operadora e a "Situação da bandeira nas taxas"): cada bandeira (VND - Tipos de Bandeiras Cartões) guarda `taxas` — a lista das
  vigências/condições, cada uma com os mesmos campos de antes e mais `operadoraIds` (uma ou mais operadoras; a mesma bandeira pode ter
  regras diferentes para operadoras diferentes) e `ativa`. Conflito (mesma modalidade, vigência e parcelas cruzadas) **só entre taxas com
  operadora em comum**. Cada taxa tem a chave **Ativa / Inativa**, manual, que **só liga com tudo preenchido**: ao menos uma operadora e
  todos os campos menos Fim da vigência e Observações; Parcelas de/até só no crédito parcelado; Taxa e Periodicidade da antecipação só
  com "Taxa separada"; "Não configurada" (Antecipação) e "Nenhum" (Grupo de Contas) contam como vazio; zero vale (isento). Se um campo
  esvazia com a chave ligada, ela desliga. A operadora não tem mais etapa de taxas.
- **Vincular a taxa a outras bandeiras** (Rodrigo, 29/11/2026): na taxa, "Vincular a outras bandeiras" = Sim e a escolha de uma ou mais
  bandeiras; ao salvar, a taxa é **copiada** para cada uma. **Cópia independente** (decisão do Rodrigo): depois cada cópia é editada na própria
  bandeira e mudar uma não muda as outras. A chave **Ativa / Inativa é de cada bandeira** (a cópia começa igual à original). A escolha não
  fica gravada na taxa (nada de campo novo). A cópia é recusada se conflitar com uma taxa da bandeira de destino (mesma regra de conflito).

## CNT — Contas (seed em `index.html:266`)
- **Bancos:** Caixa Econômica, Santander, Safra, Itaú, Bradesco, Nubank, PagBank, Stone, Getnet,
  SafraPay.
- **Fluxos:** Crédito, Débito, Voucher, Pix, Crediário, Cartões, Caixa.
- **Cofre Principal, Cofre Troco** e **Caixa 1M a 4T**.
- **Por responsável:** Diretor, Diretor Operação, Diretor Financeiro, Gerência, Compras, Manutenção…
- Editor: nome, referência documental, situação (ATIVA…), ícone de banco ou financeiro, sigla, cor.

## DES — Despesas
28 grupos (98 itens recebidos), entre eles **TAXA CARTÕES** e **DESP. BANCÁRIAS**.

## MER — Mercadorias
17 grupos (79 itens). **Único com Finalidade: VENDA ou TRANSFORMAÇÃO**, sem inferência automática.

## RET — Retiradas
Investimento, Sócios, Pró-labore, Participação (4 grupos, 12 subgrupos).

## Setores financeiros por fluxo (DOSSIE §15)
- Entradas: Caixas / Gerência / Financeiro.
- Transferências: Tesouraria / Financeiro / Diretor Geral.
- Saídas: conforme o mapa do doc 02.

## Regras de domínio que ainda precisam de confirmação
Os destinos contábeis de Roubo/Furto, Sobra/Perda, Colaboradores e Sócios, e o −66,6% da
Alimentação, **não estão explicados** nos documentos. Antes de virar regra de sistema, confirmar com
Rodrigo e cruzar com o `19_REGISTRO_DE_REGRAS` do sistema principal (doc 11).

## Endereço completo nos cadastros (Rodrigo, 29/11/2026)
Empresa, cliente, fornecedor, assinante e representante: o endereço vai com CEP, rua, número, complemento, bairro, cidade e UF
(`CicluzComprasDominio.faltaNoEndereco`). Onde ele é obrigatório (empresa, cliente PJ em etapas, cliente e fornecedor pessoa física, assinante e
representante informados) não salva sem todos; onde é opcional (Preencher endereço), o que for informado vai completo. Supera "menos o
complemento". O cadastro de colaborador (exportação ConPlus) não mudou.

## Reajuste do contrato ligado ao salário mínimo (Rodrigo, 29/11/2026)
Quando o valor do contrato é um percentual do salário mínimo (Referência do salário mínimo ligada), o reajuste é o do salário mínimo:
o campo Reajuste fica em "Salário mínimo" e travado enquanto a referência estiver ligada. Desligada a referência, o reajuste volta a ser
livre. O sistema continua sem calcular reajuste (só registra o índice combinado). Contrato antigo com a referência ligada e outro índice
passa a "Salário mínimo" ao ser aberto e salvo de novo.
