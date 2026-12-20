-- Guarda en la conversación quién fue el último humano (asesora/vendedor) que respondió al cliente,
-- para mostrarlo en la lista de chats de ventas sin consultar todos los mensajes.
-- cnv_detalle_conversacion.ultimo_humano = { nombre, usuario_id, en }

create or replace function comun_agentes.agc_fn_registrar_ultimo_humano()
returns trigger
language plpgsql
security definer
set search_path = comun_agentes, public
as $$
declare
  v_nombre text;
begin
  if new.msg_origen <> 'ASESORA_HUMANA' or new.msg_eliminado_en is not null then
    return new;
  end if;
  v_nombre := nullif(btrim(coalesce(new.msg_autor_nombre, '')), '');
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{ultimo_humano}',
           jsonb_build_object(
             'nombre', coalesce(v_nombre, cnv_detalle_conversacion->'ultimo_humano'->>'nombre', 'Equipo'),
             'usuario_id', new.msg_autor_usuario_id,
             'en', new.msg_creado_en
           ),
           true
         )
   where cnv_id = new.msg_conversacion_id;
  return new;
end;
$$;

drop trigger if exists trg_agc_mensaje_ultimo_humano on comun_agentes.agc_mensaje;
create trigger trg_agc_mensaje_ultimo_humano
  after insert on comun_agentes.agc_mensaje
  for each row
  when (new.msg_origen = 'ASESORA_HUMANA')
  execute function comun_agentes.agc_fn_registrar_ultimo_humano();

-- Carga inicial con el último mensaje humano de cada conversación.
update comun_agentes.agc_conversacion c
   set cnv_detalle_conversacion = jsonb_set(
         coalesce(c.cnv_detalle_conversacion, '{}'::jsonb),
         '{ultimo_humano}',
         jsonb_build_object('nombre', u.nombre, 'usuario_id', u.usuario_id, 'en', u.en),
         true
       )
  from (
    select distinct on (m.msg_conversacion_id)
           m.msg_conversacion_id as conversacion_id,
           coalesce(nullif(btrim(m.msg_autor_nombre), ''), 'Equipo') as nombre,
           m.msg_autor_usuario_id as usuario_id,
           m.msg_creado_en as en
      from comun_agentes.agc_mensaje m
     where m.msg_origen = 'ASESORA_HUMANA'
       and m.msg_eliminado_en is null
     order by m.msg_conversacion_id, m.msg_creado_en desc
  ) u
 where c.cnv_id = u.conversacion_id
   and (c.cnv_detalle_conversacion->'ultimo_humano'->>'en') is null;
