# Admin UX — 3.2.1

A release atual publicada é a 3.2.1, tag v3.2.1. A release anterior v3.2.0 permanece congelada.

## Grupos no painel

O card mostra o caminho da raiz ao grupo atribuído: `Franquia 01 / Bio / Instagram`. Nomes repetidos em árvores diferentes continuam distinguíveis. O truncamento com ellipsis é apenas visual: o texto completo permanece no DOM, no `title` e no rótulo acessível. O `group_id` não muda.

O filtro inclui o grupo selecionado e todos os seus descendentes, em qualquer profundidade. `Franquia 01` inclui links em Bio, Instagram e Cardápio; `Bio` inclui Bio e Instagram; uma folha inclui apenas seus próprios links. “Sem grupo” continua selecionando somente `group_id` nulo, e “Todos os grupos” preserva a listagem geral de ativos.

O Admin usa `GET /api/links?group_id=<id>&include_descendants=true`. A seleção recursiva ocorre na mesma consulta administrativa, antes do `LIMIT 100`, evitando que links alheios ocupem o limite antes de filtrar. Sem a opção, a API mantém a associação direta para clientes existentes. A CTE usa `UNION` para visitar cada ID uma vez e terminar mesmo diante de ciclos legados. Não há consulta adicional nem mudança no redirect público. Paths usam a árvore de grupos já carregada.

Ao trocar rapidamente a busca ou o grupo, somente a resposta da seleção mais recente pode atualizar a lista e seu status. Sucessos ou falhas atrasados de filtros anteriores são descartados.

## UTMs na edição

`target_url` é a única fonte de verdade. Ao abrir Editar, o gerador lê `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` e `utm_term`. Alterar um campo atualiza a URL; esvaziá-lo remove completamente o parâmetro. Não existem colunas ou persistência separada para UTMs.

Editar a URL manualmente ressincroniza os campos no blur e antes de enviar o formulário. Durante digitação parcial ou inválida, o painel conserva os campos e deixa a validação existente cuidar do erro. A sincronização não dispara eventos de input em cascata.

Os helpers editam somente os tokens UTM suportados. Pathname, fragmento, parâmetros desconhecidos, parâmetros repetidos não-UTM e seu encoding permanecem intactos. A mesma implementação serve para criar e editar links.

Se um UTM suportado aparecer repetido, a hidratação usa o primeiro valor, como `URLSearchParams.get()`. Alterar o campo ou salvar normaliza esse UTM para uma única ocorrência; um primeiro valor vazio resulta na remoção do parâmetro. Parâmetros não-UTM repetidos permanecem intactos. Abrir e salvar uma URL sem duplicatas não reserializa o endereço nem muda seu encoding.

## Apresentação do painel

O Dark Mode usa superfícies neutras e discretas, com o azul reservado às ações. A identidade visual mantém `logo.png` no tema escuro/padrão e `logo-light.png` no tema claro; favicons e o manifest usam somente o símbolo isolado, sem o wordmark. A tipografia usa Plus Jakarta Sans, self-hosted em `public/fonts` (variável 400–800, `font-display: swap`, sem requisição a terceiros) para acompanhar o wordmark; o monoespaçado fica reservado a slugs, identificadores e valores numéricos. O acento do Dark Mode é `#00C7FB`; o Light mantém `#006cad`. Os logos finais foram otimizados para 720×240, preservando proporção, transparência e nitidez, e o tema ativo carrega apenas o logo correspondente via CSS (sem baixar o outro arquivo). Cards compactos separam identidade, destino, recursos e métricas; detalhes A/B ficam sob demanda. As badges usam cores semânticas fixas para Teste A/B, Smart Routing e QR Code, enquanto grupos e tags permanecem neutros. Light e Dark compartilham a estrutura; no mobile, ações têm alvos de 44px e os recursos quebram linha.

O [README](../README.md#screenshots) apresenta nove capturas atualizadas com nomes, URLs e contagens fictícios. A demonstração animada será republicada com a interface 3.3.0. Esses dados não integram o banco nem a distribuição de produção.

## Atualizações

O rodapé usa dois grupos flexíveis: produto (`© 2026 · v3.3.0 ↻ · Privacidade`) e autoria/fuso (`Criado por: Vitor Faustino · São Paulo`). A versão é o ponto de acesso; o fuso aparece em formato amigável, com o IANA original preservado em `title`/`aria-label`. O indicador azul/ciano aparece apenas quando há uma release estável mais nova; candidata e consulta indisponível mantêm o rodapé neutro. Clicar na versão abre o Offcanvas **Atualizações**, no mesmo shell dos drawers de Lixeira, Grupos e Import/Export, com versão instalada, última estável, situação e as ações **Verificar atualizações**, **Ver novidades** e **Como atualizar**.

A primeira consulta ocorre uma vez por sessão de página, sem bloquear o Admin; o Offcanvas reutiliza o resultado/cache e o botão manual respeita backoff. O aviso é apenas informativo: não atualiza, não executa Git, não faz deploy e não altera o repositório. Detalhes operacionais e de segurança em [update-notice.md](update-notice.md).

## Setup inicial

Desde a 3.2.0, `ROOT_REDIRECT_URL` é declarada em `wrangler.jsonc` como variável **Text**, **opcional**, **não Secret**, com valor inicial vazio. A descrição de `package.json` explica o campo. Vazio preserva a página inicial; uma URL absoluta http(s) válida usa o redirect da raiz já existente.

O [Deploy Button lê as variáveis do Wrangler](https://developers.cloudflare.com/workers/platform/deploy-buttons/#worker-environment-variables-and-secrets); descrições de bindings ficam no `package.json`. O contrato opcional usa o valor vazio, sem inventar uma chave `optional` na configuração Cloudflare. O botão do README aponta para main e distribui este setup na release 3.2.1.

Confira [Setup](cloudflare-setup.md) e [Upgrading](upgrading.md). As variáveis do dashboard devem ser preservadas em updates (`keep_vars: true`). Configurações privadas e secrets não pertencem ao template público.

## Compatibilidade

Migrations 0000–0006 e schema D1 permanecem intactos. **MIGRATION_0007 = NOT REQUIRED**. Sem customização de QR Code, Basic Auth ou Native Auth nesta versão.
