-- ============================================================================
-- Migración: 20261202000003_audio_stt_reutilizar_token_estudio_ia.sql
-- Descripción:
--   Unifica el token de OpenRouter / IA: enlaza `ari_stt_secreto_id` al mismo
--   secreto de Vault ya configurado en Estudio IA (`ari_estudio_ia_secreto_id`)
--   para que la transcripción de notas de voz (WhatsApp/Meta) reutilice la
--   misma clave de OpenRouter sin duplicar variables ni secretos.
-- ============================================================================

update comun_configuracion.cfg_aria
set
  ari_stt_secreto_id = ari_estudio_ia_secreto_id,
  ari_actualizado_en = now()
where ari_estudio_ia_secreto_id is not null
  and ari_stt_secreto_id is null
  and ari_eliminado_en is null;
