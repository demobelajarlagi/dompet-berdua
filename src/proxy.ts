import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { decideAccess } from "@/lib/access";

export default auth((req) => {
  const decision = decideAccess(
    req.nextUrl.pathname,
    Boolean(req.auth),
    req.nextUrl.search,
  );
  if (decision.action === "redirect") {
    return NextResponse.redirect(new URL(decision.to, req.nextUrl));
  }
  if (decision.action === "unauthorized") {
    return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  }
});

export const config = {
  // Lewati berkas statis supaya CSS, JS, dan gambar tidak ikut diperiksa.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
