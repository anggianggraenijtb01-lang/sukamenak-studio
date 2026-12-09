import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  LayoutTemplate,
  UploadCloud,
  Download,
  Star,
  ChevronDown,
  ChevronUp,
  Printer,
  Layers,
  Monitor,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Clock,
  Flame,
  Check,
  Smartphone,
  Quote,
  Camera,
  Wand2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Share2,
  Heart,
  Image as ImageIcon,
  Globe,
} from 'lucide-react';
import { getFeatureSvg, getLightFeatureIllustration } from '../../services/posterGraphics';
import { DesaSukamenakSection } from '../../components/public/DesaSukamenakSection';

/* ─── Koleksi Template Poster Lokal Siap Pakai (Style Referensi Modern Prompt) ─── */
const TEMPLATES_SHOWCASE = [
  {
    id: 't1',
    title: 'Keripik Tempe Gurih Daun Jeruk',
    category: 'UMKM Kuliner',
    desc: 'Full-shot close-up foto produk keripik tempe renyah di atas piring kayu saji dengan taburan daun jeruk segar, pencahayaan alami studio hangat.',
    image: '/posters/poster-keripik.webp',
    modelBadge: 'Template Siap Pakai',
    likes: 48,
  },
  {
    id: 't2',
    title: 'Pengajian Rutin Silaturahmi Warga',
    category: 'Pengumuman Resmi',
    desc: 'Format poster pengumuman jadwal pengajian rutin bulanan warga desa dengan kaligrafi islami anggun dan layout tipografi jelas.',
    image: '/posters/poster-pengajian.webp',
    modelBadge: 'Template Siap Pakai',
    likes: 35,
  },
  {
    id: 't3',
    title: 'Bazar Murah Sembako RT 03',
    category: 'Kegiatan Warga',
    desc: 'Suasana pasar rakyat bazar murah sembako dan festival aneka kuliner warga desa dengan hiasan bendera semarak.',
    image: '/posters/poster-bazar.webp',
    modelBadge: 'Template Siap Pakai',
    likes: 52,
  },
  {
    id: 't4',
    title: 'Kopi Robusta Pegunungan Sukamenak',
    category: 'Produk Unggulan Desa',
    desc: 'Tampilan premium secangkir kopi hitam panas mengepul dari biji robusta asli perkebunan desa dengan tekstur meja kayu rustic.',
    image: '/posters/poster-kopi.webp',
    modelBadge: 'Template Siap Pakai',
    likes: 61,
  },
  {
    id: 't5',
    title: 'Tas Rajut & Kriya Kreatif PKK',
    category: 'Kriya & Fashion',
    desc: 'Foto katalog produk tas rajut anyaman tangan karya kelompok kreatif ibu-ibu PKK dengan latar bersih dan detail serat kain rapi.',
    image: '/posters/poster-kriya.webp',
    modelBadge: 'Template Siap Pakai',
    likes: 29,
  },
];

/* ─── FAQs (Ringkas, Jelas, dan Mudah Dipahami) ──── */
const FAQS = [
  {
    id: 'f1',
    q: 'Bagaimana cara mulai membuat poster?',
    a: 'Pilih template di Galeri atau tulis ide Anda di Studio Generator, lalu unggah foto produk untuk langsung ditata otomatis.',
  },
  {
    id: 'f2',
    q: 'Apakah harus paham desain atau menulis prompt yang rumit?',
    a: 'Tidak perlu. Cukup masukkan judul, keterangan singkat, dan foto dari kamera HP, sistem akan merapikan komposisinya secara otomatis.',
  },
  {
    id: 'f3',
    q: 'Apakah teks, harga, dan informasi pada template bisa diubah?',
    a: 'Bisa. Anda bebas mengganti judul, harga promo, kontak pemesanan, maupun detail acara sesuai kebutuhan.',
  },
  {
    id: 'f4',
    q: 'Bagaimana jika foto dari kamera HP kurang terang?',
    a: 'Sistem akan membantu menyesuaikan pencahayaan dan kontras agar objek foto tampil jernih dan siap dibagikan.',
  },
  {
    id: 'f5',
    q: 'Apakah ada batasan pemakaian harian?',
    a: 'Anda bebas melihat katalog. Jumlah pembuatan gambar per hari mengikuti kuota yang ditampilkan di akun Anda.',
  },
];

export const LandingPage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<string | null>('f1');
  // A plain `alert()` for "copied" is a browser modal: it blocks the page, cannot be styled and is the only
  // place in the app that does it. The confirmation is inline, announced, and gone after a moment.
  const [copied, setCopied] = useState<string | null>(null);
  const cardScrollRef = React.useRef<HTMLDivElement>(null);

  const announceCopied = (text: string) => {
    setCopied(text);
    window.setTimeout(() => setCopied((current) => (current === text ? null : current)), 2200);
  };

  const scrollCards = (direction: 'left' | 'right') => {
    if (cardScrollRef.current) {
      const scrollAmount = direction === 'left' ? -280 : 280;
      cardScrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <div className="landing-page bg-[#F8FAFC] text-[#0F172A] selection:bg-[#203B5D] selection:text-white">

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 1 — HERO SECTION
          Ciri Khas: "Moving Frosted Glass & Dynamic Fan Showcase"
      ═══════════════════════════════════════════════════════════════════ */}
      <section
        id="beranda"
        className="relative bg-[#f3f6fa] py-20 sm:py-28 overflow-hidden min-h-[65vh] flex flex-col justify-center"
      >
        {/* ── Pola grid garis halus di latar (fade ke tepi) ── */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(32,59,93,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(32,59,93,0.07) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse 75% 65% at 50% 42%, #000 35%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 42%, #000 35%, transparent 100%)',
          }}
        />

        {/* ── Main Hero Content ── */}
        <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
          {/* Top Capsule Badge with Glass Border */}
          <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full glass-panel shadow-sm text-xs font-extrabold text-[#203B5D] mb-8 border border-white/80 hover:border-[#BFDBFE] transition-colors">
            <span className="w-2 h-2 rounded-full bg-[#203B5D] animate-ping" />
            <span>Studio visual untuk usaha Sukamenak</span>
          </div>

          {/* Headline Utama */}
          <h1 className="text-[#0F172A] leading-[1.08] mb-6 tracking-tight">
            <span className="block text-4xl sm:text-5xl lg:text-6xl font-black">
              Buat materi promosi
            </span>
            <span className="block text-4xl sm:text-5xl lg:text-6xl font-black text-[#203B5D] mt-2">
              yang mudah dipahami
            </span>
          </h1>

          {/* Sub-headline Deskriptif (Inklusif untuk UMKM, komunitas, & masyarakat) */}
          <p className="text-base sm:text-lg text-[#475569] max-w-2xl mx-auto mb-10 leading-relaxed font-normal">
            Pilih desain, tulis detail produk Anda, lalu buat gambar promosi dengan langkah yang mudah diikuti.
          </p>

          {/* Tombol Aksi CTA Ganda */}
          <div className="flex flex-wrap justify-center items-center gap-4">
            <Link
              to="/creator/studio"
              className="group inline-flex items-center gap-3 px-8 py-4 rounded-full bg-[#203B5D] hover:bg-[#1E3A8A] text-white font-extrabold text-base shadow-xl shadow-blue-500/25 transition-all hover:shadow-2xl hover:shadow-blue-500/35 hover:-translate-y-0.5 active:translate-y-0"
            >
              <span>Mulai Buat Gambar</span>
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </Link>

            <a
              href="#cara-kerja"
              className="inline-flex items-center gap-2 px-7 py-4 rounded-full glass-panel hover:bg-white text-[#0F172A] font-bold text-base transition-all hover:border-[#203B5D]"
            >
              Lihat Cara Kerja
            </a>
          </div>
        </div>
      </section>

      <DesaSukamenakSection />

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 2 — CARA KERJA
          Ciri Khas: "Blueprint Flow & Connected Glowing Step Rail"
      ═══════════════════════════════════════════════════════════════════ */}
      <section id="cara-kerja" className="relative bg-white py-28 px-6 overflow-hidden">
        {/* Characteristic Accent: Blueprint subtle line watermark */}
        <div className="absolute top-0 right-0 w-72 h-72 rounded-full bg-[#EFF6FF] -mr-20 -mt-20 blur-2xl pointer-events-none" />

        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
          {/* Kiri: Giant Editorial Typography & Mission Statement */}
          <div className="lg:col-span-5 space-y-6">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0F172A] tracking-tight leading-tight whitespace-nowrap">
              Cara <span className="text-[#203B5D]">Kerja</span>
            </h2>

            <p className="text-base text-[#475569] leading-relaxed">
              Dirancang khusus untuk pelaku UMKM dan kreator yang awam desain grafis. Tidak perlu menguasai aplikasi desain. Pilih contoh yang cocok, isi informasi produk, dan tulis gambaran hasil yang Anda inginkan.
            </p>
          </div>

          {/* Kanan: Connected Step Rail with Interactive Simulation Card */}
          <div className="lg:col-span-7 space-y-6 relative">
            {/* Connected Vertical Gradient Rail */}
            <div className="absolute left-[31px] top-8 bottom-8 w-1 bg-gradient-to-b from-[#132247] via-[#1E3A8A] to-[#60A5FA] rounded-full hidden sm:block" />

            {[
              {
                n: '01',
                Icon: LayoutTemplate,
                title: 'Pilih Contoh Desain atau Tulis Ide',
                desc: 'Pilih model desain yang sudah disiapkan, atau cukup ketik gambaran gambar yang diinginkan.',
              },
              {
                n: '02',
                Icon: UploadCloud,
                title: 'Sistem Otomatis Merapikan',
                desc: 'Sistem pintar kami akan langsung mengatur susunan gambar, tulisan, dan pencahayaan agar terlihat menarik dan rapi.',
              },
              {
                n: '03',
                Icon: Download,
                title: 'Simpan Gambar Kualitas Jernih',
                desc: 'Gambar siap dalam hitungan detik dengan hasil yang tidak pecah. Langsung siap dikirim ke grup WhatsApp atau media sosial lainnya.',
              },
            ].map(({ n, title, desc }) => (
              <div
                key={n}
                className="relative rounded-3xl p-6 sm:p-7 sm:ml-8 transition-all duration-300 group bg-gradient-to-r from-[#132247] to-[#1E3A8A] text-white shadow-xl shadow-blue-950/20 border border-blue-400/25 hover:border-white/60 hover:shadow-2xl hover:shadow-blue-900/35 hover:-translate-y-1 overflow-hidden"
              >
                {/* Pendaran Aksen Halus di Sudut Kartu */}
                <div className="absolute -top-10 -right-10 w-36 h-36 bg-blue-400/10 rounded-full blur-xl pointer-events-none group-hover:scale-125 transition-transform duration-500" />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-white text-[#132247] border border-white/80 flex items-center justify-center font-black text-xl flex-shrink-0 shadow-md transition-transform group-hover:scale-105">
                      {n}
                    </div>
                    <div>
                      <h3 className="font-black text-lg sm:text-xl text-white mb-1.5 leading-snug">
                        {title}
                      </h3>
                      <p className="text-sm leading-relaxed text-blue-100/90 font-normal">
                        {desc}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 3 — KEMUDAHAN LAYANAN (FEATURE SECTION)
          Gaya: Frosted Glassmorphism & Floating Glass Orbs dengan Kartu Navy Royal Blue
      ═══════════════════════════════════════════════════════════════════ */}
      <section id="layanan" className="relative bg-[#F8FAFC] py-24 sm:py-28 px-6 overflow-hidden">
        <div className="max-w-7xl mx-auto relative z-10">
          {/* Header Bagian (Tengah) */}
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0F172A] tracking-tight leading-[1.12]">
              Fasilitas Mandiri{' '}
              <span className="text-[#1E3A8A]">untuk Usaha</span>
            </h2>

            <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl mx-auto font-normal">
              Seluruh fasilitas dirancang agar pengurus lingkungan dan pelaku usaha desa bisa langsung membuat materi promosi rapi tanpa keahlian khusus.
            </p>
          </div>

          {/* Barisan 3 Kartu Berdampingan (Grid 3 Kolom - Warna Deep Navy Tua dengan Aksen Shape Vektor di atas Kanvas Putih) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Kartu 1: Pilihan Template Siap Pakai (Deep Navy Tua dengan Aksen Shape) */}
            <div className="bg-gradient-to-b from-[#132247] to-[#1E3A8A] rounded-3xl border border-blue-400/25 hover:border-white/60 p-6 sm:p-7 shadow-2xl shadow-blue-950/20 hover:shadow-2xl hover:shadow-blue-900/35 hover:-translate-y-2 transition-all duration-300 group relative overflow-hidden">
              
              {/* Visual Header Mockup */}
              <div className="relative aspect-[16/10] mb-5 flex items-center justify-center overflow-hidden z-10">
                <img src="/features/feature-galeri.png" alt="Ilustrasi galeri template" className="w-full h-full object-contain" />
              </div>

              {/* Judul & Deskripsi */}
              <div className="relative z-10">
                <h3 className="text-lg sm:text-xl font-bold text-white leading-snug mb-2">
                  Galeri Template Siap Pakai
                </h3>

                <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed font-normal text-left">
                  Pilih contoh poster UMKM yang sudah jadi untuk jualan makanan, kerajinan, hingga pengumuman warga, lalu tinggal isi teks dan detail produk Anda.
                </p>
              </div>
            </div>

            {/* Kartu 2: Penyesuaian Foto Praktis (Deep Navy Tua dengan Aksen Shape) */}
            <div className="bg-gradient-to-b from-[#132247] to-[#1E3A8A] rounded-3xl border border-blue-400/25 hover:border-white/60 p-6 sm:p-7 shadow-2xl shadow-blue-950/20 hover:shadow-2xl hover:shadow-blue-900/35 hover:-translate-y-2 transition-all duration-300 group relative overflow-hidden">
              
              {/* Visual Header Mockup */}
              <div className="relative aspect-[16/10] mb-5 flex items-center justify-center overflow-hidden z-10">
                <img src="/features/feature-studio.png" alt="Ilustrasi studio generator" className="w-full h-full object-contain" />
              </div>

              {/* Judul & Deskripsi */}
              <div className="relative z-10">
                <h3 className="text-lg sm:text-xl font-bold text-white leading-snug mb-2">
                  Buat Gambar di Studio
                </h3>

                <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed font-normal text-left">
                  Pilih template atau tulis deskripsi produk, lalu sistem membuat visual promosi lengkap dengan teks yang tertata otomatis. Punya foto HP bisa jadi acuan, tanpa foto pun bisa.
                </p>
              </div>
            </div>

            {/* Kartu 3: Akses Mudah (Deep Navy Tua dengan Aksen Shape) */}
            <div className="bg-gradient-to-b from-[#132247] to-[#1E3A8A] rounded-3xl border border-blue-400/25 hover:border-white/60 p-6 sm:p-7 shadow-2xl shadow-blue-950/20 hover:shadow-2xl hover:shadow-blue-900/35 hover:-translate-y-2 transition-all duration-300 group relative overflow-hidden">
              
              {/* Visual Header Mockup */}
              <div className="relative aspect-[16/10] mb-5 flex items-center justify-center overflow-hidden z-10">
                <img src="/features/feature-advisor.png" alt="Ilustrasi perapi prompt" className="w-full h-full object-contain" />
              </div>

              {/* Judul & Deskripsi */}
              <div className="relative z-10">
                <h3 className="text-lg sm:text-xl font-bold text-white leading-snug mb-2">
                  Perapi Prompt &amp; Panduan
                </h3>

                <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed font-normal text-left">
                  Panduan dan simulator perapi prompt membantu Anda menyusun deskripsi yang ringkas dan tajam, supaya hasil gambar lebih sesuai keinginan.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 4 — TEMPLATE POSTER
          Ciri Khas: "Interactive Template Showcase & Smooth Horizontal Rail"
      ═══════════════════════════════════════════════════════════════════ */}
      <section id="katalog-contoh" className="relative bg-white py-24 px-6 overflow-hidden">
        <div className="max-w-7xl mx-auto relative z-10">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-3">
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#0F172A] tracking-tight leading-[1.05]">
              Template <span className="text-[#203B5D]">Gambar</span>
            </h2>
            <p className="text-sm sm:text-base text-[#475569]">
              Pilih template gambar yang sesuai dengan kegiatan warga dan usaha Anda. Foto dan teks otomatis tertata rapi siap cetak.
            </p>
          </div>

          {/* Slider Controls Bar */}
          <div className="flex items-center justify-between gap-4 mb-6 px-2">
            <div className="text-xs sm:text-sm font-bold text-slate-500 flex items-center gap-2">
              <span>← Geser kartu untuk melihat template lainnya →</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollCards('left')}
                className="w-10 h-10 rounded-full bg-white border border-slate-200 text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#203B5D] hover:text-[#203B5D] flex items-center justify-center shadow-xs transition-all active:scale-95"
                title="Geser ke kiri"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollCards('right')}
                className="w-10 h-10 rounded-full bg-white border border-slate-200 text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#203B5D] hover:text-[#203B5D] flex items-center justify-center shadow-xs transition-all active:scale-95"
                title="Geser ke kanan"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Horizontal Scroll Rail (Style Referensi Modern Card) */}
          <div
            ref={cardScrollRef}
            className="flex gap-6 overflow-x-auto pb-8 pt-2 scroll-smooth no-scrollbar scrollbar-none px-2"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {TEMPLATES_SHOWCASE.map((tpl) => (
              <div
                key={tpl.id}
                className="w-[290px] sm:w-[320px] flex-shrink-0 bg-white rounded-3xl p-3.5 sm:p-4 shadow-lg shadow-slate-200/50 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1.5 select-none outline-none focus:outline-none active:outline-none ring-0 focus:ring-0 active:ring-0"
              >
                {/* Top Image Container: Clean rounded photo without dirty gradient lines */}
                <div className="relative aspect-[4/4.5] rounded-2xl overflow-hidden bg-slate-50 select-none">
                  <img
                    src={tpl.image}
                    alt={tpl.title}
                    draggable={false}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none select-none"
                    loading="lazy"
                  />

                  {/* Top Badges (Image & AI Studio) */}
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md text-[11px] font-bold text-slate-700 shadow-xs">
                      <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                      <span>Image</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#EFF6FF]/95 backdrop-blur-md text-[11px] font-bold text-[#203B5D] shadow-xs">
                      <Sparkles className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>{tpl.modelBadge}</span>
                    </span>
                  </div>
                </div>

                {/* Card Content (Clean Modern Typography) */}
                <div className="px-1.5 pt-3.5 pb-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-sans text-[16px] sm:text-[17px] font-bold text-[#203B5D] leading-snug line-clamp-2">
                      {tpl.title}
                    </h3>
                    <p className="text-[12px] sm:text-[13px] text-slate-500 leading-relaxed line-clamp-3 mt-1.5 font-normal">
                      {tpl.desc}
                    </p>
                  </div>

                  {/* Card Footer Action Row: Copy & Share (Like dihapus) */}
                  <div className="mt-4 pt-2 flex items-center justify-between text-xs text-slate-600 font-semibold">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard) {
                            void navigator.clipboard.writeText(tpl.desc);
                            announceCopied(`Prompt "${tpl.title}" berhasil disalin!`);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-[#203B5D] hover:text-[#1E3A8A] transition-colors font-bold cursor-pointer"
                        title="Salin deskripsi prompt"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#203B5D]" />
                        <span>Copy</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard) {
                            void navigator.clipboard.writeText(window.location.origin + '/creator/studio');
                            announceCopied('Tautan berhasil disalin!');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#203B5D] transition-colors cursor-pointer"
                        title="Bagikan tautan template"
                      >
                        <Share2 className="w-3.5 h-3.5 text-slate-400 hover:text-[#203B5D]" />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 5 — FAQ (Header di Atas & Accordion Bernomor Frosted Glass)
      ═══════════════════════════════════════════════════════════════════ */}
      <section id="faq" className="relative bg-gradient-to-b from-[#F8FAFC] via-[#EFF6FF]/60 to-[#F8FAFC] py-24 sm:py-28 px-6 overflow-hidden border-t border-slate-100">
        {/* Ambient Soft Blue Orbs */}
        <div className="absolute -top-20 -left-20 w-96 h-96 rounded-full bg-[#203B5D]/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-96 h-96 rounded-full bg-[#1E3A8A]/10 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto relative z-10 space-y-10">
          {/* Header di Atas (Rata Tengah) */}
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0F172A] tracking-tight leading-[1.12]">
              Pertanyaan <span className="text-[#1E3A8A]">Umum</span>
            </h2>

            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Jawaban singkat seputar penggunaan Sukamenak Studio.
            </p>
          </div>

          {/* Accordion Bernomor 01-05 */}
          <div className="space-y-3.5">
            {FAQS.map((faq, index) => {
              const isOpen = openFaq === faq.id;
              const num = String(index + 1).padStart(2, '0');

              return (
                <button
                  key={faq.id}
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                  className={`w-full text-left rounded-2xl p-5 sm:p-6 flex items-start justify-between gap-4 transition-all duration-300 cursor-pointer ${
                    isOpen
                      ? 'bg-gradient-to-r from-[#132247] to-[#1E3A8A] text-white shadow-xl shadow-blue-950/20 border border-blue-400/30'
                      : 'glass-panel hover:bg-white text-[#0F172A] border border-slate-200/90 hover:border-[#203B5D]/40 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-start gap-4 flex-1">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-white text-[#132247] shadow-sm'
                          : 'bg-[#EFF6FF] text-[#1E3A8A] border border-blue-200'
                      }`}
                    >
                      {num}
                    </span>

                    <div className="space-y-1.5 flex-1 pt-1">
                      <div className="font-bold text-sm sm:text-base leading-snug">
                        {faq.q}
                      </div>
                      {isOpen && (
                        <div className="pt-2.5 text-xs sm:text-sm text-blue-100/95 leading-relaxed font-normal border-t border-white/15">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-shrink-0 pt-2">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-white" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#64748B]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          SECTION 6 — CTA BANNER
          Ciri Khas: "Cinematic Dark Horizon with 3D Giant Watermark & Glowing Portal"
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="relative bg-[#F8FAFC] py-32 px-6 overflow-hidden text-center">
        <div className="relative z-10 max-w-3xl mx-auto space-y-8">
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#0F172A] leading-tight tracking-tight uppercase">
            TEMUKAN INSPIRASI
            <br />
            <span className="text-[#203B5D]">PROMPT DI SINI</span>
          </h2>

          <p className="text-base sm:text-lg text-[#475569] max-w-xl mx-auto leading-relaxed">
            Tersedia banyak contoh prompt siap pakai untuk produk UMKM, kerajinan, hingga poster jualan.
          </p>

          <div className="flex flex-wrap justify-center items-center gap-4 pt-2">
            <Link
              to="/creator/gallery"
              className="inline-flex items-center gap-3 px-10 py-5 rounded-full bg-[#203B5D] hover:bg-[#16304F] text-white font-black text-lg shadow-2xl shadow-blue-500/30 transition-all hover:scale-105 active:scale-100"
            >
              <span>Mulai Sekarang</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-bold shadow-xl border border-white/10"
        >
          {copied}
        </div>
      )}

    </div>
  );
};
