-- ============================================================================
-- Migración: 20261223000005_logistica_fechas_especiales_rangos_7_14_21.sql
-- Propósito:
--   Configurar las 4 fechas especiales de Tinkay en `cfg_negocio`
--   (`logistica.horariosReparto.fechasEspeciales`) con los 2 rangos:
--   A) 07:00 - 14:00 y B) 14:00 - 21:00 (editables desde /panel/logistica):
--     1. San Valentín (14 de febrero, ANUAL_MES_DIA 02-14)
--     2. Día de la Mujer (8 de marzo, ANUAL_MES_DIA 03-08)
--     3. Día de la Madre Ecuador (2.º domingo de mayo, SEGUNDO_DOMINGO_MAYO)
--     4. Flores Amarillas (21 de septiembre, ANUAL_MES_DIA 09-21)
-- ============================================================================

update comun_configuracion.cfg_negocio
   set cfg_detalle_configuracion = jsonb_set(
     coalesce(cfg_detalle_configuracion, '{}'::jsonb),
     '{logistica,horariosReparto,fechasEspeciales}',
     '[
       {
         "id": "san_valentin",
         "nombre": "San Valentín (14 de Febrero)",
         "tipoRecurrencia": "ANUAL_MES_DIA",
         "mesDia": "02-14",
         "fechaInicio": null,
         "fechaFin": null,
         "cerradoTotal": false,
         "permitirHoraExacta": false,
         "franjas": [
           {"id": "sv_a", "codigo": "A", "etiqueta": "A) 07:00 - 14:00", "horaInicio": "07:00", "horaFin": "14:00", "activo": true, "cupoMaximo": null},
           {"id": "sv_b", "codigo": "B", "etiqueta": "B) 14:00 - 21:00", "horaInicio": "14:00", "horaFin": "21:00", "activo": true, "cupoMaximo": null}
         ],
         "notaCliente": "Por alta demanda de San Valentín, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
         "activo": true
       },
       {
         "id": "dia_de_la_mujer",
         "nombre": "Día de la Mujer (8 de Marzo)",
         "tipoRecurrencia": "ANUAL_MES_DIA",
         "mesDia": "03-08",
         "fechaInicio": null,
         "fechaFin": null,
         "cerradoTotal": false,
         "permitirHoraExacta": false,
         "franjas": [
           {"id": "dmj_a", "codigo": "A", "etiqueta": "A) 07:00 - 14:00", "horaInicio": "07:00", "horaFin": "14:00", "activo": true, "cupoMaximo": null},
           {"id": "dmj_b", "codigo": "B", "etiqueta": "B) 14:00 - 21:00", "horaInicio": "14:00", "horaFin": "21:00", "activo": true, "cupoMaximo": null}
         ],
         "notaCliente": "Por alta demanda del Día de la Mujer, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
         "activo": true
       },
       {
         "id": "dia_de_la_madre_ec",
         "nombre": "Día de la Madre Ecuador (2.º domingo de Mayo)",
         "tipoRecurrencia": "SEGUNDO_DOMINGO_MAYO",
         "mesDia": null,
         "fechaInicio": null,
         "fechaFin": null,
         "cerradoTotal": false,
         "permitirHoraExacta": false,
         "franjas": [
           {"id": "dmd_a", "codigo": "A", "etiqueta": "A) 07:00 - 14:00", "horaInicio": "07:00", "horaFin": "14:00", "activo": true, "cupoMaximo": null},
           {"id": "dmd_b", "codigo": "B", "etiqueta": "B) 14:00 - 21:00", "horaInicio": "14:00", "horaFin": "21:00", "activo": true, "cupoMaximo": null}
         ],
         "notaCliente": "Por alta demanda del Día de la Madre, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
         "activo": true
       },
       {
         "id": "flores_amarillas",
         "nombre": "Flores Amarillas (21 de Septiembre)",
         "tipoRecurrencia": "ANUAL_MES_DIA",
         "mesDia": "09-21",
         "fechaInicio": null,
         "fechaFin": null,
         "cerradoTotal": false,
         "permitirHoraExacta": false,
         "franjas": [
           {"id": "fa_a", "codigo": "A", "etiqueta": "A) 07:00 - 14:00", "horaInicio": "07:00", "horaFin": "14:00", "activo": true, "cupoMaximo": null},
           {"id": "fa_b", "codigo": "B", "etiqueta": "B) 14:00 - 21:00", "horaInicio": "14:00", "horaFin": "21:00", "activo": true, "cupoMaximo": null}
         ],
         "notaCliente": "Por alta demanda de Flores Amarillas, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
         "activo": true
       }
     ]'::jsonb,
     true
   ),
   cfg_actualizado_en = now()
 where cfg_negocio = 'tinkay';
