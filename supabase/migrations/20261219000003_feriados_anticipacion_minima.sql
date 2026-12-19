-- ==============================================================================
-- FERIADOS CON ANTICIPACIÓN MÍNIMA Y ESCALAMIENTO HUMANO DESDE WEBHOOK
-- (Revisión chat d9407982 — Tinkay)
--   1. Agrega her_dias_anticipacion_min y her_permite_entrega_hoy a
--      comun_comercio.com_horario_especial_reparto.
--   2. Siembra Navidad (12-25) y Año Nuevo (01-01) como feriados anuales
--      recurrentes para Tinkay: 2 días de anticipación mínima, sin entrega hoy,
--      mismas franjas A/B/C (sin hora exacta).
--   3. Crea RPC comun_comercio.com_fn_omnicanal_escalar_humano_webhook para
--      cambiar cnv_estado_atencion a 'ESCALADO_HUMANO' al silenciar la IA.
-- NOTA: No ejecutar en producción sin aprobación explícita del PR.
-- ==============================================================================

alter table comun_comercio.com_horario_especial_reparto
  add column if not exists her_dias_anticipacion_min integer,
  add column if not exists her_permite_entrega_hoy boolean not null default true;

comment on column comun_comercio.com_horario_especial_reparto.her_dias_anticipacion_min is
  'Días calendario mínimos de anticipación requeridos para agendar entrega (NULL = sin restricción).';
comment on column comun_comercio.com_horario_especial_reparto.her_permite_entrega_hoy is
  'Indica si se permite ofrecer entrega para el mismo día o entrega inmediata en este feriado.';

-- Semilla recurrente anual (ANUAL_MES_DIA) para Tinkay: 25 de diciembre y 1 de enero
insert into comun_comercio.com_horario_especial_reparto (
  her_negocio,
  her_codigo,
  her_nombre,
  her_tipo_recurrencia,
  her_mes_dia,
  her_cerrado_total,
  her_permitir_hora_exacta,
  her_dias_anticipacion_min,
  her_permite_entrega_hoy,
  her_franjas,
  her_nota_cliente,
  her_activo
)
values
  (
    'tinkay',
    'navidad_anual',
    'Navidad (25 de diciembre)',
    'ANUAL_MES_DIA',
    '12-25',
    false,
    false,
    2,
    false,
    '[
      {"id":"nav_a","codigo":"A","etiqueta":"A) 09:00 - 13:00","horaInicio":"09:00","horaFin":"13:00","activo":true},
      {"id":"nav_b","codigo":"B","etiqueta":"B) 13:00 - 17:00","horaInicio":"13:00","horaFin":"17:00","activo":true},
      {"id":"nav_c","codigo":"C","etiqueta":"C) 17:00 - 20:00","horaInicio":"17:00","horaFin":"20:00","activo":true}
    ]'::jsonb,
    'Por ser feriado, el 25 de diciembre solo hacemos entregas agendadas con 2 días de anticipación.',
    true
  ),
  (
    'tinkay',
    'anio_nuevo_anual',
    'Año Nuevo (1 de enero)',
    'ANUAL_MES_DIA',
    '01-01',
    false,
    false,
    2,
    false,
    '[
      {"id":"an_a","codigo":"A","etiqueta":"A) 09:00 - 13:00","horaInicio":"09:00","horaFin":"13:00","activo":true},
      {"id":"an_b","codigo":"B","etiqueta":"B) 13:00 - 17:00","horaInicio":"13:00","horaFin":"17:00","activo":true},
      {"id":"an_c","codigo":"C","etiqueta":"C) 17:00 - 20:00","horaInicio":"17:00","horaFin":"20:00","activo":true}
    ]'::jsonb,
    'Por ser feriado, el 1 de enero solo hacemos entregas agendadas con 2 días de anticipación.',
    true
  )
on conflict (her_negocio, her_codigo) do update set
  her_nombre = excluded.her_nombre,
  her_tipo_recurrencia = excluded.her_tipo_recurrencia,
  her_mes_dia = excluded.her_mes_dia,
  her_cerrado_total = excluded.her_cerrado_total,
  her_permitir_hora_exacta = excluded.her_permitir_hora_exacta,
  her_dias_anticipacion_min = excluded.her_dias_anticipacion_min,
  her_permite_entrega_hoy = excluded.her_permite_entrega_hoy,
  her_franjas = excluded.her_franjas,
  her_nota_cliente = excluded.her_nota_cliente,
  her_activo = true,
  her_actualizado_en = now(),
  her_eliminado_en = null;

-- RPC para pasar una conversación a ESCALADO_HUMANO desde el webhook al silenciar la IA
create or replace function comun_comercio.com_fn_omnicanal_escalar_humano_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token inválido o conversación no especificada.');
  end if;

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = 'ESCALADO_HUMANO',
         cnv_motivo_escalamiento = coalesce(nullif(btrim(coalesce(p_motivo, '')), ''), cnv_motivo_escalamiento),
         cnv_actualizado_en = now()
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_aria.ari_negocio
     and cnv_eliminado_en is null;

  return jsonb_build_object('ok', true, 'estadoAtencion', 'ESCALADO_HUMANO');
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_escalar_humano_webhook(text, uuid, text) from public, anon;
grant execute on function comun_comercio.com_fn_omnicanal_escalar_humano_webhook(text, uuid, text) to authenticated, service_role;
