# Pesquisa de mercado — drywall em São Paulo (18/12/2026)

Base do catálogo padrão (`src/server/templates.ts`). Valores são referência: cada empresa ajusta pelos preços da sua loja e da sua região.

## Serviços mais pedidos

Anúncios de instaladores e portais de reforma repetem sempre a mesma lista: **parede (divisória)**, **forro / teto rebaixado** (o mais contratado em reforma de apartamento), **sanca**, **cortineiro**, **nicho** e **revestimento de parede / painel de TV**. Forro "com tabica" (efeito flutuante) e parede com **lã de vidro** (acústica) e **placa verde** (banheiro/cozinha) são as variações mais comuns.

Por isso o catálogo padrão passou de 3 para 6 serviços:

| Serviço (nome no sistema e no site) | Unidade | Mão de obra no catálogo | Referência SP (autônomo, sem margem) |
|---|---|---|---|
| Parede de drywall | m² | R$ 85 | R$ 47–79/m² |
| Forro de drywall (teto rebaixado) | m² | R$ 65 | R$ 33/m² liso; R$ 54/m² tabicado |
| Sanca de drywall | metro | R$ 90 | ~R$ 64/m (sanca até 60 cm) |
| Cortineiro de drywall | metro | R$ 70 | sanca simples R$ 45–80/m |
| Revestimento de parede em drywall | m² | R$ 60 | uma face só, menos mão de obra que a parede |
| Nicho de drywall | unidade | R$ 180 | estimativa (sem referência pública confiável) |

O preço do catálogo inclui a margem de uma empresa (impostos, deslocamento, garantia), por isso fica acima do autônomo.

Conferência do total para o cliente (mão de obra + material com 20% de margem):
- Parede simples: ~R$ 85 + ~R$ 71 de material ≈ **R$ 170/m²**. Referências de parede instalada em 2026: R$ 110–170/m².
- Forro liso: ~R$ 65 + ~R$ 45 ≈ **R$ 120/m²**. Referências: R$ 80–140/m² no forro simples.

## Consumos usados nos kits (por m² ou por metro)

Baseados na Base Lar Pontual (SP, out/2026):
- **Parede:** placa 2,1 m²; montante 2 m; guia 0,8 m; 30 parafusos; fita 3 m; massa 0,7 kg.
- **Forro:** placa 1,05 m²; F530 1,8 m; 1,5 regulador com tirante; 15 parafusos; fita 1,5 m; massa 0,4 kg; cantoneira ou tabica no perímetro.
- **Sanca (por metro):** placa 0,63 m²; F530 2 m; cantoneira 1 m; 10 parafusos; fita 2 m; massa 0,4 kg.

## Preços de material de referência (varejo SP, dez/2026)

Placa ST 1,20 × 1,80 ~R$ 42; placa verde (RU) ~R$ 60–64; montante 48 de R$ 22 a R$ 40, conforme a marca; guia 48 ~R$ 20; montante 70 ~R$ 49 (marca); parafuso placa-metal (caixa com 1000) de R$ 28 a R$ 60; massa pronta, balde de 15 kg, ~R$ 50; lã de vidro 50 mm, rolo de 15 m², ~R$ 250; tabica com sombra ~R$ 46; regulador F530 ~R$ 1 a unidade (pacote com 100).

Mudanças em relação ao catálogo antigo: a placa baixou de R$ 45,90 para R$ 42,90 e a massa de R$ 89,90 para R$ 59,90 (estava cara). O regulador F530 baixou de R$ 2,90 para R$ 1,20. O parafuso LB passou a vir em caixa com 1000. O rolo de lã foi corrigido para 15 m². Entraram a **tabica com sombra** e a **cantoneira perfurada**, e a "tabica" antiga virou **cantoneira de borda**.

## Fontes
- Lar Pontual / Portal da Reforma — base de custos SP out/2026 (parede, forro, forro tabicado, sanca, placa, massa, diária de gesseiro).
- Sienge — tabela de mão de obra de drywall 2026.
- BMC News — faixas de mão de obra de gesseiro (1º semestre de 2026).
- Monitor do Mercado / Canal Rural — faixas de forro instalado em 2026.
- Telhanorte e Mercado Livre — preços de perfis, parafusos, tabica e reguladores (dez/2026).
- Anúncios de instaladores (OLX, Ohub, GetNinjas) — serviços mais oferecidos.
