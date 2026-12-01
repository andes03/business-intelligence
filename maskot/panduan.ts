/** Penghubung tur "Panduan" (driver.js) dengan maskot: tur melapor langkah yang
 * sedang dijelaskan, maskot berdiri di samping kotak penjelasannya. */
export type Panduan = Readonly<{
  aktif: boolean;
  /** Nilai data-tour langkah yang sedang disorot. */
  target: string;
  /** Bertambah tiap langkah. */
  urutan: number;
}>;

const DIAM: Panduan = { aktif: false, target: "", urutan: 0 };

let kini: Panduan = DIAM;
const pendengar = new Set<() => void>();

function ubah(p: Panduan) {
  kini = p;
  pendengar.forEach((f) => f());
}

export const panduan = {
  baca: () => kini,
  langganan(f: () => void) {
    pendengar.add(f);
    return () => {
      pendengar.delete(f);
    };
  },
  langkah(elemen?: Element) {
    ubah({
      aktif: true,
      target: elemen?.getAttribute("data-tour") ?? "",
      urutan: kini.urutan + 1,
    });
  },
  selesai() {
    if (kini.aktif) ubah(DIAM);
  },
};
