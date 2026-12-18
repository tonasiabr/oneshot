# BoltLink Roadmap

Este documento descreve a direção planejada do BoltLink. Ele não é um compromisso de release: itens marcados como **planejado**, **em estudo** ou **adiado** dependem de validação técnica, demanda e autorização do mantenedor.

A última release publicada é a **3.2.1** (tag `v3.2.1`). A **3.3.0** é a release desta linha; a publicação está autorizada e os artefatos são criados no gate. A `3.2.1` permanece a release anterior publicada. A separação entre o **Update Notice** (informativo, já na 3.3.0) e o **Update Center** (fluxo assistido, planejado para a 3.4.0) é intencional.

## Legenda

| Estado | Significado |
| --- | --- |
| **Implementado** | Código, testes e documentação presentes no worktree. |
| **Em desenvolvimento** | Trabalho em andamento nesta linha de release. |
| **Planejado** | Escopo definido, ainda não implementado. |
| **Em estudo** | Alternativa técnica em avaliação; pode mudar ou não avançar. |
| **Adiado** | Ideia registrada sem compromisso de versão. |

## v3.3.0 — release atual

**Estado:** implementado no worktree, não publicado.

Escopo:

- Remediação de segurança do Admin e da API.
- Compatibilidade com Cloudflare Free, sem Workers Paid, KV, R2, Queues ou Durable Objects.
- Nova identidade visual, tipografia self-hosted e logos otimizados.
- Update Notice informativo no rodapé, com Offcanvas e indicador discreto apenas quando há release estável mais nova.
- Melhorias de distribuição, preflight e instalação.
- Nenhuma migration nova: cadeia `0000`–`0006` preservada. **MIGRATION_0007 = NOT REQUIRED**.

O Update Notice não instala, não altera o repositório e não executa deploy. O fluxo manual de [atualização](upgrading.md) continua sendo o caminho suportado.

## v3.4.0 — Update Center (planejado)

**Estado:** planejado. Depende de validação com repositórios derivados, permissões do GitHub Actions e Workers Builds.

Objetivo: permitir que o operador atualize a própria instalação por meio do repositório GitHub que ele já controla, sem entregar credenciais de escrita ao Worker.

Arquitetura planejada:

1. Detectar uma nova release oficial do BoltLink.
2. Direcionar o operador para um workflow do GitHub Actions no repositório da instalação.
3. Verificar o upstream e a versão alvo antes de qualquer alteração.
4. Preparar a atualização preservando configurações operacionais, overlays e identidade da instalação.
5. Executar `npm test` e `upgrade:check`.
6. Criar um Pull Request para revisão humana.
7. Após aprovação e merge, deixar o Cloudflare Workers Builds realizar o deploy conforme a configuração da instalação.

Requisitos:

- Nunca entregar GitHub PAT ou token de escrita ao Worker.
- Não armazenar credenciais GitHub no D1.
- Preservar Worker name, `database_id`, bindings, rotas, `vars` e secrets.
- Não executar merge automático.
- Não executar deploy diretamente pelo Admin.
- Manter o fluxo manual de atualização disponível.
- Preservar Cloudflare Free.
- Tratar conflito, divergência e falha como bloqueio; nunca sobrescrever configuração do operador.
- O Update Center não substitui backup, revisão de diff ou autorização do operador.

Pontos que precisam de validação antes de confirmar a versão:

- Comportamento em repositórios derivados com overlays e `wrangler.local.jsonc`.
- Permissões mínimas do GitHub Actions e proteção de branches.
- Workers Builds, previews e deploy por branch.
- Conflitos entre upstream, customizações e migrations já aplicadas.

## v4.0.0 — Auth nativo e portabilidade (em estudo)

**Estado:** em estudo. Não há compromisso de versão nem data.

Planejamento preliminar:

- Autenticação nativa opcional, preservando Cloudflare Access como alternativa.
- Abstração do armazenamento D1/SQLite.
- Separação do núcleo de negócio dos adaptadores de runtime.
- Adaptação do Hono para ambiente Node.js.
- Primeira distribuição Docker com SQLite persistente.
- Backups, migrations e configurações self-hosted.

Prioridade: manter uma única base de código para Cloudflare e Docker, reduzindo divergência de comportamento.

**Advertência:** autenticação nativa, isoladamente, não torna a aplicação independente da Cloudflare. Banco, deploy, assets, Access e operação continuam dependendo da plataforma até que a portabilidade de runtime e armazenamento seja concluída e validada.

Antes de confirmar a versão, avaliar desempenho, segurança, compatibilidade de dados, custo de manutenção e o caminho de migração para instalações existentes.

## Pós-v4.0.0 — possibilidades (adiado)

Itens registrados sem compromisso de release:

- Binários independentes para Linux, Windows e macOS.
- Migração integral D1 → SQLite preservando configurações, métricas e estados.
- Atualizações e backups self-hosted.
- Personalização avançada de QR Codes, somente se houver demanda comprovada.

Esses itens podem ser reavaliados depois que a base portátil da v4.0.0 estiver estável.

## Backlog de segurança e operação

- **A-02:** substituir futuramente o SHA-256 salgado por um KDF adequado. **Não está resolvido**; é um risco residual **aceito formalmente para a 3.3.0** e não foi alterado nesta rodada. Reavaliar especialmente com autenticação nativa.
- **CPU do Cloudflare Free:** validar o custo real de hashing de senhas, importação e parsing de bodies antes de ativar um KDF lento.
- **Access e Workers Builds:** validar o fluxo operacional real em instalações derivadas, incluindo permissões e deploy por branch.
- **D1:** acompanhar desempenho, cotas e leitura/escrita em instalações grandes, sem adicionar telemetria invasiva.
- **Instalações derivadas:** preservar configurações privadas, overlays e compatibilidade de migrations.
- **Versionamento:** manter a política de release candidate, tag imutável e upgrade por instalação.

## Fora de escopo nesta linha

- Update Center completo na 3.3.0.
- GitHub Actions de sincronização automática na 3.3.0.
- Atualização automática, merge automático ou deploy pelo Admin.
- Reintrodução do preview remoto.
- Mudança do mecanismo de hash atual (A-02).
- Novas migrations enquanto a cadeia `0000`–`0006` permanecer suficiente.
