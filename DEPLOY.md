# Como publicar (grátis) — Neon + Vercel

Tempo estimado: 15 minutos. Você não precisa instalar nada no computador.

## 1. Banco de dados (Neon)

1. Crie uma conta em https://neon.tech e um projeto (região **São Paulo / sa-east-1** se disponível, senão a mais próxima).
2. No painel do projeto, clique em **Connect** e copie a **connection string com pooling** (tem `-pooler` no endereço). Ela começa com `postgresql://`.
3. Guarde essa string — ela vai **só** na Vercel, nunca em chat ou no GitHub.

## 2. Código no GitHub

O repositório já vem pronto. Se ainda não estiver no seu GitHub, crie um repositório **privado** e envie o código.

## 3. Hospedagem (Vercel)

1. Crie uma conta em https://vercel.com entrando com o GitHub.
2. **Add New → Project** → escolha o repositório → **Import**.
3. Em **Environment Variables**, adicione:

| Nome | Valor |
| --- | --- |
| `DATABASE_URL` | a string da Neon (passo 1) |
| `SETUP_TOKEN` | uma frase secreta qualquer, ex.: `minha-instalacao-2027-xyz` |
| `APP_URL` | (opcional) o endereço final, ex.: `https://orcafacil.vercel.app` |
| `PLATFORM_CONTACT_URL` | (opcional) seu link de WhatsApp para a página inicial, ex.: `https://wa.me/5511999999999` |

4. Clique em **Deploy**. O build cria as tabelas no banco automaticamente.

## 4. Instalação

1. Abra `https://SEU-ENDERECO.vercel.app/instalar`.
2. Digite o `SETUP_TOKEN`, seu nome, e-mail e uma senha forte.
3. Deixe marcado “Criar empresa de demonstração” para testar em `/demo`.
4. Pronto: você cai no painel **/plataforma**. A página `/instalar` deixa de existir depois disso.
5. (Recomendado) Apague a variável `SETUP_TOKEN` na Vercel depois de instalar.

## 5. Cadastrar uma empresa cliente

Em **/plataforma → Nova empresa**: nome, endereço (ex.: `drywall-silva`), nome e e-mail do responsável.
O sistema mostra uma **senha temporária** — envie para o cliente junto com o link de login. No primeiro acesso ele cria a própria senha.

## 6. E-mails (envio do acesso para novos funcionários)

O sistema envia por e-mail o login, a senha temporária e a matrícula quando alguém é cadastrado, e a nova senha quando ela é redefinida. Funciona com qualquer SMTP. O jeito grátis mais simples é uma conta Gmail:

1. Na conta Google que vai enviar, ative a **Verificação em duas etapas**.
2. Acesse https://myaccount.google.com/apppasswords, crie uma senha de app (nome: OrçaFácil) e copie os 16 caracteres.
3. Na Vercel, em Settings → Environment Variables, adicione:

| Nome | Valor |
| --- | --- |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | o e-mail Gmail que vai enviar |
| `SMTP_PASS` | a senha de app de 16 caracteres (marque como Secret) |
| `APP_URL` | `https://orcafacil-saas.vercel.app` (o endereço do site) |

4. Faça um novo deploy. Em **Configurações da empresa** aparece “E-mails do sistema: Ativo”.

O e-mail chega com o nome da empresa como remetente, e as respostas vão para o e-mail de contato da empresa.
Limite do Gmail: ~500 e-mails por dia. Quando crescer, troque por Brevo, Resend ou Amazon SES com domínio próprio (só mudar as variáveis).

Sem SMTP configurado, tudo funciona igual — a senha temporária aparece na tela para ser repassada.

## Limites do plano gratuito (para saber quando mudar)

- **Neon grátis**: 0,5 GB de dados. Cada foto ocupa ~100–300 KB depois de comprimida; dá para dezenas de empresas pequenas. O banco “dorme” quando não é usado e o primeiro acesso depois disso demora ~1 s.
- **Vercel Hobby**: uso pessoal/não comercial pelos termos da Vercel. **Quando começar a cobrar das empresas, migre para o plano Pro** (ou outra hospedagem).
- Upload de imagem: até 4 MB por arquivo.

## Próximos passos quando for para produção

- Domínio próprio (ex.: `orcafacil.com.br`) na Vercel.
- Mover imagens para um storage (Cloudflare R2 / S3) se o banco crescer.
- E-mail transacional (recuperação de senha por e-mail, aviso de proposta assinada).
- Domínio próprio por empresa (o campo já existe no banco).
- Backup automático do banco (Neon tem histórico de 24h no grátis).
