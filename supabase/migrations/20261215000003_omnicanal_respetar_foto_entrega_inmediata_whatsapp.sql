-- ============================================================================
-- Migración: 20261215000003_omnicanal_respetar_foto_entrega_inmediata_whatsapp.sql
-- Propósito:
--   Blindar `com_fn_interno_despachar_whatsapp_ycloud_linea` para que NUNCA
--   sobrescriba la fotografía real de un arreglo de Entrega Inmediata
--   (`/entrega-inmediata/`) con la foto de una variante homónima del catálogo
--   regular (como ocurrió con `Abanico/Canasta XL` a $45).
-- ============================================================================

do $$
declare
  v_oid oid;
  v_def text;
  v_old text := 'v_img_variante := null;
          begin
            select nullif(btrim(coalesce(v.var_detalle_variante->>''portada_url'', '''')), '''')
            into v_img_variante';
  v_new text := 'v_img_variante := null;
          if coalesce(v_img_tarjeta_final, '''') !~* ''/entrega-inmediata/'' then
          begin
            select nullif(btrim(coalesce(v.var_detalle_variante->>''portada_url'', '''')), '''')
            into v_img_variante';
  v_end_old text := 'if v_img_variante is not null then
            v_img_tarjeta_final := v_img_variante;
          end if;';
  v_end_new text := 'if v_img_variante is not null then
            v_img_tarjeta_final := v_img_variante;
          end if;
          end if;';
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'comun_comercio'
    and p.proname = 'com_fn_interno_despachar_whatsapp_ycloud_linea'
  limit 1;

  if v_oid is not null then
    v_def := pg_get_functiondef(v_oid);
    if position('/entrega-inmediata/' in v_def) = 0
       and position(v_old in v_def) > 0
       and position(v_end_old in v_def) > 0 then
      v_def := replace(v_def, v_old, v_new);
      v_def := replace(v_def, v_end_old, v_end_new);
      execute v_def;
    end if;
  end if;
end;
$$;
