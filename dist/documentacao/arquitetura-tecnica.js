/* Documentação: Arquitetura Técnica — Sistema da Padaria (S2) e Plataforma Cicluz.
   Texto do PDF do Rodrigo (decisões de 03/12/2026), reproduzido sem alterações e só dividido em blocos para a tela.
   Blocos: h2 (seção), h3 (subseção), rotulo (frase que abre uma lista), p, ul, ol, tabela. */
window.CicluzDocs = window.CicluzDocs || {};
window.CicluzDocs.arquitetura = {
  titulo: 'Arquitetura Técnica — Sistema da Padaria (S2) e Plataforma Cicluz',
  fonte: 'Decisões tomadas por Rodrigo em 03/12/2026, para alinhamento com Zé, Marco e para uso no Claude Code.',
  blocos: [
    { t: 'h2', x: '1. Visão geral' },
    { t: 'p', x: 'O sistema é uma casa com três alas ligadas por um corredor central:' },
    { t: 'ul', x: [
      'Núcleo compartilhado: login único, agenda e cadastro de pessoas. A mesma pessoa entra uma vez só, e a agenda conversa com a padaria e com a Cicluz.',
      'Ala corporativa (padaria / S2): vendas, caixa, compras, produção, financeiro, patrimônio.',
      'Ala Cicluz: plataforma de autoconhecimento, com aulas em vídeo, agenda e perguntas com dados pessoais sensíveis. É a parte com demanda exponencial esperada.'
    ] },
    { t: 'p', x: 'Cada ala tem seu próprio banco de dados. Os dados sensíveis da Cicluz nunca se misturam com os da empresa, e a Cicluz pode ser multiplicada sozinha quando crescer.' },
    { t: 'p', x: 'No início, tudo fica num projeto só, dividido em módulos (NestJS). Quando a demanda exigir, a ala Cicluz vira um sistema independente, sem refazer nada.' },

    { t: 'h2', x: '2. Tecnologias decididas' },
    { t: 'tabela', cab: ['Camada', 'Escolha'], linhas: [
      ['Linguagem (tudo)', 'TypeScript'],
      ['Telas (front-end)', 'React com TypeScript'],
      ['Aplicativo de celular', 'React Native (aproveita a lógica das telas)'],
      ['Servidor (back-end)', 'Node.js + NestJS sobre Fastify'],
      ['Banco de dados', 'PostgreSQL (somente ele)'],
      ['Memória rápida / tempo real', 'Redis'],
      ['Validação de dados', 'Zod'],
      ['Login', 'Better Auth']
    ] },
    { t: 'p', x: 'Decisão sobre as telas: hoje quase todas as telas estão em JavaScript puro e só Lançamentos está em Vue. A migração será para React com TypeScript, tela por tela. Ninguém cria telas novas em Vue nem em JavaScript puro a partir de agora.' },

    { t: 'h2', x: '3. Infraestrutura (sem Vercel)' },
    { t: 'ul', x: [
      'Coolify: servidor (NestJS), PostgreSQL, Redis e filas.',
      'Cloudflare: telas (Cloudflare Pages ou servidas pelo Coolify), armazenamento de fotos e vídeos (R2), domínio, HTTPS e proteção.',
      'Resend: e-mails do login (confirmação, recuperação de senha, convites).',
      'Vídeos da Cicluz: serviço especializado de vídeo (ex.: Bunny ou Vimeo), com proteção contra download.'
    ] },

    { t: 'h2', x: '4. Estrutura para muitos usuários em tempo real' },
    { t: 'ol', x: [
      'Servidores multiplicáveis: vários servidores iguais lado a lado; se um cair, o outro segura; com mais movimento, liga-se mais.',
      'Redis: guarda o que é muito acessado e faz a comunicação em tempo real entre servidores (notificações, agenda ao vivo).',
      'Filas para tarefas pesadas: leitura de nota fiscal com IA, geração de imagens com IA, emissão fiscal e envios em massa rodam por trás, sem travar o uso.',
      'Banco preparado: conexões controladas e cópias somente leitura para relatórios.'
    ] },
    { t: 'p', x: 'Arquivos (fotos, notas, imagens de IA, vídeos): nunca dentro do banco. Ficam no armazenamento (R2) e o banco guarda só o endereço e as informações do arquivo (loja, data, quem enviou).' },
    { t: 'h3', x: '4.1 Vendas e produtos fiscais e não fiscais' },
    { t: 'p', x: 'Todas as vendas e todos os produtos ficam no mesmo banco, cada um com a marcação "fiscal" ou "não fiscal". Nada fica em lugar separado ou escondido.' },
    { t: 'ul', x: [
      'Os relatórios mostram o faturamento real completo e também cada parte separadamente.',
      'Objetivo: ter o retrato completo da empresa para montar, com o contador, o planejamento tributário e a regularização (incluindo avaliar a mudança de regime).',
      'O acesso a esses relatórios fica restrito à diretoria.'
    ] },

    { t: 'h2', x: '5. Segurança e criptografia' },
    { t: 'rotulo', x: 'Base para tudo:' },
    { t: 'ul', x: [
      'HTTPS em toda comunicação.',
      'Criptografia do banco inteiro (disco), que protege contra roubo do equipamento ou do backup.',
      'Controle de acesso por cargo, com registro de quem viu ou alterou o quê.',
      'Login em duas etapas para administradores.'
    ] },
    { t: 'rotulo', x: 'Padaria:' },
    { t: 'ul', x: [
      'Vendas, faturamento e estoque: criptografia do banco + controle de acesso. Sem criptografia campo a campo, para os relatórios continuarem rápidos.',
      'Campo a campo: só dados pessoais (CPF de clientes e funcionários, dados bancários, salários).'
    ] },
    { t: 'rotulo', x: 'Cicluz (nível máximo, LGPD — dados pessoais sensíveis):' },
    { t: 'ul', x: [
      'Parte 1 — Identidade: nome, telefone, e-mail e CPF, criptografados campo a campo.',
      'Parte 2 — Perfil sensível: sem nome, só o número do aluno, com as marcações usadas no cruzamento (tema, perfil). Banco separado, acesso mínimo.',
      'Parte 3 — Respostas abertas: textos pessoais criptografados campo a campo.',
      'Chaves: guardadas num cofre separado, fora do banco.',
      'Envio de conteúdo: o conteúdo é montado só com números de alunos; na hora do envio, o sistema abre o contato na memória, envia e descarta. O contato aberto nunca é gravado nem exibido.',
      'Busca por CPF: feita por hash (impressão digital), sem abrir o banco inteiro.'
    ] },
    { t: 'rotulo', x: 'Cuidados obrigatórios na Cicluz:' },
    { t: 'ul', x: [
      'Consentimento claro do aluno para uso dos dados sensíveis, com opção de desistir e apagar tudo.',
      'Notificações neutras ("tem um conteúdo novo pra você"), nunca mostrando o tema na tela bloqueada.',
      'Conteúdo sobre temas delicados validado por psicólogo, sempre indicando onde buscar apoio.',
      'Revisão por advogado especialista em LGPD antes do lançamento.'
    ] },

    { t: 'h2', x: '6. Ordem de execução' },
    { t: 'rotulo', x: 'Semanas 1 e 2 — proteger o que existe:' },
    { t: 'ul', x: [
      'Backup automático diário do banco, guardado fora do servidor, com teste de restauração mensal.',
      'Domínio próprio com HTTPS.',
      'Aviso de erro e de queda do servidor.',
      'Alerta de peças desatualizadas.',
      'Compilar o servidor antes de publicar.'
    ] },
    { t: 'rotulo', x: 'Em seguida:' },
    { t: 'ul', x: [
      'Alinhar com Zé e Marco a decisão React + TypeScript.',
      'Montar o ambiente de teste, igual ao real, com dados fictícios.',
      'Estruturar o núcleo compartilhado (login único, agenda, pessoas) com NestJS.'
    ] },
    { t: 'rotulo', x: 'Meses seguintes:' },
    { t: 'ul', x: [
      'Migrar as telas para React, uma por vez, começando pelas menores e deixando Compras por último.',
      'Levar os dados que ainda ficam nos aparelhos para o servidor, módulo a módulo, sem apagar nada.',
      'Iniciar a ala Cicluz com a estrutura de segurança da seção 5.'
    ] },
    { t: 'p', x: 'Antes de abrir para todas as lojas: login em duas etapas, registro de alterações, CPF fora dos aparelhos e teste de invasão por empresa externa.' },

    { t: 'h2', x: '7. Regras de trabalho com o Claude Code' },
    { t: 'ul', x: [
      'Planejar antes de programar: descrever o que cada módulo faz e quais dados guarda.',
      'Usar GitHub desde o primeiro dia.',
      'Uma entrega por vez, com testes, conferida no ambiente de teste antes de ir para a loja.',
      'Pedir sempre que o Claude Code explique o que fez.'
    ] }
  ]
};
