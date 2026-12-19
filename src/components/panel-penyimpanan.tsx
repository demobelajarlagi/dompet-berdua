import { siapkanDb } from "@/app/actions";
import { tombolUtama } from "@/components/kartu";
import type { StatusPenyimpanan } from "@/lib/migrasi";

/** Penjelasan dan tindakan bila database belum bisa dipakai. Null bila sudah siap. */
export function PanelPenyimpanan({
  status,
  kembali,
}: {
  status: StatusPenyimpanan;
  kembali: string;
}) {
  if (status === "siap") return null;
  if (status === "perlu_disiapkan") {
    return (
      <div className="mt-4 rounded-xl bg-soft p-3 text-sm">
        <p className="font-semibold">Database sudah tersambung, tetapi belum disiapkan.</p>
        <p className="mt-1 text-mute">
          Tekan tombol di bawah sekali untuk membuat tabelnya. Aman ditekan ulang.
        </p>
        <form action={siapkanDb} className="mt-3">
          <input type="hidden" name="kembali" value={kembali} />
          <button type="submit" className={tombolUtama}>Siapkan database</button>
        </form>
      </div>
    );
  }
  return (
    <div className="mt-4 rounded-xl bg-soft p-3 text-sm">
      <p className="font-semibold">
        {status === "tanpa_database"
          ? "Database belum tersambung."
          : "Database tersambung tetapi tidak bisa dihubungi."}
      </p>
      <p className="mt-1 text-mute">
        Di Vercel buka proyek, tab Storage, buat database Postgres (Neon), lalu hubungkan ke
        proyek ini dan deploy ulang. Langkah lengkap ada di README, bagian &quot;Deploy ke Vercel&quot;.
      </p>
    </div>
  );
}
