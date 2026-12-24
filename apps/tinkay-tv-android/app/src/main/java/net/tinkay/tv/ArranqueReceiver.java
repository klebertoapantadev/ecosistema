package net.tinkay.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Abre Tinkay TV cuando el televisor termina de encender (si así se configuró). */
public class ArranqueReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String accion = intent == null ? null : intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(accion)
                && !"android.intent.action.QUICKBOOT_POWERON".equals(accion)) {
            return;
        }
        if (!Preferencias.estaConfigurada(context) || !Preferencias.abrirAlEncender(context)) {
            return;
        }
        Intent abrir = new Intent(context, MainActivity.class);
        abrir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            context.startActivity(abrir);
        } catch (RuntimeException ignorada) {
            // Android puede bloquear la apertura si no se dio el permiso «Mostrar sobre otras apps»
        }
    }
}
