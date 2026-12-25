# Ficha do Produto — plano dos passos 1 a 3

Data: 02/12/2026. Fontes:
- relatório de confronto (`confronto-ficha-etapa1.html`);
- respostas do Rodrigo às 12 dúvidas (doc 11, P-72);
- padrão técnico (CLAUDE.md, seção 7).

Regra de cada passo: ramo próprio, PR, testes, e **nada publicado sem autorização do Rodrigo**. Passo com migration mostra o SQL e **para** até a aprovação.

---

## Passo 1 — Base das telas React (`/novo/`)

**O que muda:** nasce a pasta das telas novas, em React + TypeScript montado com Vite. Ela é servida em `/novo/`, no mesmo domínio do site e com o mesmo login. Nenhuma tela antiga muda. Não há dado novo nem migration.

**Como é publicado:** pelo mesmo caminho do app Nuxt de hoje (`/app/`):
- o Dockerfile do servidor gera as telas;
- a API serve os arquivos em `/novo/`;
- a Vercel só repassa `/novo/*` para a API, como já faz com `/app/*` e `/api/*`.

Por isso nenhum arquivo gerado entra no repositório, e a sessão (cookie) é a mesma do site. O Rodrigo autorizou publicar pela Vercel enquanto o site não sai dela (P-72, resposta 12).

**Arquivos:**

| Arquivo | O que é |
| ------- | ------- |
| `servidor/telas/package.json` | workspace `@cicluz/telas` (React, React DOM, Vite, TS, Vitest) |
| `servidor/telas/vite.config.ts` | `base: "/novo/"`; em desenvolvimento, repassa `/api` e a tela de entrada para a API local (:4200), como o Nuxt faz |
| `servidor/telas/tsconfig.json` | `strict`, herda `../tsconfig.base.json` |
| `servidor/telas/index.html` | página única (SPA) |
| `servidor/telas/src/main.tsx` | monta o app |
| `servidor/telas/src/tema/tema.css` | **tema único** das telas React: tokens copiados de `dist/ui-foundation.css` e `dist/theme-surfaces.css` (Montserrat, título 16/subtítulo 11, campos 42 px, cantos 12 px separados por 6 px, cor de origem, tema claro e escuro) |
| `servidor/telas/src/sessao/` | lê a sessão em `/api/auth/get-session`; sem sessão, manda para `/entrar.html?volta=/novo/...` (o mesmo login do site) |
| `servidor/telas/src/api/cliente.ts` | `fetch` com cookie, erro no formato `problema` da API e tipos do `@cicluz/shared` |
| `servidor/telas/src/moldura/` | moldura padrão: cabeçalho (cor da origem), conteúdo e rodapé em três retângulos, como no DESIGN_SYSTEM |
| `servidor/telas/src/paginas/Inicio.tsx` | página inicial de `/novo/` com o usuário logado e o "voltar ao sistema" (vira a lista das telas novas) |
| `servidor/telas/src/navegacao.ts` | rota por endereço (`/novo/<tela>`), sem biblioteca externa enquanto houver poucas telas |
| `servidor/api/src/app.ts` | serve `telas/dist` em `/novo/` (mesmo bloco do `/app/`) |
| `servidor/Dockerfile` | gera `@cicluz/telas` no primeiro estágio e copia `telas/dist` para a imagem |
| `vercel.json` | repasse `/novo` e `/novo/:path*` para a API |
| `servidor/package.json` | workspace `telas`; scripts `dev:telas`, `build:telas`; `check` e `lint` incluem as telas |
| `servidor/eslint.config.js` | regras de React (hooks) para `telas/` |
| `servidor/.prettierrc.json` + script `formato` | Prettier para as telas novas (o código antigo não é reformatado) |
| `servidor/telas/README.md` | como rodar, testar e publicar |
| `tests/telas-novas.mjs` | Playwright: `/novo/` sem sessão vai para a entrada; com sessão mostra o usuário; 320/390/1024, claro e escuro, sem rolagem horizontal |

**Ligar a navegação:** a tela antiga abre a nova por `location.href = "/novo/<tela>"` e o "voltar" da nova volta para a mesma aba do site. O primeiro uso real é a primeira tela nova (Tipos de processo, passo 2).

**O que não muda:** `servidor/web` (Nuxt, Lançamentos) continua como está até a vez dele (P-73). *(25/12/2026: o app Nuxt foi apagado.)*

---

## Passo 2 — Patrimônio de produção no servidor

**O que muda:**
- os bens do Patrimônio saem do documento `cicluz-patrimonio-v1` (sincronizado inteiro) e vão para tabelas, no mesmo padrão já usado em Produtos;
- nascem o cadastro de **Tipo de processo** e as relações equipamento × processo e equipamento × utensílio.

**Regras que entram:**
- RI03: o banco recusa apagar o que está em uso; inativar avisa quais fichas usam o item;
- RI04: mudar a capacidade avisa as fichas que usam o equipamento;
- RI05: equipamento de produção incompleto fica pendente e não aparece na Ficha;
- PT.01 a PT.05 obrigatórios nos equipamentos de produção.

**Leitura a confirmar com o Rodrigo:**
- O grupo "Equipamentos" (resposta 10) é a categoria **MAC - Máquinas e Equipamentos** de hoje.
- "É da produção" = o bem está ligado a uma área/setor de produção (árvore de locais).

**Dados:** nenhum dado apagado.
- O documento antigo fica guardado como cópia, como foi feito em Produtos.
- A transferência é idempotente: rodar duas vezes não duplica nada.
- Fotos e documentos dos bens continuam no jsonb `dados` por enquanto. Ir para o R2 (CLAUDE.md 7.4) é outra entrega.

**SQL proposto (migration `0024_patrimonio.sql`), PARA APROVAÇÃO:**

```sql
CREATE TABLE "patrimonio_bens" (
  "empresa_id" uuid NOT NULL REFERENCES "empresas"("id"),
  "id" text NOT NULL,
  "numero" text,                       -- número de patrimônio (PAT-...)
  "nome" text NOT NULL,
  "categoria" text,                    -- MAC, UTS, MOB, CIS, VE...
  "situacao" text NOT NULL DEFAULT 'ativo',
  "local_id" text,                     -- área/setor na árvore de locais
  "dados" jsonb NOT NULL DEFAULT '{}'::jsonb,  -- o resto do cadastro (ciclos, técnicas, fotos...)
  "versao" integer NOT NULL DEFAULT 1,
  "criado_por" text, "atualizado_por" text,
  "criado_em" timestamptz NOT NULL DEFAULT now(),
  "atualizado_em" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("empresa_id", "id"),
  CONSTRAINT "patrimonio_bens_situacao_check"
    CHECK ("situacao" in ('ativo','inativo','manutencao','estoque','emprestado','baixado'))
);
CREATE UNIQUE INDEX "patrimonio_bens_numero_uq" ON "patrimonio_bens" ("empresa_id", "numero") WHERE "numero" is not null;
CREATE INDEX "patrimonio_bens_categoria_idx" ON "patrimonio_bens" ("empresa_id", "categoria", "situacao");

CREATE TABLE "tipos_processo" (          -- "como fica pronto": assa, frita, cozinha, refoga, modela...
  "empresa_id" uuid NOT NULL REFERENCES "empresas"("id"),
  "id" text NOT NULL,
  "nome" text NOT NULL,
  "ativo" boolean NOT NULL DEFAULT true,
  "criado_em" timestamptz NOT NULL DEFAULT now(),
  "atualizado_em" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("empresa_id", "id")
);
CREATE UNIQUE INDEX "tipos_processo_nome_uq" ON "tipos_processo" ("empresa_id", lower("nome"));

CREATE TABLE "patrimonio_bem_processos" ( -- PT.01: quais processos o equipamento faz (N:N)
  "empresa_id" uuid NOT NULL,
  "bem_id" text NOT NULL,
  "tipo_processo_id" text NOT NULL,
  PRIMARY KEY ("empresa_id", "bem_id", "tipo_processo_id"),
  FOREIGN KEY ("empresa_id", "bem_id") REFERENCES "patrimonio_bens" ("empresa_id", "id"),
  FOREIGN KEY ("empresa_id", "tipo_processo_id") REFERENCES "tipos_processo" ("empresa_id", "id")
);

CREATE TABLE "patrimonio_bem_utensilios" ( -- UT.03 / PT.04: em quais equipamentos o utensílio entra (N:N)
  "empresa_id" uuid NOT NULL,
  "bem_id" text NOT NULL,          -- o equipamento
  "utensilio_id" text NOT NULL,    -- o utensílio (bem da categoria UTS)
  PRIMARY KEY ("empresa_id", "bem_id", "utensilio_id"),
  FOREIGN KEY ("empresa_id", "bem_id") REFERENCES "patrimonio_bens" ("empresa_id", "id"),
  FOREIGN KEY ("empresa_id", "utensilio_id") REFERENCES "patrimonio_bens" ("empresa_id", "id"),
  CONSTRAINT "patrimonio_bem_utensilios_diferentes" CHECK ("bem_id" <> "utensilio_id")
);
```

**Onde ficam os ciclos:**
- Quanto cabe por ciclo, inclusive por utensílio, continua em `dados.ciclos`, como hoje. Assim não há duas fontes para o mesmo número.
- A tabela de utensílios guarda só **quais** utensílios servem a cada equipamento (hoje `utensiliosIds`), para o banco proteger o vínculo.
- **Pendente** (RI05) é calculado por uma regra no `shared`, sem coluna: faltar processo, potência, modo ou ciclo deixa o equipamento pendente.

**Telas:**
- **Tipos de processo** é tela nova, então é a primeira em React (`/novo/tipos-processo`).
- O formulário do Patrimônio (JS antigo) passa a ler e gravar pela API, como o Compras faz com Produtos.
- O formulário do Patrimônio ganha a pergunta "Quais processos este equipamento faz?" e, no utensílio, "Em quais equipamentos ele entra?".

**API:** `servidor/api/src/patrimonio/` (controller → service → repository), Zod em `servidor/shared/src/patrimonio.ts`, testes com Testcontainers.

---

## Passo 3 — Origem do produto (final ou base)

**O que muda:**
- O produto ganha **origem** (comprado/fabricado), **papel na produção** (final/base, só no fabricado), **situação da ficha** (pendente/completa) e o **ponto de vínculo do responsável** (setor e cargo, pedido do Rodrigo antes de existir o módulo Gestão de Pessoas).
- O nome com número e o código de barras repetido passam a aparecer com **ícone de alerta (exclamação)** na lista de produtos. Nada trava agora; a trava (inclusive o UNIQUE do código de barras) liga depois que tudo estiver corrigido (resposta 6).

**SQL proposto (migration `0025_produtos_origem.sql`), PARA APROVAÇÃO:**

```sql
ALTER TABLE "produtos" ADD COLUMN "origem" text NOT NULL DEFAULT 'comprado';
ALTER TABLE "produtos" ADD COLUMN "papel_producao" text;          -- 'final' | 'base' (só fabricado)
ALTER TABLE "produtos" ADD COLUMN "situacao_ficha" text;          -- 'pendente' | 'completa' (só fabricado)
ALTER TABLE "produtos" ADD COLUMN "setor_responsavel_id" text;    -- ponto de vínculo (Gestão de Pessoas, a criar)
ALTER TABLE "produtos" ADD COLUMN "cargo_responsavel_id" text;    -- ponto de vínculo (Gestão de Pessoas, a criar)
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_origem_check" CHECK ("origem" in ('comprado', 'fabricado'));
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_papel_check" CHECK (
  ("origem" = 'comprado' and "papel_producao" is null and "situacao_ficha" is null) or
  ("origem" = 'fabricado' and "papel_producao" in ('final', 'base') and "situacao_ficha" in ('pendente', 'completa'))
);
CREATE INDEX "produtos_origem_idx" ON "produtos" ("empresa_id", "origem", "papel_producao");
```

**Migração dos fabricados que já existem (resposta 4, aprovada):** roda uma vez, por empresa, num script da API.
- O script lê na árvore de grupos (documento `cicluz-financial-hierarchy-v1`) o **id** dos grupos FAB. PRÓPRIA e FAB. PRÓPRIA BASE.
- Depois aplica:

```sql
UPDATE "produtos" SET "origem" = 'fabricado', "papel_producao" = 'final', "situacao_ficha" = 'pendente'
 WHERE "empresa_id" = $1 AND "grupo_id" = $2;  -- $2 = id do grupo FAB. PRÓPRIA
UPDATE "produtos" SET "origem" = 'fabricado', "papel_producao" = 'base', "situacao_ficha" = 'pendente'
 WHERE "empresa_id" = $1 AND "grupo_id" = $3;  -- $3 = id do grupo FAB. PRÓPRIA BASE
```

- O vínculo é pelo **id**, nunca pelo nome.
- Os dois grupos são **renomeados** para FAB. PRÓPRIA PROD FINAL e FAB. PRÓPRIA PROD BASE: só o nome muda, o id fica.
- A renomeação é uma migração do documento da árvore, com flag nova e sem perder nada.
- O código que hoje procura o grupo **pelo nome** (`groups.js:324,392`, `producao/telas-pedidos.js:163`) passa a usar a origem e o papel do produto.

**Telas (JS antigo):**
- MER - Produtos mostra o alerta na lista.
- O fabricado continua editável onde está até a Ficha existir (passo 4); nesse dia, a criação do fabricado sai do Compras, para não haver dois caminhos.

**Fica para os passos seguintes** (para não misturar entregas):
- as 3 unidades (resposta 5);
- o preço sugerido com o arredondamento no cabeçalho da tabela (resposta 11);
- os três modos de pedido por estoque (resposta 9);
- o fim da sugestão e do "estou ciente" no motor (resposta 3).
