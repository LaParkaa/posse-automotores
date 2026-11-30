-- Precio interno: el precio real que maneja el equipo, visible solo en el panel admin.
-- Separado de precio_texto, que es lo que ve el cliente en la web y en el bot y puede
-- seguir diciendo "Consultá precio" aunque el interno ya este cargado.
-- Correr en el SQL Editor de Supabase sobre el proyecto de Posse.

alter table public.vehiculos_posse
  add column if not exists precio_interno text;

-- Igual que sale_price, sale_notes, key_image_url y patente (ver schema-posse-panel.sql):
-- no se agrega al grant de columnas del rol anon, asi el precio interno nunca llega
-- al navegador del cliente ni al catalogo que usa el bot.
