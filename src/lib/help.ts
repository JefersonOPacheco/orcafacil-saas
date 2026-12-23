/**
 * Central de ajuda: manuais passo a passo de cada parte do sistema.
 * Para criar um manual novo, é só acrescentar um item na lista HELP (aparece sozinho em /app/ajuda).
 */
export type HelpRole = "OWNER" | "MANAGER" | "COLLABORATOR";
export type HelpArticle = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  /** Quem vê o manual (vazio = todos). */
  roles?: HelpRole[];
  /** Só aparece se o plano/empresa tiver o recurso. */
  feature?: "projects" | "performance" | "site";
  steps: { t: string; d: string }[];
  tips?: string[];
  /** Botão "Abrir esta tela". */
  open?: { label: string; href: string };
  related?: string[];
};

export const HELP_CATEGORIES = ["Começando", "Orçamentos", "Clientes", "Obras", "Catálogo", "Site e marca", "Conta e suporte"] as const;

const ADMIN: HelpRole[] = ["OWNER"];
const MANAGERS: HelpRole[] = ["OWNER", "MANAGER"];

export const HELP: HelpArticle[] = [
  // ------------------------------------------------------------------ Começando
  {
    slug: "primeiros-passos",
    category: "Começando",
    title: "Primeiros passos: deixar a empresa pronta",
    summary: "O que configurar no primeiro dia para mandar propostas bonitas e com os seus preços.",
    roles: ADMIN,
    steps: [
      { t: "Coloque o logo e as cores", d: "Menu › Minha marca (ou Meu site e marca). Envie o logo e escolha a cor principal: eles aparecem nas propostas, no acompanhamento da obra e no painel." },
      { t: "Preencha os dados das propostas", d: "Menu › Configurações da empresa › Dados da empresa: razão social, CNPJ, endereço, telefone e e-mail. É o que o cliente vê no topo da proposta." },
      { t: "Confira serviços e preços", d: "Menu › Serviços e materiais. O sistema já vem com os serviços de drywall; ajuste o preço do m² ou do metro de cada um para o seu." },
      { t: "Atualize o preço dos materiais", d: "Na aba Materiais, corrija os preços (um a um ou pela planilha). Isso deixa o cálculo do orçamento certo." },
      { t: "Convide a equipe", d: "Menu › Equipe › Convidar. Cada pessoa recebe o acesso por e-mail." },
      { t: "Faça um orçamento de teste", d: "Orçamentos › + Novo orçamento. Use você mesmo como cliente e abra o link para ver como o cliente recebe." },
    ],
    tips: ["No painel inicial há a lista “Primeiros passos” com o que ainda falta. Quando terminar, pode ocultá-la."],
    open: { label: "Abrir o painel", href: "/app" },
    related: ["equipe", "servicos", "materiais"],
  },
  {
    slug: "navegar",
    category: "Começando",
    title: "Como se localizar no sistema",
    summary: "Menu, busca, atalhos do celular e onde fica cada coisa.",
    steps: [
      { t: "Menu lateral", d: "No computador, o menu fica à esquerda (dá para recolher na setinha). No celular, toque nos três tracinhos no canto de cima." },
      { t: "Barra de atalhos do celular", d: "No rodapé do celular ficam Início, Orçamentos, Obras e Buscar. O botão redondo “+” no meio abre um orçamento novo na hora." },
      { t: "Busca", d: "Procure cliente, telefone, e-mail, número do orçamento ou nome da obra. No computador, aperte a tecla / para ir direto para a busca." },
      { t: "Sua conta", d: "Toque no círculo com as suas iniciais (no topo) para ver a sua conta, trocar de empresa ou sair." },
      { t: "Ajuda", d: "O ícone de interrogação no topo abre esta Central de Ajuda. Se não achar a resposta, fale com o suporte por lá." },
    ],
    tips: ["Nas listas, clique em qualquer parte da linha para abrir o orçamento ou o cliente."],
  },
  {
    slug: "equipe",
    category: "Começando",
    title: "Convidar a equipe e definir o que cada um pode fazer",
    summary: "Perfis de Administrador, Gestor e Colaborador, e as permissões de cada um.",
    roles: ADMIN,
    steps: [
      { t: "Abra a Equipe", d: "Menu › Equipe." },
      { t: "Convide", d: "Preencha nome, e-mail e o perfil. A pessoa recebe por e-mail o link para criar a senha." },
      { t: "Escolha o perfil certo", d: "Administrador: vê e configura tudo. Gestor: aprova orçamentos, envia ao cliente e acompanha a equipe. Colaborador: monta orçamentos e manda para o gestor aprovar." },
      { t: "Ajuste as permissões do colaborador", d: "Menu › Configurações da empresa › Equipe e permissões: escolha se o colaborador pode montar orçamentos e ver valores, cadastrar clientes e atualizar as obras." },
      { t: "Defina o desconto máximo", d: "Na mesma tela, limite o desconto que o colaborador pode dar sem aprovação." },
    ],
    tips: ["Quem sai da empresa pode ser desativado na Equipe: o histórico dele continua guardado.", "O limite de pessoas depende do plano (veja em Meu plano)."],
    open: { label: "Abrir a Equipe", href: "/app/equipe" },
    related: ["aprovacao"],
  },

  // ------------------------------------------------------------------ Orçamentos
  {
    slug: "novo-orcamento",
    category: "Orçamentos",
    title: "Fazer um orçamento passo a passo",
    summary: "Do cliente ao valor final em poucos minutos, inclusive pelo celular.",
    steps: [
      { t: "Abra um orçamento novo", d: "Orçamentos › + Novo orçamento (no celular, o botão “+” do rodapé)." },
      { t: "Escolha o cliente", d: "Busque um cliente já cadastrado ou toque em “Novo cliente” e preencha nome e WhatsApp. O resto pode ficar para depois." },
      { t: "Endereço da obra", d: "Cliente já cadastrado: o endereço vem do cadastro (toque em “Alterar” se a obra for em outro lugar). Cliente novo: digite o CEP e toque em Buscar para preencher a rua sozinho." },
      { t: "Serviço e quantidade", d: "Escolha o serviço (ex.: Parede de drywall) e digite a metragem. Não sabe a área? Use “📐 Calcular pelas medidas”." },
      { t: "Materiais", d: "O kit padrão do serviço entra sozinho e acompanha a metragem. Toque em “Ver e editar” na lista de materiais para conferir, trocar de kit ou acrescentar algo." },
      { t: "Mais de um serviço", d: "Toque em “+ Adicionar outro serviço” (ex.: parede + forro + sanca). Cada um tem o seu kit." },
      { t: "Prazo", d: "Escolha o início e o término. Toque em “📅 Ver agenda das obras” para ver, sem sair da tela, os dias que já têm obra e escolher o início com um toque." },
      { t: "Salve", d: "Gestor e administrador: “Salvar e enviar ao cliente” já gera o link e mostra o botão do WhatsApp. Colaborador: salve e mande para o gestor aprovar." },
    ],
    tips: [
      "Se você sair da tela sem salvar, o sistema avisa antes.",
      "Desconto, valor adicional, validade e observações ficam em “6. Ajustes e observações” (toque para abrir).",
    ],
    open: { label: "Fazer um orçamento agora", href: "/app/orcamentos/novo" },
    related: ["medidas", "enviar-proposta", "pedidos"],
  },
  {
    slug: "medidas",
    category: "Orçamentos",
    title: "Calcular a metragem pelas medidas",
    summary: "Digite largura × altura de cada parede, desconte portas e janelas e pronto.",
    steps: [
      { t: "Escolha o serviço", d: "Depois de escolher o serviço no orçamento, aparece “📐 Calcular pelas medidas” embaixo da quantidade." },
      { t: "Digite as medidas", d: "Para serviços em m²: largura × altura de cada parede (ou largura × comprimento do teto). Para serviços em metro (sanca, cortineiro): o comprimento de cada trecho." },
      { t: "Mais paredes", d: "Toque em “+ Outra parede”. A altura da anterior já vem preenchida." },
      { t: "Desconte os vãos", d: "Use + e − em Portas (0,80 × 2,10 m) e Janelas (1,20 × 1,00 m)." },
      { t: "Use o resultado", d: "Toque em “Usar …”: a quantidade é preenchida e os materiais se ajustam sozinhos." },
    ],
    tips: ["Medidas em metros, com vírgula: 4,20 e não 420."],
    open: { label: "Abrir um orçamento", href: "/app/orcamentos/novo" },
    related: ["novo-orcamento"],
  },
  {
    slug: "enviar-proposta",
    category: "Orçamentos",
    title: "Enviar a proposta e saber se o cliente abriu",
    summary: "Link de assinatura, WhatsApp, e-mail e o aviso de “cliente abriu”.",
    roles: MANAGERS,
    steps: [
      { t: "Gere o link", d: "No orçamento, toque em “Enviar ao cliente” (ou use “Salvar e enviar” direto no editor)." },
      { t: "Mande pelo WhatsApp ou e-mail", d: "Toque em “Enviar pelo WhatsApp” (a mensagem já vai pronta) ou “Enviar por e-mail”. Também dá para copiar o link." },
      { t: "Confira como o cliente vê", d: "“Ver como o cliente” abre a proposta exatamente como ele recebe." },
      { t: "Acompanhe", d: "No orçamento aparece se o cliente abriu o link, quantas vezes e quando." },
      { t: "O cliente assina pelo celular", d: "Ele confere o valor, digita o nome e assina com o dedo. Você recebe um aviso e o orçamento vira obra." },
      { t: "Perdeu o link?", d: "Toque em “Gerar novo link”. O link anterior deixa de funcionar, por segurança." },
    ],
    tips: ["Propostas perto de vencer aparecem no painel, com botão para cobrar o cliente.", "Antes de enviar, combine o início e o término previstos: eles aparecem na proposta."],
    related: ["aprovacao", "obras"],
  },
  {
    slug: "aprovacao",
    category: "Orçamentos",
    title: "Aprovação do gestor",
    summary: "Como o colaborador manda para aprovação e como o gestor aprova ou pede ajustes.",
    steps: [
      { t: "Colaborador: monte e salve", d: "Faça o orçamento normalmente e toque em “Salvar orçamento”." },
      { t: "Colaborador: envie para aprovação", d: "No orçamento salvo, toque em “Enviar para aprovação do gestor”. O gestor recebe um aviso." },
      { t: "Gestor: revise", d: "Os orçamentos esperando aparecem no painel e com um número no menu Orçamentos." },
      { t: "Gestor: aprove ou peça ajuste", d: "“Aprovar” libera para enviar ao cliente. “Devolver para ajustes” manda de volta com um comentário dizendo o que mudar." },
      { t: "Colaborador: ajuste", d: "Quem montou recebe o aviso, corrige e manda de novo." },
    ],
    tips: ["Desconto acima do limite do colaborador só sai com aprovação."],
    related: ["novo-orcamento", "equipe"],
  },
  {
    slug: "pedidos",
    category: "Orçamentos",
    title: "Cadastrar um pedido de orçamento (WhatsApp, telefone ou site)",
    summary: "Registre o pedido do cliente e transforme em proposta.",
    steps: [
      { t: "Pedido por WhatsApp ou telefone", d: "Abra Orçamentos › + Novo orçamento, cadastre o cliente e o serviço. Sem a medida ainda? Salve com uma quantidade aproximada (fica “Em elaboração”) e ajuste depois da visita." },
      { t: "Pedido pelo site", d: "Se a empresa tem site, os pedidos chegam sozinhos em Orçamentos, com o aviso de “pedido novo” e a mensagem do cliente." },
      { t: "Monte a proposta", d: "Abra o pedido, toque em Editar, confira a metragem e os materiais e salve." },
      { t: "Envie", d: "Gere o link e mande para o cliente assinar." },
    ],
    tips: ["Use o campo de observações (em Ajustes e observações) para anotar o que o cliente pediu."],
    open: { label: "Abrir Orçamentos", href: "/app/orcamentos" },
    related: ["novo-orcamento", "clientes"],
  },
  {
    slug: "desconto-frete",
    category: "Orçamentos",
    title: "Desconto, frete, valor adicional e lucro dos materiais",
    summary: "Ajustes do valor final e quanto você ganha em cada orçamento.",
    steps: [
      { t: "Desconto e adicional", d: "No orçamento, abra “6. Ajustes e observações”: informe o desconto em % ou um valor adicional (ex.: caçamba)." },
      { t: "Frete dos materiais", d: "Em Materiais, toque em “Calcular distância”: o frete é calculado pelos km até a obra. Dá para ajustar à mão." },
      { t: "Quem compra o material", d: "Escolha “O cliente compra” para cobrar só a mão de obra: a proposta mostra a lista para ele comprar." },
      { t: "Ver o lucro", d: "Em Materiais › “Detalhes internos” aparece custo, margem e lucro (só a equipe vê)." },
    ],
    tips: ["A margem padrão e o valor por km ficam em Configurações da empresa › Materiais e frete."],
    roles: MANAGERS,
    related: ["materiais"],
  },
  {
    slug: "cotacao",
    category: "Orçamentos",
    title: "Pedir cotação dos materiais para a loja",
    summary: "Mande a lista do orçamento para a loja pelo WhatsApp com um toque.",
    roles: MANAGERS,
    steps: [
      { t: "Cadastre a loja", d: "Configurações da empresa › Materiais e frete: nome e WhatsApp do fornecedor." },
      { t: "Abra o orçamento", d: "No orçamento aparece o quadro “Cotação dos materiais”." },
      { t: "Envie", d: "Toque em “Pedir cotação”: a lista com as quantidades vai pronta no WhatsApp da loja." },
      { t: "Atualize os preços", d: "Com os preços da loja, corrija em Serviços e materiais › Materiais." },
    ],
    tips: ["Materiais com preço de mais de 30 dias aparecem com aviso para conferir."],
    related: ["materiais"],
  },
  {
    slug: "exportar",
    category: "Orçamentos",
    title: "Exportar para Excel",
    summary: "Baixe orçamentos, clientes, obras e materiais em planilha.",
    roles: MANAGERS,
    steps: [
      { t: "Abra a lista", d: "Orçamentos, Clientes, Obras ou Materiais." },
      { t: "Exporte", d: "Toque em Excel ou CSV no topo da lista. Os filtros aplicados valem para a planilha." },
    ],
  },

  // ------------------------------------------------------------------ Clientes
  {
    slug: "clientes",
    category: "Clientes",
    title: "Cadastrar e encontrar clientes",
    summary: "Cadastro, histórico de orçamentos e obras de cada cliente.",
    steps: [
      { t: "Novo cliente", d: "Clientes › + Novo cliente, ou direto no orçamento (“Novo cliente”)." },
      { t: "Dados", d: "Nome e WhatsApp bastam. CPF/CNPJ e e-mail ajudam na proposta e no envio por e-mail." },
      { t: "Encontrar", d: "Use a busca da lista ou a busca do topo (nome, telefone ou e-mail)." },
      { t: "Histórico", d: "Abra o cliente para ver todos os orçamentos e obras dele." },
    ],
    open: { label: "Abrir Clientes", href: "/app/clientes" },
  },

  // ------------------------------------------------------------------ Obras
  {
    slug: "obras",
    category: "Obras",
    title: "Acompanhar a obra: etapas, fotos e link do cliente",
    summary: "Proposta assinada vira obra. A equipe marca o andamento e o cliente acompanha.",
    feature: "projects",
    steps: [
      { t: "A obra nasce sozinha", d: "Quando o cliente assina, a obra é criada com as etapas do serviço." },
      { t: "Marque as etapas", d: "Abra a obra e toque em “Marcar como concluída” em cada etapa feita. O andamento (%) atualiza." },
      { t: "Envie fotos", d: "Em Fotos da obra, escolha a etapa, escreva uma legenda (opcional) e toque em “📷 Adicionar fotos”. No celular dá para tirar na hora." },
      { t: "Mande o acompanhamento ao cliente", d: "Copie o “Link de acompanhamento do cliente” e envie: ele vê as etapas e as fotos sem precisar de senha." },
      { t: "Pausar ou cancelar", d: "Se a obra parar, use Pausar. Cancelar sempre pede uma justificativa." },
    ],
    open: { label: "Abrir Obras", href: "/app/obras" },
    related: ["agenda"],
  },
  {
    slug: "agenda",
    category: "Obras",
    title: "Agenda das obras",
    summary: "Veja quem está em cada obra e se cabe mais uma no período.",
    feature: "projects",
    steps: [
      { t: "Abra a Agenda", d: "Menu › Agenda: obras por dia, com responsável e endereço." },
      { t: "Capacidade", d: "Em Configurações da empresa › Obras e agenda, informe quantas obras a equipe faz ao mesmo tempo." },
      { t: "No orçamento", d: "Ao escolher as datas, o sistema avisa se a agenda já está cheia. “📅 Ver agenda” abre um calendário ali mesmo, com os dias ocupados." },
    ],
    open: { label: "Abrir a Agenda", href: "/app/agenda" },
  },
  {
    slug: "desempenho",
    category: "Obras",
    title: "Painel de desempenho",
    summary: "Quem mais vende, taxa de fechamento e tempo até fechar.",
    roles: MANAGERS,
    feature: "performance",
    steps: [
      { t: "Abra o Desempenho", d: "Menu › Desempenho." },
      { t: "Escolha o período", d: "30 dias, 3 meses, 12 meses ou tudo." },
      { t: "Compare", d: "Veja orçamentos, valor fechado e taxa de fechamento por gestor e por colaborador." },
    ],
    open: { label: "Abrir o Desempenho", href: "/app/desempenho" },
  },

  // ------------------------------------------------------------------ Catálogo
  {
    slug: "servicos",
    category: "Catálogo",
    title: "Serviços e preços",
    summary: "Os serviços que você vende e o preço do m², metro ou unidade.",
    roles: ADMIN,
    steps: [
      { t: "Abra o catálogo", d: "Menu › Serviços e materiais › Serviços e preços." },
      { t: "Ajuste o preço", d: "Toque no serviço e mude o valor da mão de obra (por m², metro ou unidade)." },
      { t: "Novo serviço", d: "Use “+ Novo serviço”: nome, unidade e preço. Depois crie um kit para ele." },
      { t: "Etapas da obra", d: "Cada serviço tem as etapas padrão que aparecem na obra (ex.: Estrutura, Fechamento, Acabamento)." },
    ],
    tips: ["Faltou algum serviço padrão de drywall? Use “Completar com o catálogo padrão”: só acrescenta o que falta, sem mexer nos seus preços."],
    open: { label: "Abrir Serviços e preços", href: "/app/catalogo" },
    related: ["kits", "materiais"],
  },
  {
    slug: "materiais",
    category: "Catálogo",
    title: "Materiais: cadastrar e atualizar preços",
    summary: "Um a um ou todos de uma vez pela planilha.",
    roles: ADMIN,
    steps: [
      { t: "Abra os materiais", d: "Menu › Serviços e materiais › Materiais." },
      { t: "Atualize um preço", d: "Toque no material, mude o preço e salve. A data “preço atualizado em” muda sozinha." },
      { t: "Todos de uma vez", d: "Baixe a planilha (Excel), corrija os preços e envie em “Escolher planilha”." },
      { t: "Embalagem", d: "Informe como a loja vende (rolo, caixa com 1000, barra de 3 m): o orçamento arredonda para a embalagem certa." },
    ],
    tips: ["Preço com mais de 30 dias fica marcado como “preço antigo” para você lembrar de conferir."],
    open: { label: "Abrir Materiais", href: "/app/catalogo/materiais" },
    related: ["kits", "cotacao"],
  },
  {
    slug: "kits",
    category: "Catálogo",
    title: "Kits de materiais",
    summary: "Receitas de material por m² que montam a lista do orçamento sozinhas.",
    roles: ADMIN,
    steps: [
      { t: "O que é", d: "Um kit diz quanto de cada material vai por m² (ou metro) de um serviço, com a perda. Ex.: Parede — Simples 48 mm." },
      { t: "Abra os kits", d: "Menu › Serviços e materiais › Kits." },
      { t: "Edite ou crie", d: "Escolha o serviço, os materiais e a quantidade por m². Salve." },
      { t: "Kit padrão", d: "No orçamento entra sozinho o kit com “padrão” no nome (ou “Simples”/“Liso”). Para mudar o padrão, coloque “padrão” no nome do kit que você quer." },
    ],
    open: { label: "Abrir Kits", href: "/app/catalogo/kits" },
    related: ["materiais", "novo-orcamento"],
  },

  // ------------------------------------------------------------------ Site e marca
  {
    slug: "marca",
    category: "Site e marca",
    title: "Logo, cores e contato das propostas",
    summary: "Deixe a proposta e o acompanhamento com a cara da sua empresa.",
    roles: ADMIN,
    steps: [
      { t: "Abra Minha marca", d: "Menu › Minha marca (ou Meu site e marca)." },
      { t: "Logo", d: "Envie o logo (PNG ou JPG). Fundo transparente fica melhor." },
      { t: "Cores", d: "Escolha a cor principal: botões, títulos e destaques usam essa cor." },
      { t: "Contato", d: "WhatsApp e e-mail que aparecem para o cliente." },
    ],
    open: { label: "Abrir Minha marca", href: "/app/site" },
  },
  {
    slug: "site",
    category: "Site e marca",
    title: "O site da empresa",
    summary: "Serviços com preço, fotos dos trabalhos e pedido de orçamento direto no sistema.",
    roles: ADMIN,
    feature: "site",
    steps: [
      { t: "Abra Meu site e marca", d: "Menu › Meu site e marca." },
      { t: "Textos e fotos", d: "Edite o título, o texto de apresentação, a foto do topo e o portfólio de trabalhos." },
      { t: "Simulador", d: "O visitante escolhe o serviço, digita a metragem e vê o preço aproximado." },
      { t: "Pedidos", d: "Quem pede orçamento pelo site cai direto em Orçamentos, com aviso." },
      { t: "Ver o site", d: "Use “Ver site” para abrir como o cliente vê e copie o endereço para divulgar." },
    ],
    open: { label: "Abrir Meu site", href: "/app/site" },
    related: ["pedidos"],
  },

  // ------------------------------------------------------------------ Conta e suporte
  {
    slug: "conta",
    category: "Conta e suporte",
    title: "Minha conta, senha e app no celular",
    summary: "Trocar a senha, recuperar o acesso e instalar o app.",
    steps: [
      { t: "Trocar a senha", d: "Toque nas suas iniciais (no topo) › Minha conta." },
      { t: "Esqueceu a senha?", d: "Na tela de entrar, toque em “Esqueci a senha” e siga o link que chega por e-mail." },
      { t: "Instalar no celular", d: "No menu do celular há “Instalar o app”. No iPhone: Safari › Compartilhar › Adicionar à Tela de Início." },
      { t: "Mais de uma empresa", d: "Se você trabalha em mais de uma, use “Trocar” ao lado do nome da empresa." },
    ],
    open: { label: "Abrir Minha conta", href: "/app/perfil" },
  },
  {
    slug: "plano",
    category: "Conta e suporte",
    title: "Meu plano e mais usuários",
    summary: "O que está incluído e como contratar mais.",
    roles: ADMIN,
    steps: [
      { t: "Veja o plano", d: "Menu › Meu plano: recursos e limite de usuários." },
      { t: "Precisa de mais?", d: "Peça mais usuários, o site ou outro plano pelo suporte." },
    ],
    open: { label: "Abrir Meu plano", href: "/app/plano" },
  },
  {
    slug: "indicacao",
    category: "Conta e suporte",
    title: "Indique e ganhe 1 mês grátis",
    summary: "Indique o OrçaFácil para outra empresa e ganhe 1 mês quando ela contratar.",
    roles: ADMIN,
    steps: [
      { t: "Abra Indique e ganhe", d: "Menu › Indique e ganhe." },
      { t: "Mande o seu link", d: "Copie o link ou toque em “Mandar pelo WhatsApp”: a mensagem vai pronta." },
      { t: "Acompanhe", d: "Na lista “Suas indicações” aparece cada empresa que deixou o contato pelo seu link e em que pé está." },
      { t: "Ganhe o mês", d: "Quando a empresa indicada contratar, somamos 1 mês grátis no seu plano. Não tem limite." },
    ],
    open: { label: "Abrir Indique e ganhe", href: "/app/indicacao" },
  },
  {
    slug: "areas",
    category: "Catálogo",
    title: "Trabalhar com outras áreas (pintura, pisos, gesso, elétrica, hidráulica)",
    summary: "Adicione catálogos prontos com serviços, kits e materiais de outras áreas.",
    roles: ADMIN,
    steps: [
      { t: "Abra o catálogo", d: "Menu › Serviços e materiais › Serviços e preços." },
      { t: "Catálogos prontos", d: "No fim da página, em “Catálogos prontos”, escolha a área: Pintura, Pisos e revestimentos, Gesso, Elétrica ou Hidráulica." },
      { t: "Adicione", d: "Toque em “Adicionar …”. Entram os serviços, os kits e os materiais da área. Nada do que você já tem é alterado." },
      { t: "Ajuste os preços", d: "Os preços são de referência (São Paulo, dez/2026). Corrija a mão de obra em Serviços e o preço dos materiais em Materiais." },
    ],
    tips: ["Serviços por ponto (tomada, ponto de água) são cobrados por unidade: no orçamento, digite quantos pontos."],
    open: { label: "Abrir Serviços e preços", href: "/app/catalogo" },
    related: ["servicos", "kits", "materiais"],
  },
  {
    slug: "suporte",
    category: "Conta e suporte",
    title: "Falar com o suporte",
    summary: "Abra um chamado e acompanhe a resposta por aqui.",
    steps: [
      { t: "Abra o Suporte", d: "Menu › Suporte, ou o botão no fim de qualquer manual." },
      { t: "Descreva", d: "Conte o que aconteceu e em qual tela. Se puder, anexe um print." },
      { t: "Acompanhe", d: "A resposta aparece no chamado e você recebe aviso por e-mail. O menu mostra um número quando há resposta nova." },
    ],
    open: { label: "Abrir o Suporte", href: "/app/suporte" },
  },
];

export function visibleHelp(role: HelpRole, features: { projects: boolean; performance: boolean; site: boolean }) {
  return HELP.filter((a) => (!a.roles || a.roles.includes(role)) && (!a.feature || features[a.feature]));
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Busca simples nos títulos, resumos e passos (ignora acentos). */
export function searchHelp(list: HelpArticle[], q: string) {
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return list;
  return list
    .map((a) => {
      const title = norm(a.title + " " + a.summary);
      const body = norm(a.steps.map((s) => s.t + " " + s.d).join(" ") + " " + (a.tips ?? []).join(" "));
      let score = 0;
      for (const w of words) score += title.includes(w) ? 3 : body.includes(w) ? 1 : -10;
      return { a, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}
