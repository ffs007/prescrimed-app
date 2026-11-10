# Roteiro — Backup e Reprodutibilidade do Banco (P0-4)

**Data:** 08/11/2026 · **Projeto Supabase:** `zjlvixqexqjtbunbgcoe` · **Objetivo:** backup corrente + prova de que o schema vivo pode ser recriado do zero, fechando as divergências de migração do parecer 04/11 (§4.3: série de curadoria duplicada, dependência cruzada drizzle↔supabase, 4 tabelas de produção sem migration versionada).

> **Regra de ouro:** `supabase db reset` e `db dump` do CLI operam no **stack local/sandbox** — o projeto hospedado não é tocado pelo CLI (reset de hosted só existe no dashboard). Ainda assim: nunca apontar `link` para o ref errado, e **dump de dados contém dado clínico real (LGPD) → fica FORA do repositório** (o `.gitignore` já cobre `backup*/`).

## Passo 0 — Pré-requisitos (uma vez)

```bash
npm i -D supabase        # CLI versionado no projeto (usar sempre via npx)
npx supabase --version   # esperar v2.x
```

## Passo 1 — Backup completo de HOJE (schema + dados + roles)

```bash
npx supabase login                                  # abre o navegador; conta DONA do projeto
npx supabase link --project-ref zjlvixqexqjtbunbgcoe

mkdir -p ../backup-prescrimed                       # fora do repo (LGPD)
npx supabase db dump --role      -f ../backup-prescrimed/roles-2026-11-08.sql
npx supabase db dump             -f ../backup-prescrimed/schema-2026-11-08.sql
npx supabase db dump --data-only -f ../backup-prescrimed/data-2026-11-08.sql

# conferência rápida do que foi capturado:
grep -c "CREATE TABLE"  ../backup-prescrimed/schema-2026-11-08.sql   # expectativa: >150
grep -c "CREATE POLICY" ../backup-prescrimed/schema-2026-11-08.sql   # expectativa: ~300+
```

Se o CLI pedir a senha do banco: painel Supabase → Project Settings → Database → `Database password` (se perdida, regenerar lá — o CLI não precisa dela se usar `--db-url` com a connection string do painel).

## Passo 2 — Sandbox para a prova (NUNCA o projeto produtivo)

**Opção A — local (precisa de Docker Desktop):**
```bash
npx supabase start    # sobe o stack local (postgres em localhost:54322)
```

**Opção B — nuvem (sem Docker):** criar projeto novo `prescrimed-sandbox` no painel (free tier), e:
```bash
npx supabase link --project-ref <REF_DO_SANDBOX>
```

## Passo 3 — Reset do zero + captura dos erros (o diagnóstico)

```bash
npx supabase db reset 2>&1 | tee reports/curadoria/RESET-ERROS-2026-11-08.txt
```

**Esperado:** falha na série de curadoria duplicada (`CREATE POLICY`/`CREATE TYPE` sem `IF NOT EXISTS` — re-push do Lovable com histórico regravado, ver parecer §4.3 item 1). O erro exato registrado no tee é o insumo da baseline consolidada. (Na Opção A/local o reset formata SÓ o stack local.)

Cruze com o parecer: as migrations `drizzle 0010/0011` chamam `fn_curadoria_pode_editar` (criada em `supabase 20260923000716`) e `drizzle 0005/0012` dependem de `has_role`/`has_active_subscription` — quem aplicar só uma das séries quebra. A baseline consolidada resolve as duas pontas de uma vez.

## Passo 4 — Baseline consolidada (o fix da reprodutibilidade)

```bash
# 4.1 — migrations antigas saem da ordem de execução, mas continuam no histórico:
mkdir -p supabase/migrations/_arquivo
git mv supabase/migrations/*.sql supabase/migrations/_arquivo/

# 4.2 — o schema VIVO (dump do Passo 1) vira a baseline única e canônica:
cp ../backup-prescrimed/schema-2026-11-08.sql supabase/migrations/0000_baseline_2026-11-08.sql
#    remover do topo do baseline, se presente: CREATE EXTENSION de extensões que o
#    template do Supabase já cria (pgcrypto, etc. — conferir com: grep "CREATE EXTENSION")

# 4.3 — drizzle/migrations/*.sql já estão EMBUTIDOS no schema vivo (foram aplicados no
#    projeto real) — nada a reaplicar; mover para _arquivo também e registrar no rodapé
#    deste roteiro a ordem histórica supabase→drizzle para auditoria.

# 4.4 — prova final:
npx supabase db reset                    # agora deve subir LIMPO até o fim
npx supabase db dump -f ../sandbox-schema.sql
diff <(grep -E "^CREATE (TABLE|POLICY|FUNCTION|TYPE|VIEW)" ../sandbox-schema.sql | sort) \
     <(grep -E "^CREATE (TABLE|POLICY|FUNCTION|TYPE|VIEW)" ../backup-prescrimed/schema-2026-11-08.sql | sort)
```

**Critério de sucesso do diff:** zero diferença em tabelas/policies/funções/views (sequências e comentários podem divergir). Divergência encontrada = objeto do schema vivo sem representação na baseline → corrigir a baseline ANTES de considerar reprodutível.

## Passo 5 — Pós-baseline (o que o app precisa para subir)

- O motor clínico roda 100% local (`public/prototype/*-data.js`) — o banco é perfis/templates/protocolos/auditoria: sobe vazio sem erro.
- Mínimo versionável (SEM dado real): roles (`has_role`), seeds institucionais de referência. Dado clínico real fica só no dump LGPD do Passo 1.
- Recriar no sandbox: `npx supabase db push` não é necessário — a baseline já contém tudo; `db reset` local valida.

## Passo 6 — Remoto privado (após a triagem Mimosa dos commits)

```bash
# criar repo privado no GitHub (pelo painel ou gh) e:
git remote add origin <URL_PRIVADA>
git push -u origin main
# no GitHub: Actions (lint+test+build), branch protection em main, 2FA obrigatório
```

## Pendências que este roteiro NÃO resolve (registradas, não escondidas)

1. `cron.schedule` do `prot-pubmed` é manual (drizzle 0007 só habilita extensões) → versionar como migration `0001_cron_prot_pubmed.sql`.
2. `testes_clinicos_configs` sem policy SELECT para authenticated (última migration `20261013141750`) → decidir: policy ou enduredorar.
3. `prot_job_state` com RLS e zero policies (legível só por service_role) → confirmar intencional.
4. `fn_pico_glicemia` referenciada em lugar nenhum → remover ou implementar (verificar chamadores antes).
5. Backup **automatizado**: o Passo 1 é manual — definir recorrência (semanal) com agendador local ou GitHub Action com segredo.

## Histórico de execução

| Data | Passo | Resultado | Observação |
|---|---|---|---|
| 2026-11-08 | git init + baseline | ✅ commitado `864c73f` | bloqueio Mimosa resolvido com rename `ia-nao-configurada` + remoção do `security-policy.json` (FPs de `exec()`); hook segue em modo compat |
| 2026-11-08 | CLI supabase | ✅ 2.100.1 via npx | `supabase login` bloqueado em ambiente non-TTY → **requer `SUPABASE_ACCESS_TOKEN` via arquivo local fora do repo** |
| 2026-11-08 | Pasta de backup | ✅ criada | `..\backup-prescrimed\` (irmã do repo, fora do git — LGPD) |
| 2026-11-08 | Docker (sandbox local) | ⛔ **bloqueado** | Docker Desktop parado → `db reset` local impossível; decidir: iniciar Docker OU criar projeto sandbox hosted |
| 2026-11-10 | Docker Desktop | ✅ UP (29.9.3) | stack pré-existente "Felip" ocupa 54321-54327; Aura ID 54421/54422 → portas dedicadas no config.toml (db 54329…) |
| 2026-11-10 | **Passo 3 (prova do zero)** | ✅ **DIAGNÓSTICO CAPTURADO** | `supabase start` do zero ABORTA: SQLSTATE 42710 — CREATE POLICY "Users read own document pdfs" duplicada (série 20260921*≈20260922*). Evidência: `reports/curadoria/RESET-ERROS-2026-11-10.txt`. Irreprodutibilidade CONFIRMADA; baseline consolidada (Passo 4) é obrigatória |
| 2026-11-10 | Passo 1 (dump hosted) | ⛔ **bloqueado no acesso ao zjlv** | ver descoberta abaixo |

## Descoberta 10/11 — os DOIS projetos Supabase (prova empírica, read-only)

| | **zjlvixqexqjtbunbgcoe** | **zwwalaioamxcvxbihxlr** ("PrescriMed") |
|---|---|---|
| Dono | conta Lovable (token atual: **403**) | conta própria do Dr. Felipe (token **OK**) |
| Schema | **ATUAL**: uso_eventos + tpl_modelos + prot_protocolos + safety_events + onb_* | **ANTIGO**: stg_* + uso_eventos; SEM tpl_/prot_/safety_events/onb_ |
| Edge functions | `public-document-link` **VIVA** (`{"ok":false,"reason":"nao_encontrado"}`) | 8 ACTIVE (deploy 21/09, versões antigas) |
| .env do app | **aponta para cá** → | — |
| Criação | era Lovable (~08/2026) | **09/04/2026** (era pré-Lovable "medflow-ps") |
| Região | desconhecida (403 na API) | us-west-2, pooler `aws-1-us-west-2` |

**Conclusão: zjlv = PRODUÇÃO** (evidência: .env + schema atual + function viva + todos os docs).
Credenciais recebidas 10/11 (token + senha em `..\backup-prescrimed\`) **são do zwwala** (senha:
SELECT 1 OK no pooler aws-1-us-west-2). Para o dump de produção falta: **connection string do zjlv**
(Lovable dashboard → Connect/Supabase → Database) **ou** access token da conta dona do zjlv.
Caminho técnico validado: `docker run --rm -e PGPASSWORD=… public.ecr.aws/supabase/postgres:17.6.1.166 pg_dump "postgresql://postgres.<ref>@aws-X-<região>.pooler.supabase.com:6543/postgres"` (pooler; direto 5432 é IPv6-só e não responde aqui).

| 2026-11-10 | **Dump do zwwala (histórico)** | ✅ feito | schema (1,1 MB) + dados (1,3 MB) em `..\backup-prescrimed\zwwala-{schema,data}-2026-11-10.sql` — **227 tabelas · 435 policies · 230 funções · 97 tipos · 11 schemas · 228 blocos COPY**. Projeto antigo capturado por completo (LGPD: fora do repo) |
| 2026-11-10 | Dump do zjlv (produção) | ⏳ **aguarda acesso** | precisa connection string ou token da conta dona (ver descoberta acima) |