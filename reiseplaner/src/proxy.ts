import { NextResponse, type NextRequest } from "next/server";
import { checkBasic } from "./lib/auth.ts";

// Schützt UI und Lese-API per Basic Auth. Webhook (eigenes Bearer-Token),
// Manifest, Icons, Service Worker und statische Assets sind ausgenommen.
export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD ?? "";
  if (!password) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("APP_PASSWORD ist nicht gesetzt.", { status: 503 });
    }
    return NextResponse.next();
  }
  if (checkBasic(req.headers.get("authorization"), password)) return NextResponse.next();
  return new NextResponse("Anmeldung erforderlich.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Reiseplaner", charset="UTF-8"' },
  });
}

export const config = {
  matcher: [
    "/((?!api/import-shortcut|_next/static|_next/image|manifest.webmanifest|sw.js|offline.html|icons/).*)",
  ],
};
