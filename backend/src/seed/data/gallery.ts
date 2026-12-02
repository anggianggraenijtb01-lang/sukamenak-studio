export interface SeedGalleryItem {
  title: string;
  template_slug: string;
  /** File under frontend/public, copied into local storage as the gallery image. */
  image_file: string;
  slot_values: Record<string, string>;
  remarks?: string;
  is_featured?: boolean;
}

/** Examples shown on the public gallery. `display_prompt` is derived from slot_values + remarks only. */
export const SEED_GALLERY: readonly SeedGalleryItem[] = [
  {
    title: 'Keripik Tempe Renyah',
    template_slug: 'poster-promo-produk',
    image_file: 'posters/poster-keripik-proper.webp',
    slot_values: {
      product: 'keripik tempe renyah dalam kemasan standing pouch',
      color: 'oranye hangat dan krem',
      lighting: 'soft diffused daylight',
      title: 'Keripik Tempe Sukamenak',
    },
    remarks: 'suasana hangat, kemasan bersih dan higienis',
    is_featured: true,
  },
  {
    title: 'Bazar UMKM RW 15',
    template_slug: 'poster-kegiatan-organisasi',
    image_file: 'posters/poster-bazar.webp',
    slot_values: {
      background: 'halaman balai warga di pagi hari',
      style: 'warm traditional Indonesian village charm',
      title: 'Bazar UMKM RW 15',
      date_venue: 'Minggu 07.00 WIB, Balai Warga',
    },
    remarks: 'meriah, penuh umbul-umbul',
    is_featured: true,
  },
  {
    title: 'Kopi Desa Sukamenak',
    template_slug: 'konten-feed-produk-4-5',
    image_file: 'posters/poster-kopi.webp',
    slot_values: {
      product: 'kopi bubuk arabika dalam standing pouch',
      color: 'cokelat tua dan krem',
      background: 'meja kayu dengan biji kopi',
      title: 'Kopi Pegunungan',
    },
  },
  {
    title: 'Kriya Anyaman Warga',
    template_slug: 'foto-produk-gaya-hidup',
    image_file: 'posters/poster-kriya.webp',
    slot_values: {
      product: 'tas anyaman pandan buatan ibu-ibu PKK',
      background: 'meja kayu dekat jendela',
      angle: 'top-down flat lay',
    },
    remarks: 'warna alami, cahaya jendela lembut',
  },
  {
    title: 'Kue Lebaran',
    template_slug: 'ucapan-selamat-greeting',
    image_file: 'posters/poster-kue.webp',
    slot_values: {
      product: 'toples kue kering dan bunga melati',
      color: 'emas lembut dan hijau tua',
      title: 'Selamat Hari Raya',
    },
    remarks: 'hangat dan penuh syukur',
    is_featured: true,
  },
  {
    title: 'Pengajian Akbar',
    template_slug: 'poster-kegiatan-organisasi',
    image_file: 'posters/poster-pengajian.webp',
    slot_values: {
      background: 'masjid kampung saat senja',
      lighting: 'warm golden-hour light',
      title: 'Pengajian Akbar',
    },
  },
  {
    title: 'Diskon Akhir Pekan',
    template_slug: 'poster-diskon-harian',
    image_file: 'posters/poster-diskon.webp',
    slot_values: {
      product: 'keripik tempe kemasan 250 gram dengan pita merah',
      color: 'merah hangat dan krem',
      background: 'meja kayu warung desa',
      title: 'Diskon 25%',
      subtitle: 'Hanya Sabtu dan Minggu',
      cta: 'Pesan lewat WhatsApp',
    },
    remarks: 'mendesak tapi tetap ramah',
    is_featured: true,
  },
  {
    title: 'Menu Warung Bu Yati',
    template_slug: 'poster-menu-harga-warung',
    image_file: 'posters/poster-menu-warung.webp',
    slot_values: {
      product: 'semangkuk camilan desa di samping papan tulis kosong',
      background: 'meja warung dengan lampu gantung',
      title: 'Menu Hari Ini',
      subtitle: 'Keripik tempe 8.000\nPeyek 7.000\nKopi 5.000',
      cta: 'Buka 07.00 - 21.00',
    },
    remarks: 'hangat dan bersahaja',
  },
  {
    title: 'Flash Sale Kemasan Baru',
    template_slug: 'feed-flash-sale',
    image_file: 'posters/feed-flash-sale.webp',
    slot_values: {
      product: 'aneka camilan desa dan kopi bubuk',
      background: 'meja kayu dengan ruang kosong di kanan',
      title: 'Flash Sale Hari Ini',
      cta: 'Stok terbatas',
    },
    remarks: 'cerah, rapi, ruang teks lega',
  },
  {
    title: 'Katalog Baru Keripik',
    template_slug: 'story-katalog-baru',
    image_file: 'posters/story-katalog.webp',
    slot_values: {
      product: 'tangan memegang kemasan keripik kertas kraft',
      background: 'meja rumah dengan kerupuk dan teh',
      title: 'Varian Baru: Pedas Daun Jeruk',
      cta: 'Geser ke atas',
    },
    remarks: 'minimalis, fokus ke kemasan',
  },
  {
    title: 'Flat Lay Camilan Desa',
    template_slug: 'foto-produk-flat-lay',
    image_file: 'posters/produk-flat-lay.webp',
    slot_values: {
      product: 'kemasan standing pouch keripik tempe',
      background: 'daun pisang, cabai merah, dan irisan tempe',
      angle: 'top-down flat lay',
      lighting: 'bright even high-key lighting',
    },
    remarks: 'properti alami, warna cerah',
  },
];
