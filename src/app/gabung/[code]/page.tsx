import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { getDb } from "@/db";
import { gabungKeluarga } from "@/app/actions";
import { Galat, Halaman, isian, labelIsian, tombolUtama } from "@/components/kartu";
import { getMembership, previewInvitation } from "@/lib/household";
import { LABEL_PERAN, pesanKeluarga } from "@/lib/household-messages";

const STATUS_KE_GALAT = {
  used: "INVITATION_USED",
  expired: "INVITATION_EXPIRED",
  full: "HOUSEHOLD_FULL",
  not_found: "INVALID_INVITATION",
} as const;

async function Isi({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ galat?: string }>;
}) {
  await connection(); // sesi, tanggal, dan acak: hanya saat ada permintaan, bukan saat prerender
  const [{ code }, { galat }, session] = await Promise.all([params, searchParams, auth()]);
  const userId = session?.user?.id;
  if (!userId) return null; // proxy sudah mengarahkan ke /masuk dan kembali ke sini
  const db = getDb();

  if (await getMembership(db, userId)) {
    return (
      <>
        <Galat pesan={pesanKeluarga("ALREADY_MEMBER")} />
        <p className="mt-3">
          <Link href="/" className="font-semibold text-accent underline">
            Ke beranda
          </Link>
        </p>
      </>
    );
  }

  const preview = await previewInvitation(db, code);
  if (preview.status !== "valid") {
    return (
      <>
        <Galat pesan={pesanKeluarga(STATUS_KE_GALAT[preview.status])} />
        <p className="mt-3">
          <Link href="/" className="font-semibold text-accent underline">
            Ke beranda
          </Link>
        </p>
      </>
    );
  }

  const namaAwal = session.user.name?.split(" ")[0] ?? "";
  return (
    <>
      <p className="mt-2 text-sm text-mute">
        Kamu diundang ke <b className="text-ink">{preview.householdName}</b> sebagai{" "}
        <b className="text-ink">{LABEL_PERAN[preview.invitedRole]}</b>. Masuk sebagai{" "}
        {session.user.email}.
      </p>
      <Galat pesan={pesanKeluarga(galat)} />
      <form action={gabungKeluarga} className="mt-4 space-y-3">
        <input type="hidden" name="kode" value={code} />
        <div>
          <label htmlFor="namaTampilan" className={labelIsian}>Nama tampilan</label>
          <input id="namaTampilan" name="namaTampilan" required maxLength={40} defaultValue={namaAwal} className={isian} />
        </div>
        <button type="submit" className={tombolUtama}>Gabung ke keluarga</button>
      </form>
    </>
  );
}

export default function GabungPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ galat?: string }>;
}) {
  return (
    <Halaman>
      <Suspense fallback={<p className="mt-2 text-sm text-mute">Memuat…</p>}>
        <Isi params={params} searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
