/* Documentação Técnica: CLAUDE.md — Padrões de desenvolvimento do S2 e da Cicluz.
   Texto do PDF do Rodrigo, reproduzido sem alterações e só dividido em blocos para a tela (o mesmo texto está no CLAUDE.md do
   repositório, seção 7). Blocos: h2, h3, rotulo, p, ul, ol, tabela, codigo. */
window.CicluzDocs = window.CicluzDocs || {};
window.CicluzDocs.padroes = {
  titulo: 'CLAUDE.md — Padrões de desenvolvimento do S2 e da Cicluz',
  fonte: 'Cole este conteúdo num arquivo chamado CLAUDE.md na raiz do repositório. O Claude Code lê esse arquivo no início de cada sessão e segue estas regras.',
  blocos: [
    { t: 'h2', x: '1. Regra principal' },
    { t: 'ul', x: [
      'Todo código NOVO (telas, servidor, regras) é escrito em TypeScript.',
      'Toda tela NOVA é feita em React com TypeScript.',
      'É proibido criar telas novas em JavaScript puro ou em Vue.',
      'As telas antigas em JavaScript puro continuam funcionando e serão migradas para React uma por vez, só quando pedido.',
      'Antes de qualquer mudança, leia o código existente e confira em qual repositório e ramo está a versão em produção.'
    ] },

    { t: 'h2', x: '2. Tecnologias padrão' },
    { t: 'tabela', cab: ['Camada', 'Tecnologia'], linhas: [
      ['Linguagem', 'TypeScript (modo strict)'],
      ['Telas', 'React + TypeScript, montadas com Vite'],
      ['Aplicativo de celular (futuro)', 'React Native, reaproveitando tipos e regras'],
      ['Servidor', 'Node.js LTS + Fastify (atual); módulos novos preparados para NestJS sobre Fastify'],
      ['Validação', 'Zod (mesmo esquema no servidor e nas telas)'],
      ['Banco', 'PostgreSQL + Drizzle, com migrations numeradas'],
      ['Login', 'Better Auth, permissão por cargo e separação por empresa'],
      ['Tempo real e cache', 'Redis'],
      ['Tarefas pesadas', 'Fila (ex.: BullMQ sobre Redis)'],
      ['E-mails', 'Resend'],
      ['Arquivos (fotos, notas, imagens de IA)', 'Cloudflare R2'],
      ['Hospedagem', 'Coolify (servidor, banco, Redis, filas) e Cloudflare (telas, domínio, HTTPS)'],
      ['Testes', 'Vitest (regras e servidor) e Playwright (telas)']
    ] },
    { t: 'p', x: 'Não usar Vercel. Não adicionar MySQL, MongoDB ou outra linguagem no servidor.' },

    { t: 'h2', x: '3. Configuração inicial para as telas novas (fazer uma vez)' },
    { t: 'ol', x: [
      'Configurar o Vite com React e TypeScript numa pasta própria das telas novas, sem quebrar o site antigo.',
      'Publicar o build do Vite junto com o site atual, num caminho próprio (ex.: /novo/).',
      'Ligar a navegação: o usuário passa de uma tela antiga para uma nova sem perceber, continuando logado (mesma sessão do Better Auth).',
      'Criar um tema único (cores, fontes, botões, espaçamentos) copiado do visual atual, usado por todas as telas React.',
      'Criar uma pasta compartilhada (shared) de tipos e regras usada pelo servidor e pelas telas: dinheiro em centavos, esquemas Zod, permissões.',
      'Configurar ESLint, Prettier e checagem de tipos antes de cada publicação.',
      'Documentar no README como rodar, testar e publicar.'
    ] },

    { t: 'h2', x: '4. Regras de código' },
    { t: 'ul', x: [
      'Regras de negócio ficam no servidor e na pasta shared, nunca só na tela.',
      'Dinheiro sempre em centavos (inteiro).',
      'Toda entrada de dados é validada com Zod no servidor.',
      'Toda rota do servidor confere login, cargo e empresa.',
      'Regras críticas também no banco: valores não negativos, vínculos, itens que não podem se repetir.',
      'Dados novos vão para tabelas no servidor, nunca para o armazenamento do aparelho (localStorage).',
      'Arquivos pesados vão para o R2; o banco guarda só o endereço e os dados do arquivo.',
      'Tarefas pesadas (IA, leitura de nota fiscal, emissão fiscal, envios em massa) vão para a fila.'
    ] },

    { t: 'h2', x: '5. Segurança e dados pessoais' },
    { t: 'ul', x: [
      'HTTPS em tudo e banco com criptografia em disco.',
      'Criptografar campo a campo os dados pessoais: CPF, telefone, e-mail, dados bancários e salários. Busca por CPF via hash.',
      'Chaves de criptografia fora do banco e do código (variáveis de ambiente ou cofre de chaves). Nunca commitar segredos.',
      'Senhas só pelo Better Auth. Login em duas etapas para administradores.',
      'Registrar quem alterou cada cadastro e o que mudou.',
      'Na Cicluz: identidade, perfil sensível (só com o número do aluno) e respostas abertas ficam separados; respostas abertas criptografadas campo a campo; contato aberto só na memória no momento do envio, nunca gravado nem exibido; notificações sempre neutras, sem o tema.'
    ] },

    { t: 'h2', x: '6. Arquitetura geral' },
    { t: 'ul', x: [
      'Núcleo compartilhado: login único, agenda e cadastro de pessoas.',
      'Módulo corporativo (padaria / S2) e módulo Cicluz, cada um com seu próprio banco.',
      'Dados da Cicluz nunca se misturam com os da empresa.',
      'Servidor organizado em módulos independentes, para a Cicluz poder virar um serviço separado no futuro.'
    ] },

    { t: 'h2', x: '7. Forma de trabalhar' },
    { t: 'ul', x: [
      'Antes de programar, apresentar o plano: o que muda, quais arquivos, quais dados.',
      'Uma entrega por vez, pequena, com testes.',
      'Trabalhar sempre em ramo próprio no GitHub e abrir pull request; nunca publicar direto na main.',
      'Testar no ambiente de teste com dados fictícios antes de produção.',
      'Nunca mexer no banco de produção, publicar ou usar dados reais sem autorização expressa do Rodrigo.',
      'Nunca apagar dados: o que não puder ser migrado fica guardado.',
      'Ao final de cada tarefa, explicar em português simples o que foi feito e o que falta.'
    ] },

    { t: 'h2', x: '8. Prioridades atuais' },
    { t: 'ol', x: [
      'Backup automático diário do banco, fora do servidor, com teste de restauração.',
      'Domínio próprio com HTTPS.',
      'Aviso de erro e de queda do servidor.',
      'Alerta de dependências desatualizadas.',
      'Compilar o servidor antes de publicar.',
      'Configuração inicial das telas React (seção 3).',
      'Migrar as telas antigas para React, uma por vez, das menores para as maiores (Compras por último).'
    ] }
  ]
};
