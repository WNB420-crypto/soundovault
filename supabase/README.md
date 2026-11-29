# SoundoVault Supabase Setup

## 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) → New project
2. Name: `soundovault`
3. Save your **Project URL** and **anon key** (you'll need these for Railway Variables)
4. Save your **service role key** (for Edge Functions — keep this secret)

## 2. Run Migrations

In the Supabase SQL editor, run these in order:

```
supabase/migrations/001_schema.sql
supabase/migrations/002_rls.sql
supabase/migrations/003_triggers.sql
```

Or use Supabase CLI:
```bash
supabase db push
```

## 3. Create Craig's Admin Account

1. Go to Supabase → Authentication → Users → Invite user
2. Enter Craig's email, send invite
3. After Craig sets password, run this in SQL editor:
```sql
update auth.users 
set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
where email = 'your-email@domain.com';
```

## 4. Deploy Edge Functions

```bash
supabase functions deploy sync-artist
supabase functions deploy send-contract
supabase functions deploy docuseal-webhook
```

## 5. Set Edge Function Secrets

```bash
supabase secrets set SOUNDOVAULT_SYNC_SECRET=<generate-random-string>
supabase secrets set DOCUSEAL_API_TOKEN=<from-docuseal>
supabase secrets set DOCUSEAL_TEMPLATE_ID=<from-docuseal>
```

## 6. Railway Variables for soundovault-app

Add these in Railway → soundovault-app → Variables:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## 7. Railway Variables for vnc-radio-app

Add these in Railway → vnc-radio-app → Variables:
```
SOUNDOVAULT_SYNC_URL=https://your-project.supabase.co/functions/v1/sync-artist
SOUNDOVAULT_SYNC_SECRET=<same value as edge function secret>
```

## 8. DocuSeal Setup

1. Deploy DocuSeal on Railway (see `docuseal/` service or use cloud.docuseal.co)
2. Create contract template with variables: `{{artist_name}}`, `{{artist_email}}`, `{{date}}`, `{{effective_date}}`
3. Note your Template ID and API Token
4. Set as edge function secrets (step 5 above)
