import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth, signOut } from "@/auth";
import { getDb } from "@/db";
import { Galat, Halaman, isian, labelIsian, tombolBiasa, tombolUtama } from "@/components/kartu";
import { SalinTautan } from "@/components/salin-tautan";
import { buatKeluarga, buatUndangan } from "@/app/actions";
import {
  getActiveInvitation,
  getMembership,
  listMembers,
  MAX_MEMBERS,
} from "@/lib/household";
import { LABEL_PERAN, pesanKeluarga } from "@/lib/household-messages";

async function asalAlamat(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// Sesi, keluarga, dan searchParams dibaca per permintaan, jadi dibungkus Suspense.
async function Beranda({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>;
}) {
  await connection(); // sesi, tanggal, dan acak: hanya saat ada permintaan, bukan saat prerender
  const [{ galat }, session] = await Promise.all([searchParams, auth()]);
  const userId = session?.user?.id;
  if (!userId) return null; // proxy sudah mengarahkan ke /masuk
  const db = getDb();
  const me = await getMembership(db, userId);
  const pesan = pesanKeluarga(galat);

  const keluar = (
    <form
      className="mt-6"
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/masuk" });
      }}
    >
      <button type="submit" className={tombolBiasa}>
        Keluar
      </button>
    </form>
  );

  if (!me) {
    const namaAwal = session.user.name?.split(" ")[0] ?? "";
    return (
      <>
        <p className="mt-2 text-sm text-mute">
          Masuk sebagai {session.user.email}. Buat keluarga baru, lalu undang
          pasangan. Kalau pasangan sudah membuat keluarga, minta tautan
          undangannya dan buka tautan itu.
        </p>
        <Galat pesan={pesan} />
        <form action={buatKeluarga} className="mt-4 space-y-3">
          <div>
            <label htmlFor="nama" className={labelIsian}>Nama keluarga</label>
            <input id="nama" name="nama" required maxLength={60} placeholder="Keluarga Budi dan Sari" className={isian} />
          </div>
          <div>
            <label htmlFor="peran" className={labelIsian}>Peran kamu</label>
            <select id="peran" name="peran" required className={isian} defaultValue="">
              <option value="" disabled>Pilih peran…</option>
              <option value="suami">Suami</option>
              <option value="istri">Istri</option>
            </select>
          </div>
          <div>
            <label htmlFor="namaTampilan" className={labelIsian}>Nama tampilan</label>
            <input id="namaTampilan" name="namaTampilan" required maxLength={40} defaultValue={namaAwal} className={isian} />
          </div>
          <button type="submit" className={tombolUtama}>Buat keluarga</button>
        </form>
        {keluar}
      </>
    );
  }

  const anggota = await listMembers(db, me.household.id);
  const penuh = anggota.length >= MAX_MEMBERS;
  const undangan = penuh ? null : await getActiveInvitation(db, me.household.id);
  const tautan = undangan ? `${await asalAlamat()}/gabung/${undangan.code}` : null;

  return (
    <>
      <p className="mt-2 text-sm text-mute">Masuk sebagai {session.user.email}.</p>
      <Galat pesan={pesan} />
      <h2 className="mt-4 text-base font-bold">{me.household.name}</h2>
      <ul className="mt-2 space-y-1">
        {anggota.map((a) => (
          <li key={a.id} className="flex items-center gap-2 text-sm">
            <i
              aria-hidden="true"
              className={`block h-3 w-3 rounded-full ${a.role === "suami" ? "bg-suami" : "bg-istri"}`}
            />
            <span className="font-semibold">{a.displayName}</span>
            <span className="text-mute">
              {LABEL_PERAN[a.role]}
              {a.id === me.member.id ? " (kamu)" : ""}
            </span>
          </li>
        ))}
      </ul>

      {penuh ? (
        <p className="mt-4 text-sm text-good">
          Suami dan istri sudah tergabung di keluarga ini.
        </p>
      ) : (
        <div className="mt-4">
          <p className="text-sm text-mute">
            Pasangan belum bergabung. Buat tautan undangan, lalu kirim lewat chat.
          </p>
          {tautan ? <SalinTautan tautan={tautan} /> : null}
          <form action={buatUndangan} className="mt-2">
            <button type="submit" className={tautan ? tombolBiasa : tombolUtama}>
              {tautan ? "Buat tautan baru" : "Buat tautan undangan"}
            </button>
          </form>
          {tautan ? (
            <p className="mt-1 text-xs text-mute">
              Membuat tautan baru membatalkan tautan yang lama.
            </p>
          ) : null}
        </div>
      )}
      {keluar}
    </>
  );
}

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>;
}) {
  return (
    <Halaman>
      <Suspense fallback={<p className="mt-2 text-sm text-mute">Memuat…</p>}>
        <Beranda searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
