# 12 — Plano de backend (copiando a estrutura do Sistema Pralis)

## Arquitetura decidida pelo Rodrigo — documento datado de 03/12/2026 (recebido em 02/12/2026)
Fonte: PDF "Arquitetura Técnica — Sistema da Padaria (S2) e Plataforma Cicluz". O padrão de código que
vem dele está no `CLAUDE.md`, seção 7 (PR #190). Aqui fica só o que é arquitetura.

**Quem decidiu:** Rodrigo. **Substitui:** a hospedagem na Vercel (site) e o Vue/Nuxt como caminho das
telas (`servidor/web`); o Fastify puro passa a ser "Fastify agora, módulos novos prontos para NestJS
sobre Fastify".

- **Três alas, um corredor:** núcleo compartilhado (login único, agenda, cadastro de pessoas) · ala
  corporativa (padaria/S2: vendas, caixa, compras, produção, financeiro, patrimônio) · ala Cicluz
  (autoconhecimento: aulas em vídeo, agenda, perguntas com dado pessoal sensível). **Cada ala com o
  seu banco.** Começa num projeto só, em módulos; a Cicluz vira sistema próprio quando crescer.
- **Tecnologias:** TypeScript em tudo · React + TypeScript nas telas · React Native no celular ·
  Node + NestJS sobre Fastify · PostgreSQL (só ele) · Redis (cache e tempo real) · Zod · Better Auth.
- **Infraestrutura, sem Vercel:** Coolify (servidor, banco, Redis, filas) · Cloudflare (telas, R2
  para fotos e vídeos, domínio, HTTPS, proteção) · Resend (e-mails do login) · vídeo da Cicluz em
  serviço próprio com proteção contra download (ex.: Bunny ou Vimeo).
- **Muitos usuários:** servidores iguais lado a lado · Redis entre eles · filas para IA, nota fiscal,
  emissão fiscal e envios em massa · conexões controladas e cópia só leitura para relatórios.
  Arquivos nunca dentro do banco (R2; o banco guarda endereço, loja, data e quem enviou).
- **Fiscal e não fiscal:** todas as vendas e todos os produtos no mesmo banco, cada um marcado
  "fiscal" ou "não fiscal"; relatórios mostram o total real e cada parte; acesso só da diretoria.
- **Segurança:** HTTPS; disco do banco criptografado; acesso por cargo com registro de quem viu ou
  alterou; duas etapas no login de administrador. Padaria: campo a campo só dado pessoal (CPF,
  dados bancários, salário). Cicluz: identidade criptografada campo a campo; perfil sensível só com o
  número do aluno, em banco separado; respostas abertas criptografadas; chaves em cofre fora do banco;
  contato aberto só na memória na hora do envio; busca por CPF por hash; consentimento com opção de
  apagar tudo; notificação neutra; conteúdo delicado validado por psicólogo; revisão por advogado de
  LGPD antes de lançar.
- **Ordem:** semanas 1–2 = backup diário fora do servidor (com teste mensal de restauração), domínio
  próprio com HTTPS, aviso de erro e de queda, alerta de dependência velha, compilar o servidor antes
  de publicar · depois = alinhar React + TS com Zé e Marco, ambiente de teste igual ao real com dado
  fictício, núcleo compartilhado em NestJS · meses seguintes = telas para React uma por vez (Compras
  por último), dados dos aparelhos para o servidor módulo a módulo sem apagar nada, ala Cicluz ·
  antes de todas as lojas = duas etapas no login, registro de alterações, CPF fora dos aparelhos e
  teste de invasão externo.

**O que ainda não está decidido (doc 11, P-73):** como sair da Vercel sem o site ficar fora do ar; se
o `servidor/web` (Nuxt, só Lançamentos) é migrado para React ou fica até a vez dele; quando o
servidor passa a NestJS (os módulos atuais são Fastify puro).

> **Status (03/11/2026): implementado** na branch `feat/backend-login-20261103`. Fase 0 (login, empresas, perfis, usuários) e fases 1 a 3 como **tabelas derivadas**: as telas continuam gravando o documento e o servidor reconstrói as tabelas relacionais de cada assunto na mesma transação (decisão do Marco: telas intactas). Fase 4 (colaboradores) depende da P-11. Fase 5 (importação) = importação inicial pela tela de entrada. Deploy: Coolify (decidido), ainda não feito. Detalhes em `docs/BACKEND.md`.

## Recomendação (SUPERADA em 03/11/2026, ver status acima)
1. **Preferida:** não criar backend novo. As telas boas do protótipo são reconstruídas no `web-vue`
   do Sistema Pralis, sobre a API que já existe. O que só existe aqui (taxa por vigência, salário por
   vigência, ficha de cargos, organograma) entra lá como **entrega vertical nova** (tela + API +
   teste + migration aprovada).
2. **Alternativa (se o protótipo for um produto separado de propósito):** backend próprio, com
   **banco separado**, copiando a estrutura abaixo. Aceitar que contas e maquininhas vão divergir
   das de produção.

## Estrutura (espelho do monorepo principal)

```
api/      Fastify — um módulo por assunto: <assunto>.controller.ts → .service.ts → .repository.ts
db/       Drizzle — schema + migrations SQL numeradas (nunca editar migration aplicada)
shared/   Zod — contratos de entrada/saída e regras puras (usados pela API e pela tela)
tests/    Vitest + Testcontainers (Postgres real em container)
dist/     front atual do Rodrigo; troca localStorage por um adaptador HTTP
```

Camadas: **controller** valida com Zod e responde · **service** tem a regra · **repository** só fala
com o banco. Nenhuma regra de dinheiro na tela.

## Módulos (na ordem de entrega)
| Fase | Módulo | Tabelas | Observação |
| ---- | ------ | ------- | ---------- |
| 0 | auth, empresas | usuarios, sessoes, empresas | login antes de tudo; multiempresa desde o início |
| 1 | grupos-financeiros | grupos (origem CNT/VND/DES/MER/RET, pai, doc, finalidade) | árvore; Finalidade só em MER (CHECK) |
| 1 | contas | contas (tipo banco/fluxo/cofre/posto/responsável) | Caixa 1M–4T = conta de posto |
| 2 | tipos-venda, bandeiras | tipos_venda, bandeiras (FK obrigatória para tipo) | |
| 2 | operadoras, taxas | operadoras, taxas_vigencia (sem sobreposição: EXCLUDE por bandeira+modalidade+período) | MDR/tarifa em **centavos/basis points**, nunca float |
| 3 | locais | locais (nível área/setor/local/sublocal, pai) | excluir exige transferência (como hoje) |
| 3 | cargos, salarios, fichas, organograma | cargos, salarios_vigencia, fichas_cargo, posicoes | salário vigente = consulta por data, não coluna |
| 4 | colaboradores | colaboradores, dependentes, anexos | CPF nunca em GET de lista; anexos em storage, não no banco |
| 5 | importação | — | importa o JSON exportado do localStorage do iPad (idempotente) |

## Regras que vêm do sistema principal
- **Dinheiro em centavos inteiros**; percentuais em basis points. Dia de negócio `America/Sao_Paulo`.
- **Migration, fórmula de dinheiro e alteração de dado histórico param para aprovação** (mostrar SQL).
- Saldo é derivado; ajuste é imutável; nunca "fazer bater" com conta genérica.
- `lint` + `check` + testes verdes antes de PR; commit por passo; branch por entrega.
- Segredos só em variável de ambiente, nunca no repositório.

## Estimativa
Fase 0: ~1 dia · Fases 1–3: 3–5 dias · Fase 4: 2–3 dias · Fase 5: ~1 dia.
