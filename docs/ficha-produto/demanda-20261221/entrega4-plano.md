# Entrega 4: sub-etapas no lugar do 5S (desenhos do Rodrigo, 21/12/2026). Plano e SQL para aprovar

**Base:** [README.md](README.md), seções 1.5 e 1.10, e as duas folhas do Rodrigo. Esta entrega é montada **sobre a entrega 3**
(PR #361, tempo em 3 modos e migration 0089).

**Situação (21/12/2026):** plano e SQL aprovados pelo Zé; as três partes feitas no ramo `feat/ficha-subetapas-20261221`, com testes.
Não publicado: espera a autorização do Rodrigo, e a entrega 3 (PR #361) entra antes.

## 1. O que já está decidido

| Pergunta | Resposta | Quem, quando |
| -------- | -------- | ------------ |
| 3. A sub-etapa Ingredientes digita quantidade? | **Não: só marca** em qual etapa entra cada linha da estrutura. A quantidade fica num lugar só | Zé, 21/12 |
| 5. Sim/Não e "início e final" | **Pelo desenho:** cada sub-etapa entra pelo "+". Quem precisa higienizar no fim adiciona outra sub-etapa com Higienizar | Zé, 21/12 |
| 6. Nível profissional | É o 1º campo de cada sub-etapa (o desenho) | desenho |
| 7. As 6 fichas já salvas | **Convertidas:** Organização → Organizar, Higiene → Higienizar, os bens → sub-etapa Patrimônio. Utilização, Padronização e Disciplina ficam como texto. Nada se apaga | Zé, 21/12 |
| 9. Segundos | Hora:minuto:segundo (já na entrega 3) | Zé, 21/12 |
| 10. Tempo da máquina sozinha | **Na sub-etapa Patrimônio:** escolhe o forno, o tempo e "Sem acompanhamento" (conta energia, não mão de obra). O bloco separado do processo sai | Zé, 21/12 |

**Estavam com o Rodrigo e foram respondidas em 22/12/2026** (P-99 de `PROJECT_BRAIN/11_DECISOES_PENDENTES.md`); não travavam a parte A:
- **1.** Rendimento igual ao pedido mínimo.
- **2.** Embalagem e limpeza no custo. A tabela já guarda a quantidade; a conta do custo espera a resposta (parte C).
- **4.** Mais de uma tarefa com um tempo só. A tabela aceita várias tarefas; a tela começa com várias, como na gravação (G2 20:51).

## 2. Como fica (modelo)

Cada **etapa** (pré-pesar, assar…) passa a ter **sub-etapas**, na ordem do desenho: 1 Patrimônio, 2 Embalagem, 3 Material de limpeza,
4 Ingredientes. Pode haver mais de uma do mesmo tipo: por exemplo, "organizar a bancada" e "forno assando 22 min" são duas de
Patrimônio.

Cada sub-etapa tem:

| Campo | Do desenho | Guardado em |
| ----- | ---------- | ----------- |
| Tipo | 1.1 o "+" (Patrimônio / Embalagem / Material de limpeza / Ingredientes) | `tipo` |
| Nível profissional | 1.1 os 5 botões | `nivel` |
| Itens | 1.2 a lista do \* | tabela `producao_ficha_subetapa_itens`: o bem (Patrimônio), o produto (Embalagem e Limpeza) ou a linha da estrutura (Ingredientes) |
| Tarefa | 1.3 Organizar, Higienizar, Deslocar, Conferir | `tarefas` (uma ou mais) |
| Tempo | 1.4 a caixa e os 3 botões | `tempo_min`, `tempo_modo` (fixo, por unidade, por ciclo) |
| Acompanhamento | 1.5 Parcial, Total, Sem e o % | `acompanhamento`, `minutos_presos` |
| Descrição | 1.6 | é montada pelo sistema (entrega 5); aqui só a `observacao` de quem cadastra |

- **Conta do tempo (parte C):** o tempo da etapa é a soma das sub-etapas, cada uma pelo seu modo. A marca "roda junto com a anterior"
  (dois equipamentos ao mesmo tempo, que já existe hoje) continua e conta o maior dos dois. A pessoa fica presa conforme o
  acompanhamento de cada uma; com "Sem", a sub-etapa conta energia e não mão de obra.
- **Ciclos:** continuam saindo da capacidade da etapa (o grupo "Ciclo da etapa N" da entrega 3) ou do equipamento marcado como
  principal entre os itens de Patrimônio.

**Uma consequência nos números (precisa do seu ok):** hoje o tempo do 5S entra só no tempo da pessoa e **não** no tempo de produção.
Pelo desenho, toda sub-etapa tem o seu tempo e soma na etapa. Então, depois da conversão, o tempo de produção das 6 fichas cresce
exatamente os minutos do 5S que elas já têm. O custo de mão de obra não muda (esses minutos já eram da pessoa).

## 3. As três partes (um PR, publicadas juntas)

As três sobem juntas para não existirem dois caminhos ao mesmo tempo: a tela velha gravando o 5S e a nova gravando as sub-etapas.

| Parte | O que faz |
| ----- | --------- |
| A. Banco e regras | Migration 0091: as duas tabelas e a conversão das 6 fichas. Esquemas Zod e o repositório leem e gravam as sub-etapas. As tabelas antigas (5S, bens e itens da etapa) **ficam** guardadas, sem uso; saem numa migration futura, depois do teste do Rodrigo, com o seu ok |
| B. Tela | O cartão da sub-etapa da folha 1: o "+" com os 4 tipos e, por cartão, nível (5 botões), itens, tarefa (4 botões), tempo (caixa e 3 botões), acompanhamento (3 botões e %) e observação. Os itens de Patrimônio vêm por grupo e subgrupo do Patrimônio, com o símbolo de cada um |
| C. Contas | Tempo, mão de obra e energia por sub-etapa, na Ficha Técnica, no motor da Produção e no Mapa. Teste de antes e depois nas 6 fichas: o custo fica igual; o tempo de produção cresce só os minutos do 5S |

## 4. SQL da migration 0091 (para aprovar)

```sql
-- 0091: demanda de 21/12, entrega 4, parte A. Sub-etapas da etapa da ficha técnica (desenho do Rodrigo, folha 1).
CREATE TABLE "producao_ficha_subetapas" (
  "empresa_id" uuid NOT NULL,
  "id" text NOT NULL,
  "etapa_id" text NOT NULL,
  "ordem" smallint NOT NULL,
  "tipo" text NOT NULL,
  "nivel" text,
  "tarefas" text[] DEFAULT '{}'::text[] NOT NULL,
  "tempo_min" numeric(12, 4) DEFAULT '0' NOT NULL,
  "tempo_modo" text DEFAULT 'fixo' NOT NULL,
  "acompanhamento" text DEFAULT 'com' NOT NULL,
  "minutos_presos" numeric(12, 4),
  "junto_anterior" boolean DEFAULT false NOT NULL,
  "observacao" text,
  "origem" text,
  CONSTRAINT "producao_ficha_subetapas_pk" PRIMARY KEY ("empresa_id", "id"),
  CONSTRAINT "producao_ficha_subetapas_etapa_fk" FOREIGN KEY ("empresa_id", "etapa_id")
    REFERENCES "producao_ficha_etapas" ("empresa_id", "id") ON DELETE CASCADE,
  CONSTRAINT "producao_ficha_subetapas_ordem_check" CHECK ("ordem" >= 0),
  CONSTRAINT "producao_ficha_subetapas_tipo_check" CHECK ("tipo" in ('patrimonio', 'embalagem', 'limpeza', 'ingredientes')),
  CONSTRAINT "producao_ficha_subetapas_nivel_check" CHECK ("nivel" is null or "nivel" in ('ajudante', 'iniciante', 'intermediario', 'avancado', 'especialista')),
  CONSTRAINT "producao_ficha_subetapas_tarefas_check" CHECK ("tarefas" <@ ARRAY['organizar', 'higienizar', 'deslocar', 'conferir']::text[]),
  CONSTRAINT "producao_ficha_subetapas_tempo_check" CHECK ("tempo_min" >= 0),
  CONSTRAINT "producao_ficha_subetapas_modo_check" CHECK ("tempo_modo" in ('fixo', 'por_unidade', 'por_ciclo')),
  CONSTRAINT "producao_ficha_subetapas_acompanhamento_check" CHECK ("acompanhamento" in ('com', 'sem', 'parcial')),
  CONSTRAINT "producao_ficha_subetapas_presos_check" CHECK ("minutos_presos" is null or ("acompanhamento" = 'parcial' and "minutos_presos" >= 0 and "minutos_presos" <= "tempo_min")),
  CONSTRAINT "producao_ficha_subetapas_observacao_check" CHECK ("observacao" is null or length("observacao") <= 500),
  CONSTRAINT "producao_ficha_subetapas_origem_check" CHECK ("origem" is null or "origem" in ('bem', 'etapa', '5s', 'itens'))
);
CREATE INDEX "producao_ficha_subetapas_etapa_idx" ON "producao_ficha_subetapas" ("empresa_id", "etapa_id");

CREATE TABLE "producao_ficha_subetapa_itens" (
  "empresa_id" uuid NOT NULL,
  "subetapa_id" text NOT NULL,
  "ordem" smallint NOT NULL,
  "bem_id" text,
  "produto_id" text,
  "estrutura_id" text,
  "quantidade" numeric(12, 4),
  "unidade" text,
  "principal" boolean DEFAULT false NOT NULL,
  CONSTRAINT "producao_ficha_subetapa_itens_pk" PRIMARY KEY ("empresa_id", "subetapa_id", "ordem"),
  CONSTRAINT "producao_ficha_subetapa_itens_subetapa_fk" FOREIGN KEY ("empresa_id", "subetapa_id")
    REFERENCES "producao_ficha_subetapas" ("empresa_id", "id") ON DELETE CASCADE,
  CONSTRAINT "producao_ficha_subetapa_itens_bem_fk" FOREIGN KEY ("empresa_id", "bem_id")
    REFERENCES "patrimonio_bens" ("empresa_id", "id"),
  CONSTRAINT "producao_ficha_subetapa_itens_produto_fk" FOREIGN KEY ("empresa_id", "produto_id")
    REFERENCES "produtos" ("empresa_id", "id"),
  CONSTRAINT "producao_ficha_subetapa_itens_estrutura_fk" FOREIGN KEY ("empresa_id", "estrutura_id")
    REFERENCES "producao_ficha_estrutura" ("empresa_id", "id") ON DELETE CASCADE,
  -- Cada item é uma coisa só: um bem, um produto ou uma linha da estrutura.
  CONSTRAINT "producao_ficha_subetapa_itens_um_check" CHECK (num_nonnulls("bem_id", "produto_id", "estrutura_id") = 1),
  CONSTRAINT "producao_ficha_subetapa_itens_ordem_check" CHECK ("ordem" >= 0),
  CONSTRAINT "producao_ficha_subetapa_itens_quantidade_check" CHECK ("quantidade" is null or "quantidade" > 0),
  CONSTRAINT "producao_ficha_subetapa_itens_principal_check" CHECK (not "principal" or "bem_id" is not null)
);
CREATE INDEX "producao_ficha_subetapa_itens_bem_idx" ON "producao_ficha_subetapa_itens" ("empresa_id", "bem_id");
CREATE INDEX "producao_ficha_subetapa_itens_produto_idx" ON "producao_ficha_subetapa_itens" ("empresa_id", "produto_id");
-- Um equipamento principal (o que dá a capacidade do ciclo) por etapa: conferido no serviço, porque ele mora na sub-etapa.
```

**A conversão (na mesma migration, depois das tabelas):** `INSERT … SELECT` das tabelas de hoje, sem apagar nada.

1. **Cada bem com tempo** vira uma sub-etapa Patrimônio, com o tempo, o modo, o acompanhamento, os minutos presos e o "junto" dele.
   - O nível vem da etapa.
   - O bem é o item, e é o principal se ele já era o principal.
   - `origem = 'bem'`.
2. **Os bens sem tempo** entram como itens da primeira sub-etapa Patrimônio da etapa.
3. **A etapa sem bem com tempo** vira uma sub-etapa Patrimônio com o tempo, o modo e o acompanhamento da própria etapa, e os bens dela
   como itens. `origem = 'etapa'`.
4. **Cada linha do 5S** vira uma sub-etapa:
   - o tipo vem do "onde": ingrediente → Ingredientes; os outros → Patrimônio;
   - a tarefa vem do senso: Organização → Organizar, Higiene → Higienizar;
   - Utilização, Padronização e Disciplina ficam sem tarefa e vão para a observação, como "Senso do 5S de antes: Padronização";
   - o tempo e o modo continuam os mesmos, com acompanhamento "com", como era;
   - os bens do 5S são os itens;
   - `origem = '5s'`.
5. **Os ingredientes da etapa** viram uma sub-etapa Ingredientes, que só marca as linhas da estrutura, com tempo 0.
   `origem = 'itens'`.

O plano de desfazer vai em `servidor/db/rollback/0091_subetapas.sql`: ele apaga só as duas tabelas novas, porque as antigas continuam
intactas.

## 5. Testes

- **Unidade:** as regras da sub-etapa (tipos, tarefas, tempo pelos 3 modos, acompanhamento).
- **Integração (Testcontainers):**
  - a migration 0091 converte uma ficha com bens, 5S nos cinco sensos e ingredientes;
  - o custo fica igual, e o tempo de produção cresce só o 5S;
  - gravar e ler sub-etapas pela API.
- **Navegador:** o cartão da folha 1 em 320, 390 e 1024 px, claro e escuro.
- **Os testes de hoje da Ficha Técnica, do Mapa e dos Pedidos** continuam verdes.
