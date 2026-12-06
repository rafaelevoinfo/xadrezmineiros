# Deploy no Dokploy (VPS)

A stack de produção é o `docker-compose.prod.yml`:

| Serviço | O que faz |
|---|---|
| `xadrez-db` | MySQL 8.4, dados no volume `xadrez-mysql-dados` (só na rede interna, sem porta publicada) |
| `xadrez-migrations` | roda `prisma migrate deploy` e termina; o app só sobe se ele sair com sucesso |
| `xadrez-app` | Next.js standalone na porta 3000, ligado à `dokploy-network` para o Traefik |

Os nomes têm prefixo `xadrez-` para não colidir com serviços de outros stacks na `dokploy-network`.

## Estado atual

Já publicado pela API do Dokploy (chave em `/root/.dokploy_token` no VPS): projeto **XadrezMineiros**,
compose `ljJvUKcWr2V59GpVIcdc9` (appName `xadrezmineiros-cih30j`), branch `feat/reescrita-nextjs`, autodeploy
ligado, domínio `xadrez.proximoturno.com.br` → `xadrez-app:3000`. Senhas do MySQL e `BETTER_AUTH_SECRET`
foram geradas no VPS e ficam só na aba Environment.

## 1. Criar o serviço no Dokploy (pela UI, se for refazer)

1. **Projects → Create Project**: `XadrezMineiros`.
2. Dentro do projeto: **Create Service → Compose**, nome `XadrezMineiros`, tipo **Docker Compose**.
3. Aba **General → Provider**:
   - **GitHub** (o app do Dokploy já está instalado na conta): repositório `xadrezmineiros`, branch `feat/reescrita-nextjs`.
     Se o repositório não aparecer na lista, o app do GitHub não tem acesso a ele: use o provider **Git** com
     `https://github.com/rafaelevoinfo/xadrezmineiros.git` (o repositório é público).
   - **Compose Path**: `./docker-compose.prod.yml`.
   - Salve.
4. Aba **Environment**: cole o conteúdo de `.env.production.example` preenchido.
   - `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `BETTER_AUTH_SECRET`: `openssl rand -hex 32` (um diferente para cada).
   - `GOOGLE_*` e `SMTP_*`: os mesmos valores do `.env` local.
   - Um `$` em qualquer valor vira `$$`.
5. Aba **Domains → Add Domain**:
   - Host `xadrez.proximoturno.com.br`, Path `/`
   - Service Name `xadrez-app`, Container Port `3000`
   - HTTPS ligado, Certificate **Let's Encrypt**
6. **Deploy**. Acompanhe em **Deployments**: o build leva alguns minutos; nos logs do
   `xadrez-migrations` deve aparecer `All migrations have been successfully applied.`
7. (Opcional) **General → Autodeploy** para publicar a cada push na branch.

## 2. Google

No Google Cloud Console, no mesmo ID do cliente OAuth usado em desenvolvimento, acrescente:

- Origem JavaScript: `https://xadrez.proximoturno.com.br`
- URI de redirecionamento: `https://xadrez.proximoturno.com.br/api/auth/callback/google`

Para qualquer pessoa conseguir entrar, a tela de consentimento precisa estar **publicada** (fora do modo Teste).

## 3. Primeiro admin

1. Crie sua conta normalmente pelo site (e-mail e senha ou Google).
2. No VPS, promova a conta (o Dokploy guarda o código em `/etc/dokploy/compose/<appName>/code`; o
   `<appName>` aparece na aba General, ex.: `xadrezmineiros-abc123`):

```bash
cd /etc/dokploy/compose/<appName>/code
docker compose -p <appName> -f docker-compose.prod.yml run --rm xadrez-migrations \
  "npx tsx scripts/criar-admin.ts --email seu@email.com"
```

Sem `--senha`, o script só promove uma conta que já existe.

## 4. Conferir

- `https://xadrez.proximoturno.com.br/` abre a página inicial e `/entrar` mostra "Entrar com Google".
- "Esqueci minha senha" chega por e-mail (sem `SMTP_HOST` o link só aparece nos logs do `xadrez-app`).

## Backup do banco

```bash
docker exec <appName>-xadrez-db-1 sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" xadrez' > xadrez-$(date +%F).sql
```
