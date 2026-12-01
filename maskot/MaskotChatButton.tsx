import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";

import b46 from "./assets/b46.webp";
import cape from "./assets/cape.webp";
import chest from "./assets/chest.webp";
import phoneLogo from "./assets/phoneLogo.webp";
import poster from "./assets/poster.webp";
import tabletLogo from "./assets/tabletLogo.webp";
import turban from "./assets/turban.webp";
import wondr from "./assets/wondr.webp";
import styles from "./maskot.module.css";
import { panduan } from "./panduan";

/** Next.js mengimpor gambar sebagai objek ({ src, width, height }); mesin 3D butuh URL. */
const urlAset = (a: string | { src: string }) => (typeof a === "string" ? a : a.src);
const ASSETS = Object.fromEntries(
  Object.entries({ b46, cape, chest, phoneLogo, tabletLogo, turban, wondr }).map(([k, v]) => [k, urlAset(v)]),
);
const POSTER = urlAset(poster);

type Maskot = {
  pose: (id: string) => void;
  ekspresi: (id: string) => void;
  lihat: (x: number, y: number) => void;
  lepasPandangan: () => void;
  terbang: (
    dx: number,
    dy: number,
    guling?: boolean,
    siap?: number,
    tegak?: number,
    putaran?: number,
  ) => void;
  mendarat: () => void;
  hantam: (gagal?: boolean) => void;
  posisiApi: () => { f: number; titik: Array<{ x: number; y: number }> } | null;
  jalan: (on: boolean) => void;
  dispose: () => void;
};

/** Satu adegan. Tanpa `ekspresi`, wajah mengikuti bawaan pose di maskot_bni.html. */
type Adegan = { pose?: string; ekspresi?: string; ms: number };

/** Adegan saat didiamkan: menyapa, lalu alur kerja QA (baca, fokus, pikir, temuan, beres). */
const IDLE: ReadonlyArray<Adegan> = [
  { pose: "hero", ms: 6000 },
  { pose: "greeting", ms: 3500 },
  { pose: "idle", ekspresi: "berkedip", ms: 3000 },
  { pose: "explaining", ms: 4500 },
  { pose: "pointing", ekspresi: "senyum", ms: 4000 },
  { pose: "reading", ms: 5000 },
  { ekspresi: "fokus", ms: 3500 },
  { pose: "thinking", ekspresi: "berpikir", ms: 4500 },
  { pose: "idle", ekspresi: "bingung", ms: 3500 },
  { ekspresi: "terkejut", ms: 2000 },
  { pose: "attention", ms: 3000 },
  { pose: "success", ekspresi: "semangat", ms: 3500 },
  { pose: "hero", ekspresi: "tertawa", ms: 3000 },
  { pose: "idle", ekspresi: "tenang", ms: 5000 },
  { ekspresi: "normal", ms: 4000 },
];

/** Reaksi saat disorot, bergantian tiap kali. */
const HOVER: ReadonlyArray<Adegan> = [
  { pose: "greeting", ekspresi: "senyum", ms: 0 },
  { pose: "pointing", ekspresi: "semangat", ms: 0 },
  { pose: "attention", ms: 0 },
];

/** Adegan di header chat: tenang, tanpa lompatan, agar tidak mengganggu percakapan. */
const SANDAR: ReadonlyArray<Adegan> = [
  { pose: "greeting", ms: 3500 },
  { pose: "idle", ekspresi: "senyum", ms: 6000 },
  { pose: "explaining", ms: 4500 },
  { pose: "idle", ekspresi: "berkedip", ms: 3000 },
  { pose: "hero", ms: 6000 },
  { pose: "idle", ekspresi: "normal", ms: 5000 },
];

/** Letak maskot terhadap kotak penjelasan panduan. */
type Sisi = "kiri" | "kanan" | "lain";

/** Adegan menjelaskan panduan; tangan menunjuk ke arah kotak. */
const PANDU: Readonly<Record<Sisi, ReadonlyArray<Adegan>>> = {
  kiri: [
    { pose: "pointing", ekspresi: "senyum", ms: 3500 },
    { pose: "explaining", ekspresi: "normal", ms: 4500 },
    { pose: "explaining", ekspresi: "senyum", ms: 4000 },
  ],
  kanan: [
    { pose: "pointingKiri", ekspresi: "senyum", ms: 3500 },
    { pose: "explaining", ekspresi: "normal", ms: 4500 },
    { pose: "explaining", ekspresi: "senyum", ms: 4000 },
  ],
  lain: [
    { pose: "explaining", ekspresi: "senyum", ms: 4500 },
    { pose: "explaining", ekspresi: "normal", ms: 4500 },
  ],
};

/** Langkah yang menjelaskan maskot sendiri (tombol chat). */
const PANDU_DIRI: ReadonlyArray<Adegan> = [
  { pose: "greeting", ekspresi: "senyum", ms: 3500 },
  { pose: "hero", ms: 5000 },
];

/** Adegan pertama setelah chat atau panduan ditutup. */
const SETELAH_CHAT: Adegan = { pose: "greeting", ekspresi: "berkedip", ms: 3500 };

function mainkan(m: Maskot, a: Adegan) {
  if (a.pose) m.pose(a.pose);
  if (a.ekspresi) m.ekspresi(a.ekspresi);
}

/** Posisi hasil geser, dalam px dari kiri dan bawah layar. */
type Posisi = { left: number; bottom: number };

const KUNCI_POSISI = "qa-maskot-posisi";
/** Geseran di bawah jarak ini tetap dihitung sebagai klik. */
const AMBANG_GESER = 6;
const TEPI = 4;

function bacaPosisi(): Posisi | null {
  try {
    const p = JSON.parse(window.localStorage.getItem(KUNCI_POSISI) ?? "null");
    return Number.isFinite(p?.left) && Number.isFinite(p?.bottom)
      ? { left: p.left, bottom: p.bottom }
      : null;
  } catch {
    return null;
  }
}

function simpanPosisi(p: Posisi) {
  try {
    window.localStorage.setItem(KUNCI_POSISI, JSON.stringify(p));
  } catch {
    // Penyimpanan diblokir: posisi hanya berlaku sampai halaman ditutup.
  }
}

/** Jaga maskot tetap utuh di dalam layar. */
function batasi(p: Posisi, el: HTMLElement | null): Posisi {
  const { clientWidth, clientHeight } = document.documentElement;
  const jepit = (v: number, max: number) => Math.max(TEPI, Math.min(v, Math.max(TEPI, max)));
  return {
    left: jepit(p.left, clientWidth - (el?.offsetWidth || 92) - TEPI),
    bottom: jepit(p.bottom, clientHeight - (el?.offsetHeight || 128) - TEPI),
  };
}

/** bebas = di tempatnya, terbang = menuju/dari header, sandar = di header chat,
 * pandu = mendampingi kotak penjelasan panduan. */
type Mode = "bebas" | "terbang" | "sandar" | "pandu";
/** Geseran dan skala terhadap posisi bebas. */
type Letak = { dx: number; dy: number; s: number };

const ASAL: Letak = { dx: 0, dy: 0, s: 1 };
/** Kecepatan rata-rata (px per ms) dan batas lama terbang (ms). */
const LAJU = 1;
const LAMA_MIN = 2000;
const LAMA_MAKS = 4200;
/** Sama, untuk penerbangan pendek selama panduan. */
const LAJU_PANDU = 0.6;
const LAMA_PANDU_MIN = 1300;
const LAMA_PANDU_MAKS = 2400;
/** Superhero landing di header chat dan saat pulang: tinggi menukik (px), lalu
 * lama salto sampai menghantam (ms). Jumlah saltonya ada di maskotEngine (SALTO). */
const TINGGI_JATUH = 320;
const LAMA_SIAP = 1200;
/** Badan menegak menghadap depan selama ini (ms) sebelum fase mendarat. */
const LAMA_TEGAK = 650;
/** Tinggi lompatan salto di tempat setelah panduan selesai (px). */
const TINGGI_LOMPAT = 120;
const LAMA_BERLUTUT = 750;
const LAMA_MENATAP = 1100;
/** Sesekali pendaratan gagal: terduduk, bangkit terhuyung, lalu berpose seolah
 * tidak terjadi apa-apa. Peluang per superhero landing, dan lama tiap tahap (ms). */
const PELUANG_GAGAL = 1 / 5;
const LAMA_TERDUDUK = 1100;
const LAMA_TERHUYUNG = 1000;
const LAMA_PURA_PURA = 1300;
/** Mulai tegak kembali sekian ms sebelum sampai. */
const LAMA_MENDARAT = 450;

/** Letak yang membuat maskot pas di tempatnya pada header chat. */
function letakSlot(el: HTMLElement, slot: HTMLElement): Letak {
  const r = slot.getBoundingClientRect();
  const h = el.offsetHeight;
  return letakPusat(el, r.left + r.width / 2, r.top + r.height / 2, h ? r.height / h : 1);
}

/** Pusat maskot di tempat asalnya, dalam koordinat layar. */
function pusatAsal(el: HTMLElement) {
  const css = window.getComputedStyle(el);
  return {
    x: (parseFloat(css.left) || 0) + el.offsetWidth / 2,
    y: document.documentElement.clientHeight - (parseFloat(css.bottom) || 0) - el.offsetHeight / 2,
  };
}

/** Letak yang menaruh pusat maskot di titik (x, y) layar. */
function letakPusat(el: HTMLElement, x: number, y: number, s: number): Letak {
  const c = pusatAsal(el);
  return { dx: x - c.x, dy: y - c.y, s };
}

type Titik = { x: number; y: number };

/** 0..1 dengan kecepatan dan percepatan nol di kedua ujung. */
const halus = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * t * (t * (6 * t - 15) + 10);
};

type Rute = {
  total: number;
  /** Titik pada bagian e (0..1) dari panjang rute. */
  di: (e: number) => Titik;
  /** Arah singgung, dilihat `maju` px di depan titik e. */
  arah: (e: number, maju: number) => Titik;
};

/** Susun rute dari kurva halus p(t), lalu ukur menurut panjang tempuh supaya
 * lajunya rata di setiap belokan. */
function susunRute(p: (t: number) => Titik): Rute {
  const N = 1200;
  const titik: Titik[] = [p(0)];
  const jarak: number[] = [0];
  for (let i = 1; i <= N; i++) {
    const q = p(i / N);
    const a = titik[i - 1];
    titik.push(q);
    jarak.push(jarak[i - 1] + Math.hypot(q.x - a.x, q.y - a.y));
  }
  const total = jarak[N] || 1;
  const padaJarak = (s: number): Titik => {
    const cari = Math.max(0, Math.min(total, s));
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const tengah = (lo + hi) >> 1;
      if (jarak[tengah] <= cari) lo = tengah;
      else hi = tengah;
    }
    const t = (cari - jarak[lo]) / (jarak[hi] - jarak[lo] || 1);
    return {
      x: titik[lo].x + (titik[hi].x - titik[lo].x) * t,
      y: titik[lo].y + (titik[hi].y - titik[lo].y) * t,
    };
  };
  const JENDELA = 16;
  return {
    total,
    di: (e) => padaJarak(e * total),
    arah(e, maju) {
      const s = Math.max(JENDELA, Math.min(total - JENDELA, e * total + maju));
      const a = padaJarak(s - JENDELA);
      const b = padaJarak(s + JENDELA);
      return { x: b.x - a.x, y: b.y - a.y };
    },
  };
}

/** Mengelilingi layar: elips yang makin menyempit, minimal sekitar satu putaran.
 * Awal dan akhirnya dilebur perlahan ke tempat berangkat dan tujuan. Dengan
 * `tinggi`, ujungnya melengkung menjadi tukikan lurus ke bawah setinggi itu. */
function ruteKeliling(el: HTMLElement, dari: Letak, ke: Letak, tinggi = 0): Rute {
  const { clientWidth: vw, clientHeight: vh } = document.documentElement;
  const c = pusatAsal(el);
  const tx = vw / 2 - c.x;
  const ty = vh / 2 - c.y;
  // Jarak aman dari tepi mengikuti ukuran maskot (lebih kecil di layar ponsel).
  const lebar = Math.max(30, vw / 2 - (el.offsetWidth * 0.75 + 20));
  const tinggiMaks = Math.max(40, vh / 2 - (el.offsetHeight * 0.6 + 40));
  // Elips dijaga tidak terlalu lonjong: di layar ponsel yang tinggi dan sempit, elips
  // lonjong membuat tikungan atas-bawah sangat tajam (maskot berbalik mendadak).
  const rx = Math.min(lebar, tinggiMaks * 2.2);
  const ry = Math.min(tinggiMaks, rx * 1.2);
  const puncak = { ...ke, dy: ke.dy - tinggi };
  const sudut = (l: Letak) => Math.atan2((l.dy - ty) / ry, (l.dx - tx) / rx);
  // Lepas landas ke atas: searah jarum jam dari kiri, sebaliknya dari kanan.
  const arah = dari.dx <= tx ? 1 : -1;
  const awal = sudut(dari);
  const penuh = Math.PI * 2;
  let sapuan = (((sudut(puncak) - awal) * arah) % penuh + penuh) % penuh;
  if (sapuan < Math.PI * 1.25) sapuan += penuh;
  // Satu gaya yang konsisten: elips lebar yang menyempit perlahan. Kelengkungannya
  // berubah sedikit demi sedikit, jadi badan berbelok rata tanpa tikungan tajam.
  const elips = (t: number): Titik => {
    const a = awal + arah * sapuan * t;
    const r = 1 - 0.18 * t;
    return { x: tx + Math.cos(a) * rx * r, y: ty + Math.sin(a) * ry * r };
  };
  const e0 = elips(0);
  const e1 = elips(1);
  return susunRute((t) => {
    // Gerak melingkar mereda sementara tukikan mulai, jadi keduanya menyatu.
    const w = tinggi > 0 ? 1 - (1 - Math.min(1, t / 0.9)) ** 3 : t;
    const q = elips(w);
    const a = 1 - halus(w / 0.35);
    const b = halus((w - 0.6) / 0.4);
    const j = Math.max(0, (t - 0.6) / 0.4);
    return {
      x: q.x + (dari.dx - e0.x) * a + (puncak.dx - e1.x) * b,
      y: q.y + (dari.dy - e0.y) * a + (puncak.dy - e1.y) * b + tinggi * j * j,
    };
  });
}

/** Satu putaran kecil di tengah jalan: melingkar sambil tetap maju, jadi tidak
 * ada sambungan antara garis lurus dan lingkaran. */
function rutePutar(el: HTMLElement, dari: Letak, ke: Letak): Rute {
  const { clientWidth: vw, clientHeight: vh } = document.documentElement;
  const c = pusatAsal(el);
  const jx = ke.dx - dari.dx;
  const jy = ke.dy - dari.dy;
  const jarak = Math.hypot(jx, jy);
  const u = jarak > 1 ? { x: jx / jarak, y: jy / jarak } : { x: 1, y: 0 };
  const m = { x: c.x + dari.dx + jx / 2, y: c.y + dari.dy + jy / 2 };
  // Ruang dari titik tengah sampai batas aman layar ke arah tertentu.
  const TEPI_PUTAR = 85;
  const ruang = (v: Titik) => {
    const sumbu = (pos: number, arah: number, maks: number) =>
      Math.abs(arah) < 0.01
        ? Infinity
        : ((arah > 0 ? maks - TEPI_PUTAR : TEPI_PUTAR) - pos) / arah;
    return Math.max(0, Math.min(sumbu(m.x, v.x, vw), sumbu(m.y, v.y, vh)));
  };
  const balik = (v: Titik): Titik => ({ x: -v.x, y: -v.y });
  // Berputar ke atas; ke sisi sebaliknya bila di atas terlalu sempit.
  let n: Titik = u.x >= 0 ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x };
  if (ruang(n) < 130 && ruang(balik(n)) > ruang(n)) n = balik(n);
  const ingin = Math.max(80, Math.min(130, jarak * 0.2));
  const r = Math.max(50, Math.min(ingin, ruang(n) / 2, ruang(u), ruang(balik(u))));
  return susunRute((t) => {
    const a = Math.PI * 2 * halus((t - 0.12) / 0.76);
    const x = n.x * r * (1 - Math.cos(a)) + u.x * r * Math.sin(a);
    const y = n.y * r * (1 - Math.cos(a)) + u.y * r * Math.sin(a);
    return { x: dari.dx + jx * t + x, y: dari.dy + jy * t + y };
  });
}

/** Jarak (px) antar penjelasan panduan yang cukup jauh untuk terbang berputar dulu. */
const JARAK_PUTAR_PANDU = 260;

/** Rencana satu putaran selama berpindah ke penjelasan berikutnya: lingkaran ke arah
 * atas (atau bawah bila di atas sempit), dikecilkan supaya tetap di dalam layar.
 * null bila jaraknya dekat atau ruangnya terlalu sempit. */
function rencanaPutar(el: HTMLElement, dari: Letak, ke: Letak) {
  const jx = ke.dx - dari.dx;
  const jy = ke.dy - dari.dy;
  const jarak = Math.hypot(jx, jy);
  if (jarak < JARAK_PUTAR_PANDU) return null;
  const { clientWidth: vw, clientHeight: vh } = document.documentElement;
  const c = pusatAsal(el);
  const u = { x: jx / jarak, y: jy / jarak };
  // Putaran dibuat di tempat berangkat (lalu meluncur lurus), jadi ruangnya diukur dari sana.
  const m = { x: c.x + dari.dx, y: c.y + dari.dy };
  const TEPI_PUTAR = 85;
  const ruang = (v: Titik) => {
    const sumbu = (pos: number, arah: number, maks: number) =>
      Math.abs(arah) < 0.01 ? Infinity : ((arah > 0 ? maks - TEPI_PUTAR : TEPI_PUTAR) - pos) / arah;
    return Math.max(0, Math.min(sumbu(m.x, v.x, vw), sumbu(m.y, v.y, vh)));
  };
  const balik = (v: Titik): Titik => ({ x: -v.x, y: -v.y });
  let n: Titik = u.x >= 0 ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x };
  if (n.y > 0 && Math.abs(u.x) > 0.3) n = balik(n);
  if (ruang(n) < 160 && ruang(balik(n)) > ruang(n)) n = balik(n);
  // Lingkaran lebar dan pelan: laju putar badan tetap rendah sehingga beloknya halus.
  const r = Math.min(Math.max(80, Math.min(120, jarak * 0.22)), ruang(n) / 2, ruang(u), ruang(balik(u)));
  if (r < 55) return null;
  return { r, n, u, lama: Math.max(1300, Math.min(1700, 1000 + jarak * 0.5)) };
}

/** Waktu ke jarak tempuh: menambah laju, laju tetap sepanjang belokan, melambat. */
function haluskan(q: number): number {
  const A = 0.2;
  const B = 0.26;
  const total = 1 - A / 2 - B / 2;
  const tanjak = (v: number) => v ** 3 - v ** 4 / 2;
  if (q < A) return (A * tanjak(q / A)) / total;
  if (q <= 1 - B) return (A / 2 + (q - A)) / total;
  return 1 - (B * tanjak((1 - q) / B)) / total;
}

/** Jadwal pulang: terbang biasa sampai di atas tempat asal, baru fase mendarat.
 * Fase mendarat melayang pelan selama salto lalu makin cepat sampai menghantam.
 * Lajunya menyambung di antara kedua fase, jadi tidak ada hentian. */
function jadwalMendarat(
  total: number,
  jarakAkhir: number,
  /** laju jelajah (px/ms), batas lama terbang (ms), dan laju saat berangkat */
  { laju = LAJU, min = LAMA_MIN, maks = LAMA_MAKS, berangkat = 0 } = {},
) {
  const jt = Math.min(jarakAkhir, total * 0.4);
  const awal = total - jt;
  const lamaAwal = Math.max(min, Math.min(maks, awal / laju));
  const bentuk = (u: number) =>
    0.5 * (1 - halus(u / 0.35)) + 0.12 + 1.6 * halus((u - 0.62) / 0.38);
  // Luas di bawah kurva bentuk: 0.5·0.175 + 0.12 + 1.6·0.19
  const skala = jt / (LAMA_SIAP * 0.5115);
  const masuk = bentuk(0) * skala;
  const A = 0.2;
  const B = 0.28;
  const jelajah =
    (awal / lamaAwal - (A / 2) * berangkat - (B / 2) * masuk) / (1 - A / 2 - B / 2);
  const lajuPada = (ms: number) => {
    if (ms >= lamaAwal) return bentuk((ms - lamaAwal) / LAMA_SIAP) * skala;
    const q = ms / lamaAwal;
    if (q < A) return berangkat + (jelajah - berangkat) * halus(q / A);
    return jelajah + (masuk - jelajah) * halus((q - (1 - B)) / B);
  };
  const lama = lamaAwal + LAMA_SIAP;
  const N = 500;
  const jejak = [0];
  for (let i = 1; i <= N; i++) jejak.push(jejak[i - 1] + lajuPada(((i - 0.5) / N) * lama));
  return {
    lama,
    /** Bagian rute (0..1) yang sudah ditempuh pada waktu ms. */
    di(ms: number): number {
      const p = Math.max(0, Math.min(1, ms / lama)) * N;
      const i = Math.min(N - 1, Math.floor(p));
      return (jejak[i] + (jejak[i + 1] - jejak[i]) * (p - i)) / jejak[N];
    },
    /** Kemajuan fase mendarat, 0 selama masih terbang. */
    siap: (ms: number) => Math.max(0, Math.min(1, (ms - lamaAwal) / LAMA_SIAP)),
    /** Kemajuan menegakkan badan, selesai tepat saat fase mendarat mulai. */
    tegak: (ms: number) =>
      Math.max(0, Math.min(1, (ms - (lamaAwal - LAMA_TEGAK)) / LAMA_TEGAK)),
  };
}

/** Perkiraan jarak yang ditempuh selama badan menyusul arah barunya. */
const majuPandang = (total: number, lama: number) => (total / lama) * 120;

/** Lengkung dari `dari` lewat titik `kendali` ke atas tujuan, lalu menukik lurus
 * setinggi `tinggi` ke tujuan. Dipakai untuk lemparan dan kedatangan. */
function ruteLengkung(dari: Letak, ke: Letak, tinggi: number, kendali: Titik): Rute {
  const puncak = { x: ke.dx, y: ke.dy - tinggi };
  return susunRute((t) => {
    const w = 1 - (1 - Math.min(1, t / 0.9)) ** 3;
    const a = (1 - w) * (1 - w);
    const b = 2 * (1 - w) * w;
    const c = w * w;
    const j = Math.max(0, (t - 0.6) / 0.4);
    return {
      x: a * dari.dx + b * kendali.x + c * puncak.x,
      y: a * dari.dy + b * kendali.y + c * puncak.y + tinggi * j * j,
    };
  });
}

/** Jalankan tukikan sepanjang rute: terbang, salto, lalu panggil `selesai` tepat
 * saat menyentuh tujuan. Mengembalikan fungsi pembatal. */
function jalankanTukik(
  el: HTMLElement,
  rute: Rute,
  jadwal: ReturnType<typeof jadwalMendarat>,
  dari: Letak,
  letak: { current: Letak },
  maskot: () => Maskot | null,
  selesai: () => void,
): () => void {
  let mulai = 0;
  let raf = 0;
  const langkah = (now: number) => {
    mulai = mulai || now;
    const ms = now - mulai;
    const e = jadwal.di(ms);
    const t = rute.di(e);
    letak.current = { dx: t.x, dy: t.y, s: dari.s + (1 - dari.s) * halus(e) };
    terapkan(el, letak.current);
    if (ms < jadwal.lama) {
      const a = rute.arah(e, majuPandang(rute.total, jadwal.lama));
      maskot()?.terbang(a.x, a.y, true, jadwal.siap(ms), jadwal.tegak(ms));
      raf = requestAnimationFrame(langkah);
      return;
    }
    selesai();
  };
  raf = requestAnimationFrame(langkah);
  return () => cancelAnimationFrame(raf);
}

/** Lemparan: kecepatan lepas minimum (px/ms) dan seberapa jauh terbang (ms). */
const LAJU_LEMPAR = 0.9;
const JANGKAU_LEMPAR = 380;
/** Kedatangan maskot hanya sekali per sesi browser. */
/** Setiap kali halaman dimuat, maskot terbang masuk (tersembunyi sampai model 3D
 * siap, jadi gambar poster tidak pernah sempat tampil). */
function perluMasuk(): boolean {
  return canRender3d();
}

/** Posisi pada rute; `ke` boleh bergeser sedikit dari tujuan saat rute disusun. */
function letakRute(rute: Rute, dari: Letak, ke0: Letak, ke: Letak, e: number): Letak {
  const t = rute.di(e);
  const g = halus(e);
  return {
    dx: t.x + (ke.dx - ke0.dx) * g,
    dy: t.y + (ke.dy - ke0.dy) * g,
    s: dari.s + (ke.s - dari.s) * g,
  };
}

const SKALA_PANDU = 1.15;
const JARAK_PANDU = 14;

/** Letak di samping kotak panduan: muat di layar dan paling sedikit menutupi
 * elemen yang disorot. null bila kotaknya sedang tidak tampil. */
function letakPandu(el: HTMLElement): { letak: Letak; sisi: Sisi } | null {
  const k = document.querySelector(".driver-popover")?.getBoundingClientRect();
  if (!k || !k.width) return null;
  const { clientWidth: vw, clientHeight: vh } = document.documentElement;
  const w = el.offsetWidth * SKALA_PANDU;
  const h = el.offsetHeight * SKALA_PANDU;
  const jepit = (v: number, max: number) => Math.max(TEPI, Math.min(v, Math.max(TEPI, max)));
  const y = jepit(k.bottom - h, vh - h - TEPI);
  const x = jepit(k.left, vw - w - TEPI);
  const calon: Array<{ x: number; y: number; sisi: Sisi }> = [
    { x: k.left - JARAK_PANDU - w, y, sisi: "kiri" },
    { x: k.right + JARAK_PANDU, y, sisi: "kanan" },
    { x, y: k.bottom + JARAK_PANDU, sisi: "lain" },
    { x, y: k.top - JARAK_PANDU - h, sisi: "lain" },
  ];
  const t = document.querySelector(".driver-active-element")?.getBoundingClientRect();
  const tertutup = (c: { x: number; y: number }) =>
    t
      ? Math.max(0, Math.min(c.x + w, t.right) - Math.max(c.x, t.left)) *
        Math.max(0, Math.min(c.y + h, t.bottom) - Math.max(c.y, t.top))
      : 0;
  const muat = calon.filter(
    (c) => c.x >= TEPI && c.y >= TEPI && c.x + w <= vw - TEPI && c.y + h <= vh - TEPI,
  );
  if (muat.length) {
    const p = muat.reduce((a, b) => (tertutup(b) < tertutup(a) ? b : a));
    return { letak: letakPusat(el, p.x + w / 2, p.y + h / 2, SKALA_PANDU), sisi: p.sisi };
  }
  // Layar sempit: kecilkan dan taruh di ruang tersisa di atas/bawah kotak.
  const s = 0.7;
  const tinggi = el.offsetHeight * s;
  const atas = k.top > vh - k.bottom;
  const cy = jepit(atas ? k.top - JARAK_PANDU - tinggi : k.bottom + JARAK_PANDU, vh - tinggi - TEPI);
  return { letak: letakPusat(el, vw / 2, cy + tinggi / 2, s), sisi: "lain" };
}

const terapkan = (el: HTMLElement, l: Letak, putar = 0) => {
  el.style.transform = `translate3d(${l.dx.toFixed(2)}px, ${l.dy.toFixed(2)}px, 0) rotate(${putar.toFixed(2)}deg) scale(${l.s.toFixed(3)})`;
};

const gerakDikurangi = () =>
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/* ── Satu maskot untuk semua MFE ─────────────────────────────────────────────
   Shell memasang satu MFE pada satu waktu, dan ada jeda saat MFE berikutnya
   dimuat. Saat MFE dilepas, kanvas 3D dipindah ke wadah tetap di <body> pada
   letak yang sama dan terus bergerak, lalu diambil alih MFE berikutnya. Maskot
   tidak pernah hilang dan tidak dibangun ulang.
   Naikkan VERSI_MASKOT bila isi maskotEngine atau bentuk titipan ini berubah,
   supaya MFE yang belum di-deploy ulang tidak memakai model versi lain. */
const VERSI_MASKOT = "2026-12-01-mint";
const KUNCI_GLOBAL = "__qaMaskot";
/** Titipan yang tidak diambil (mis. pindah ke halaman tanpa maskot) memudar
 * setelah waktu ini, lalu dibuang (ms). */
const LAMA_TITIP = 5000;
const LAMA_PUDAR = 350;

type Simpanan = {
  versi: string;
  canvas: HTMLCanvasElement;
  maskot: Maskot;
  /** Komponen yang sedang memakai; null selama dititipkan. */
  pemilik: object | null;
  /** Wadah sementara di <body> selama dititipkan. */
  titipan: HTMLElement | null;
  buang: number;
  /** Urutan adegan diam, supaya berlanjut di MFE berikutnya. */
  adegan: number;
};

const wadah = () => window as unknown as Record<string, Simpanan | undefined>;

/** Ambil model titipan (bila versinya sama) dan lepaskan dari wadah sementara. */
function ambilSimpanan(): Simpanan | null {
  const s = wadah()[KUNCI_GLOBAL];
  if (!s || s.versi !== VERSI_MASKOT) return null;
  window.clearTimeout(s.buang);
  s.buang = 0;
  s.canvas.style.opacity = "";
  s.titipan?.remove();
  s.titipan = null;
  return s;
}

function simpanMaskot(canvas: HTMLCanvasElement, maskot: Maskot, pemilik: object): Simpanan {
  const s: Simpanan = {
    versi: VERSI_MASKOT,
    canvas,
    maskot,
    pemilik,
    titipan: null,
    buang: 0,
    adegan: 0,
  };
  wadah()[KUNCI_GLOBAL] = s;
  return s;
}

function buangSimpanan(s: Simpanan) {
  window.clearTimeout(s.buang);
  if (wadah()[KUNCI_GLOBAL] === s) delete wadah()[KUNCI_GLOBAL];
  s.titipan?.remove();
  s.titipan = null;
  s.maskot.dispose();
}

/** Titipkan kanvas di <body> tepat di letaknya sekarang; model tetap bergerak. */
function titipMaskot(s: Simpanan) {
  s.pemilik = null;
  window.clearTimeout(s.buang);
  const r = s.canvas.getBoundingClientRect();
  if (!r.width || !r.height) {
    s.canvas.remove();
    s.maskot.jalan(false);
    s.buang = window.setTimeout(() => buangSimpanan(s), LAMA_TITIP);
    return;
  }
  const w = document.createElement("div");
  w.setAttribute("aria-hidden", "true");
  Object.assign(w.style, {
    position: "fixed",
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    zIndex: "77",
    pointerEvents: "none",
    transition: `opacity ${LAMA_PUDAR}ms ease`,
  });
  // Kelas CSS bawaan menyembunyikan kanvas di luar tombol maskot.
  s.canvas.style.opacity = "1";
  w.appendChild(s.canvas);
  document.body.appendChild(w);
  s.titipan = w;
  s.buang = window.setTimeout(() => {
    w.style.opacity = "0";
    s.buang = window.setTimeout(() => buangSimpanan(s), LAMA_PUDAR);
  }, LAMA_TITIP);
}

/** Satu kepulan asap di lapisan layar. */
type Asap = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r0: number;
  r1: number;
  umur: number;
  hidup: number;
  a: number;
};

/** Gambar kepulan sekali saja, lalu dipakai ulang tiap frame. Inti pekat dengan
 * tepi tegas membuat asap tampak bergumpal; ujungnya memudar ke warnanya sendiri
 * supaya tidak ada garis gelap. */
function spriteAsap(tengah: [number, number, number], tepi: [number, number, number]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, `rgba(${tengah.join(",")},0.95)`);
    r.addColorStop(0.55, `rgba(${tepi.join(",")},0.55)`);
    r.addColorStop(1, `rgba(${tepi.join(",")},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return c;
}

/** Jejak asap: jarak antar gumpalan (px), batas jumlahnya, dan kepekatannya (0..1). */
const JARAK_ASAP = 9;
const MAKS_ASAP = 280;
const TEBAL_ASAP = 0.42;

function canRender3d() {
  return typeof WebGL2RenderingContext !== "undefined" && !gerakDikurangi();
}

/** Tombol chat berupa maskot Govtech BNI 3D. Gambar poster tampil lebih dulu dan
 * tetap dipakai bila WebGL tidak ada, aset gagal dimuat, atau pengguna meminta
 * gerakan dikurangi. */
/** Tanpa panel chat: tidak ada tempat sandar. */
const TANPA_SLOT: React.RefObject<HTMLElement | null> = { current: null };

export default function MaskotChatButton({
  open = false,
  slotRef = TANPA_SLOT,
  onOpen,
}: Readonly<{
  open?: boolean;
  /** Tempat maskot di header chat; hanya ada selama panel terbuka. */
  slotRef?: React.RefObject<HTMLElement | null>;
  /** Tanpa `onOpen`, klik memindahkan maskot ke sisi layar yang berlawanan. */
  onOpen?: () => void;
}>) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const stageRef = useRef<HTMLSpanElement | null>(null);
  // Kanvas model 3D (untuk memetakan letak api ke layar) dan lapisan jejak asap.
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const asapRef = useRef<HTMLCanvasElement | null>(null);
  const [maskot, setMaskot] = useState<Maskot | null>(null);
  const [hover, setHover] = useState(false);
  const [mode, setMode] = useState<Mode>("bebas");
  const letak = useRef<Letak>(ASAL);
  // Dibaca di dalam loop terbang tanpa memulai ulang penerbangannya.
  const maskotRef = useRef<Maskot | null>(null);
  maskotRef.current = maskot;
  const pernahPindah = useRef(false);
  const dariPandu = useRef(false);
  const pandu = useSyncExternalStore(panduan.langganan, panduan.baca);
  const [tiba, setTiba] = useState(false);
  const [sisi, setSisi] = useState<Sisi>("lain");
  // Setiap halaman dibuka, maskot mulai dari tempat bawaannya di kanan bawah.
  const [posisi, setPosisi] = useState<Posisi | null>(null);
  const [geser, setGeser] = useState(false);
  const seret = useRef<{
    id: number;
    x: number;
    y: number;
    awal: Posisi;
    akhir: Posisi | null;
    /** Beberapa posisi kursor terakhir, untuk mengukur kecepatan lemparan. */
    jejak: Array<{ t: number; x: number; y: number }>;
  } | null>(null);
  const abaikanKlik = useRef(false);
  // Lemparan yang sedang berjalan: dari tempat lepas ke tempat mendarat.
  const [lontaran, setLontaran] = useState<{
    dari: Posisi;
    ke: Posisi;
    vx: number;
    vy: number;
    /** Klik pindah sisi: berkeliling layar dulu, baru menukik ke tujuan. */
    keliling?: boolean;
  } | null>(null);
  // Kedatangan pertama: tersembunyi sampai model siap, lalu terbang masuk.
  const [masuk, setMasuk] = useState<"tunggu" | "jalan" | "selesai">(() =>
    perluMasuk() ? "tunggu" : "selesai",
  );
  const masukRef = useRef(masuk);
  // Urutan diingat supaya rangkaian berlanjut, tidak mulai dari awal lagi.
  const idleIdx = useRef(0);
  const hoverIdx = useRef(0);
  const baruDitutup = useRef(false);

  /** Menghantam lantai lalu jalankan urutan sesudahnya; `akhir` dipanggil saat selesai. */
  const urutanMendarat = (tunggu: number[], akhir: () => void) => {
    const nanti = (f: () => void, ms: number) => tunggu.push(window.setTimeout(f, ms));
    if (Math.random() >= PELUANG_GAGAL) {
      maskotRef.current?.hantam();
      nanti(() => maskotRef.current?.pose("landingTatap"), LAMA_BERLUTUT);
      nanti(akhir, LAMA_BERLUTUT + LAMA_MENATAP);
      return;
    }
    maskotRef.current?.hantam(true);
    nanti(() => maskotRef.current?.pose("terhuyung"), LAMA_TERDUDUK);
    nanti(() => {
      // Pose andalan dengan senyum dan kilau, pura-pura semuanya beres.
      maskotRef.current?.pose("hero");
      maskotRef.current?.ekspresi("senyum");
    }, LAMA_TERDUDUK + LAMA_TERHUYUNG);
    nanti(akhir, LAMA_TERDUDUK + LAMA_TERHUYUNG + LAMA_PURA_PURA);
  };

  // Pasang model 3D. Saat pindah menu, model milik MFE sebelumnya diambil alih
  // (kanvas dipindah, tanpa dibangun ulang) supaya gerakannya tidak terputus.
  // Dipasang sebelum layar digambar agar tidak sempat terlihat kosong.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || !canRender3d()) return;
    const saya = {};
    let cancelled = false;
    let simpanan = ambilSimpanan();
    let canvas: HTMLCanvasElement;
    let timer = 0;
    if (simpanan) {
      simpanan.pemilik = saya;
      canvas = simpanan.canvas;
      // Nama kelas CSS module berbeda di tiap MFE: pakai kelas milik MFE ini,
      // kalau tidak, aturan yang menampilkan kanvas tidak berlaku dan maskot hilang.
      canvas.className = styles.canvas;
      stage.appendChild(canvas);
      glRef.current = canvas;
      idleIdx.current = simpanan.adegan;
      setMaskot(simpanan.maskot);
    } else {
      canvas = document.createElement("canvas");
      canvas.className = styles.canvas;
      stage.appendChild(canvas);
      glRef.current = canvas;
      const start = async () => {
        try {
          const { createMaskot } = await import("./maskotEngine");
          if (cancelled) return;
          const m: Maskot = await createMaskot(canvas, ASSETS);
          if (cancelled) {
            m.dispose();
            return;
          }
          simpanan = simpanMaskot(canvas, m, saya);
          setMaskot(m);
        } catch (e) {
          console.warn("[maskot] 3D tidak tersedia, memakai poster:", e);
          // Jangan biarkan maskot tersembunyi menunggu kedatangan yang tidak akan terjadi.
          if (!cancelled && masukRef.current === "tunggu") {
            masukRef.current = "selesai";
            setMasuk("selesai");
          }
        }
      };
      timer = window.setTimeout(start, 600);
    }
    const onLost = () => {
      simpanan?.maskot.jalan(false);
      if (simpanan) buangSimpanan(simpanan);
      simpanan = null;
      if (!cancelled) setMaskot(null);
    };
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      setMaskot(null);
      // MFE lain sudah mengambil alih: jangan sentuh kanvasnya.
      if (simpanan && simpanan.pemilik !== saya) return;
      if (simpanan) titipMaskot(simpanan);
      else canvas.remove();
    };
  }, []);

  // Render berhenti ketika tab tersembunyi.
  useEffect(() => {
    if (!maskot) return;
    const sync = () => maskot.jalan(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      // Model bersama masih dititipkan atau sudah dipakai MFE lain: biarkan bergerak.
      if (wadah()[KUNCI_GLOBAL]?.maskot === maskot) return;
      maskot.jalan(false);
    };
  }, [maskot]);

  // Terbang berkeliling layar lalu salto dan superhero landing di header saat chat
  // dibuka, dan dengan cara yang sama di tempat asal saat ditutup. Tujuan diukur
  // tiap frame karena panel sendiri masih beranimasi masuk.
  useEffect(() => {
    const el = buttonRef.current;
    if (!el || pandu.aktif || (!open && !pernahPindah.current)) return;
    pernahPindah.current = true;
    setMode("terbang");
    const dari = letak.current;
    const langsung = gerakDikurangi();
    // Pulang dari panduan cukup satu putaran kecil.
    const singkat = dariPandu.current;
    dariPandu.current = false;
    let rute: Rute | null = null;
    let jadwal: ReturnType<typeof jadwalMendarat> | null = null;
    let ke0: Letak = ASAL;
    let lama = 0;
    let mulai = 0;
    let raf = 0;
    // Buka dan tutup chat: menukik ke tujuan, salto, lalu superhero landing.
    // Pulang dari panduan tetap mendarat biasa.
    const pahlawan = !singkat && !langsung && maskotRef.current !== null;
    const tunggu: number[] = [];
    // Setelah menghantam: berlutut, mendongak, lalu lanjut sesuai mode.
    const sesudahHantam = (akhir: Mode) => urutanMendarat(tunggu, () => setMode(akhir));

    // Panduan selesai saat maskot sudah di tempat asal (langkah "Asisten QA AI"):
    // cukup melompat di tempat, salto, lalu superhero landing tanpa terbang.
    if (
      singkat &&
      !open &&
      !langsung &&
      maskotRef.current !== null &&
      Math.hypot(dari.dx, dari.dy) < 40
    ) {
      const naik = Math.max(40, Math.min(TINGGI_LOMPAT, pusatAsal(el).y - 110));
      const lompat = (now: number) => {
        mulai = mulai || now;
        const u = Math.max(0, Math.min(1, (now - mulai) / LAMA_SIAP));
        letak.current = {
          dx: dari.dx * (1 - u),
          dy: dari.dy * (1 - u) - naik * 4 * u * (1 - u),
          s: dari.s + (1 - dari.s) * u,
        };
        terapkan(el, letak.current);
        if (u < 1) {
          // Tegak dan menghadap depan sejak awal; salto berjalan sepanjang lompatan.
          maskotRef.current?.terbang(0, -1, false, Math.max(0.04, u), 1);
          raf = requestAnimationFrame(lompat);
          return;
        }
        letak.current = ASAL;
        el.style.transform = "";
        sesudahHantam("bebas");
      };
      raf = requestAnimationFrame(lompat);
      return () => {
        cancelAnimationFrame(raf);
        tunggu.forEach((t) => window.clearTimeout(t));
      };
    }

    const langkah = (now: number) => {
      mulai = mulai || now;
      const ke = open && slotRef.current ? letakSlot(el, slotRef.current) : ASAL;
      if (!rute) {
        // Ruang menukik dari atas tujuan, dibatasi tepi atas layar.
        const tinggi = Math.max(0, Math.min(TINGGI_JATUH, pusatAsal(el).y + ke.dy - 110));
        rute = singkat
          ? rutePutar(el, dari, ke)
          : ruteKeliling(el, dari, ke, pahlawan ? tinggi : 0);
        ke0 = ke;
        lama = singkat
          ? Math.max(LAMA_PANDU_MIN, Math.min(LAMA_PANDU_MAKS, rute.total / LAJU_PANDU))
          : Math.max(LAMA_MIN, Math.min(LAMA_MAKS, rute.total / LAJU));
        if (pahlawan) {
          jadwal = jadwalMendarat(rute.total, Math.max(90, tinggi));
          lama = jadwal.lama;
        }
      }
      const q = langsung ? 1 : Math.max(0, Math.min(1, (now - mulai) / lama));
      const e = jadwal ? jadwal.di(q * lama) : haluskan(q);
      const kini = letakRute(rute, dari, ke0, ke, e);
      const m = maskotRef.current;
      const gx = kini.dx - letak.current.dx;
      letak.current = kini;
      // Model 3D memutar badannya sendiri; poster cukup dimiringkan.
      terapkan(el, kini, m || q >= 1 ? 0 : Math.max(-16, Math.min(16, gx)));
      // Tegak kembali sedikit sebelum sampai.
      if (langsung || (!pahlawan && lama * (1 - q) < LAMA_MENDARAT)) m?.mendarat();
      else {
        const a = rute.arah(e, majuPandang(rute.total, lama));
        // Salto hanya di fase mendarat, tepat di atas tempat asal.
        const siap = jadwal ? jadwal.siap(q * lama) : 0;
        const tegak = jadwal ? jadwal.tegak(q * lama) : 0;
        m?.terbang(a.x, a.y, !singkat, siap, tegak, open ? 3 : 5);
      }
      if (q < 1) {
        raf = requestAnimationFrame(langkah);
        return;
      }
      if (pahlawan) {
        // Di header tetap pada letak terakhir; di tempat asal transform dilepas.
        if (!open) {
          letak.current = ASAL;
          el.style.transform = "";
        }
        sesudahHantam(open ? "sandar" : "bebas");
        return;
      }
      if (!open) el.style.transform = "";
      setMode(open ? "sandar" : "bebas");
    };
    raf = requestAnimationFrame(langkah);
    return () => {
      cancelAnimationFrame(raf);
      tunggu.forEach((t) => window.clearTimeout(t));
    };
  }, [open, pandu.aktif, slotRef]);

  // Selama panduan berjalan, dampingi kotak penjelasannya. Tujuan diukur tiap
  // frame karena kotak berpindah tiap langkah, di-scroll, dan di-render ulang.
  useEffect(() => {
    const el = buttonRef.current;
    if (!el || !pandu.aktif) return;
    pernahPindah.current = true;
    dariPandu.current = true;
    setMode("pandu");
    setTiba(false);
    const langsung = gerakDikurangi();
    let tujuan: Letak = letak.current;
    let sudahTiba = false;
    let lalu = 0;
    let tanpaTur = 0;
    let raf = 0;
    // Gerak pegas teredam kritis menuju kotak penjelasan: kecepatannya selalu
    // menyambung, jadi tujuan yang bergeser (scroll, langkah berikutnya diklik saat
    // masih terbang) hanya membelokkan lintasan, tidak pernah membuat maskot melompat.
    const v = { x: 0, y: 0, s: 0 };
    let melaju = false;
    // `basis` digerakkan pegas; yang tampil = basis + putaran (lingkaran yang mulai dan
    // berakhir di nol dengan kecepatan nol, jadi menyatu mulus dengan luncuran).
    const basis: Letak = { ...letak.current };
    let urutan = -1;
    let perluPutar = false;
    let putaran: { mulai: number; lama: number; r: number; n: Titik; u: Titik; tahan: Letak } | null = null;
    let tampilLalu: Letak = { ...letak.current };
    const langkah = (now: number) => {
      raf = requestAnimationFrame(langkah);
      const dt = Math.min(0.05, lalu ? Math.max(0, now - lalu) / 1000 : 0.016);
      lalu = now;
      // Pengaman bila tur berakhir tanpa memberi tahu.
      tanpaTur = document.body.classList.contains("driver-active") ? 0 : tanpaTur + dt;
      if (tanpaTur > 0.6) {
        panduan.selesai();
        return;
      }
      const info = panduan.baca();
      let adaTujuan = false;
      if (info.target === "chat-ai") {
        tujuan = ASAL;
        adaTujuan = true;
      } else {
        // Selama pergantian langkah kotaknya tersembunyi: tetap menuju tujuan terakhir.
        const p = letakPandu(el);
        if (p) {
          tujuan = p.letak;
          adaTujuan = true;
          setSisi(p.sisi);
        }
      }
      const m = maskotRef.current;
      if (langsung) {
        letak.current = { ...tujuan };
        terapkan(el, letak.current);
        m?.mendarat();
        if (adaTujuan) setTiba(true);
        return;
      }
      // Langkah baru: bila penjelasan berikutnya jauh, terbang berputar dulu.
      if (info.urutan !== urutan) {
        urutan = info.urutan;
        perluPutar = true;
      }
      if (perluPutar && adaTujuan) {
        perluPutar = false;
        // Tanpa putaran: maskot cukup terbang meluncur halus ke penjelasan berikutnya.
        putaran = null;
      }
      // Berputar dulu di tempat berangkat; luncuran ke penjelasan berikutnya baru
      // dimulai menjelang putaran selesai, jadi maskot tiba lurus tanpa berputar.
      const sasaran = putaran && (now - putaran.mulai) / putaran.lama < 0.65 ? putaran.tahan : tujuan;
      // Pegas per sub-langkah kecil supaya stabil walau frame melambat.
      const W = 5.2;
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        v.x += (W * W * (sasaran.dx - basis.dx) - 2 * W * v.x) * h;
        v.y += (W * W * (sasaran.dy - basis.dy) - 2 * W * v.y) * h;
        v.s += (W * W * (sasaran.s - basis.s) - 2 * W * v.s) * h;
        basis.dx += v.x * h;
        basis.dy += v.y * h;
        basis.s += v.s * h;
      }
      const kini: Letak = { ...basis };
      if (putaran) {
        const q = (now - putaran.mulai) / putaran.lama;
        if (q >= 1) putaran = null;
        else {
          const a = Math.PI * 2 * halus(q);
          const { r, n: arah, u } = putaran;
          kini.dx += arah.x * r * (1 - Math.cos(a)) + u.x * r * Math.sin(a);
          kini.dy += arah.y * r * (1 - Math.cos(a)) + u.y * r * Math.sin(a);
        }
      }
      // Arah dan laju yang benar-benar tampil (luncuran + putaran) untuk pose terbang.
      const vx = dt > 0 ? (kini.dx - tampilLalu.dx) / dt : 0;
      const vy = dt > 0 ? (kini.dy - tampilLalu.dy) / dt : 0;
      tampilLalu = kini;
      letak.current = kini;
      const laju = Math.hypot(vx, vy);
      terapkan(el, kini, m ? 0 : Math.max(-14, Math.min(14, vx * 0.02)));
      // Pose terbang hanya untuk perpindahan jauh; ambang berbeda supaya tidak berkedip.
      melaju = putaran !== null || (melaju ? laju > 140 : laju > 320);
      if (melaju) m?.terbang(vx, vy, false);
      else m?.mendarat();
      const sisa = Math.hypot(tujuan.dx - kini.dx, tujuan.dy - kini.dy);
      if (adaTujuan) sudahTiba = !putaran && sisa < (sudahTiba ? 60 : 16) && laju < (sudahTiba ? 400 : 120);
      setTiba(sudahTiba);
    };
    raf = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(raf);
  }, [pandu.aktif]);

  // Dilempar: terbang searah lemparan, salto, lalu superhero landing di tempat baru.
  // Tempat asal baru disimpan saat menyentuh lantai; bila batal, tetap yang lama.
  useEffect(() => {
    const el = buttonRef.current;
    if (!lontaran || !el) return;
    if (open || pandu.aktif) {
      setLontaran(null);
      return;
    }
    pernahPindah.current = true;
    setMode("terbang");
    const dari = letak.current;
    const ke: Letak = {
      dx: lontaran.ke.left - lontaran.dari.left,
      dy: lontaran.dari.bottom - lontaran.ke.bottom,
      s: 1,
    };
    const jarak = Math.hypot(ke.dx - dari.dx, ke.dy - dari.dy);
    const laju = Math.hypot(lontaran.vx, lontaran.vy);
    let rute: Rute;
    let jadwal: ReturnType<typeof jadwalMendarat>;
    if (lontaran.keliling) {
      // Klik: mengelilingi layar dulu, lalu menukik, salto, dan superhero landing.
      const tinggi = Math.max(0, Math.min(TINGGI_JATUH, pusatAsal(el).y + ke.dy - 110));
      rute = ruteKeliling(el, dari, ke, tinggi);
      jadwal = jadwalMendarat(rute.total, Math.max(90, tinggi));
    } else {
      // Melambung ke arah lemparan dulu, lalu melengkung ke atas tempat mendarat.
      const kendali = {
        x: dari.dx + (lontaran.vx / laju) * jarak * 0.55,
        y: dari.dy + (lontaran.vy / laju) * jarak * 0.55 - Math.max(70, jarak * 0.3),
      };
      const tinggi = Math.max(0, Math.min(220, pusatAsal(el).y + ke.dy - 110));
      rute = ruteLengkung(dari, ke, tinggi, kendali);
      const lajuTerbang = Math.max(0.8, Math.min(1.8, laju));
      jadwal = jadwalMendarat(rute.total, Math.max(90, tinggi), {
        laju: lajuTerbang,
        min: 450,
        maks: 1600,
        berangkat: lajuTerbang,
      });
    }
    const tunggu: number[] = [];
    const batal = jalankanTukik(el, rute, jadwal, dari, letak, () => maskotRef.current, () => {
      // Pindahkan tempat asal dan lepas transform pada frame yang sama.
      flushSync(() => setPosisi(lontaran.ke));
      simpanPosisi(lontaran.ke);
      el.style.transform = "";
      letak.current = ASAL;
      urutanMendarat(tunggu, () => {
        setMode("bebas");
        setLontaran(null);
      });
    });
    return () => {
      batal();
      tunggu.forEach((t) => window.clearTimeout(t));
    };
  }, [lontaran, open, pandu.aktif]);

  // Kedatangan pertama per sesi: terbang masuk dari tepi layar, salto, lalu
  // superhero landing di tempat asal.
  useEffect(() => {
    const el = buttonRef.current;
    if (!maskot || !el || masukRef.current !== "tunggu") return;
    if (open || pandu.aktif) {
      masukRef.current = "selesai";
      setMasuk("selesai");
      return;
    }
    masukRef.current = "jalan";
    pernahPindah.current = true;
    setMode("terbang");
    const { clientWidth: vw, clientHeight: vh } = document.documentElement;
    const c = pusatAsal(el);
    const dariKiri = c.x < vw / 2;
    const dari: Letak = { dx: (dariKiri ? -160 : vw + 160) - c.x, dy: vh * 0.22 - c.y, s: 1 };
    const tinggi = Math.max(0, Math.min(TINGGI_JATUH, c.y - 110));
    const kendali = {
      x: dari.dx * 0.25,
      y: Math.min(dari.dy, -tinggi) - 120,
    };
    const rute = ruteLengkung(dari, ASAL, tinggi, kendali);
    const jadwal = jadwalMendarat(rute.total, Math.max(90, tinggi), {
      laju: 1.1,
      min: 1200,
      maks: 2600,
      berangkat: 1.1,
    });
    letak.current = dari;
    terapkan(el, dari);
    setMasuk("jalan");
    const tunggu: number[] = [];
    let tuntas = false;
    const batal = jalankanTukik(el, rute, jadwal, dari, letak, () => maskotRef.current, () => {
      tuntas = true;
      masukRef.current = "selesai";
      el.style.transform = "";
      letak.current = ASAL;
      urutanMendarat(tunggu, () => setMode("bebas"));
    });
    return () => {
      batal();
      tunggu.forEach((t) => window.clearTimeout(t));
      if (tuntas) return;
      // Terhenti di udara: kembalikan ke tempat asal. Bila efek dijalankan ulang
      // tanpa chat atau panduan, kedatangan dimulai lagi dari awal.
      el.style.transform = "";
      letak.current = ASAL;
      masukRef.current = "tunggu";
    };
  }, [maskot, open, pandu.aktif]);

  // Model 3D tidak kunjung siap: tampilkan saja maskot di tempatnya.
  useEffect(() => {
    if (masuk !== "tunggu") return;
    const t = window.setTimeout(() => {
      if (masukRef.current !== "tunggu") return;
      masukRef.current = "selesai";
      setMasuk("selesai");
    }, 7000);
    return () => window.clearTimeout(t);
  }, [masuk]);

  // Selama di header, ikuti bila jendela atau tinggi header berubah.
  useEffect(() => {
    const el = buttonRef.current;
    const slot = slotRef.current;
    if (mode !== "sandar" || !el || !slot) return;
    let raf = 0;
    const pasang = () => {
      letak.current = letakSlot(el, slot);
      terapkan(el, letak.current);
    };
    const jadwalkan = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(pasang);
    };
    pasang();
    window.addEventListener("resize", jadwalkan);
    const amati = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(jadwalkan);
    for (const induk of [slot.closest("header"), slot.closest('[role="dialog"]')]) {
      if (induk) amati?.observe(induk);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", jadwalkan);
      amati?.disconnect();
    };
  }, [mode, posisi, slotRef]);

  // Jejak asap dari api roket di kaki selama terbang. Digambar di lapisan selebar
  // layar supaya asapnya tertinggal di udara, bukan ikut bergerak bersama maskot.
  useEffect(() => {
    const lapis = asapRef.current;
    const ctx = lapis?.getContext("2d");
    if (!maskot || !lapis || !ctx) return;
    // Warna awal jejak asap: abu-abu muda, dengan semburat jingga tipis di dekat api.
    const abu = spriteAsap([232, 238, 244], [196, 210, 222]);
    const hangat = spriteAsap([255, 214, 140], [255, 138, 60]);
    let asap: Asap[] = [];
    // Dua api kaki, lalu dua api tangan (hanya selama pose terbang).
    const lalu: Array<{ x: number; y: number } | null> = [null, null, null, null];
    const sisa = [0, 0, 0, 0];
    let kosong = true;
    let waktu = 0;
    let raf = 0;
    const ukur = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      lapis.width = Math.round(window.innerWidth * d);
      lapis.height = Math.round(window.innerHeight * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    ukur();
    window.addEventListener("resize", ukur);
    const langkah = (now: number) => {
      raf = requestAnimationFrame(langkah);
      const dt = waktu ? Math.min(0.05, (now - waktu) / 1000) : 0.016;
      waktu = now;
      const api = maskot.posisiApi();
      const gl = glRef.current;
      if (api && gl) {
        const r = gl.getBoundingClientRect();
        const k = r.width / 220;
        api.titik.forEach((t, i) => {
          const p = { x: r.left + t.x * r.width, y: r.top + t.y * r.height };
          const q = lalu[i] ?? p;
          // Isi celah di antara frame supaya jejaknya tidak putus saat melaju cepat.
          const jarak = Math.hypot(p.x - q.x, p.y - q.y);
          sisa[i] += jarak / JARAK_ASAP + dt * 24;
          const n = Math.min(8, Math.floor(sisa[i]));
          sisa[i] -= n;
          for (let j = 0; j < n && asap.length < MAKS_ASAP; j++) {
            const u = (j + 1) / n;
            asap.push({
              x: q.x + (p.x - q.x) * u + (Math.random() - 0.5) * 4 * k,
              y: q.y + (p.y - q.y) * u + (Math.random() - 0.5) * 4 * k,
              vx: (Math.random() - 0.5) * 14,
              vy: -8 - Math.random() * 10,
              r0: (3 + Math.random() * 2) * k,
              r1: (16 + Math.random() * 12) * k,
              umur: 0,
              hidup: 0.8 + Math.random() * 0.6,
              a: TEBAL_ASAP * api.f,
            });
          }
          lalu[i] = p;
        });
        // Api yang padam: lupakan jejaknya supaya asap tidak menyambung saat menyala lagi.
        for (let i = api.titik.length; i < lalu.length; i++) lalu[i] = null;
      } else {
        lalu.fill(null);
      }
      if (!asap.length) {
        if (!kosong) {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          kosong = true;
        }
        return;
      }
      kosong = false;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      asap = asap.filter((p) => (p.umur += dt) < p.hidup);
      for (const p of asap) {
        const t = p.umur / p.hidup;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const rad = p.r0 + (p.r1 - p.r0) * (1 - (1 - t) ** 2);
        ctx.globalAlpha = p.a * (1 - t) ** 1.6;
        ctx.drawImage(abu, p.x - rad, p.y - rad, rad * 2, rad * 2);
        // Baru keluar dari api: masih kemerahan.
        if (t < 0.22) {
          const rr = rad * 0.8;
          ctx.globalAlpha = p.a * (1 - t / 0.22) * 0.9;
          ctx.drawImage(hangat, p.x - rr, p.y - rr, rr * 2, rr * 2);
        }
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(langkah);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", ukur);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
  }, [maskot]);

  // Kepala dan mata mengikuti kursor di seluruh halaman.
  useEffect(() => {
    if (!maskot) return;
    const root = document.documentElement;
    const onMove = (e: PointerEvent) => {
      const r = buttonRef.current?.getBoundingClientRect();
      if (!r || e.pointerType !== "mouse") return;
      maskot.lihat(
        (e.clientX - (r.left + r.width / 2)) / 420,
        (e.clientY - (r.top + r.height * 0.35)) / 420,
      );
    };
    const onLeave = () => maskot.lepasPandangan();
    window.addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [maskot]);

  // Terbang, bereaksi saat disorot, atau jalankan rangkaian adegan.
  useEffect(() => {
    if (mode !== "bebas") baruDitutup.current = true;
    if (!maskot) return;
    // Pose terbang diatur oleh loop penerbangan.
    if (mode === "terbang" || (mode === "pandu" && !tiba)) return;
    if (mode === "bebas" && hover) {
      baruDitutup.current = false;
      mainkan(maskot, HOVER[hoverIdx.current++ % HOVER.length]);
      return;
    }
    let ke = 0;
    const pilih = () => {
      if (mode === "sandar") return SANDAR[ke++ % SANDAR.length];
      if (mode === "pandu") {
        const daftar = pandu.target === "chat-ai" ? PANDU_DIRI : PANDU[sisi];
        return daftar[ke++ % daftar.length];
      }
      if (baruDitutup.current) {
        baruDitutup.current = false;
        return SETELAH_CHAT;
      }
      const a = IDLE[idleIdx.current++ % IDLE.length];
      const s = wadah()[KUNCI_GLOBAL];
      if (s) s.adegan = idleIdx.current;
      return a;
    };
    let timer = 0;
    const next = () => {
      const a = pilih();
      mainkan(maskot, a);
      timer = window.setTimeout(next, a.ms);
    };
    next();
    return () => window.clearTimeout(timer);
  }, [maskot, mode, hover, tiba, sisi, pandu.urutan, pandu.target]);

  // Tombol yang dinonaktifkan tidak selalu memicu pointerleave/blur.
  useEffect(() => {
    if (open) setHover(false);
  }, [open]);

  // Posisi tersimpan bisa berada di luar layar bila ukuran jendela berubah.
  useEffect(() => {
    const jaga = () => setPosisi((p) => p && batasi(p, buttonRef.current));
    jaga();
    window.addEventListener("resize", jaga);
    return () => window.removeEventListener("resize", jaga);
  }, []);

  const mulaiSeret = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (mode !== "bebas" || e.button !== 0 || !e.isPrimary) return;
    const css = window.getComputedStyle(e.currentTarget);
    abaikanKlik.current = false;
    seret.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      awal: { left: parseFloat(css.left) || 0, bottom: parseFloat(css.bottom) || 0 },
      akhir: null,
      jejak: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const gerakSeret = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = seret.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.jejak.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    if (d.jejak.length > 6) d.jejak.shift();
    if (!d.akhir && Math.hypot(dx, dy) < AMBANG_GESER) return;
    d.akhir = batasi({ left: d.awal.left + dx, bottom: d.awal.bottom - dy }, e.currentTarget);
    setGeser(true);
    setPosisi(d.akhir);
  };

  const selesaiSeret = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = seret.current;
    if (!d || d.id !== e.pointerId) return;
    seret.current = null;
    setGeser(false);
    if (!d.akhir) return;
    // Kecepatan lepas dari ~100 ms terakhir; berhenti dulu sebelum lepas = bukan lemparan.
    const akhir = d.jejak[d.jejak.length - 1];
    const awal = d.jejak.find((j) => akhir.t - j.t <= 100) ?? akhir;
    const lama = akhir.t - awal.t;
    const diam = e.timeStamp - akhir.t > 60;
    const vx = lama > 0 && !diam ? (akhir.x - awal.x) / lama : 0;
    const vy = lama > 0 && !diam ? (akhir.y - awal.y) / lama : 0;
    const ke = batasi(
      { left: d.akhir.left + vx * JANGKAU_LEMPAR, bottom: d.akhir.bottom - vy * JANGKAU_LEMPAR },
      e.currentTarget,
    );
    simpanPosisi(d.akhir);
    if (
      maskotRef.current !== null &&
      !gerakDikurangi() &&
      Math.hypot(vx, vy) >= LAJU_LEMPAR &&
      Math.hypot(ke.left - d.akhir.left, ke.bottom - d.akhir.bottom) > 60
    ) {
      setLontaran({ dari: d.akhir, ke, vx, vy });
    }
    // Klik yang menyusul lepas geser tidak boleh membuka chat.
    abaikanKlik.current = true;
    window.setTimeout(() => {
      abaikanKlik.current = false;
    }, 0);
  };

  /** Klik: terbang menyeberang ke sisi layar yang berlawanan (cermin horizontal). */
  const pindahSisi = (el: HTMLButtonElement) => {
    if (mode !== "bebas" || lontaran) return;
    const css = window.getComputedStyle(el);
    const dari: Posisi = { left: parseFloat(css.left) || 0, bottom: parseFloat(css.bottom) || 0 };
    const vw = document.documentElement.clientWidth;
    const ke = batasi({ left: vw - el.offsetWidth - dari.left, bottom: dari.bottom }, el);
    if (Math.abs(ke.left - dari.left) < 8) return;
    if (maskotRef.current !== null && !gerakDikurangi()) {
      setLontaran({ dari, ke, vx: Math.sign(ke.left - dari.left) * 1.2, vy: -0.9, keliling: true });
    } else {
      setPosisi(ke);
      simpanPosisi(ke);
    }
  };

  const diKanan =
    posisi === null ||
    posisi.left + (buttonRef.current?.offsetWidth || 92) / 2 > document.documentElement.clientWidth / 2;

  return (
    <>
      {/* Jejak asap: di depan panel chat, di belakang maskot, tidak menangkap klik. */}
      <canvas ref={asapRef} className={styles.asap} data-mode={mode} aria-hidden="true" />
      {/* Sasaran panduan: tetap di tempat asal walau maskot sedang pindah. */}
      {!open && (
        <span
          className={styles.jangkar}
          data-tour="chat-ai"
          style={posisi ?? undefined}
          aria-hidden="true"
        />
      )}
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-hidden={open || undefined}
        tabIndex={open ? -1 : undefined}
        data-mode={mode}
        data-masuk={masuk === "tunggu" ? "tunggu" : undefined}
        data-maskot={maskot ? "3d" : "poster"}
        aria-label="Move the AndesCorp mascot to the other side"
        data-geser={geser || undefined}
        data-balon={diKanan ? "kiri" : "kanan"}
        style={posisi ?? undefined}
        onClick={(e) => {
          if (abaikanKlik.current || open) return;
          if (onOpen) onOpen();
          else pindahSisi(e.currentTarget);
        }}
        onPointerDown={mulaiSeret}
        onPointerMove={gerakSeret}
        onPointerUp={selesaiSeret}
        onPointerCancel={selesaiSeret}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
      >
        <span className={styles.bubble}>
          <span className={styles.title}>AndesCorp Assistant</span>
          <span className={styles.sub}>Click to switch sides</span>
        </span>
        <span className={styles.stage} ref={stageRef} aria-hidden="true">
          <img className={styles.poster} src={POSTER} alt="" draggable={false} />
        </span>
      </button>
    </>
  );
}
