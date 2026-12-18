# BoltLink

**Encurtador de links self-hosted para campanhas, QR Codes e materiais impressos, com controle do destino e privacidade por padrão.**

BoltLink roda na sua própria conta Cloudflare. Crie um link curto, organize em grupos e mude o destino quando precisar: o endereço divulgado continua o mesmo, então o QR Code impresso, o link da bio e o material de campanha podem continuar em uso. O painel reúne criação, edição, contagem agregada de cliques e as ferramentas de operação em um só lugar, com tema claro ou escuro.

- **Privacidade por padrão e self-hosted:** controle da instalação e contagens agregadas.
- **Recursos de campanha:** QR Code, Smart Routing, Teste A/B, agendamento e expiração.
- **Operação diária:** grupos, Lixeira e recuperação, Import/Export, temas claro e escuro e aviso de atualização no rodapé.

O Worker responde o redirect antes de contar o clique, e o banco guarda apenas contagens agregadas. O BoltLink não cria perfil de visitante nem usa cookie de rastreamento. A instalação também não depende de serviços externos de analytics. O QR Code sai em PNG e SVG, os grupos têm hierarquia com caminho completo, e a configuração viaja entre instalações em um documento portátil.

As [capturas estáticas](#screenshots) usam nomes, URLs e contagens fictícios e permitem explorar cada tela.

## Por que usar o BoltLink

- **Seus materiais continuam válidos.** Troque o destino de um link sem substituir o QR Code impresso, a bio ou a URL já divulgada.
- **A operação fica organizada.** Separe clientes, unidades e campanhas em grupos e subgrupos, veja o caminho completo e filtre um grupo incluindo todos os subgrupos.
- **A instalação é sua.** Worker, banco e configuração ficam na sua conta Cloudflare, e o Cloudflare Access protege o painel.
- **Você mede sem rastrear pessoas.** O BoltLink guarda contagens agregadas de cliques e distribuição A/B e não persiste IP, país, dispositivo nem histórico individual de visitas.
- **Recursos de campanha no mesmo lugar.** Teste A/B, destinos por país ou dispositivo, proteção por senha, agendamento, expiração e destino após expirar.

## Screenshots

As capturas mostram a interface real da versão 3.3.0 com dados fictícios. Nomes, URLs e contagens ilustram os recursos; não representam clientes ou tráfego real.

### Visão geral: tema Dark

![Painel do BoltLink em tema Dark, com criação de link à esquerda e links ativos à direita](docs/images/admin-dark-desktop.png)

O mesmo painel em tema escuro: criação à esquerda, links ativos à direita, com busca, filtro por grupo e ferramentas de administração.

### Light e Dark

Tema Light · Tema Dark. Abra uma captura para ver em tamanho original.

<p>
  <a href="docs/images/admin-light-desktop.png"><img src="docs/images/admin-light-desktop.png" alt="Painel em tema Light" width="440"></a>
  <a href="docs/images/admin-dark-desktop.png"><img src="docs/images/admin-dark-desktop.png" alt="Painel em tema Dark" width="440"></a>
</p>

Os dois temas compartilham a mesma estrutura, hierarquia e contraste. Você troca o tema no cabeçalho e a preferência fica salva no navegador.

### Cards e recursos do link

Tema Dark · Tema Light. Abra uma captura para ver em tamanho original.

<p>
  <a href="docs/images/admin-dark-cards.png"><img src="docs/images/admin-dark-cards.png" alt="Cards com grupo, Teste A/B e Smart Routing em tema Dark" width="440"></a>
  <a href="docs/images/admin-light-cards.png"><img src="docs/images/admin-light-cards.png" alt="Os mesmos cards em tema Light" width="440"></a>
</p>

Cada recurso tem uma cor fixa: Teste A/B em âmbar, Smart Routing em ciano e QR Code em violeta. Grupo e tags, que são dados da sua operação, permanecem neutros. Assim, dá para responder "que recurso este link usa?" sem confundir com "em que grupo ele está?".

### Detalhes do Teste A/B

![Detalhes expandidos de um Teste A/B, com variante B, cliques A e B e distribuição](docs/images/admin-dark-ab-details.png)

O card mostra o resumo do experimento; variante B, contadores e distribuição aparecem sob demanda em um expansor acessível, sem ocupar a lista.

### Grupos e portabilidade

Grupos hierárquicos · Importar / Exportar. Abra uma captura para ver em tamanho original.

<p>
  <a href="docs/images/admin-dark-groups-drawer.png"><img src="docs/images/admin-dark-groups-drawer.png" alt="Gerenciador de grupos com hierarquia e caminho completo" width="440"></a>
  <a href="docs/images/admin-dark-export-drawer.png"><img src="docs/images/admin-dark-export-drawer.png" alt="Painel de importação e exportação da configuração" width="440"></a>
</p>

Grupos aceitam até 16 níveis, contando a raiz, e o filtro inclui todos os subgrupos. A exportação gera um documento portátil com a configuração lógica, para levar de uma instalação a outra.

### Celular

Dark · Light. Abra uma captura para ver em tamanho original.

<p>
  <a href="docs/images/admin-mobile-dark.png"><img src="docs/images/admin-mobile-dark.png" alt="Painel em tela de celular, tema Dark" width="390"></a>
  <a href="docs/images/admin-mobile-light.png"><img src="docs/images/admin-mobile-light.png" alt="Painel em tela de celular, tema Light" width="390"></a>
</p>

No celular, as ações viram uma grade de três colunas com alvos de 44px; as etiquetas quebram linha sem esconder nenhum recurso, e as informações do card se reorganizam em duas linhas, sem rolagem horizontal.

### Rodapé e versão

![Rodapé do Admin em tema Dark, com versão 3.3.0, Privacidade, autoria e fuso horário](docs/images/admin-dark-footer.png)

O rodapé reúne a versão instalada, o link para a Privacidade, a autoria e o fuso horário. O botão da versão abre o aviso de atualização, que consulta a última versão estável sem atualizar a instalação.

## Principais recursos

| Recurso | O que você pode fazer |
| --- | --- |
| Gerenciamento de links | Criar, editar destinos, duplicar e organizar com tags |
| QR Codes | Visualizar e baixar PNG ou SVG do link curto |
| Grupos e hierarquia | Ver o caminho completo e filtrar um grupo com todos os subgrupos |
| UTMs | Montar parâmetros de campanha e editar os valores já presentes na URL |
| Teste A/B | Distribuir cliques entre dois destinos, com contadores agregados |
| Smart Routing | Escolher destinos por país ou dispositivo, sem guardar esses dados |
| Proteção por senha | Restringir o acesso a links selecionados |
| Agendamento e expiração | Definir ativação, expiração e um destino após expirar |
| Lixeira | Restaurar links ou excluir definitivamente com confirmação |
| Import/Export | Transferir a configuração lógica entre instalações |
| Estatísticas agregadas | Acompanhar cliques totais e distribuição A/B, sem rastreamento individual de visitantes |
| Tema do painel | Escolher entre claro e escuro |
| Privacidade por padrão | Operar sem perfis de visitantes nem rastreamento individual |

Smart Routing e Teste A/B são opções alternativas por link. A contagem A/B mede cliques, sem calcular conversões ou declarar um vencedor. A portabilidade de configuração não substitui backup do banco.

## Casos de uso

- **Links da bio e redes sociais.** Um endereço curto e estável por unidade, campanha ou perfil.
- **QR Codes em materiais impressos.** Cardápios, embalagens, vitrines e eventos: o destino pode mudar depois da impressão.
- **Campanhas com UTM.** Monte e ajuste os parâmetros direto no painel, sem editar a URL à mão.
- **Operação com várias unidades.** Grupos como `Franquia Centro / Bio / Instagram` deixam o contexto visível sem mudar os endereços públicos.
- **Testes e roteamento.** Compare dois destinos com o Teste A/B ou direcione por país e dispositivo com o Smart Routing.

## Como funciona

O BoltLink tem duas partes com responsabilidades separadas. O **redirect público** resolve o slug e responde antes de contar o clique, sem consultar grupos e sem guardar dados do visitante. O **HTML administrativo** é servido pelo Worker e protegido pelo Cloudflare Access; os assets públicos ficam separados em `public/`, e o painel conversa com a API do Worker. O banco é um D1 na sua conta, e as métricas são apenas contagens agregadas.

## Deploy rápido

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/vitorgfaustino/boltlink)

Você precisa de uma conta Cloudflare e uma conta GitHub. O botão copia o repositório para o seu GitHub, provisiona o D1 e prepara o Worker na sua conta Cloudflare. Configure o Cloudflare Access para proteger o painel e a API seguindo o [guia de instalação](docs/cloudflare-setup.md) e o [guia de autenticação](docs/admin-auth.md).

**O botão usa a branch `main`, que corresponde à release publicada 3.3.0.** `ROOT_REDIRECT_URL` aparece no setup como **Text opcional**: deixe vazio para manter a página inicial, ou informe a URL para a qual deseja redirecionar a raiz `/`.

## Instalação e configuração

- [Instalação na Cloudflare](docs/cloudflare-setup.md): pelo botão, Wrangler ou operação guiada por IA.
- [Cloudflare Access](docs/admin-auth.md): proteção administrativa e variáveis da instalação.
- [Referência técnica](docs/technical-reference.md): comandos, configurações, compatibilidade histórica e matriz de variáveis/secrets.

## Atualização

- [Atualização e migrations](docs/upgrading.md): upgrade de instalações existentes e backups.
- O deploy padrão aplica as migrations pendentes antes de publicar o Worker; uma falha impede o deploy.
- Publicar código não atualiza instalações self-hosted: cada instalação executa o próprio upgrade.
- O Admin consulta a última release estável do GitHub apenas para informar; não há atualização automática. Veja [Aviso de atualização](docs/update-notice.md).
- [Roadmap](docs/roadmap.md): direção planejada, Update Center e estudo de portabilidade.

## Documentação complementar

- [Admin UX](docs/admin-ux.md): filtro hierárquico, etiquetas com caminho completo e edição de UTMs.
- [Lixeira e recuperação](docs/trash-recovery.md).
- [Senhas em links](docs/password-links.md).
- [Privacidade](docs/privacy.md) e [política de cliques](docs/click-policy.md).
- [Capacidade e tráfego no plano gratuito](docs/free-plan-traffic.md).
- [Notas de versão](RELEASE_NOTES.md) e [Changelog](CHANGELOG.md).

## Arquitetura e desenvolvimento

BoltLink usa Cloudflare Workers, Hono, D1 e um HTML administrativo servido pelo Worker. O redirect público e a configuração administrativa têm responsabilidades distintas; o projeto conserva apenas métricas agregadas.

Consulte a [arquitetura](docs/architecture.md), o [desenvolvimento local](docs/local-development.md) e o [ponto de entrada para IA](AI-START.md).

## Estado das versões

A **3.3.0 está publicada**, identificada pela tag **v3.3.0**, e é a release atual. Publicar código não atualiza instalações self-hosted.

A **3.2.1 está publicada** e permanece congelada como a release anterior à 3.3.0. A release anterior **v3.2.0** também permanece congelada.

A 3.3.0 reúne as correções de segurança do Admin e da API, a prévia local, os limites de recursos, a identidade visual e a tipografia self-hosted. A atualização preserva a cadeia `0000`–`0006` e os dados existentes.

A 3.2.1 acrescentou preflight D1 e proteção das configurações durante upgrades. A tag **v3.2.1** permanece imutável. Consulte o [upgrade seguro](docs/upgrading.md#upgrade-seguro--321) e o [relatório do gate](docs/security-remediation-3.2.1.md).

## Licença

[AGPL-3.0](LICENSE). Criado por Vitor Faustino. [vitorfaustino.com.br](https://vitorfaustino.com.br).
