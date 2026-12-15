# NutriFlow: contexto do projeto

PWA offline, mobile first, tema claro (padrão) e escuro. Transforma o plano alimentar de um
nutricionista em marmitas planejadas, converte peso cozido em peso cru e gera a
lista de compras com custos. Publicado no GitHub Pages (https://mncprime.github.io/nutriflow/).

## Arquivos
- `index.html`: estrutura, estado (`S`), telas e cola entre os módulos; estilos
  específicos continuam inline.
- `src/domain/plan-parser.js`: `parsePlanText` (o `parsePlan` do `index.html` só o chama).
- `src/domain/commercial.js`: `calculateCommercialQuote` (cálculo do ciclo, peso cru,
  compra e custos), `DEFAULT_COOKING_FACTORS`, snapshot e texto para WhatsApp.
- `src/domain/theme.js`: tema do fornecedor (padrão, limpeza, contraste e CSS gerado).
- `src/utils/pricing-engine.js`: agregação de itens e arredondamento por embalagem.
- `src/importer/`: importação de plano por PDF (pdfjs-dist local) ou texto, com
  revisão manual antes de confirmar.
- `src/data/catalog-service.js` e `local-db.js`: catálogo de alimentos e preços no
  Supabase, com snapshot offline em IndexedDB (Dexie). Configuração via
  `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ver `.env.example`).
- `src/style.css`: entrada do Tailwind CSS processada pelo Vite.
- `public/sw.js`: service worker, com rede primeiro e fallback offline.
- `public/manifest.webmanifest` e `public/icon.svg`: instalação como PWA.

Vite e Tailwind são ferramentas de desenvolvimento/build. Use `npm run dev`
para desenvolvimento e `npm run build` para gerar `dist/`. O deploy do GitHub
Pages é feito pela GitHub Action; configure Pages para usar GitHub Actions.
O service worker exige HTTPS ou localhost.

## Regras de negócio (invioláveis)
1. O plano do nutricionista é a fonte da verdade. O app nunca cria, troca ou
   remove alimentos nem altera quantidades por conta própria. Só o usuário muda
   o plano: marca ou desmarca itens, inclui alimentos por "+ Alimento" (gravados
   em `S.text`, no fim da refeição) ou remonta e troca o plano pelo importador.
2. Fatores de cocção (cru = pronto ÷ fator), em `DEFAULT_COOKING_FACTORS`
   (`src/domain/commercial.js`): proteína 0,75 · arroz 2,5 · feijão 2,8 ·
   macarrão 2,2 · tubérculos, legumes e demais itens 1,0.
   Esses valores são o padrão. O `cooking_factor` do catálogo pode ajustá-los,
   mas só entre 0,3 e 4 (`cookingFactorFor`); fora disso vale o padrão.
   O fator só se aplica a itens em gramas.
3. O app não depende de CDN nem de fontes externas em runtime, e funciona
   offline. A única rede permitida é o Supabase (catálogo, preços e admin),
   sempre com fallback para o snapshot local; o link `wa.me` só abre por ação
   do usuário.

4. Preço e pedido:
   - O preço do orçamento é o da tabela do fornecedor (catálogo), não o do mercado
     no dia. O fornecedor assume a variação dentro da validade.
   - `safety_margin_percent` (0 a 50, padrão 0) é somada ao custo dos alimentos
     antes de markup e taxa: `(alimentos + margem + confecção) ÷ (1 − taxas)`.
   - `quote_validity_days` (1 a 30, padrão 3): vencido (`isQuoteExpired`), o
     orçamento não pode ser enviado e precisa ser recalculado.
   - `deposit_percent` (0 a 100, padrão 0): sinal por Pix depois que o fornecedor
     confirma o pedido e antes de ele comprar. O app só informa o valor; o
     dinheiro vai direto ao fornecedor.
   - A margem de segurança é interna: só aparece ao cliente com `show_food_prices`.

## Modelo de dados
O plano é texto (campo `S.text`) interpretado por `parsePlanText`, que também
devolve avisos (`warnings`) para linhas ignoradas ou mal formadas:
- `# Refeição | hora` abre uma refeição.
- `## Nome` abre uma opção dentro da refeição (ex.: Opção 1, 2, 3 dos lanches).
  Refeições sem `##` têm uma opção única.
- Cada linha é um componente. Alternativas ficam separadas por " ou ".
  Alternativa sem quantidade herda a quantidade da anterior.
- Quantidade: número (aceita `1/2` e vírgula) + unidade + nome. Unidades:
  `g`, `kg`, `ml`, `l`, `un` e `fatias` (com sinônimos); `kg` e `l` viram g e ml.
  Sem unidade reconhecida, vale `un`. Colher, xícara e copo geram aviso.
- Linhas sem dígito são ignoradas, com aviso (ex.: "salada crua à vontade").

Estrutura em memória: refeição → opções → componentes → alternativas
(`{name, g, ml, n, cat}`; só um de `g`, `ml` ou `n` é diferente de zero).

Categorias (`cat`) vêm de palavras-chave: ovo, supl, arroz, feijao, mac, tub,
prot, out. A ordem importa (a primeira que casa vence). A lista fica em
`categoryMatchers` (`commercial.js`, exportada como `categoryFor`).
No cálculo, a categoria do catálogo tem prioridade.

## Estado e persistência
- `localStorage`, chave `nf2`. Objeto `S`: `text, days, mode, budget, tab, theme,
  off, moff, prices`. Rascunho do importador em `nf2-draft`.
- Catálogo e orçamentos salvos ficam em IndexedDB (`nutriflow-commercial-offline`).
- `off`: alternativas e opções desligadas, por caminho `mi.oi.ci.ai`.
  `moff`: refeições desligadas. `prices`: preços digitados pelo cliente, por
  `manualPriceKey` (nome normalizado + unidade), em R$ por kg, L ou unidade;
  só de itens do plano (`pruneManualPrices`).
- `off` e `moff` usam índices. Ao reler o plano (`doParse`) eles são zerados.

## Lógica de planejamento (`calculateCommercialQuote`, chamada por `plan()`)
- Almoço e jantar (nome casa com `/almo|jantar/`) viram marmitas: uma por dia.
- Outras refeições alternam as opções ativas por dia (`d % opções`).
- Alternativas: modo "variar" divide o ciclo em blocos contíguos por alternativa;
  modo "economizar" escolhe a de menor custo real de compra (com embalagem).
- Itens são agregados por alimento do catálogo + unidade (g, ml ou un); sem
  correspondência no catálogo, ficam como pendentes, sem preço.
- Compra arredondada para cima por embalagem do catálogo, depois de somar a demanda.
- Custo por marmita = custo dos itens de marmita rateado pela fração usada nelas.
- Estimativa pessoal (`calculatePersonalEstimate`): preço do cliente × quantidade
  crua, sem embalagem. É separada do orçamento comercial e não vai para o fornecedor.

## Convenções
- Mobile first, alvos de toque de pelo menos 44 px, foco visível.
- Tema por variáveis CSS. O claro é o padrão; o escuro só entra por escolha do
  usuário (`[data-theme=dark]`, salvo em `S.theme`) e não segue o tema do sistema.
  Nunca usar cores fixas fora das variáveis. Tamanho de letra sempre em
  `calc(Npx*var(--fs))`.
- O fornecedor edita o tema no painel do admin. Ele fica em `business_themes`
  (leitura pública, escrita só de admin), com cópia em `localStorage` (`nf2-theme`).
  Todo tema passa por `cleanTheme` antes de virar CSS. Cor padrão nova ou alterada
  muda em `index.html` e em `DEFAULT_THEME`.
- Texto da interface em português do Brasil.
- Qualquer leitura ou escrita em `localStorage` fica dentro de try/catch.
- Mudança de banco é uma migração nova em `supabase/migrations/`. Aplicar a migração
  em produção antes do merge quando o código novo lê ou grava colunas novas, e
  rodar o deploy da função `commercial-quote` depois.
- Ao mudar a lógica de instalação/ativação do service worker, aumentar a versão `V`.
  A instalação pré-carrega o HTML e os recursos locais referenciados nele.

## Limitações conhecidas (candidatas a auditoria)
- Preços dependem do catálogo; sem catálogo sincronizado, não há preço.
- Lanches e suplementos entram como consumo por dia × dias do ciclo.
- A detecção de categoria por palavra-chave pode errar em nomes novos
  (cai em `out`, fator 1,0, o que subestima o cru de proteínas e grãos).
- Não há leitura de imagem; PDF só quando o texto é extraível.
- Testes: `npm test` (node --test, em `src/**/*.test.*`). Além deles, validar
  mudanças de cálculo com o plano de exemplo (`DEF`) e conferir o total do ciclo
  antes e depois.

## Como trabalhar neste projeto
- Antes de alterar cálculo ou parser, descreva o plano de mudança e aguarde aprovação.
- Faça mudanças pequenas, em branch próprio, e mostre o diff.
- Não adicione dependências de runtime nem recursos que exijam rede além do
  Supabase já existente.
