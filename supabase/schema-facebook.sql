-- Bot en Facebook (Messenger, incluidas las charlas que arrancan desde Marketplace).
-- Reusa las tablas del bot de Instagram (mismo motor, mismo formato de webhook de Meta):
-- esto solo agrega la columna que distingue de que canal vino cada mensaje.
-- Correr en el SQL Editor de Supabase, DESPUES de schema-instagram.sql y schema-instagram-reglas.sql,
-- y ANTES de desplegar el codigo que lee/escribe "canal" (si no, el panel de Instagram deja de leer
-- ig_mensajes hasta correr esto).

alter table public.ig_mensajes
  add column if not exists canal text not null default 'instagram' check (canal in ('instagram', 'facebook'));

create index if not exists ig_mensajes_canal_fecha_idx
  on public.ig_mensajes (canal, created_at desc);

-- Los leads de Facebook usan la misma columna instagram_id (el PSID de Facebook no colisiona con
-- los id de Instagram: son espacios de id distintos) y origen = 'facebook'. No hace falta ninguna
-- columna nueva en "leads": origen ya es texto libre (ver schema-instagram.sql).
