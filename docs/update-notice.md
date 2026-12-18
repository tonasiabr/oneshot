# Aviso de atualização

A área **Atualizações** do Admin é informativa. Ela consulta a última release estável pública do repositório oficial e compara com a versão instalada. O recurso não atualiza o BoltLink, não executa Git, não altera o repositório, não aplica migrations e não inicia deploy.

A última release publicada é a **3.2.1** (tag `v3.2.1`). A release **3.3.0** inclui este recurso.

## Onde fica

No rodapé, as informações ficam em dois grupos flexíveis: produto (`© 2026 · v3.3.0 ↻ · Privacidade`) e autoria/fuso (`Criado por: Vitor Faustino · São Paulo`). A versão é o ponto de acesso e segue a tipografia, a opacidade e o espaçamento do rodapé. O fuso é exibido de forma amigável, preservando o valor IANA original em `title`/`aria-label` e aceitando outras configurações. Um indicador discreto em azul/ciano aparece somente quando existe uma release estável mais nova; uma versão candidata ou uma consulta indisponível mantêm o rodapé neutro.

Clicar na versão abre o Offcanvas **Atualizações**, com a versão instalada, a última versão estável, a situação, **Verificar atualizações**, **Ver novidades** e **Como atualizar**. A primeira consulta acontece uma vez por sessão de página, depois do carregamento do Admin, sem bloquear a interface; abrir o Offcanvas reutiliza o resultado e o cache do servidor. O botão manual repete a verificação respeitando cache/backoff. Não há polling, banner ou alerta no rodapé.

## Estados exibidos

| Estado | Comportamento |
| --- | --- |
| `up-to-date` | A versão instalada é igual à última release estável; o painel informa que não há versão mais recente. |
| `update-available` | A release remota é maior; a versão é destacada e **Ver novidades** aponta para a release oficial. |
| `ahead` | A versão instalada é maior que a última release (candidata ou desenvolvimento); nenhuma atualização falsa é oferecida. |
| `unavailable` | A consulta falhou ou a resposta era inválida; a versão instalada é preservada e o operador pode tentar novamente depois. |

**Ver novidades** só é exibido quando o servidor devolve uma URL de release oficial validada. **Como atualizar** aponta para [upgrading.md](upgrading.md).

## Fonte oficial

A única fonte é:

```text
https://api.github.com/repos/vitorgfaustino/boltlink/releases/latest
```

A resposta é tratada como dados, nunca como HTML. A consulta:

- aceita apenas release pública e estável; `draft` e `prerelease` são rejeitados;
- compara versões por SemVer numérico, sem usar `published_at` para decidir qual é maior;
- rejeita tags malformadas (`v3.4`, `v03.4.0`, sufixos de prerelease) e versões com mais de três partes;
- valida `html_url` como `https://github.com/vitorgfaustino/boltlink/releases/tag/<tag>`; origem, repositório, protocolo, porta, query, fragmento e tag divergente são rejeitados;
- devolve apenas `currentVersion`, `latestVersion`, `status`, `releaseUrl` e `checkedAt`.

A versão instalada vem de `package.json` no runtime; não há uma segunda constante manual.

## Endpoint

`GET /api/update-check` reutiliza o mesmo boundary administrativo de `/api` (Cloudflare Access ou `API_KEY`). Ele não aceita URL, host ou destino do usuário, não segue redirects (`redirect: "manual"`), usa timeout de 3 segundos e lê no máximo 64 KiB de JSON (`application/json`). A rota não usa D1, não registra IP, fingerprint ou corpo da resposta, não recebe token do GitHub e não adiciona binding, migration ou serviço externo.

O endpoint usa cache em memória **por isolate**:

- sucesso: 6 horas;
- falha de rede, JSON inválido, 404 ou resposta inesperada: 5 minutos;
- 403/429: 15 minutos, ou `Retry-After`/`X-RateLimit-Reset` limitado a 1 hora;
- requisições paralelas são coalescidas em uma única consulta;
- cliques repetidos dentro da janela devolvem o resultado em cache, sem nova chamada ao GitHub.

Esse cache não é global: cada isolate pode fazer a própria consulta depois de um cold start, e não existe garantia de uma única chamada entre todas as instâncias. O operador pode repetir a verificação manualmente quando a janela permitir.

## Atualização

O aviso não instala nem publica nada. Para atualizar, cada instalação segue [upgrading.md](upgrading.md): preserva `wrangler.local.jsonc`, bindings, secrets e dados; aplica migrations pendentes pelo próprio `npm run deploy`; e valida o Worker depois. A cadeia `0000`–`0006` é preservada e **MIGRATION_0007 = NOT REQUIRED**.

## Cloudflare Free

O recurso usa `fetch` externo apenas no endpoint administrativo, sob demanda. Não exige Workers Paid, WAF premium, KV, R2, Queues, Durable Objects, banco adicional, GitHub Token ou API paga. A consulta é opcional e não afeta redirects públicos, links protegidos, A/B, Smart Routing, QR Code ou a Lixeira.

## Falhas e privacidade

Quando o GitHub está indisponível, limitando taxa ou devolvendo dados inválidos, o Admin mostra uma mensagem discreta, mantém a versão instalada e não bloqueia nenhuma outra operação. A resposta remota não é registrada em log; a aplicação continua sem persistir IP, `User-Agent`, dispositivo ou fingerprint.

## Verificação

Os testes ficam em `test/update-check.spec.ts`, `test/updates-ui.spec.ts` e no bloco `update notice endpoint` de `test/security-remediation.spec.ts`. Eles cobrem versões iguais, remotas maiores, instância à frente, `3.10.0` vs `3.9.0`, 404, 403/429, timeout, JSON inválido, prerelease, tag malformada, cache, cliques repetidos, 401, URL oficial, ausência de D1 e ausência de consulta no redirect público.
