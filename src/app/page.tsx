import Link from "next/link";
import { Halaman, tombolUtama } from "@/components/kartu";

export default function Beranda() {
  return (
    <Halaman>
      <p className="mt-2 text-sm text-mute">
        Aplikasi keuangan keluarga bulanan berdua. Masih dalam pembangunan.
      </p>
      <Link href="/catat" className={`${tombolUtama} mt-4 block text-center`}>
        Catat transaksi
      </Link>
    </Halaman>
  );
}
