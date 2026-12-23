# Chats Tinkay — la IA no responde a mensajes de solo agradecimiento — 2026-12-23

## Caso
Alvaro Hernandez: chat cerrado por Kleber («Consulta informativa resuelta») tras confirmar la
entrega. El cliente respondió «gracias por todo»; el chat se reabrió en BOT_ACTIVO (regla de IA
activa al reabrir) y Carolina (ARIA) contestó «¿Para qué fecha lo necesitaría?», innecesario.
`CORTE_BUCLE_DESPEDIDA` no aplicó: solo corta despedidas cuando la IA se despidió en los
últimos 5 minutos y no reconoce «gracias».

## Cambio
- `omnicanal.ts`: `esMensajeSoloCortesia(texto)` (exige palabra de gratitud; rechaza preguntas,
  cifras y cualquier palabra fuera de una lista de cortesía; «ok», «sí», «listo», «perfecto» y
  «excelente» NO cuentan, porque pueden ser un «sí» a la IA). Nuevo tipo de alerta
  `MENSAJE_CORTESIA` con etiqueta «🙏 Agradece».
- `acciones-omnicanal.ts` (webhook YCloud, paso 5.10, solo `negocio === "tinkay"`): tras la
  consolidación de ráfaga, si el texto es solo cortesía y no hay foto/audio/documento/ubicación/
  botón, no se invoca ARIA; se guarda la alerta para el vendedor (fusionar datos de venta +
  broadcast). La notificación normal del mensaje al equipo ya se envió antes.
- `cortesia-omnicanal.test.ts`: casos positivos y negativos.

## Nota
Tras el reclamo de ráfaga queda `ia_respondiendo_desde`; si el cliente escribe algo nuevo en los
75 s siguientes, la IA espera hasta ~15 s antes de responder (comportamiento existente).
Facebook/Instagram (`com_fn_omnicanal_responder_meta_con_aria`) no cambian.
