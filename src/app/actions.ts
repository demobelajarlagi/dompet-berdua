"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "@/db";
import {
  acceptInvitation,
  createHousehold,
  createInvitation,
  HouseholdError,
} from "@/lib/household";
import { createHouseholdInput, joinInput } from "@/lib/validation";

// Server action bisa dipanggil langsung lewat POST, jadi sesi diperiksa di sini juga.
async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) redirect("/masuk");
  return session.user.id;
}

function codeOf(e: unknown): string {
  if (e instanceof HouseholdError) return e.code;
  // Hanya jenis galatnya yang dicatat, bukan isi data keluarga.
  console.error("Galat tak terduga di server action:", (e as Error)?.name);
  return "GALAT_SERVER";
}

export async function buatKeluarga(formData: FormData) {
  const userId = await requireUserId();
  const parsed = createHouseholdInput.safeParse({
    name: formData.get("nama"),
    role: formData.get("peran"),
    displayName: formData.get("namaTampilan"),
  });
  if (!parsed.success) redirect("/?galat=DATA_TIDAK_VALID");

  let galat: string | null = null;
  try {
    await createHousehold(getDb(), { userId, ...parsed.data });
  } catch (e) {
    galat = codeOf(e);
  }
  redirect(galat ? `/?galat=${galat}` : "/");
}

export async function buatUndangan() {
  const userId = await requireUserId();
  let galat: string | null = null;
  try {
    await createInvitation(getDb(), userId);
  } catch (e) {
    galat = codeOf(e);
  }
  redirect(galat ? `/?galat=${galat}` : "/");
}

export async function gabungKeluarga(formData: FormData) {
  const userId = await requireUserId();
  const parsed = joinInput.safeParse({
    code: formData.get("kode"),
    displayName: formData.get("namaTampilan"),
  });
  if (!parsed.success) {
    const kode = String(formData.get("kode") ?? "");
    redirect(`/gabung/${encodeURIComponent(kode)}?galat=DATA_TIDAK_VALID`);
  }

  let galat: string | null = null;
  try {
    await acceptInvitation(getDb(), { userId, ...parsed.data });
  } catch (e) {
    galat = codeOf(e);
  }
  redirect(
    galat
      ? `/gabung/${encodeURIComponent(parsed.data.code)}?galat=${galat}`
      : "/",
  );
}
