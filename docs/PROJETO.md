# OrçaFácil — memória do projeto

> **Leia isto primeiro em qualquer conversa nova.** Este arquivo guarda o que o sistema faz, como está montado, as decisões combinadas com o dono e o que falta. Atualize-o a cada entrega (seção "Histórico" e "Próximos passos").
>
> Última atualização: **18/12/2026**.

---

## 1. O que é

SaaS multiempresa para **empresas de reforma, drywall e construção**. O dono da plataforma (Jeferson) vende o sistema para várias empresas. Cada empresa cliente tem:

- **site público próprio** (`/nome-da-empresa`) editável pelo painel;
- **orçamentos** com cálculo de material pela metragem, margem, frete e prazo;
- **proposta online** com assinatura digital do cliente final;
- **obras** com etapas, fotos e link de acompanhamento para o cliente;
- **equipe** com perfis e permissões, agenda, desempenho, exportações.

O dono da plataforma tem a área **/plataforma**: empresas, planos e cobrança manual, chamados de suporte, interessados e a página de vendas (vitrine em `/`).

Endereços:
- Produção: https://orcafacil-saas.vercel.app (vitrine em `/`, área master em `/plataforma`, empresa de demonstração em `/demo`).
- Código: GitHub `JefersonOPacheco/orcafacil-saas` (branch `main`; cada push publica na Vercel).

---

## 2. Infraestrutura (custo baixo)

| Peça | Serviço | Observação |
|---|---|---|
| Hospedagem | **Vercel** (plano Hobby) | Projeto `orcafacil-saas`. Antes de cobrar clientes, passar para o **Pro** (Hobby não permite uso comercial). |
| Banco | **Neon** Postgres (gratuito, 0,5 GB) | Migrações rodam sozinhas no build (`scripts/migrate.mjs`). |
| E-mail | **Gmail SMTP** (senha de app) | Remetente: conta Gmail do dono. |
| Mapas/frete | ViaCEP + OpenStreetMap (Nominatim) + OSRM | Gratuitos, com cache na tabela `geo_cache`. |
| Fotos | Dentro do Postgres (WebP comprimido) | ~200 KB por foto; limite de 80 por obra. Se crescer, mover para Vercel Blob/R2. |

**Variáveis de ambiente na Vercel** (só os nomes; os valores ficam na Vercel, nunca no código):
`DATABASE_URL`, `SETUP_TOKEN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `APP_URL`. Opcional: `GEO_CONTACT` (contato enviado ao OpenStreetMap; se vazio usa `SMTP_USER`).

---

## 3. Tecnologia e organização do código

- **Next.js 15** (App Router, server actions), **React 19**, **TypeScript**, **Tailwind** (cores da marca por variáveis CSS).
- **Drizzle ORM** + `pg`. Esquema em `src/db/schema.ts`; migrações em `drizzle/` (geradas com `npm run db:generate`; dados ajustados à mão no fim do SQL quando preciso).
- Autenticação própria: bcrypt, sessões no banco (cookie só com token), limite de tentativas, troca de senha obrigatória no 1º acesso, "esqueci a senha" por e-mail.
- Dinheiro sempre em **centavos**. Motor de cálculo puro em `src/lib/calc.ts` (usado no navegador e no servidor).

Pastas principais:

| Pasta | Conteúdo |
|---|---|
| `src/server/` | Regras de negócio (só servidor). Ex.: `budgets.ts`, `clients-projects.ts`, `tracking.ts` (acompanhamento e fotos), `agenda.ts`, `geo.ts` (distância), `permissions.ts` (colaborador), `plan.ts` (planos), `support.ts` (chamados), `notify.ts`/`email.ts` (e-mails), `exports.ts`. |
| `src/actions/` | Server actions chamadas pelas telas. |
| `src/lib/` | Código comum: `calc.ts`, `br.ts` (CPF/CNPJ/telefone/CEP), `plans.ts`, `site-schema.ts` (configurações da empresa e conteúdo do site), `vitrine-schema.ts`, `schedule.ts`. |
| `src/app/app/` | Painel da empresa. |
| `src/app/plataforma/` | Área master. |
| `src/app/[slug]/` | Site público da empresa. |
| `src/app/p/[token]/` | Proposta para o cliente assinar. |
| `src/app/acompanhar/[token]/` | Acompanhamento da obra pelo cliente. |
| `tests/` | Testes (Vitest): `integration.test.ts` (banco real), `calc.test.ts`, `br.test.ts`. |

Regras gerais do código:
- Toda consulta filtra por `companyId` (isolamento entre empresas).
- Visibilidade de orçamentos: `budgetScope` em `src/server/budgets.ts` (dono vê tudo; gestor vê os dele, da equipe e pedidos sem dono; colaborador vê os dele — se a empresa liberar).
- Textos da interface em português simples, sem jargão.

---

## 4. Perfis, permissões e planos

**Perfis da empresa:**
- **Administrador**: tudo.
- **Gestor**: orçamentos dele e da equipe, aprovações, clientes, obras, agenda, desempenho.
- **Colaborador**: por padrão **só as obras em que é responsável** (painel "Hoje", "Minha agenda"). A empresa pode liberar em *Configurações → Equipe e permissões*:
  - montar orçamentos e ver valores (gestor aprova antes de ir ao cliente);
  - ver e cadastrar clientes;
  - concluir etapas e enviar fotos das obras em que é responsável.
- Colaborador nunca vê: link de acompanhamento do cliente, valor da proposta na obra (sem permissão), agenda da equipe, desempenho, configurações.

**Planos** (`src/lib/plans.ts`, escolhidos pelo dono em /plataforma → empresa → "Plano e cobrança"):

| | Essencial | Profissional | Empresa |
|---|---|---|---|
| Site, orçamentos ilimitados, proposta com assinatura | ✓ | ✓ | ✓ |
| Perfil de gestor (aprovação) | ✕ | ✓ | ✓ |
| Obras, fotos, acompanhamento, agenda | ✕ | ✓ | ✓ |
| Desempenho | ✕ | ✓ | ✓ |
| Usuários | 3 + extras | 10 + extras | sem limite |

- Plano **Empresa** existe no sistema mas está **fora da vitrine** (decisão: começar pequeno).
- **Usuários extras** vendidos à parte em pacotes de 5 (campo "Usuários extras").
- Cobrança **manual** por enquanto: campo "Pago até" + observações; botão **Suspender/Reativar** (suspensa: ninguém entra e o site sai do ar).
- **Implantação assistida** (cadastrar materiais, preços, kits e equipe + treinamento) é vendida à parte, pagamento único.
- Empresas antigas ficaram no Profissional.

---

## 5. Funcionalidades por área

### Orçamento
- Cliente novo ou cadastrado; endereço com busca de CEP.
- **Um ou vários serviços** no mesmo orçamento (ex.: parede + forro + sanca), cada um com a sua quantidade; preço sempre do catálogo (fonte única de preço: site = orçamento). Na proposta aparece uma linha por serviço.
- **Materiais**: kits calculam quantidades pela metragem de cada serviço (consumo, perda, embalagem); o mesmo material de serviços diferentes soma na mesma linha; "Recalcular materiais" refaz tudo quando uma metragem muda; catálogo por SKU; itens avulsos.
- **Quem compra o material**: a empresa (entra no total, com **margem %** e **frete**) ou o cliente (lista separada, **só material e quantidade, sem preços**, com copiar e enviar pelo WhatsApp).
- **Margem sobre materiais**: padrão da empresa, ajustável por proposta. Custo/margem/lucro ficam escondidos em "▸ Detalhes internos" (dá para montar com o cliente olhando).
- **Frete**: valor por km × km (ida e volta opcional), com **frete mínimo**. Distância de carro calculada entre a saída do material e a obra (CEP + número), com link "Conferir no Google Maps"; km e valor editáveis.
- **Prazo e local** (obrigatório antes de enviar ou mandar para aprovação): início, término, dias da semana, horário, tipo de local (casa, casa em condomínio, apartamento, comércio, escritório, galpão, obra nova, outro) e regras de acesso. Aviso de sobreposição com a agenda.
- Desconto com limite para colaborador; validade; observações.
- Fluxo: rascunho → aprovação do gestor → envio (link) → cliente abre (registramos) → assina ou recusa → vira obra.
- **Excluir** (só administrador): apaga o orçamento **e a obra dele** (etapas e fotos); fica no histórico **Orçamentos → Excluídos**.

### Proposta do cliente (`/p/[token]`)
Marca da empresa, itens, frete, total, prazo e execução, condições, assinatura com o dedo (data, hora, IP, código de verificação), cópia assinada por e-mail com link de acompanhamento da obra.

### Obras
- Criadas quando o cliente assina, com as etapas padrão dos serviços (com vários serviços, etapas de mesmo nome aparecem uma vez só; medição já concluída) e o prazo/dias/horário da proposta.
- Etapas, responsável, datas, anotações; **pausar** (motivo interno) e **retomar**; cancelar (justificativa obrigatória); **excluir** (só administrador, vai para o histórico).
- **Fotos** por etapa (reduzidas no celular antes do envio).
- **Link de acompanhamento** para o cliente: etapas, fotos em tela cheia, dias/horário, WhatsApp da empresa. Expira X dias após concluir (padrão 30, configurável). As fotos continuam guardadas.

### Agenda
- Gestor/dono: calendário do mês com obras e propostas enviadas (tracejado), limite de obras por dia (amarelo no limite, vermelho acima), obras pausadas não contam.
- Colaborador: **Minha agenda** só com as obras dele; painel **Hoje** com endereço, horário, regras do local e próxima etapa.

### Painel
Cards: em elaboração, aguardando cliente, aceitos, **recusados (com %)**, taxa de fechamento; gráfico de 6 meses; o que precisa de atenção; primeiros passos.

### Configurações da empresa (abas)
Dados da empresa · Propostas · Materiais e frete (margem, valor por km, mínimo, ida e volta, **saída do material** = "mesmo endereço da empresa" ou outro) · Obras e agenda · Equipe e permissões (perfis, permissões do colaborador, departamentos).

### Site da empresa (`/[slug]`)
Topo com título, botões de orçamento e WhatsApp, **simulador de preço** (serviço + m² → estimativa → formulário já preenchido), números da empresa (só reais; desligado por padrão), serviços com preço, diferenciais, como funciona, "Você acompanha tudo pelo celular", trabalhos com filtro, sobre, depoimentos, dúvidas, formulário de orçamento, barra fixa no celular. Tudo editável em **Meu site e marca**.

### Suporte
Aba **Suporte** em todas as empresas: chamado com tipo (erro, dúvida, sugestão, plano e cobrança), descrição e **print**; o sistema guarda a tela de origem e o aparelho. O dono responde em **/plataforma → Chamados**; avisos por e-mail para os dois lados. Colaborador vê só os chamados dele.

### Outros
CPF/CNPJ/telefone/CEP com máscara e validação; exportação Excel/CSV; importação de materiais por SKU; app instalável (PWA); dados atualizados ao voltar para o app (evita ver coisa já excluída).

---

## 6. Decisões combinadas com o dono

- Empresa de teste é **criada pelo dono** (sem cadastro sozinho).
- Começar pequeno: **plano Empresa fora da vitrine**; mais usuários vendidos em pacotes; importação vendida como **implantação assistida**.
- Colaborador restrito por padrão; cada empresa libera o que quiser.
- Etapas e fotos por padrão são do gestor.
- Cliente que compra o material não recebe preços.
- Tirante (arame nº 10) contado **por unidade** (1,2 por m² de forro), não por kg.
- Frete sugerido para SP: ~R$ 3,00/km ida e volta, mínimo ~R$ 100 (estimativa; ajustar com os depósitos).
- Margem sugerida de materiais: 15–20% (até 25–30% em obra pequena).
- Excluir orçamento apaga a obra junto, com histórico só para o administrador.
- Materiais: preços vêm da loja da empresa (Obramax no caso do dono). Sem integração automática por enquanto: planilha + aviso de preço antigo (30 dias) + botão "Pedir cotação". Integração só com parceria formal com a loja.
- Catálogo padrão de drywall: preço do serviço = só mão de obra; material pelos kits com margem. Valores de referência de SP em `docs/PESQUISA-DRYWALL.md`.
- **Nomes de pessoas padronizados** (clientes, equipe, responsável, quem assina, interessados): primeira letra maiúscula, "da/de/do/dos/e" minúsculos (`formatPersonName` em src/lib/br.ts). Nomes de empresa, serviço e material ficam como digitados.
- **Kits com o nome do serviço**: "Parede de drywall — simples 48 mm", "Sanca de drywall"… Na montagem do orçamento aparece só a variação ("Simples 48 mm") embaixo de "Para Parede de drywall". Lista de kits na ordem dos serviços, com custo por m², metro ou unidade.
- **Correções de dados únicas**: `scripts/data-fixes.mjs` roda depois das migrações no build e anota em `data_fixes` (nunca roda duas vezes).
- **Topo do painel** (ideia do SuperPortal VR, visual limpo): topo branco com linha fina na cor do OrçaFácil, logo, busca (/app/busca: orçamentos, clientes e obras que a pessoa pode ver), quadro da empresa (nome + CNPJ + "Trocar" se tiver mais de uma), ajuda (suporte) e menu da pessoa (Minha conta, Ver site, Plataforma, Sair). Menu lateral recolhível (só ícones; lembra a escolha no navegador). Logo da empresa fica no alto do menu lateral.
- **Login único com a marca da plataforma**: todos entram em /login (logo, cor e nome do OrçaFácil, definidos em /plataforma/vitrine › Sua marca) e caem na própria empresa; quem está em mais de uma empresa escolhe em /escolher-empresa ("Trocar de empresa" no menu). App instalado no celular = OrçaFácil. Marca de cada empresa: painel dela, propostas, acompanhamento da obra e site. Rodapé do painel: "Feito com OrçaFácil". Os sites das empresas continuam com endereços próprios (/slug).
- **Site é opcional** (vendido à parte, em qualquer plano). Empresa nova nasce "Só o sistema" (escolha no cadastro em /plataforma; liga/desliga depois em /plataforma/[id] › Plano e cobrança). Sem site: /slug dá 404, sem pedido pelo site, menu "Minha marca" (logo, cores e contato das propostas), sem "Ver site". Empresas antigas ficaram com site.
- Orçamento pode ter **vários serviços**; o pedido pelo site continua com um serviço (a equipe adiciona os outros ao montar a proposta).
- **Preços sugeridos (20/12, o dono pode mudar em /plataforma/vitrine)**: Essencial R$ 97/mês, Profissional R$ 197/mês, +5 usuários R$ 49/mês, site próprio R$ 49/mês, implantação assistida R$ 397 (único); anual à vista = 2 meses grátis. Conta: custo fixo ~R$ 400–600/mês (Vercel Pro, Neon, e-mail, domínio), imposto ~6% e taxa de cobrança ~3–5%; ~6 clientes pagam os custos.
- **Não fazer**: avisar o responsável na hora em que o cliente abre a proposta (o dono não quis).

---

## 7. Como trabalhar no projeto

```bash
npm install
npm run typecheck && npx eslint src --quiet   # tipos e lint
npm test                                       # precisa de um Postgres local (DATABASE_URL de teste)
npm run db:generate                            # depois de mudar src/db/schema.ts
git push                                       # publica na Vercel (migrações rodam no build)
```

- Ambiente local usado até aqui: Postgres 16 local, `npm run seed:dev` cria empresas de exemplo (`drywall-prime`, contas `@prime.test`, dono da plataforma `dono@plataforma.test` — só para desenvolvimento).
- Testes de tela (Playwright) ficaram fora do repositório; os testes de integração cobrem as regras principais (55 testes em 18/12/2026).
- Nunca commitar `.env` nem senhas. Senhas reais só nas variáveis da Vercel.

---

## 8. Próximos passos (ver também `MELHORIAS.md`)

1. Aviso automático quando o "Pago até" vencer e bloqueio depois de alguns dias.
2. Cobrança automática (Asaas ou Mercado Pago: Pix e boleto).
3. Domínio próprio por empresa (domínio ~R$ 40/ano pago pela empresa).
4. Nova versão de proposta já enviada (ligar versões).
5. Agenda de visitas técnicas e medições.
6. Financeiro simples (sinal e parcelas por obra).
7. Depoimentos reais na página de vendas.
8. Parcerias com lojas de material (Obramax primeiro) para preços atualizados e pedido direto — ver `MELHORIAS.md` item 9.
9. Expandir para outras áreas (pintura, elétrica, pisos) com catálogo padrão por área.

Pendências de configuração do dono: WhatsApp e preços na Página de vendas (remover o plano "Empresa" se ainda aparecer); completar a empresa `/demo`; repositório GitHub **privado**; Vercel Pro antes de cobrar; preencher endereço, frete e margem da empresa.

---

## 9. Histórico de entregas

**17/12/2026** — Sistema reconstruído do zero como SaaS multiempresa; deploy (GitHub + Neon + Vercel); e-mails por Gmail; departamentos e matrícula; SKU de materiais; exportações; desempenho; PWA; página de vendas com interessados.

**18/12/2026**
- CPF/CNPJ/telefone formatados; material por conta do cliente; link de acompanhamento com fotos.
- Margem e frete por km; prazo/dias/horário/local obrigatórios; agenda; tirante por unidade.
- Obra pausada; exclusão de orçamento; recusados com %; saída do material separada; detalhes internos escondidos; frete mínimo e link do Google Maps.
- Permissões do colaborador; perfil na escolha do responsável.
- Configurações em abas; site da empresa redesenhado.
- Agenda e painel "Hoje" do colaborador; planos com limites e recursos, usuários extras, cobrança manual e suspensão; chamados de suporte.
- Atualização ao voltar para o app; excluir orçamento apaga a obra; histórico de exclusões; botão excluir obra.
- Apresentações (completa e resumida) e resumo escrito do sistema para compartilhar.
- 20/12: revisão geral — telas em português (arquivo, erro, 404), abas no celular, Equipe no celular, "Em elaboração", ocultar Primeiros passos, fotos novas da página de vendas (geradas com `scripts/seed-showcase.ts` + capturas).
- Nomes de pessoas formatados (inclusive os já gravados) e kits renomeados com o nome do serviço (correção de dados única, migração 0014).
- Novo topo do painel (marca do OrçaFácil, busca, empresa com "Trocar", menu da pessoa) e menu lateral recolhível; página de busca.
- Login único com a marca do OrçaFácil (logo enviado na Página de vendas), escolha de empresa para quem está em mais de uma, app instalado com a marca da plataforma (migração 0013).
- Site opcional: cadastro pergunta "Só o sistema" ou "Sistema + site" (padrão: só o sistema); página de vendas fala do site como opcional (migração 0012).
- Preço atualizado em / aviso de preço antigo; botão "Pedir cotação" (WhatsApp da loja); catálogo padrão de drywall revisado (sanca, cortineiro, nicho) e botão "Completar com o catálogo padrão" (migração 0011). Empresa Demonstração: catálogo completado e serviços renomeados (preços antigos mantidos).
- **Vários serviços no mesmo orçamento** (parede + forro + sanca…), com kits por serviço, proposta com uma linha por serviço e obra com as etapas de todos (tabela `budget_services`, migração 0010).
- Preços dos planos definidos na página de vendas (padrões em `vitrine-schema.ts`); celulares da página de vendas com moldura na proporção certa (tela inteira, sem faixa preta) e foto nova da assinatura.
- Navegação (23/12): barra de atalhos no rodapé do celular (Início, Orçamentos, botão + Novo orçamento, Obras, Buscar; some no editor), campo de busca dentro da tela de busca, tecla "/" ou Ctrl+K vai para a busca, barrinha de carregamento no topo ao trocar de página (`nav-progress.tsx`; **não usar `loading.tsx`**: ele impedia a tela de atualizar depois de ações, ex.: 3ª foto da obra só aparecia ao recarregar), linhas das listas clicáveis (orçamentos, clientes, empresas da plataforma), aviso antes de sair do orçamento sem salvar (`unsaved-guard.tsx`), barra fixa "Valor total + Aprovar proposta" na proposta do cliente.
- Orçamento mais rápido (23/12): kit padrão entra sozinho ao escolher serviço + quantidade e acompanha a metragem até a pessoa mexer nos materiais ou escolher outro kit (padrão = nome com "padrão", senão "simples/liso/básico", senão o mais enxuto); calculadora "📐 Calcular pelas medidas" (paredes largura × altura com desconto de portas 0,80×2,10 e janelas 1,20×1,00; trechos em metro linear) em `measure-helper.tsx`; atalhos de data (início: amanhã, próxima segunda, 7 e 15 dias; duração em dias de trabalho); dias/horário/local e "Ajustes e observações" recolhidos; botão "Salvar e enviar ao cliente" (gestor/dono) que salva, abre o orçamento com `?enviar=1` e já gera o link com o botão do WhatsApp.
- Central de ajuda (23/12): `/app/ajuda` com busca, "Mais procurados", manuais por assunto e página de cada manual (passos numerados, dicas, botão "Abrir esta tela", "Veja também", "Falar com o suporte"). Conteúdo em `src/lib/help.ts` (para criar manual novo é só acrescentar na lista; filtra por perfil e por recurso do plano). Ícone "?" do topo e menu "Central de ajuda" levam para lá; "Suporte" continua no menu. Link "Como fazer um orçamento" no Novo orçamento.
- Editor de orçamento: lista de materiais recolhida por padrão (barra com nº de itens, valor e "Ver e editar"); conserto da tela mais larga que o celular (coluna com `min-w-0`).
- Celular (23/12, tarde): itens da proposta em lista (nome em cima; "qtd × preço" e total embaixo) em vez de tabela (`ItemRow` em `proposal-view.tsx`); lista de Clientes em cartões no celular; editor sem os atalhos de data e sem o texto do valor por km; "📅 Ver agenda" abre calendário flutuante no próprio orçamento (`agenda-popup.tsx` + `monthAgendaAction`: dias com obra, equipe no limite, propostas enviadas, período deste orçamento e "Começar a obra neste dia"; colaborador vê só "Obra", sem nomes); endereço da obra recolhido quando o cliente já é cadastrado ("Alterar ▾").
- Outras áreas (23/12): catálogos prontos de Pintura, Pisos e revestimentos, Gesso, Elétrica e Hidráulica (`src/server/templates-areas.ts`; drywall continua em `templates.ts`). `syncTemplate(tx, empresa, catálogo)` adiciona só o que falta; `TEMPLATES` lista todos. Em Serviços e materiais há o quadro "Catálogos prontos" (botão por área) e na criação da empresa em /plataforma as áreas são caixas de marcar (`areas[]`; sem nenhuma = empresa vazia; quem chama `createCompany` sem `areas` recebe drywall). Preços e consumos são referência de SP (dez/2026).
- Indique e ganhe (23/12): link `/?indicacao=<slug da empresa>` mostra faixa "Você chegou pela indicação de…" e o formulário grava `platform_leads.referred_by_company_id` (migração 0015). /plataforma/interessados mostra "🎁 Indicado por…" e o botão "Dar 1 mês grátis para quem indicou" (soma 30 dias ao "pago até", uma vez por indicado, `referral_rewarded_at`). A empresa vê link, botão do WhatsApp e a lista em Menu › Indique e ganhe (`/app/indicacao`, só administrador).
- Depoimentos (23/12): `testimonials` na vitrine, editáveis em /plataforma/vitrine; a seção "Quem usa, recomenda" só aparece com pelo menos um depoimento preenchido.
- Vídeo de demonstração (23/12): `public/vitrine/demo.mp4` (53 s, 1280×720, feito com as capturas da página de vendas; movimento suave calculado quadro a quadro em `render.py` e trilha original composta em `audio/musica.py`, em /home/claude/video; sem narração: o site da voz brasileira, huggingface.co, está bloqueado neste ambiente) com capa `demo-capa.jpg`; seção "Veja funcionando em 1 minuto" e atalho "▶ Ver o vídeo" no topo; só carrega ao dar play.
