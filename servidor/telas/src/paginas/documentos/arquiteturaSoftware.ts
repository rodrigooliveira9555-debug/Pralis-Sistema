// Arquitetura de Software / Stack Tecnológica — documento único (11/12/2026, pedido do Rodrigo).
// Junta, sem perder conteúdo, os três documentos que existiam: "Arquitetura Técnica" (decisões de 03/12/2026), "Padrões de
// desenvolvimento do S2 e da Cicluz" (o mesmo texto do CLAUDE.md, seção 7) e, como Anexo A, o "Quadro de Tarefas – Migração de
// Saldos" (os blocos vêm de quadro-tarefas-migracao.js, que precisa carregar antes deste arquivo).
// Onde os documentos se contradiziam, vale o que está na seção 14 (Registro de consolidação).
// Blocos: h2, h3, rotulo, p, ul, ol, tabela, codigo.
// Migração para React (frente 2, entrega 24, 22/12/2026): o texto veio de dist/documentacao/ sem mudar uma palavra; só passou a ser
// TypeScript, com o tipo dos blocos conferido na compilação.
import { QUADRO_TAREFAS_MIGRACAO } from "./quadroTarefasMigracao";
import type { Bloco, Documento } from "./tipos";

// No anexo, as seções descem um nível (A.1, A.2…), para não competirem com as seções do padrão.
let n = 0;
const blocosDoAnexo: Bloco[] = QUADRO_TAREFAS_MIGRACAO.blocos.map((b) =>
  b.t === "h2" ? { t: "h3", x: "A." + ++n + " " + b.x } : b.t === "h3" ? { t: "rotulo", x: b.x } : b,
);

export const ARQUITETURA_SOFTWARE: Documento = {
  titulo: "Arquitetura de Software e Stack Tecnológica — Padrão Técnico do S2 e da Cicluz",
  fonte:
    "Documento normativo único da área de desenvolvimento. Consolida a Arquitetura Técnica (03/12/2026), os Padrões de Desenvolvimento (CLAUDE.md) e o Plano de Migração de Saldos.",
  blocos: [
    {
      t: "h2",
      x: "Controle do documento",
    },
    {
      t: "tabela",
      cab: ["Item", "Conteúdo"],
      linhas: [
        ["Documento", "Padrão Técnico de Arquitetura de Software e Stack Tecnológica"],
        ["Versão", "1.0 — 11/12/2026"],
        [
          "Aplica-se a",
          "Sistema da Padaria (S2) e Plataforma Cicluz: telas, servidor, banco, aplicativo e infraestrutura",
        ],
        ["Responsável pelas decisões", "Rodrigo"],
        ["Equipe", "Zé, Marco, Washington e o Claude Code"],
        [
          "Origem",
          "Arquitetura Técnica (decisões de 03/12/2026); Padrões de Desenvolvimento (CLAUDE.md, seção 7); Quadro de Tarefas – Migração de Saldos",
        ],
      ],
    },
    {
      t: "rotulo",
      x: "Como ler este documento:",
    },
    {
      t: "ul",
      x: [
        '"Deve" e "é proibido" são obrigatórios. Qualquer exceção precisa de autorização expressa do Rodrigo.',
        "Vale para todo código NOVO. O que já existe continua funcionando como está até ser migrado.",
        "Mudou uma decisão: atualize este documento na mesma entrega, para a regra não ficar só na conversa.",
      ],
    },
    {
      t: "rotulo",
      x: "Sumário:",
    },
    {
      t: "ol",
      x: [
        "Objetivo e alcance",
        "Visão geral da arquitetura",
        "Regra principal de linguagem",
        "Stack tecnológica",
        "Infraestrutura e hospedagem",
        "Escala e tempo real",
        "Regras de código",
        "Segurança e dados pessoais",
        "Vendas e produtos fiscais e não fiscais",
        "Configuração inicial das telas React",
        "Processo de trabalho",
        "Plano de execução e prioridades",
        "Antes de abrir para todas as lojas",
        "Registro de consolidação",
        "Anexo A — Plano de Migração de Saldos e Quadro de Tarefas",
      ],
    },
    {
      t: "h2",
      x: "1. Objetivo e alcance",
    },
    {
      t: "p",
      x: "Definir, num lugar só, como o sistema é construído: a arquitetura, as tecnologias permitidas, as regras de código, a segurança dos dados e a forma de trabalhar. Serve para alinhar a equipe e é lido pelo Claude Code no início de cada sessão.",
    },
    {
      t: "h2",
      x: "2. Visão geral da arquitetura",
    },
    {
      t: "p",
      x: "O sistema é uma casa com três alas ligadas por um corredor central:",
    },
    {
      t: "ul",
      x: [
        "Núcleo compartilhado: login único, agenda e cadastro de pessoas. A mesma pessoa entra uma vez só, e a agenda conversa com a padaria e com a Cicluz.",
        "Ala corporativa (padaria / S2): vendas, caixa, compras, produção, financeiro, patrimônio.",
        "Ala Cicluz: plataforma de autoconhecimento, com aulas em vídeo, agenda e perguntas com dados pessoais sensíveis. É a parte com demanda exponencial esperada.",
      ],
    },
    {
      t: "ul",
      x: [
        "Cada ala tem seu próprio banco de dados. Os dados da Cicluz nunca se misturam com os da empresa.",
        "O servidor é organizado em módulos independentes. No início, tudo fica num projeto só; quando a demanda exigir, a ala Cicluz vira um serviço separado, sem refazer nada.",
      ],
    },
    {
      t: "h2",
      x: "3. Regra principal de linguagem",
    },
    {
      t: "ul",
      x: [
        "Todo código NOVO (telas, servidor, regras) é escrito em TypeScript.",
        "Toda tela NOVA é feita em React com TypeScript.",
        "É proibido criar telas novas em JavaScript puro ou em Vue.",
        "As telas antigas em JavaScript puro continuam funcionando e serão migradas para React uma por vez, só quando pedido.",
        "Antes de qualquer mudança, leia o código existente e confira em qual repositório e ramo está a versão em produção.",
      ],
    },
    {
      t: "p",
      x: "Situação de partida (03/12/2026): quase todas as telas estão em JavaScript puro e só Lançamentos está em Vue. A migração para React com TypeScript é feita tela por tela.",
    },
    {
      t: "h2",
      x: "4. Stack tecnológica",
    },
    {
      t: "tabela",
      cab: ["Camada", "Tecnologia padrão"],
      linhas: [
        ["Linguagem", "TypeScript (modo strict)"],
        ["Telas", "React + TypeScript, montadas com Vite"],
        ["Aplicativo de celular (futuro)", "React Native, reaproveitando tipos e regras"],
        ["Servidor", "Node.js LTS + Fastify (atual); módulos novos preparados para NestJS sobre Fastify"],
        ["Validação", "Zod (mesmo esquema no servidor e nas telas)"],
        ["Banco", "PostgreSQL + Drizzle, com migrations numeradas"],
        ["Login", "Better Auth, permissão por cargo e separação por empresa"],
        ["Tempo real e cache", "Redis"],
        ["Tarefas pesadas", "Fila (ex.: BullMQ sobre Redis)"],
        ["E-mails", "Resend"],
        ["Arquivos (fotos, notas, imagens de IA)", "Cloudflare R2"],
        ["Vídeos da Cicluz", "Serviço especializado de vídeo (ex.: Bunny ou Vimeo), com proteção contra download"],
        ["Hospedagem", "Coolify (servidor, banco, Redis, filas) e Cloudflare (telas, domínio, HTTPS)"],
        ["Testes", "Vitest (regras e servidor) e Playwright (telas)"],
      ],
    },
    {
      t: "rotulo",
      x: "É proibido:",
    },
    {
      t: "ul",
      x: [
        "Usar Vercel.",
        "Adicionar MySQL, MongoDB ou outro banco além do PostgreSQL.",
        "Adicionar outra linguagem no servidor.",
      ],
    },
    {
      t: "h2",
      x: "5. Infraestrutura e hospedagem",
    },
    {
      t: "ul",
      x: [
        "Coolify: servidor, PostgreSQL, Redis e filas.",
        "Cloudflare: telas (Cloudflare Pages ou servidas pelo Coolify), armazenamento de fotos e vídeos (R2), domínio, HTTPS e proteção.",
        "Resend: e-mails do login (confirmação, recuperação de senha, convites).",
        "Vídeos da Cicluz: serviço especializado de vídeo, com proteção contra download.",
      ],
    },
    {
      t: "h2",
      x: "6. Escala e tempo real",
    },
    {
      t: "ol",
      x: [
        "Servidores multiplicáveis: vários servidores iguais lado a lado; se um cair, o outro segura; com mais movimento, liga-se mais.",
        "Redis: guarda o que é muito acessado e faz a comunicação em tempo real entre servidores (notificações, agenda ao vivo).",
        "Filas para tarefas pesadas: leitura de nota fiscal com IA, geração de imagens com IA, emissão fiscal e envios em massa rodam por trás, sem travar o uso.",
        "Banco preparado: conexões controladas e cópias somente leitura para relatórios.",
      ],
    },
    {
      t: "h2",
      x: "7. Regras de código",
    },
    {
      t: "ul",
      x: [
        "Regras de negócio ficam no servidor e na pasta shared, nunca só na tela.",
        "Dinheiro sempre em centavos (inteiro).",
        "Toda entrada de dados é validada com Zod no servidor.",
        "Toda rota do servidor confere login, cargo e empresa.",
        "Regras críticas também no banco: valores não negativos, vínculos, itens que não podem se repetir.",
        "Dados novos vão para tabelas no servidor, nunca para o armazenamento do aparelho (localStorage).",
        "Arquivos nunca ficam dentro do banco: vão para o R2, e o banco guarda só o endereço e as informações do arquivo (loja, data, quem enviou).",
        "Tarefas pesadas (IA, leitura de nota fiscal, emissão fiscal, envios em massa) vão para a fila.",
      ],
    },
    {
      t: "h2",
      x: "8. Segurança e dados pessoais",
    },
    {
      t: "h3",
      x: "8.1 Base para tudo",
    },
    {
      t: "ul",
      x: [
        "HTTPS em toda comunicação.",
        "Criptografia do banco inteiro (disco), que protege contra roubo do equipamento ou do backup.",
        "Controle de acesso por cargo, com registro de quem viu ou alterou o quê.",
        "Senhas só pelo Better Auth. Login em duas etapas para administradores.",
        "Chaves de criptografia fora do banco e do código (variáveis de ambiente ou cofre de chaves). Nunca commitar segredos.",
      ],
    },
    {
      t: "h3",
      x: "8.2 Padaria (S2)",
    },
    {
      t: "ul",
      x: [
        "Vendas, faturamento e estoque: criptografia do banco + controle de acesso. Sem criptografia campo a campo, para os relatórios continuarem rápidos.",
        "Campo a campo: só os dados pessoais — CPF de clientes e funcionários, telefone, e-mail, dados bancários e salários.",
        "Busca por CPF via hash (impressão digital), sem abrir o banco inteiro.",
      ],
    },
    {
      t: "h3",
      x: "8.3 Cicluz (nível máximo, LGPD — dados pessoais sensíveis)",
    },
    {
      t: "ul",
      x: [
        "Parte 1 — Identidade: nome, telefone, e-mail e CPF, criptografados campo a campo.",
        "Parte 2 — Perfil sensível: sem nome, só o número do aluno, com as marcações usadas no cruzamento (tema, perfil). Banco separado, acesso mínimo.",
        "Parte 3 — Respostas abertas: textos pessoais criptografados campo a campo.",
        "Chaves: guardadas num cofre separado, fora do banco.",
        "Envio de conteúdo: o conteúdo é montado só com números de alunos; na hora do envio, o sistema abre o contato na memória, envia e descarta. O contato aberto nunca é gravado nem exibido.",
        "Busca por CPF: feita por hash, sem abrir o banco inteiro.",
      ],
    },
    {
      t: "h3",
      x: "8.4 Cuidados obrigatórios na Cicluz",
    },
    {
      t: "ul",
      x: [
        "Consentimento claro do aluno para uso dos dados sensíveis, com opção de desistir e apagar tudo.",
        'Notificações neutras ("tem um conteúdo novo pra você"), nunca mostrando o tema na tela bloqueada.',
        "Conteúdo sobre temas delicados validado por psicólogo, sempre indicando onde buscar apoio.",
        "Revisão por advogado especialista em LGPD antes do lançamento.",
      ],
    },
    {
      t: "h2",
      x: "9. Vendas e produtos fiscais e não fiscais",
    },
    {
      t: "p",
      x: 'Todas as vendas e todos os produtos ficam no mesmo banco, cada um com a marcação "fiscal" ou "não fiscal". Nada fica em lugar separado ou escondido.',
    },
    {
      t: "ul",
      x: [
        "Os relatórios mostram o faturamento real completo e também cada parte separadamente.",
        "Objetivo: ter o retrato completo da empresa para montar, com o contador, o planejamento tributário e a regularização (incluindo avaliar a mudança de regime).",
        "O acesso a esses relatórios fica restrito à diretoria.",
      ],
    },
    {
      t: "h2",
      x: "10. Configuração inicial das telas React (fazer uma vez)",
    },
    {
      t: "ol",
      x: [
        "Configurar o Vite com React e TypeScript numa pasta própria das telas novas, sem quebrar o site antigo.",
        "Publicar o build do Vite junto com o site atual, num caminho próprio (ex.: /novo/).",
        "Ligar a navegação: o usuário passa de uma tela antiga para uma nova sem perceber, continuando logado (mesma sessão do Better Auth).",
        "Criar um tema único (cores, fontes, botões, espaçamentos) copiado do visual atual, usado por todas as telas React.",
        "Criar uma pasta compartilhada (shared) de tipos e regras usada pelo servidor e pelas telas: dinheiro em centavos, esquemas Zod, permissões.",
        "Configurar ESLint, Prettier e checagem de tipos antes de cada publicação.",
        "Documentar no README como rodar, testar e publicar.",
      ],
    },
    {
      t: "h2",
      x: "11. Processo de trabalho",
    },
    {
      t: "ul",
      x: [
        "Antes de programar, apresentar o plano: o que muda, quais arquivos, quais dados.",
        "Uma entrega por vez, pequena, com testes, conferida no ambiente de teste antes de ir para a loja.",
        "Trabalhar sempre em ramo próprio no GitHub e abrir pull request; nunca publicar direto na main.",
        "Testar no ambiente de teste, igual ao real, com dados fictícios antes de produção.",
        "Nunca mexer no banco de produção, publicar ou usar dados reais sem autorização expressa do Rodrigo.",
        "Nunca apagar dados: o que não puder ser migrado fica guardado.",
        "Ao final de cada tarefa, explicar em português simples o que foi feito e o que falta.",
      ],
    },
    {
      t: "h2",
      x: "12. Plano de execução e prioridades",
    },
    {
      t: "h3",
      x: "12.1 Semanas 1 e 2 — proteger o que existe",
    },
    {
      t: "ol",
      x: [
        "Backup automático diário do banco, guardado fora do servidor, com teste de restauração mensal.",
        "Domínio próprio com HTTPS.",
        "Aviso de erro e de queda do servidor.",
        "Alerta de dependências desatualizadas.",
        "Compilar o servidor antes de publicar.",
      ],
    },
    {
      t: "h3",
      x: "12.2 Em seguida",
    },
    {
      t: "ol",
      x: [
        "Alinhar com Zé e Marco a decisão React + TypeScript.",
        "Montar o ambiente de teste, igual ao real, com dados fictícios.",
        "Fazer a configuração inicial das telas React (seção 10).",
        "Estruturar o núcleo compartilhado (login único, agenda, pessoas).",
      ],
    },
    {
      t: "h3",
      x: "12.3 Meses seguintes",
    },
    {
      t: "ol",
      x: [
        "Migrar as telas antigas para React, uma por vez, das menores para as maiores (Compras por último).",
        "Levar os dados que ainda ficam nos aparelhos para o servidor, módulo a módulo, sem apagar nada.",
        "Iniciar a ala Cicluz com a estrutura de segurança da seção 8.",
      ],
    },
    {
      t: "h2",
      x: "13. Antes de abrir para todas as lojas",
    },
    {
      t: "ul",
      x: [
        "Login em duas etapas.",
        "Registro de alterações.",
        "CPF fora dos aparelhos.",
        "Teste de invasão feito por empresa externa.",
      ],
    },
    {
      t: "h2",
      x: "14. Registro de consolidação (11/12/2026)",
    },
    {
      t: "p",
      x: "Pontos em que os documentos de origem não diziam a mesma coisa, e o que passou a valer:",
    },
    {
      t: "tabela",
      cab: ["Assunto", "Arquitetura Técnica", "Padrões de Desenvolvimento", "Vale agora"],
      linhas: [
        [
          "Servidor",
          "Node.js + NestJS sobre Fastify",
          "Fastify hoje; módulos novos preparados para NestJS",
          "Fastify hoje; módulos novos preparados para NestJS",
        ],
        [
          "Criptografia campo a campo (padaria)",
          "CPF, dados bancários e salários",
          "CPF, telefone, e-mail, dados bancários e salários",
          "Inclui telefone e e-mail",
        ],
        ["Teste do backup", "Restauração testada todo mês", "Restauração testada, sem frequência", "Todo mês"],
        ["Telas", "React + TypeScript", "React + TypeScript com Vite", "Com Vite"],
        [
          "Código do Anexo A",
          "—",
          "—",
          "Usa Prisma, NestJS e JWT + bcrypt, do documento original. Ao implementar, vale a stack da seção 4 (Drizzle, Fastify, Better Auth)",
        ],
      ],
    },
    {
      t: "h2",
      x: "Anexo A — Plano de Migração de Saldos e Quadro de Tarefas",
    },
    {
      t: "p",
      x: "Documento do Rodrigo, versão completa (21 páginas, com código), reproduzido sem alterações. Os exemplos de código seguem o documento original; ao implementar, vale a stack da seção 4.",
    },
    ...blocosDoAnexo,
  ],
};
