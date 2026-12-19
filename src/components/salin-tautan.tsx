"use client";

import { useState } from "react";

export function SalinTautan({ tautan }: { tautan: string }) {
  const [tersalin, setTersalin] = useState(false);
  return (
    <div className="mt-2">
      <label htmlFor="tautan" className="mb-1 block text-xs font-semibold text-mute">
        Tautan undangan (sekali pakai, berlaku 7 hari)
      </label>
      <input
        id="tautan"
        readOnly
        value={tautan}
        onFocus={(e) => e.currentTarget.select()}
        className="w-full min-w-0 rounded-xl border border-line bg-card px-3 py-2 text-sm"
      />
      <button
        type="button"
        className="mt-2 rounded-xl border border-line bg-card px-4 py-2 font-semibold"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(tautan);
            setTersalin(true);
          } catch {
            setTersalin(false);
          }
        }}
      >
        {tersalin ? "Tersalin" : "Salin tautan"}
      </button>
    </div>
  );
}
