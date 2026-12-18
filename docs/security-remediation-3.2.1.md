# BoltLink 3.2.1 — Security Remediation Gate

> Nota de versionamento: este relatório preserva o nome do gate de origem `3.2.1`. O patch descrito integra a release **3.3.0**; a A-02 e a prévia local foram formalmente aceitas para esta versão; a `v3.2.1` publicada permanece congelada.

**Veredito local — APTO TECNICAMENTE, MAS PUBLICAÇÃO BLOQUEADA por versionamento e ressalvas explícitas.** As falhas de autenticação, CSRF, redirect de senha, limites de corpo, integridade de grupos, exportação, dependências e preview remoto estão fechadas ou reduzidas a um comportamento seguro. Duas decisões permanecem explícitas: a migração para PBKDF2 não é viável no Workers Free para a importação de até 100 senhas e o hash salgado compatível continua em uso; e a prévia remota de metadados foi substituída por uma prévia local, com redução funcional. A publicação exige a tag `v3.3.0`; a aceitação formal da A-02 e da prévia local foi registrada para esta versão. A tag publicada `v3.2.1` não pode ser movida nem republicada.

## Baseline e estado final

Em 7 de novembro de 2026, o checkout começou limpo em `main`. `HEAD`, `origin/main` local e a tag local `v3.2.1` apontavam para o mesmo commit de baseline auditado. A versão em `package.json` no baseline era 3.2.1; o patch integra a release 3.3.0. O estado final é local, sem commit, push, publicação, deploy ou operação em D1 remoto.

O patch de segurança original tinha 39 arquivos rastreados e 11 arquivos novos; este gate final acrescenta ajustes de documentação, configuração, testes e identidade visual, e o total atual aparece em `git status`. Os arquivos de origem dos logos foram incorporados como `public/logo.png` e `public/logo-light.png`; não restam arquivos `*-new` no app. As migrations `0000`–`0006`, o schema e os bindings existentes permanecem inalterados. Não há migration nova, tabela auxiliar, KV, R2, Queue, Durable Object, cron ou serviço pago.

## Achados e decisões

| Achado | Evidência e decisão |
| --- | --- |
| **A-01 — Confirmado, corrigido localmente** | A API aceitava mutação autenticada por cookie/JWT do Access sem verificar origem. O middleware agora exige, para `POST`, `PUT`, `PATCH` e `DELETE`, `Origin` exato da URL do Worker e `X-BoltLink-CSRF: 1` quando a credencial é Access. A API key Bearer explícita é isenta; writes com corpo exigem `Content-Type: application/json`. O Admin envia o header por um helper único. Formulário cross-site não consegue definir o header; o cookie `SameSite=None` do Access deixa de ser suficiente. Caminhos com `%2F`/`%5C` são recusados antes de auth/D1 para não criar ambiguidade entre o path do middleware e o path da rota. |
| **A-03 — Confirmado, corrigido localmente** | Links protegidos por senha agora são 302 em criação, edição, restauração, importação, exportação e resposta pública, inclusive para linhas legadas com 301. Gate, senha inválida, segredo ausente, desbloqueio e sessão respondem `Cache-Control: no-store`. O PATH público efetivo foi corrigido; A/B e Smart Routing validam o tipo efetivo, não o 301 legado. |
| **N-01 — Confirmado no código, corrigido localmente** | O hostname `localhost`/loopback não é mais uma fronteira de autenticação. Qualquer hostname exige JWT Access válido ou API key. A suíte usa JWTs assinados e fixtures; o fluxo local sem Access é documentado como indisponível por desenho. |
| **N-02 e A-08 — SSRF eliminado por redução funcional explícita** | A prévia remota fazia DNS/fetch de URL arbitrária e dependia de uma pré-checagem que não vincula o IP à conexão efetiva do `fetch()`. O Worker agora não faz DNS, `fetch`, redirect nem leitura de HTML remoto. `GET /api/preview` retorna somente URL/domínio local, não toca D1 e o Admin mostra um aviso visível de que título, descrição e imagem remotos estão desativados. A funcionalidade remota fica **BLOCKED** no Free até existir um transporte com egress fixado ao IP conectado e validação em staging; a prévia local é **VERIFIED FREE**. |
| **A-04 — Confirmado, corrigido localmente** | O POST público lê o corpo por stream com teto de 16 KiB antes de D1, verificação de senha ou emissão de sessão. `Content-Length` ausente ou mentiroso é coberto pelo contador de bytes; acima do teto responde 413. JSON administrativo tem teto de 10 KiB e importação 320 KiB. |
| **A-02 — Confirmado, decisão de risco residual** | O hash continua SHA-256 salgado de uma rodada. PBKDF2 foi medido em workerd local, mas não adotado: ver Gate 2. Nenhum hash legado foi reescrito, nenhuma sessão foi invalidada e nenhum formato parcial foi introduzido. A decisão exige aceitação formal ou uma futura migração com CPU comprovado em staging. |
| **A-09 — Confirmado, normalização corrigida** | Gravação e verificação agora usam a mesma regra de `trim`. Hashes publicados com salt de 24 hex e digest de 64 hex continuam aceitos; os tetos de envelope limitam a entrada. |
| **A-05 a A-07 — Confirmados, corrigidos localmente** | O mapa de tentativas tem teto de 4.096 chaves, varredura limitada e evicção da chave mais antiga em saturação; os stores de rate limit da API e do redirect público agora têm o mesmo teto de 4.096, limpeza por janela e evicção previsível, sem IP puro. Criação, edição e duplicação vinculam o grupo ao próprio statement; a exportação recusa pelo pré-count e lê no máximo 51 grupos/101 links, detectando inserções concorrentes. |
| **A-10 a A-14 — Controles implementados** | Logs de JWT não recebem o objeto de erro; Access exige RS256, `exp` e configuração HTTPS sem caminho/porta; API key em branco é recusada; JSON administrativo exige objeto e UTF-8 estrito; busca `LIKE` usa `ESCAPE` e teto de 50 bytes; a CSP do Admin não permite script inline; as Actions estão fixadas por SHA; o CI executa typecheck, testes e `npm audit --audit-level=high`. |
| **N-03 — Corrigido estruturalmente** | `admin.html` foi excluído dos assets por `public/.assetsignore` e entra no bundle pela regra Wrangler `Text`; apenas as rotas autenticadas do Worker o servem. O binding de assets não devolve o painel para caminhos alternativos testados. A borda real ainda deve ser validada em staging. |
| **A-15 — Operacional** | `workers_dev` e `preview_urls` continuam no template; a documentação orienta desligar na instância real. Não é dependência obrigatória nem requisito pago. |

## Gate 1 — Dependências

Os 14 alertas anteriores estavam todos no toolchain de desenvolvimento/build/teste. Nenhum pacote vulnerável participava do runtime do Worker; `hono`, `jose` e `qrcode` já estavam com auditoria de produção limpa. As correções foram feitas por atualização mínima, sem `--force` e sem downgrade do pool de testes.

| Pacote | Severidade/origem | Advisory principal | Versão afetada → corrigida | Onde rodava | Correção aplicada |
| --- | --- | --- | --- | --- | --- |
| `@cloudflare/vitest-pool-workers` | Alta, via `esbuild`/`miniflare`/`wrangler`/`zod` | Pacote agregado | `*` → substituído | Testes | Substituído por `@cloudflare/vitest-plugin` 1.6.0, API equivalente |
| `vitest` | Moderada, via `@vitest/mocker` | GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8 | `<=4.1.10` → 4.1.12 | Testes | 4.1.12 |
| `@vitest/mocker` | Moderada | GHSA-82fw-gwwq-j7x9 | `<=4.1.11` → 4.1.12 | Testes | 4.1.12 |
| `esbuild` | Baixa | GHSA-g7r4-m6w7-qqqr | `0.27.3–0.28.0` → 0.28.2 | Build/teste | 0.28.2 |
| `miniflare` | Alta, via `sharp`/`undici`/`ws` | GHSA agregado | `4.20250508.3–5.20260926.0-alpha` → 5.20261104.0-beta | Testes | 5.20261104.0-beta via toolchain atualizado |
| `nanoid` | Alta | GHSA-28wg-ghj8-5hjv, GHSA-2v37-7h3g-55p8 | `<=3.3.17` → 3.3.20 | Build/teste | 3.3.20 |
| `postcss` | Alta | GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849 | `<=8.5.22` → 8.5.32 | Build/teste | 8.5.32 |
| `sharp` | Alta | GHSA-f88m-g3jw-g9cj, GHSA-rgj7-g3m4-5g8c, GHSA-wq5f-xc86-pv6w | `<=0.35.5-rc.1` → 0.35.5 | Testes | 0.35.5 |
| `source-map-js` | Alta | GHSA-68fv-2mgg-jv7q | `1.0.0–1.2.1` → 1.2.2 | Build/teste | 1.2.2 |
| `undici` | Alta | Família GHSA de TLS/cache/header/DoS | `7.0.0–7.30.0` → 7.30.1 | Testes | 7.30.1 |
| `vite` | Alta | Família launch-editor/Vite | `8.0.0–8.1.5` → 8.3.6 | Testes | 8.3.6 |
| `wrangler` | Alta, via `esbuild`/`miniflare` | GHSA agregado | `4.16.0–4.130.0` → 4.158.0 | Build/CLI | 4.158.0 |
| `ws` | Alta | GHSA-58qx-3vcg-4xpx, GHSA-96hv-2xvq-fx4p | `8.0.0–8.20.1` → 8.21.0 | Testes | 8.21.0 |
| `zod` | Alta | GHSA-mrhx-c7xc-m3w5 | `<4.6.6` → 4.6.6 | Testes | 4.6.6 |

Resultado: `npm audit --audit-level=high` e `npm audit --omit=dev --audit-level=high` retornam **0 vulnerabilidades**. Não há exceção de auditoria no CI.

## Gate 2 — PBKDF2 e CPU

O ensaio foi feito no `workerd` local do projeto, com a data de compatibilidade atual, usando uma senha fictícia. Os valores são **tempo de parede**, não CPU cobrado na borda; nenhum resultado local de macOS/Node foi usado como prova de compatibilidade.

| Operação em workerd local | Amostras de tempo de parede |
| --- | --- |
| PBKDF2-HMAC-SHA256, 1.000 iterações | 0–1 ms |
| 10.000 iterações | 0–1 ms |
| 50.000 iterações | 3–4 ms |
| 100.000 iterações | 7–8 ms |
| 600.000 iterações | 45–65 ms |
| 100 derivações de 100.000, sequenciais | ~777 ms |

O limite publicado do Workers Free é **10 ms de CPU por requisição**. Uma única derivação de 100.000 iterações já consome quase todo o orçamento em tempo de parede, e 100 derivações não cabem no orçamento de uma importação atômica. Não há como validar o CPU real sem staging na Cloudflare, e não existe uma variante parcial que preserve a atomicidade sem tornar o verifier um segredo pass-the-hash no cliente.

Decisão: **não migrar nesta revisão**. O formato SHA-256 salgado compatível permanece; hashes e sessões publicados continuam válidos. A criação, verificação, rehash e lote de 100 senhas devem ser reavaliados em staging isolado com rollback de dois formatos e um desenho que caiba no Free. A-02 permanece como risco residual explícito; a importação de 100 senhas com o hash atual foi exercitada e levou cerca de 10–33 ms de parede em workerd local, sem medição de CPU.

Mitigação proporcional avaliada: uma política mínima de 12 caracteres foi considerada, mas não foi imposta na API nesta revisão para não quebrar clientes existentes de criação/importação. O Admin passou a orientar 12+ caracteres no campo de senha e a documentação registra a recomendação. Hashes legados curtos continuam verificando; uma política obrigatória exige decisão de produto e atualização coordenada dos fluxos de API/importação. Não houve transferência de hashing para o cliente.

## Gate 3 — Preview e SSRF

A prévia remota foi retirada do produto. O endpoint `GET /api/preview` executa apenas `new URL()` sobre o destino já validado por `normalizeTargetUrl` e devolve `{ url, domain, title: null, description: null, image: null, remote: false }`. Não há resolução DNS, `fetch`, redirect, leitura de HTML, parser remoto, subrequest externo, timeout de rede ou dependência de `global_fetch_strictly_public`.

Isso fecha a janela entre a resolução DNS e a conexão, porque não existe conexão. Também elimina o consumo de CPU/memória por HTML adversarial e o uso de subrequests no caminho administrativo. O Admin exibe o domínio e uma mensagem explícita de que a prévia remota está desativada; não há desativação silenciosa.

A alternativa de um cliente TCP/TLS próprio foi considerada para preservar metadados remotos: ela poderia checar `opened.remoteAddress` antes de enviar a requisição e fixar o IP conectado, mas exigiria parser HTTP/TLS, tratamento de chunked/compressão, certificados e testes de borda, aumentando o bundle e a superfície de um Worker simples. Sem staging e sem medição de CPU, essa opção não foi adotada. Reintroduzir prévia remota exige um transporte com egress fixado ao IP conectado e validação real; enquanto isso, **PREVIEW_REMOTE = BLOCKED** e **PREVIEW_LOCAL = VERIFIED FREE**.

## Gate 4 — Eficiência D1 e requisições

Planos obtidos com SQLite 3.51 local, schema `0000`–`0006` e 10.000 links de amostra:

| Operação | Plano observado | Leitura/escrita estimada |
| --- | --- | --- |
| `GET /:slug` | `SEARCH links USING INDEX sqlite_autoindex_links_1 (slug=?)` | 1 linha lida |
| `recordClick` | `UPDATE` por `id` (chave primária) | 1 linha escrita |
| `GET /api/links` ativo | `SCAN links USING INDEX idx_links_created_at` + `LIMIT 100` | até 100 linhas; busca textual faz scan |
| `GET /api/links?search=` | `SCAN links USING INDEX idx_links_created_at` | scan do conjunto filtrado; admin/cold path |
| `GET /api/trash` contagem + página | `SCAN links` | scan do total; admin/cold path |
| `POST /api/trash/purge` | `SCAN links` | scan + delete elegível; admin/cold path |
| `GET /api/export` grupos | `SCAN link_groups` + temp B-tree (máx. 50) | ≤51 linhas |
| `GET /api/export` links | `SCAN links USING INDEX idx_links_slug` | ≤101 linhas |
| `GET /api/preview` | nenhum plano D1 | 0 queries, 0 subrequests |
| Importação de 100 senhas | um único `batch` | ~100 linhas de links + índices; sem partial import |

O pré-count da exportação agora usa subconsultas `LIMIT 51/101`, portanto uma instalação muito acima do limite não paga um `COUNT(*)` de toda a tabela antes de recusar; as leituras também usam `LIMIT 51/101` para detectar concorrência. Uma escrita de link pode contar mais de uma linha porque o D1 contabiliza tabela e índices (slug, created_at, has_qrcode, tags, group_id) e `sqlite_sequence`; a estimativa conservadora é ~7 linhas por link novo. O clique é um `UPDATE` por PK, sem índice secundário de métrica, e conta aproximadamente uma linha. A importação de 100 links fica na ordem de centenas de linhas escritas, ainda muito abaixo de 100.000/dia. A mensagem de recusa pode mostrar 51/101 como limite inferior, não como contagem exata; o código de erro e a recusa continuam corretos. `POST /:slug` lê no máximo 16 KiB; JSON administrativo 10 KiB; importação 320 KiB. O preview local não toca D1. Uma sonda local de `meta` do D1 confirmou `rows_read = 1` para busca por chave primária, `rows_read = 100` para um scan de 100 linhas e `rows_written = 1` para um `UPDATE` de uma linha. Na sonda de export com 10.000 links, o probe `LIMIT 51/101` leu **152 rows**; um `COUNT(*)` completo leu **10.000**. Não foram adicionados caches, migrations, índices ou tabelas auxiliares; a otimização de `trash` para grandes instalações exigiria uma migration nova e não é requisito desta release. Rate limits continuam em memória e sem IP persistido.

## Cloudflare Free Plan Compatibility

Limites oficiais conferidos em 7 de novembro de 2026: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) e [Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/). Consumo é estimado por operação, exceto quando a evidência indicar medição local; não houve medição de tráfego ou CPU na borda.

| Recurso | Limite gratuito aplicável | Consumo por operação | Risco de exceder | Alternativa gratuita/otimização | Evidência | Classificação |
| --- | --- | --- | --- | --- | --- | --- |
| Workers requests | 100.000/dia | 1 por redirect público; admins/API eventuais; sem preview remoto | Depende do tráfego; documentação sugere alvo de ~75.000 | Rate limits, Bot Fight Mode, reduzir superfícies | Docs e `docs/free-plan-traffic.md` | EXPECTED FREE — NOT MEASURED |
| Workers CPU | 10 ms/requisição | Hot path pequeno: auth/DB-lookup/redirect; QR é cold; preview local sem rede; PBKDF2 não usado | Body de 16 KiB tem custo de CPU não medido | Manter SHA-256; preview local; body caps; validar staging | Benchmark workerd de parede; não é CPU | EXPECTED FREE — NOT MEASURED |
| Workers memória | 128 MB/isolate | JSON 10 KiB; importação 320 KiB; formulário 16 KiB; QR; preview local | Buffer de 16 KiB é limitado, mas CPU/parse não medido | Body caps; preview local; sem parser remoto | `bounded-body` e testes | EXPECTED FREE — NOT MEASURED |
| Subrequests | 50/requisição | Preview local 0; Access JWKS ~1 no primeiro isolate; D1 queries < 50 por operação | Baixo | JWKS cache; sem fetch de preview | Código e testes | EXPECTED FREE — NOT MEASURED |
| D1 rows read | 5.000.000/dia | Redirect público 1; export ≤101; trash/search fazem scan; import cold | Grande Lixeira/busca pode consumir quota | Limitar páginas; evitar scans frequentes; sem migration nesta release | `EXPLAIN QUERY PLAN` local | EXPECTED FREE — NOT MEASURED |
| D1 rows written | 100.000/dia | 1 clique; 1 link + índices; import 100 links + índices | Importações repetidas podem aproximar o teto | Batch único; operação administrativa explícita | Teste de 100 senhas e docs D1 | EXPECTED FREE — NOT MEASURED |
| D1 storage | 500 MB/banco | Links/groups; sem métricas por visitante | Depende do volume de links | Export não é backup; usar D1 backup fora do app | Docs D1 | EXPECTED FREE — NOT MEASURED |
| Cloudflare Access | Free disponível para self-hosted | Uma aplicação/AUD para `/admin`, `/admin.html`, `/api`, `/api/*` | Configuração incorreta; não é cota | Seguir `docs/admin-auth.md`; policy Allow | Docs Access | VERIFIED FREE (operacional) |
| Static Assets | 20.000 arquivos/25 MB cada | 29 arquivos no bundle atual (logos, favicons, manifest, fontes e assets existentes) | Baixo | Manter apenas os assets finais | Dry-run: 29 arquivos | VERIFIED FREE |
| Worker size | 64 MiB | 391,62 KiB no dry-run | Baixo | Sem novas dependências grandes | `wrangler deploy --dry-run` | VERIFIED FREE |
| Cron Triggers | 5/account | Nenhum | Nenhum | Purge manual; sem cron | `wrangler.jsonc` e código | VERIFIED FREE |
| KV/R2/Queues/DO/Containers | free separado, não obrigatório | Nenhum binding/uso | Nenhum | Não introduzir | Configuração e greps | VERIFIED FREE (não usados) |
| WAF/rate limit premium | Não obrigatório | Rate limits em memória; WAF é opcional | Sem dependência | Bot Fight Mode/WAF gratuito quando disponível | Docs | VERIFIED FREE (não dependente) |
| Preview remoto | Sem egress pinado no Free | 0 no modo atual | SSRF/DNS rebinding se reintroduzido | Prévia local; bloqueio explícito | `src/link-preview.ts` e testes | BLOCKED |
| Prévia local | Sem rede/subrequests | 1 validação de URL, 0 DNS, 0 fetch | Nenhum SSRF; CPU trivial | Nenhuma | `src/link-preview.ts` e teste sem `fetch` | VERIFIED FREE |
| PBKDF2 lote 100 | 10 ms CPU | 100 x 100k ≈ 777 ms de parede local | Excede o orçamento provável | Manter SHA-256; decisão registrada | Benchmark workerd | BLOCKED |
| Hash salgado atual | 10 ms CPU | 1 SHA-256 + salt por senha; 100 hashes ≈ 15–33 ms de parede local | Risco residual de brute force offline; CPU baixo | Aceitação formal ou KDF futuro validado | `src/index.ts`; teste de 100 senhas | EXPECTED FREE — NOT MEASURED |

**Dependências REQUIRES PAID:** nenhuma obrigatória. O produto não exige Workers Paid, WAF premium, filas, KV, R2, Durable Objects, Containers, proxy externo ou API de terceiros. A única funcionalidade bloqueada é a prévia remota, substituída por comportamento local; PBKDF2 é uma decisão de segurança pendente, não uma dependência paga.

## Gate 5 — Regressões

| Validação | Resultado |
| --- | --- |
| `npm test` (Node 24) | **1.429 testes em 43 arquivos passaram** |
| `npm test` (Node 22, ambiente do CI) | **1.429 testes em 43 arquivos passaram** |
| `./node_modules/.bin/tsc --noEmit` | **Passou** |
| `wrangler deploy --dry-run` | **Passou**; 391,62 KiB, 29 assets, bundle inclui o HTML do Admin |
| `npm audit --audit-level=high` | **0 vulnerabilidades** |
| `npm audit --omit=dev --audit-level=high` | **0 vulnerabilidades** |
| `npm ci --dry-run` | **Passou**; scripts nativos bloqueados pelo ambiente local, sem impacto nos testes |
| `git diff --check` | **Passou** |
| Revisão independente | Sem bypass crítico residual; apontou apenas ajustes documentais e de robustez, tratados ou registrados |

A suíte cobre JWT assinado, cookie/assertion Access, ausência de `Origin`/marker, API key, formulário cross-site, path codificado, 301 legado, sessão, importação, restauração, multipart, limites, concorrência, grupo órfão, export por contagem, 100 senhas protegidas, path sem D1 e busca `LIKE`. Hashes e sessões publicados continuam compatíveis; não há migration, reset de senha ou alteração de D1 remoto.

### Reconciliação da contagem de testes

A execução anterior do patch tinha **1.404** testes. O gate começou com **1.385** e termina com **1.429** após os testes adicionais deste gate; a diferença final é **25**. A causa é integralmente identificável:

- **28 testes removidos:** o antigo `test/link-preview-security.spec.ts` exercitava o transporte remoto que não existe mais. Eram 12 casos de URL maliciosa, 11 casos de resposta DNS A/AAAA e 5 testes de alias, redirect, metadata, limite de HTML e deadline. Manter esses testes exigiria reintroduzir a superfície SSRF removida; eles foram substituídos pelo contrato local.
- **9 testes adicionados na substituição:** 3 testes da prévia local (sem DNS/fetch, URL/domínio, entrada inválida) e 6 testes de segurança/remediação (path codificado, preview sem D1, teto LIKE, export por contagem de links, 301+A/B legado e importação de 100 senhas protegidas).
- **3 testes adicionais neste gate:** o limite de 16 KiB do formulário público com senha prática de 4.000 bytes, a regra Wrangler `Text` adicionada por merge a um `wrangler.local.jsonc` antigo e a integração runtime de `submitLinkForm` com `adminFetch`.
- **4 testes de identidade visual:** logos finais, favicons, referências de HTML/CSS/manifest e ausência de nomes de origem.
- **2 testes de tipografia:** fontes variáveis self-hosted, licença OFL e ausência de requisição a terceiros.
- **1 teste de garantia operacional:** migrations `0004`/`0005` explícitas no `AI-START.md` para instalação nova, upgrade e preparo local.
- **3 testes de identidade da release:** versão `3.3.0` em package/lockfile, docs correntes sem alegar publicação e identidade publicada `3.2.1` preservada.
- **29 testes do aviso de atualização:** comparação SemVer, estados, falhas 403/404/429, timeout, cache/backoff, coalescência, 401, URL oficial, ausência de D1, redirect público sem GitHub e rendering seguro.
- **2 testes de saturação do rate limit:** expiração da janela e teto/evicção em 4.096 entradas, sem expor chaves.
- Resultado: `1.404 − 28 + 53 = 1.429`. Nenhum teste de autenticação, CSRF, redirect, senha, grupo, QR, portabilidade ou D1 foi removido sem substituto; os 28 removidos cobriam código deliberadamente eliminado.

A revisão independente encontrou uma divergência documental (o relatório anterior descrevia um preview remoto que o código final já não tinha), status antigo de auditoria/testes, uma inconsistência de path codificado e, na segunda passagem, dois bloqueios: o formulário principal do Admin não passava pelo helper CSRF e um `wrangler.local.jsonc` antigo podia remover a regra `Text` do Admin. O primeiro foi corrigido com `submitLinkForm(..., { fetchImpl: adminFetch })` e teste runtime do header; o segundo com merge aditivo da regra e teste dedicado. O path recebeu guarda e teste; a documentação foi reconciliada. Também registrou como residuais a A-02, o custo do body de 16 KiB e a ausência de fluxo local de Access; o teste de saturação dos mapas de rate limit foi adicionado neste fechamento. Esses pontos estão delimitados abaixo.

## Riscos residuais e decisões

- **A-02 — hash sem KDF lento:** mantido por compatibilidade e orçamento Free. Um vazamento de D1/backup permite brute force offline; um vazamento completo do D1 já expõe os destinos. A mitigação definitiva exige staging com CPU real, rollback de dois formatos e proteção contra pass-the-hash. **Risco residual aceito formalmente para a 3.3.0**; reavaliar em uma futura versão, especialmente com autenticação nativa.
- **Preview remoto:** desativado, com aviso no Admin e documentação. A reintrodução exige egress fixado ao IP conectado e validação de borda; não é uma dependência paga, mas é uma redução funcional que requer decisão de produto.
- **Body público de 16 KiB:** limitado e testado, mas o custo de leitura/parse em CPU real do Free não foi medido. Pode ser reduzido se o produto aceitar um teto de senha menor.
- **Rate limits de API/redirect:** mapas em memória com limpeza periódica, teto de 4.096 chaves, evicção da mais antiga em saturação e teste dedicado de expiração/saturação. A evicção é best-effort e um atacante distribuído pode resetar contadores; WAF/Bot Fight Mode continua recomendado.
- **Desenvolvimento local:** não há bypass embutido; o Admin local exige um JWT de teste/staging. A documentação explica o fluxo e a API key não abre o HTML.
- **Borda real:** Access, alias de assets, `workers.dev`/preview URLs, D1 remoto, CPU real e navegador específico não foram testados; a validação é local/staging.
- **Versionamento:** o pacote continua 3.2.1 e a tag `v3.2.1` está congelada. Uma publicação com estas mudanças exige nova versão/tag e atualização de README/CHANGELOG/RELEASE_NOTES; não mova nem republique a tag existente.
- **Identidade visual:** `logo.png` e `logo-light.png` finais, favicons derivados apenas do símbolo e manifest estão documentados e cobertos por teste; não há arquivos de origem `*-new` no bundle.
- **Leitura legada de 301:** `GET /api/links` pode devolver o `redirect_type` persistido (301) de um link protegido antigo, enquanto Admin, export e resposta pública usam o 302 efetivo. O comportamento público é seguro; clientes da API devem considerar o 302 efetivo.

## Handoff operacional

- Em instalações derivadas, preservar `public/.assetsignore` com `/admin.html` e a regra Wrangler `Text` que inclui `**/public/admin.html`. A sincronização local agora acrescenta esse glob a uma regra `Text` existente; confirme no config efetivamente usado. Validar login, mutações, `/admin`, `/admin/`, `/admin.html` e aliases codificados/case/trailing slash em staging.
- Configurar Access na mesma aplicação/AUD para `/admin`, `/admin.html`, `/api` e `/api/*`; manter o cookie path desligado; considerar `SameSite=Lax`/`Strict` e Binding Cookie como defesa adicional, sem depender deles no lugar do header CSRF.
- Desligar `workers_dev` e `preview_urls` na configuração privada de uma instalação real quando não forem necessários; eles não são requisito do produto.
- Para links protegidos legados com 301 já armazenado, distribuir um novo slug se o cache do cliente for relevante; o Worker não revoga cache de terceiros. Preservar `PASSWORD_SESSION_SECRET` de alta entropia mantém sessões em curso.
- Antes de reabrir preview remoto ou PBKDF2, usar um Worker de staging isolado, sem dados reais, e registrar CPU/rows/subrequests observados. Não executar `npm run deploy` nem D1 remoto neste gate.

## Arquivos principais alterados

- Autenticação/CSRF/worker: `src/index.ts`, `src/bounded-body.ts`, `src/link-preview.ts`.
- Portabilidade: `src/portability.ts`, `src/portability-import.ts`.
- Admin: `public/admin.html`, `public/admin-theme.js`, `public/admin.js`, `public/.assetsignore`.
- Configuração/CI: `wrangler.jsonc`, `package.json`, `package-lock.json`, `.github/workflows/test.yml`, `.github/workflows/close-pr.yml`, `vitest.config.mts`, `test/tsconfig.json`.
- Testes/fixtures: `test/security-remediation.spec.ts`, `test/link-preview-security.spec.ts`, `test/fixtures/`, e ajustes nos testes de regressão.
- Documentação: este arquivo, `docs/admin-auth.md`, `docs/architecture.md`, `docs/password-links.md`.

O relatório foi produzido em modo local. Nenhum commit, push, tag, release, deploy ou operação D1 remota foi realizado.

---

Release sob avaliação: 3.2.1 · Tag: v3.2.1 · Criado por Vitor Faustino - vitorfaustino.com.br
