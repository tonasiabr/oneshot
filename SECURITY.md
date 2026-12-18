# Segurança

## Regras mínimas

- nunca versionar segredos, tokens, `.env`, `.dev.vars` ou `wrangler.local.jsonc`
- nunca publicar valores reais de `API_KEY`, `PASSWORD_SESSION_SECRET`, `TEAM_DOMAIN` ou `POLICY_AUD`
- manter o painel administrativo protegido por Cloudflare Access em produção
- usar `API_KEY` apenas para automações internas em `/api` e `/api/*`
- não persistir IP, hash de IP, `Referer`, `User-Agent`, país, `stats`, `last_clicked_at` ou `notes`
- manter payload JSON limitado a 10KB

## Escopo de proteção atual

- `/admin`, `/admin.html`, `/api` e `/api/*` são rotas autenticadas
- o redirect público `/:slug` permanece aberto por definição
- o Worker valida o JWT do Access com JWKS remoto
- na tag publicada `v3.2.1`, admin e API falham fechados fora de `localhost` até que Access ou `API_KEY` válido esteja configurado; na release `3.3.0`, o bypass de loopback foi removido e qualquer hostname exige Access ou `API_KEY`
- o HTML do Admin é servido pelo Worker; `public/` é a origem dos assets públicos; `API_KEY` autentica somente `/api/*`, mutações com cookie Access exigem CSRF e o CSP não permite scripts inline

## Aviso de atualização

- `GET /api/update-check` exige a mesma autenticação administrativa de `/api` (Cloudflare Access ou `API_KEY`) e não é chamado por redirects públicos.
- A consulta usa somente `https://api.github.com/repos/vitorgfaustino/boltlink/releases/latest`, sem URL fornecida pelo usuário, sem seguir redirect, com timeout de 3 s e limite de 64 KiB de JSON.
- Nenhum token do GitHub é enviado; a resposta não é registrada em log e a rota não usa D1, IP, `User-Agent` persistido ou fingerprint.
- A resposta é validada (release estável, tag SemVer e `html_url` oficial) e pode ser descartada como indisponível.
- O cache é em memória por isolate (6 h de sucesso; 5 min de falha; 15 min ou `Retry-After` para 403/429), com coalescência de chamadas. Detalhes em [docs/update-notice.md](docs/update-notice.md).

## Logs e observabilidade

- `observability.enabled` fica `false` por padrão no template público
- `upload_source_maps` fica `false` por padrão
- se o operador ativar Workers Logs, Logpush ou outra telemetria, isso passa a ser responsabilidade operacional dele

## Segredos e configuração

- use `wrangler secret put API_KEY` para segredos reais
- use `wrangler secret put PASSWORD_SESSION_SECRET` antes de criar links protegidos por senha; `API_KEY` não é fallback desse segredo
- use `.dev.vars` apenas localmente
- trate `wrangler.jsonc` como template público
- trate `wrangler.local.jsonc` como configuração privada

## D1 e jurisdição

- D1 já documenta jurisdição na criação do banco
- se o operador precisar restringir o banco a uma região, crie o banco com `--jurisdiction=eu`
- essa escolha só pode ser feita na criação do banco

## Evolução recomendada

- mover rate limits públicos para Cloudflare WAF Rate Limiting Rules
- manter ambientes separados por estágio
- testar negação de acesso do admin em CI

## Patch local do gate de segurança 3.2.1

- o bypass de autenticação por `localhost`/loopback foi removido; o Admin exige JWT Access em qualquer hostname
- mutações por cookie/JWT do Access exigem `Origin` exato e `X-BoltLink-CSRF: 1`; a API key Bearer é a autenticação explícita de automação
- a prévia remota de metadados foi substituída por prévia local sem DNS/fetch; a redução está registrada em `docs/security-remediation-3.2.1.md`
- corpos de API são limitados antes do parse; o POST público de senha tem teto de 16 KiB
- a migração para PBKDF2 não foi aplicada porque o lote de 100 senhas não cabe no orçamento de CPU do Workers Free; o hash salgado compatível permanece e a **A-02 é um risco residual aceito formalmente para a 3.3.0**, não uma vulnerabilidade tecnicamente corrigida
- `npm test`, `tsc --noEmit` e `npm audit --audit-level=high` são gates do CI; nenhuma dependência de produção está vulnerável

---

Release publicada: 3.2.1 · Tag: v3.2.1
Release 3.3.0 · Tag: v3.3.0 (gate de publicação)
Criado por Vitor Faustino - vitorfaustino.com.br
