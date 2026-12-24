# Tinkay TV (app de Android TV / Google TV)

App mínima, sin dependencias externas, que abre la pantalla del taller (`/tv-taller?key=…`). Hace lo siguiente:

- Aparece en el inicio del televisor con su banner, como YouTube o Netflix.
- Muestra la pantalla a pantalla completa, sin barra de navegador, y no deja que el televisor se apague ni entre en protector de pantalla.
- Reproduce la música sin tener que tocar la pantalla primero.
- Si se cae el internet, recarga sola cada 15 segundos.
- Si el navegador interno se cierra por falta de memoria, vuelve a abrir la página.
- Puede abrirse sola cuando el televisor se reinicia.

La pantalla es la página web de tinkay.net, así que **los cambios del taller no requieren actualizar la app**.

## Uso con el control remoto

| Botón | Qué hace |
|---|---|
| Flechas y OK | Igual que en el navegador: la página ya tiene navegación con el control |
| Atrás | Primero lo recibe la página, como «Escape», para cerrar una ventana o el buscador. Si la página no lo usa, vuelve atrás o abre el menú |
| Menú (si el control lo tiene) | Abre el menú: Seguir viendo · Recargar · Cambiar la clave del kiosco · Salir |

## Clave del kiosco

La primera vez, la app pide la clave del kiosco. La clave está en el panel de Tinkay, en el control remoto de la TV del taller, sección «Enlace Kiosco Smart TV», que debe estar activada. Son las 24 letras y números que van después de `key=`. También se puede pegar el enlace completo.

Para escribir fácil, use el teclado de la app **Google TV** del celular, que permite pegar. Si se regenera el enlace del kiosco, hay que poner la nueva clave desde Menú → «Cambiar la clave del kiosco».

La clave no va dentro del APK, por eso el APK se puede publicar sin riesgo en `https://www.tinkay.net/tv.apk`.

## Compilar

**GitHub Actions** (workflow «App Tinkay TV (APK)»): el archivo del workflow está en `ci/tinkay-tv-apk.yml`. Para activarlo, cópielo una vez a `.github/workflows/tinkay-tv-apk.yml` y haga commit (`cp apps/tinkay-tv-android/ci/tinkay-tv-apk.yml .github/workflows/`).

Desde entonces se ejecuta solo al cambiar esta carpeta, o a mano desde Actions → Run workflow. El APK queda como artefacto `tinkay-tv-apk`.

**Firma estable (recomendado):** con la misma llave, las actualizaciones se instalan encima de la versión anterior. Se configura una sola vez:

```bash
keytool -genkeypair -v -keystore tinkay-tv.jks -alias tinkaytv -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Tinkay TV, O=Tinkay Floristeria, L=Quito, C=EC"
# Guardar tinkay-tv.jks y su contraseña fuera del repositorio (respaldo)
base64 -w0 tinkay-tv.jks | gh secret set TINKAY_TV_KEYSTORE_B64
gh secret set TINKAY_TV_KEYSTORE_PASS          # pide la contraseña
gh secret set TINKAY_TV_KEY_ALIAS --body tinkaytv
```

En Windows (PowerShell), el base64 se saca con `[Convert]::ToBase64String([IO.File]::ReadAllBytes("tinkay-tv.jks"))`.

**Android Studio:** abrir esta carpeta y usar Build → Build APK(s).

## Publicar para instalar en la TV

```bash
gh run download --name tinkay-tv-apk --dir /tmp/tinkay-tv    # último build
cp /tmp/tinkay-tv/tinkay-tv.apk apps/tinkay-web/public/tv.apk
git add apps/tinkay-web/public/tv.apk && git commit -m "chore(tv): publicar APK Tinkay TV" && git push origin master
```

Después del despliegue en Vercel, el archivo queda en `https://www.tinkay.net/tv.apk`.

## Instalar en el televisor (Google TV)

1. Instale la app **Downloader** desde la Play Store del televisor.
2. Permita que Downloader instale apps:
   - En Google TV primero hay que activar el modo desarrollador: Ajustes → Sistema → Acerca de → presionar 7 veces «Compilación del SO de Android TV».
   - Luego: Ajustes → Apps → Seguridad y restricciones → Fuentes desconocidas → Downloader. El nombre exacto cambia según la marca.
3. En Downloader escriba `tinkay.net/tv.apk`, luego Ir → Instalar.
4. Abra **Tinkay TV**, escriba la clave del kiosco y marque «Abrir Tinkay TV cuando se encienda el televisor».
   - Si Android pide «Mostrar sobre otras apps», permítalo. Sin ese permiso la app no se abre sola al reiniciar, pero se abre normal desde el inicio.
   - Cuando el televisor solo pasa a reposo, al encenderlo vuelve a la última app abierta.
