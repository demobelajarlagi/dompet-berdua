"use client";

import { useState } from "react";
import { catat } from "@/app/actions";
import { isian, labelIsian, tombolUtama } from "@/components/kartu";

type Kat = { id: string; nama: string; pos: "living" | "saving" | "playing" };

const NAMA_POS = { living: "Living", saving: "Saving", playing: "Playing" } as const;
const JENIS = [
  { id: "keluar", label: "Uang keluar" },
  { id: "masuk", label: "Uang masuk" },
  { id: "pindah", label: "Pindah uang" },
] as const;

export function FormCatat({ kategori, hariIni }: { kategori: Kat[]; hariIni: string }) {
  const [jenis, setJenis] = useState<"keluar" | "masuk" | "pindah">("keluar");
  return (
    <form action={catat} className="mt-4 space-y-3">
      <fieldset>
        <legend className="sr-only">Jenis</legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
          {JENIS.map((j) => (
            <label
              key={j.id}
              className={`cursor-pointer rounded-lg px-2 py-2 text-center text-sm font-semibold ${
                jenis === j.id ? "bg-card shadow-sm" : "text-mute"
              }`}
            >
              <input
                type="radio"
                name="jenis"
                value={j.id}
                checked={jenis === j.id}
                onChange={() => setJenis(j.id)}
                className="sr-only"
              />
              {j.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="jumlah" className={labelIsian}>Jumlah (Rp)</label>
        <input id="jumlah" name="jumlah" inputMode="numeric" autoComplete="off" placeholder="50000" required className={isian} />
      </div>

      {jenis === "keluar" && (
        <div>
          <label htmlFor="kategori" className={labelIsian}>Kategori</label>
          <select id="kategori" name="kategori" required defaultValue="" className={isian}>
            <option value="" disabled>Pilih kategori</option>
            {(["living", "saving", "playing"] as const).map((p) => (
              <optgroup key={p} label={NAMA_POS[p]}>
                {kategori.filter((k) => k.pos === p).map((k) => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="keterangan" className={labelIsian}>Keterangan (boleh kosong)</label>
        <input id="keterangan" name="keterangan" maxLength={120} autoComplete="off" className={isian} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label htmlFor="tanggal" className={labelIsian}>Tanggal</label>
          <input id="tanggal" name="tanggal" type="date" defaultValue={hariIni} required className={isian} />
        </div>
        <div className="min-w-0">
          <label htmlFor="sumberDana" className={labelIsian}>Sumber dana</label>
          <select id="sumberDana" name="sumberDana" defaultValue="bersama" className={isian}>
            <option value="bersama">Bersama</option>
            <option value="suami">Suami</option>
            <option value="istri">Istri</option>
          </select>
        </div>
      </div>

      <button type="submit" className={tombolUtama}>Simpan</button>
    </form>
  );
}
