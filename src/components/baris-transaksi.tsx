"use client";

import { useState } from "react";
import { hapus, ubahKategori } from "@/app/actions";

export type Opsi = { id: string; nama: string; pos: "living" | "saving" | "playing" };

const NAMA_POS = { living: "Living", saving: "Saving", playing: "Playing" } as const;

/** Pilihan kategori yang langsung tersimpan saat diganti. Hanya untuk uang keluar dan pindah. */
export function PilihKategori({
  id,
  nilai,
  kategori,
  kembali,
}: {
  id: string;
  /** Id kategori saat ini, atau "pindah". */
  nilai: string;
  kategori: Opsi[];
  kembali: string;
}) {
  return (
    <form action={ubahKategori} className="min-w-0 flex-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kembali" value={kembali} />
      <select
        name="kategori"
        aria-label="Kategori"
        defaultValue={nilai}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full min-w-0 rounded-xl border border-line bg-card px-2 py-1.5 text-sm"
      >
        {(["living", "saving", "playing"] as const).map((p) => (
          <optgroup key={p} label={NAMA_POS[p]}>
            {kategori
              .filter((k) => k.pos === p)
              .map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
          </optgroup>
        ))}
        <option value="pindah">Pindah uang (bukan pengeluaran)</option>
      </select>
    </form>
  );
}

/** Hapus dengan konfirmasi: klik pertama meminta kepastian, klik kedua menghapus. */
export function TombolHapus({ id, kembali }: { id: string; kembali: string }) {
  const [yakin, setYakin] = useState(false);
  if (!yakin) {
    return (
      <button
        type="button"
        onClick={() => setYakin(true)}
        className="rounded-xl border border-line px-3 py-1.5 text-sm font-semibold text-bad"
      >
        Hapus
      </button>
    );
  }
  return (
    <form action={hapus} className="flex gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kembali" value={kembali} />
      <button type="submit" className="rounded-xl bg-bad px-3 py-1.5 text-sm font-semibold text-white">
        Yakin hapus?
      </button>
      <button
        type="button"
        onClick={() => setYakin(false)}
        className="rounded-xl border border-line px-3 py-1.5 text-sm font-semibold"
      >
        Batal
      </button>
    </form>
  );
}
