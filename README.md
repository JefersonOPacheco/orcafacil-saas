# OrçaFácil — orçamentos, propostas e obras para empresas de serviço

> Memória completa do projeto (funcionalidades, decisões e próximos passos): veja **[docs/PROJETO.md](docs/PROJETO.md)**.

Plataforma para várias empresas (multiempresa). Cada empresa cliente tem:

- **Site público próprio** em `seudominio.com/nome-da-empresa`, com logo, cores, fontes, textos, fotos, portfólio, serviços, perguntas frequentes, depoimentos, contato e botão de WhatsApp editáveis pelo painel.
- **Orçamentos** com cálculo de materiais pela metragem (kits com consumo por m², perda e embalagem de compra), quantidades editáveis, itens avulsos, custos extras e desconto.
- **Fluxo de aprovação**: colaborador monta → gestor aprova ou devolve com comentário → gestor envia ao cliente.
- **Proposta com assinatura online**: o cliente recebe um link, vê a proposta com a marca da empresa e assina com o dedo (registro de data, hora, IP e código de verificação do conteúdo). Pode também recusar e dizer o motivo.
- **Obras**: proposta aceita vira obra com as etapas padrão do serviço e barra de progresso.
- **Painel** com números consistentes em todas as telas, gráfico dos últimos 6 meses e lista do que precisa de atenção.
- **Clientes**, **equipe** (Administrador, Gestor, Colaborador, com matrícula, departamento e admissão), **catálogo** (serviços, materiais com código/SKU, kits, importação em Excel/CSV).
- **Avisos por e-mail**: pedido novo pelo site, orçamento para aprovar, aprovado/devolvido, cliente assinou ou recusou; proposta enviada ao cliente por e-mail; confirmação do pedido e cópia assinada para o cliente.
- **Esqueci minha senha** por e-mail, **desempenho** por gestor e por colaborador, **exportação** em Excel e CSV, aviso de **quando o cliente abriu a proposta** e lista de **propostas vencendo**.

E você, dono da plataforma, tem o painel **/plataforma** para cadastrar empresas, suspender, redefinir a senha do administrador, ver a atividade e entrar no painel de uma empresa para dar suporte.

## Perfis

| Perfil | O que faz |
| --- | --- |
| Dono da plataforma | Cadastra e gerencia empresas clientes (`/plataforma`). |
| Administrador | Tudo dentro da empresa: preços, site, equipe, todos os orçamentos. |
| Gestor | Orçamentos próprios e da equipe dele; aprova, envia ao cliente, cuida das obras. |
| Colaborador | Por padrão, acompanha as obras em que é responsável; a empresa pode liberar orçamentos, clientes e etapas/fotos. |
| Cliente final | Não precisa de conta: abre o link da proposta e assina. |

## Segurança

- Senhas com bcrypt; senha temporária obriga a criar uma nova no primeiro acesso.
- Sessões guardadas no banco (o cookie só tem um token aleatório; no banco fica o hash). Trocar senha ou desativar alguém derruba as sessões.
- Limite de tentativas de login (5 por e-mail e 30 por IP a cada 15 min), e limite nos formulários públicos.
- **Isolamento entre empresas** aplicado em toda consulta e coberto por testes automáticos.
- Preços sempre recalculados no servidor a partir do catálogo (não dá para adulterar pelo navegador).
- Link da proposta com token aleatório (guardado só como hash); reabrir ou gerar novo link invalida o anterior; a proposta não pode ser assinada se o conteúdo mudou depois do envio.
- Imagens reprocessadas no servidor (PNG/JPG/WebP → WebP), SVG bloqueado.
- Cabeçalhos de segurança (CSP, HSTS, X-Frame-Options, etc.) e registro de auditoria.

## Tecnologia (custo zero para começar)

- Next.js 15 + TypeScript + Tailwind, hospedado na **Vercel** (plano gratuito)
- PostgreSQL na **Neon** (plano gratuito) com Drizzle ORM
- Imagens guardadas no próprio banco (sem serviço extra)

## Rodar no seu computador (opcional)

Precisa de Node 20+ e um Postgres.

```bash
cp .env.example .env      # ajuste DATABASE_URL
npm install
npm run db:migrate
npm run seed:dev          # cria empresas e logins de teste
npm run dev               # http://localhost:3000
```

Logins criados pelo `seed:dev`:

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Plataforma | dono@plataforma.test | Plataforma123 |
| Administrador | admin@prime.test | Admin12345 |
| Gestor | gestor@prime.test | Gestor12345 |
| Colaborador | colab@prime.test | Colab12345 |

## Testes

```bash
npm test            # cálculo, fluxo, permissões e isolamento (usa TEST_DATABASE_URL)
npm run typecheck
```

## Publicar

Veja o passo a passo em [DEPLOY.md](./DEPLOY.md).
