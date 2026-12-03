-- ============================================================================
-- Migración: 20261203000001_audio_stt_modelo_openrouter_vigente.sql
-- Descripción:
--   Actualiza el modelo OpenRouter usado por `com_fn_omnicanal_transcribir_y_guardar_nota_voz`
--   de `google/gemini-2.5-flash` (retirado por OpenRouter) a `google/gemini-3.8-flash`
--   (modelo multimodal con entrada de audio vigente y económico en OpenRouter).
-- ============================================================================

do $$
declare
  v_def text;
begin
  select pg_get_functiondef('comun_comercio.com_fn_omnicanal_transcribir_y_guardar_nota_voz(text,uuid,uuid,text,text,text,text)'::regprocedure)
  into v_def;

  if v_def is not null and position('google/gemini-2.5-flash' in v_def) > 0 then
    v_def := replace(v_def, '''google/gemini-2.5-flash''', '''google/gemini-3.8-flash''');
    execute v_def;
  end if;
end;
$$;
