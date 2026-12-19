import { after, NextRequest, NextResponse } from "next/server";
import { procesarWebhookYcloudOmnicanalAction } from "@eco/comercio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  return NextResponse.json({
    ok: true,
    servicio: "tinkay-ycloud-whatsapp-webhook",
    tokenPresente: Boolean(token),
  });
}

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const cuerpoRaw = await req.text();

  let payload: Record<string, unknown> = {};
  try {
    payload = cuerpoRaw ? (JSON.parse(cuerpoRaw) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido" }, { status: 400 });
  }

  const firmaHeader =
    req.headers.get("ycloud-signature") ?? req.headers.get("YCloud-Signature") ?? null;
  const origenTiendaUrl = (
    req.nextUrl?.origin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://tinkay-web.vercel.app"
  ).replace(/\/+$/, "");

  const res = await procesarWebhookYcloudOmnicanalAction({
    token,
    firmaHeader,
    cuerpoRaw,
    payload,
    origenTiendaUrl,
    ejecutarEnSegundoPlano: (tarea) => {
      // Cambio 14: medir cuánto tarda el procesamiento en segundo plano
      // (anti-ráfaga + contexto + ARIA + envío YCloud) para cada mensaje entrante.
      after(async () => {
        const inicioMs = Date.now();
        let ok = true;
        try {
          await tarea();
        } catch (e) {
          ok = false;
          throw e;
        } finally {
          console.info(
            JSON.stringify({
              evento: "webhook_ycloud_segundo_plano",
              ms: Date.now() - inicioMs,
              ok,
            })
          );
        }
      });
    },
  });

  return NextResponse.json(
    { ok: res.ok, accion: res.accion, error: res.error },
    { status: res.status }
  );
}
