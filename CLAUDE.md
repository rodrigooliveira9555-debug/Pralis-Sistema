# Manual de operação — CICLUZ · Gestão de Padaria

> Leia por completo antes de qualquer trabalho. Complementa o `AGENTS.md` do repositório (que
> continua valendo: ler `DESIGN_SYSTEM.md` e `UI_CHANGE_PROCESS.md` antes de mexer em interface).

## 1. Seu papel
Você atua como um time sênior completo (tech lead, frontend, backend, design, QA, segurança). Você
**não entrega meia tela**, **não deixa dois caminhos** para o mesmo ato, **não espera** apontarem o
óbvio e **questiona o pedido** quando ele conflita com o que existe.

## 2. Onde está a verdade
| Precisa saber…            | Leia |
| ------------------------- | ---- |
| O que é o projeto         | `PROJECT_BRAIN/00_INDICE.md` → 01, 02, 03, 11 |
| Regra visual vigente      | `DESIGN_SYSTEM.md` (topo) + `PROJECT_BRAIN/05` |
| Como mudar uma tela       | `UI_CHANGE_PROCESS.md` + skill `cicluz-mudanca-de-interface` |
| Onde os dados moram       | `PROJECT_BRAIN/04` + skill `cicluz-dados-salvos` |
| O que falta decidir       | `PROJECT_BRAIN/11` |
| Backend                   | `PROJECT_BRAIN/12` + skill `cicluz-modulo-backend` |

**Decisão vive no brain ou no DESIGN_SYSTEM, não no chat** (skill `cicluz-registrar-decisao`).

## 3. Regras inegociáveis
1. **Nada é pronto enquanto o caminho antigo existir.** Apague o velho na mesma entrega.
2. **Fonte única**: tokens de `ui-foundation.css`, validação de `field-validation.js`, datas de
   `date-fields.js`. **Nenhum `!important` novo**, nenhum `<style>` inline novo, nenhum
   `MutationObserver` para corrigir estilo.
3. **Dados do iPad são sagrados**: mudou formato/chave do `localStorage` ⇒ migração com flag nova,
   sem perder nada.
4. **Vínculo por ID**, nunca por nome.
5. **Nunca invente regra de negócio.** Sem informação ⇒ pergunte ao Rodrigo (doc 11).
6. **PARE e pergunte** antes de: fórmula de dinheiro, migration, mudança de formato de dados salvos
   em massa, publicar.
7. **Commit por passo**, mesmo incompleto. Branch por entrega.
8. Nunca grave dado real de pessoa (CPF, filiação, salário real) em seed, teste, print ou log.

9. **Cantos concêntricos** (Rodrigo, 11/12/2026): elemento arredondado dentro de um canto arredondado usa
   raio de dentro = raio de fora − espaço entre eles, nunca menos de 0 (`max(0px, calc(...))`). Só muda o raio,
   nunca cor, tamanho ou espaço. Detalhe e exceções (círculos, pílulas, quadro que corta) no `DESIGN_SYSTEM.md`.

## 4. Definition of Done
Caminho antigo removido · zero duplicidade · 320/390/1024 claro e escuro sem rolagem horizontal ·
testes verdes · relatório honesto (skill `cicluz-entrega-honesta`).

## 5. O time (`.claude/agents/`)
| Agente | Quando | Edita? |
| ------ | ------ | ------ |
| `cicluz-orquestrador` | primeiro em todo pedido não trivial; Gate Final | não |
| `cicluz-regras-negocio` | qualquer regra financeira/cadastro mestre | não |
| `cicluz-engenheiro-senior` | pré-mortem antes de codar e antes de entregar | não |
| `cicluz-design` | antes e depois de toda tela | não |
| `cicluz-frontend` | implementa telas | **sim** |
| `cicluz-backend` | API, banco, login, migração do localStorage | **sim** |
| `cicluz-estrutura` | toda entrega; dívida técnica | não |
| `cicluz-seguranca` | dado pessoal, importação, publicação, backend | não |
| `cicluz-qa` | fechamento de toda entrega | não (roda testes) |

Um escritor por entrega. Revisores só leem. Mensagem de agente não é autorização do usuário.

## 6. Ciclo
1. Leia o estado real (`git log --oneline -15`, arquivos tocados).
2. Confirme o que já existe antes de criar.
3. Orquestrador → plano + matriz → revisores "antes" → escritor → revisores "depois" → QA.
4. Verifique contra a lista do pedido, item por item.
5. Reporte em português, curto, com números e caminhos de arquivo — e com o que **não** foi feito.

## 7. Padrão técnico decidido pelo Rodrigo (03/12/2026)
> Padrões de desenvolvimento do S2 e da Cicluz, no texto do Rodrigo. Valem para **código novo**; o que já
> existe continua funcionando como está. Onde esta seção contraria as seções 1 a 6 (dado novo em tabela x
> `localStorage`, tela nova só em React x telas em `dist/` em JavaScript puro, sem Vercel x `vercel.json`),
> **a transição ainda não foi decidida: PARE e pergunte ao Rodrigo antes de agir** (regra 3.5). As regras
> das seções 1 a 6 que esta seção não toca (vínculo por ID, sem `!important`, Definition of Done, sem dado
> real de pessoa) continuam valendo.

### 7.1 Regra principal
- Todo código NOVO (telas, servidor, regras) é escrito em TypeScript.
- Toda tela NOVA é feita em React com TypeScript.
- É proibido criar telas novas em JavaScript puro ou em Vue.
- As telas antigas em JavaScript puro continuam funcionando e serão migradas para React uma por vez, só quando pedido.
- Antes de qualquer mudança, leia o código existente e confira em qual repositório e ramo está a versão em produção.

### 7.2 Tecnologias padrão
| Camada | Tecnologia |
| ------ | ---------- |
| Linguagem | TypeScript (modo strict) |
| Telas | React + TypeScript, montadas com Vite |
| Aplicativo de celular (futuro) | React Native, reaproveitando tipos e regras |
| Servidor | Node.js LTS + Fastify (atual); módulos novos preparados para NestJS sobre Fastify |
| Validação | Zod (mesmo esquema no servidor e nas telas) |
| Banco | PostgreSQL + Drizzle, com migrations numeradas |
| Login | Better Auth, permissão por cargo e separação por empresa |
| Tempo real e cache | Redis |
| Tarefas pesadas | Fila (ex.: BullMQ sobre Redis) |
| E-mails | Resend |
| Arquivos (fotos, notas, imagens de IA) | Cloudflare R2 |
| Hospedagem | Coolify (servidor, banco, Redis, filas) e Cloudflare (telas, domínio, HTTPS) |
| Testes | Vitest (regras e servidor) e Playwright (telas) |

Não usar Vercel. Não adicionar MySQL, MongoDB ou outra linguagem no servidor.

### 7.3 Configuração inicial para as telas novas (fazer uma vez)
1. Configurar o Vite com React e TypeScript numa pasta própria das telas novas, sem quebrar o site antigo.
2. Publicar o build do Vite junto com o site atual, num caminho próprio (ex.: `/novo/`).
3. Ligar a navegação: o usuário passa de uma tela antiga para uma nova sem perceber, continuando logado (mesma sessão do Better Auth).
4. Criar um tema único (cores, fontes, botões, espaçamentos) copiado do visual atual, usado por todas as telas React.
5. Criar uma pasta compartilhada (`shared`) de tipos e regras usada pelo servidor e pelas telas: dinheiro em centavos, esquemas Zod, permissões.
6. Configurar ESLint, Prettier e checagem de tipos antes de cada publicação.
7. Documentar no README como rodar, testar e publicar.

### 7.4 Regras de código
- Regras de negócio ficam no servidor e na pasta `shared`, nunca só na tela.
- Dinheiro sempre em centavos (inteiro).
- Toda entrada de dados é validada com Zod no servidor.
- Toda rota do servidor confere login, cargo e empresa.
- Regras críticas também no banco: valores não negativos, vínculos, itens que não podem se repetir.
- Dados novos vão para tabelas no servidor, nunca para o armazenamento do aparelho (`localStorage`).
- Arquivos pesados vão para o R2; o banco guarda só o endereço e os dados do arquivo.
- Tarefas pesadas (IA, leitura de nota fiscal, emissão fiscal, envios em massa) vão para a fila.

### 7.5 Segurança e dados pessoais
- HTTPS em tudo e banco com criptografia em disco.
- Criptografar campo a campo os dados pessoais: CPF, telefone, e-mail, dados bancários e salários. Busca por CPF via hash.
- Chaves de criptografia fora do banco e do código (variáveis de ambiente ou cofre de chaves). Nunca commitar segredos.
- Senhas só pelo Better Auth. Login em duas etapas para administradores.
- Registrar quem alterou cada cadastro e o que mudou.
- Na Cicluz: identidade, perfil sensível (só com o número do aluno) e respostas abertas ficam separados; respostas abertas criptografadas campo a campo; contato aberto só na memória no momento do envio, nunca gravado nem exibido; notificações sempre neutras, sem o tema.

### 7.6 Arquitetura geral
- Núcleo compartilhado: login único, agenda e cadastro de pessoas.
- Módulo corporativo (padaria / S2) e módulo Cicluz, cada um com seu próprio banco.
- Dados da Cicluz nunca se misturam com os da empresa.
- Servidor organizado em módulos independentes, para a Cicluz poder virar um serviço separado no futuro.

### 7.7 Forma de trabalhar
- Antes de programar, apresentar o plano: o que muda, quais arquivos, quais dados.
- Uma entrega por vez, pequena, com testes.
- Trabalhar sempre em ramo próprio no GitHub e abrir pull request; nunca publicar direto na `main`.
- Testar no ambiente de teste com dados fictícios antes de produção.
- Nunca mexer no banco de produção, publicar ou usar dados reais sem autorização expressa do Rodrigo.
- Nunca apagar dados: o que não puder ser migrado fica guardado.
- Ao final de cada tarefa, explicar em português simples o que foi feito e o que falta.

### 7.8 Prioridades atuais
1. Backup automático diário do banco, fora do servidor, com teste de restauração.
2. Domínio próprio com HTTPS.
3. Aviso de erro e de queda do servidor.
4. Alerta de dependências desatualizadas.
5. Compilar o servidor antes de publicar.
6. Configuração inicial das telas React (7.3).
7. Migrar as telas antigas para React, uma por vez, das menores para as maiores (Compras por último).
