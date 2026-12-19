// Uji alur dua akun: A membuat keluarga dan tautan undangan, B bergabung,
// A melihat B, orang ketiga ditolak. Lebar layar 390 px, memeriksa gulir samping
// dan galat konsol.
//
// Sesi dibuat dengan cookie JWT yang ditandatangani AUTH_SECRET, jadi putaran login
// Google TIDAK ikut diuji. Skrip ini membuat data di database yang dituju:
// jalankan hanya terhadap database uji (lokal atau preview), JANGAN terhadap
// database keluarga asli.
//
// Pakai:
//   BASE_URL=http://localhost:3000 AUTH_SECRET=<sama dengan server> node e2e/dua-akun.cjs
// Butuh paket `playwright` dan browser Chromium terpasang.
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const SECRET = process.env.AUTH_SECRET;
const SALT = process.env.AUTH_COOKIE_NAME || "authjs.session-token";

if (!SECRET) {
  console.error("AUTH_SECRET belum diisi.");
  process.exit(1);
}

(async () => {
  const { encode } = await import("next-auth/jwt");
  const secure = BASE.startsWith("https://");
  const cookieName = secure ? `__Secure-${SALT}` : SALT;
  const run = Date.now().toString(36);
  const makeCookie = async (sub, email, name) => ({
    name: cookieName,
    url: BASE,
    value: await encode({
      token: { sub: `${sub}-${run}`, email, name },
      secret: SECRET,
      salt: cookieName,
      maxAge: 3600,
    }),
  });

  const browser = await chromium.launch();
  const hasil = [];
  const errs = [];
  let gagal = false;
  const cek = (nama, kondisi, info = "") => {
    hasil.push(`${kondisi ? "OK   " : "GAGAL"} ${nama} ${info}`.trim());
    if (!kondisi) gagal = true;
  };
  const buka = async (cookie) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    if (cookie) await ctx.addCookies([cookie]);
    const page = await ctx.newPage();
    page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    page.on("pageerror", (e) => errs.push(String(e)));
    return { ctx, page };
  };
  const tanpaGulirSamping = async (page, label) => {
    const [sw, cw] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    cek(`tanpa gulir samping: ${label}`, sw <= cw, `(${sw}/${cw})`);
  };
  const teks = (page) => page.locator("main").first().innerText();

  try {
    const A = await buka(await makeCookie("uji-a", "a@contoh.com", "Budi Santoso"));
    await A.page.goto(`${BASE}/`);
    await A.page.waitForSelector("text=Buat keluarga");
    await tanpaGulirSamping(A.page, "beranda sebelum punya keluarga");
    await A.page.fill("#nama", "Keluarga Uji");
    await A.page.selectOption("#peran", "suami");
    await A.page.fill("#namaTampilan", "Budi");
    await A.page.click('button:has-text("Buat keluarga")');
    await A.page.waitForSelector("text=Keluarga Uji");
    await A.page.click('button:has-text("Buat tautan undangan")');
    await A.page.waitForSelector("#tautan");
    const tautan = await A.page.inputValue("#tautan");
    cek("A membuat keluarga dan tautan undangan", /\/gabung\/[\w-]{16,}/.test(tautan));
    await tanpaGulirSamping(A.page, "beranda dengan tautan");

    const anon = await buka(null);
    await anon.page.goto(tautan);
    cek("tamu tanpa login diarahkan ke /masuk dengan tujuan", anon.page.url().includes("/masuk?callbackUrl="));
    await anon.ctx.close();

    const B = await buka(await makeCookie("uji-b", "b@contoh.com", "Sari Dewi"));
    await B.page.goto(tautan);
    await B.page.waitForSelector("text=sebagai");
    const gabungTeks = await teks(B.page);
    cek("B melihat nama keluarga dan perannya (Istri)", gabungTeks.includes("Keluarga Uji") && gabungTeks.includes("Istri"));
    await tanpaGulirSamping(B.page, "layar gabung");
    await B.page.fill("#namaTampilan", "Sari");
    await B.page.click('button:has-text("Gabung ke keluarga")');
    await B.page.waitForSelector("text=Suami dan istri sudah tergabung");
    const bTeks = await teks(B.page);
    cek("B melihat kedua anggota", bTeks.includes("Budi") && bTeks.includes("Sari") && bTeks.includes("Keluarga Uji"));

    await A.page.reload();
    await A.page.waitForSelector("text=Suami dan istri sudah tergabung");
    const aTeks = await teks(A.page);
    cek("A melihat B setelah muat ulang (keluarga yang sama)", aTeks.includes("Sari") && aTeks.includes("Keluarga Uji"));

    const C = await buka(await makeCookie("uji-c", "c@contoh.com", "Orang Ketiga"));
    await C.page.goto(tautan);
    await C.page.waitForSelector("p[role=alert]");
    cek("orang ketiga ditolak (tautan sudah dipakai)", (await C.page.locator("p[role=alert]").innerText()).includes("sudah dipakai"));

    await B.page.goto(tautan);
    await B.page.waitForSelector("p[role=alert]");
    cek("anggota yang membuka tautan lagi: sudah tergabung", (await B.page.locator("p[role=alert]").innerText()).includes("sudah tergabung"));

    cek("tanpa galat konsol", errs.length === 0, errs.join(" | "));
  } catch (e) {
    cek("alur berjalan sampai selesai", false, String(e).split("\n")[0]);
  } finally {
    await browser.close();
  }
  console.log(hasil.join("\n"));
  process.exit(gagal ? 1 : 0);
})();
