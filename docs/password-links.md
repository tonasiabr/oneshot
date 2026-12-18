# Password-Protected Links

## Como funciona

Quando `password_hash` está configurado para um slug:
- `GET /:slug` retorna gate HTML de senha
- `POST /:slug` valida senha e redireciona em caso de sucesso

## Segurança

- Senha é armazenada como hash com salt
- Sessão curta via cookie `HttpOnly` (`Max-Age=300`) assinado com HMAC SHA-256
- `PASSWORD_SESSION_SECRET` não é obrigatório para o produto inteiro, mas é obrigatório para o recurso de links protegidos por senha
- `PASSWORD_SESSION_SECRET` deve ser tratado como `Secret`, nao como `Text` em `vars`
- sem `PASSWORD_SESSION_SECRET`, API e admin recusam criar ou atualizar um link para adicionar senha
- links protegidos legados sem `PASSWORD_SESSION_SECRET` falham fechados com HTTP 503 (sem redirect e sem cookie de sessão); 503 indica configuração pendente no servidor, não senha incorreta nem link inexistente
- `API_KEY` não é fallback de `PASSWORD_SESSION_SECRET`; as responsabilidades dos secrets são separadas
- Rate limit de tentativa por slug com chave derivada de IP apenas em memória (5/min)
- Geracao recomendada:

```bash
openssl rand -hex 32
```

### Patch local do gate de segurança

No [patch de remediação](security-remediation-3.2.1.md), links com senha usam 302 em criação, edição, restauração, importação e redirecionamento público. O export também registra o 302 efetivo de um link protegido legado. Gate, falha de senha, desbloqueio e redirecionamento com sessão enviam `Cache-Control: no-store`. A ordem do lifecycle permanece válida para links expirados e agendados.

O POST público aceita até 16 KiB, inclusive em multipart e transferências sem `Content-Length` confiável. Acima disso responde 413 antes de consultar o D1 ou verificar a senha. O teto cobre formulários comuns e senhas práticas; uma senha legada cujo corpo codificado exceda 16 KiB precisa ser redefinida para um valor menor. Os hashes existentes não são reescritos e a verificação/sessão continuam compatíveis. Na gravação e no desbloqueio, espaços nas extremidades são descartados.

O Admin orienta senhas com pelo menos 12 caracteres (`minlength`), mas a API mantém compatibilidade com clientes existentes e não rejeita senhas curtas nesta revisão. Hashes legados curtos continuam verificando normalmente; uma política mínima obrigatória exigiria uma decisão de produto e atualização dos fluxos de API/importação.

O Worker não consegue revogar um 301 já armazenado no navegador ou em outro cache. Para um link afetado, o operador pode distribuir um novo slug protegido. Se o destino exigir proteção independente, controle o acesso também no próprio destino.

### PBKDF2 e o Cloudflare Free

A migração para PBKDF2 não foi aplicada nesta revisão; a A-02 é um risco residual **aceito formalmente para a 3.3.0** e não uma vulnerabilidade tecnicamente corrigida. A reavaliação fica para uma evolução futura, especialmente a autenticação nativa. O ensaio em `workerd` local, com a data de compatibilidade do projeto, mediu apenas tempo de parede: uma derivação de 100.000 iterações ficou entre 7 e 8 ms; 600.000 iterações entre 45 e 65 ms; e 100 derivações de 100.000 iterações levaram cerca de 777 ms. O plano Free publica **10 ms de CPU por requisição**, e o tempo de parede não prova o CPU cobrado na borda. Uma importação de até 100 senhas com KDF lento não cabe nesse orçamento, e não existe um formato parcial que preserve a atomicidade sem transferir segredo ou verifier ao cliente.

Por isso, os hashes existentes e novos continuam no formato salgado compatível, e o risco residual de brute force offline permanece documentado no relatório do gate. Qualquer migração futura deve ser validada em staging isolado para criação, verificação, rehash e lote de 100 senhas, com rollback capaz de ler os dois formatos; não basta medir macOS/Node. [Limites do Workers](https://developers.cloudflare.com/workers/platform/limits/). [Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).


## Fluxo

1. Criar ou editar link com `password`
2. Compartilhar URL curta normalmente
3. Usuário informa senha na página de gate
4. Redirect para destino

## Limitação atual

Sessões são curtas e assinadas localmente. O rate limit é apenas em memória do isolate e não substitui uma camada de borda. Não há persistência de tentativas, IPs ou hashes estáveis de IP.

---

Release atual publicada: 3.2.1 · Tag: v3.2.1
Criado por Vitor Faustino - vitorfaustino.com.br
