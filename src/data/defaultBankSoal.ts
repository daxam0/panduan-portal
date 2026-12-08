import type { BankSoalAI } from '../types/portal';

interface SeedQuestionEntry {
  pertanyaan: string;
  kategori_topik: string;
  jabatan_target: string;
}

const RAW_SEED_BANK_SOAL: SeedQuestionEntry[] = [
  // 1-18: SA & Pelayanan Area Penjualan
  {
    pertanyaan: 'Saya seorang SA, apa saja yang perlu diperhatikan dalam melakukan pelayanan kepada pelanggan?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana etika greeting dan menyambut pelanggan yang baru masuk ke area konter?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa yang harus dilakukan SA saat pelanggan terlihat hanya melihat-lihat tanpa langsung bertanya?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana cara SA menggali kebutuhan model dan ukuran sepatu yang pas untuk pelanggan?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa aturan penyampaian harga, promo, dan diskon oleh SA agar tidak membingungkan pembeli?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana teknik menawarkan produk alternatif jika ukuran atau warna yang dicari sedang kosong?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana cara SA melakukan cross-selling produk perawatan sepatu atau aksesori tambahan di toko?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa standar penataan display rak, kerapian pasang sepatu, dan label harga sebelum toko buka?',
    kategori_topik: 'Display & Area',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana prosedur SA meminta stok ukuran dari tim Gudang saat sedang mendampingi pelanggan?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa yang harus diperhatikan SA ketika pelanggan mencoba beberapa model sepatu sekaligus?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana mengarahkan pelanggan yang sudah selesai memilih barang menuju meja Kasir dengan ramah?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Jika pelanggan membandingkan harga dengan toko sebelah atau marketplace online, bagaimana SA menjawabnya?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa tanggung jawab harian SA saat shift pagi maupun shift siang sebelum serah terima shift?',
    kategori_topik: 'Jobdesk SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana cara merapikan kembali sepatu bekas fitting pelanggan agar area display tetap rapi?',
    kategori_topik: 'Display & Area',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa hal penting yang wajib dicek SA pada kondisi fisik barang sebelum diserahkan ke Kasir?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana sikap SA yang tepat saat toko sedang ramai dan ada lebih dari satu pelanggan menunggu?',
    kategori_topik: 'Pelayanan SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Apa saja target dan fokus pembelajaran utama selama masa silabus training SA?',
    kategori_topik: 'Training SA',
    jabatan_target: 'SA',
  },
  {
    pertanyaan: 'Bagaimana cara SA menjaga keamanan barang pajangan bernilai tinggi dari risiko kehilangan?',
    kategori_topik: 'Keamanan Area',
    jabatan_target: 'SA',
  },

  // 19-34: Kasir & Transaksi Pembayaran
  {
    pertanyaan: 'Apa saja persiapan Kasir sebelum mesin POS dibuka dan toko mulai beroperasi di pagi hari?',
    kategori_topik: 'Operasional Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana langkah melayani pembayaran pelanggan menggunakan EDC debit, kartu kredit, atau QRIS?',
    kategori_topik: 'Pembayaran',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Apa yang harus dilakukan Kasir jika terjadi transaksi EDC atau QRIS menggantung (pending)?',
    kategori_topik: 'Transaksi Kendala',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana prosedur void, pembatalan, atau koreksi input barang di sistem POS Kasir?',
    kategori_topik: 'Transaksi Kendala',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Apa saja yang wajib dicek dan disebutkan Kasir saat menyerahkan struk belanja serta uang kembalian?',
    kategori_topik: 'Operasional Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana aturan pengecekan keaslian uang tunai dan batas nominal uang receh di laci kasir?',
    kategori_topik: 'Pembayaran',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana proses serah terima modal awal dan tutup laci kasir saat pergantian shift?',
    kategori_topik: 'Operasional Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Apa urutan pekerjaan Kasir saat closing malam, settlement mesin EDC, dan rekap laporan penjualan?',
    kategori_topik: 'Closing Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana penanganan jika saldo kas fisik di laci Kasir mengalami selisih lebih atau kurang saat tutup toko?',
    kategori_topik: 'Closing Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana cara Kasir melayani pelanggan yang ingin memisahkan struk atau membayar dengan dua metode (split payment)?',
    kategori_topik: 'Pembayaran',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Apa standar kebersihan dan kerapian area meja Kasir selama jam operasional berlangsung?',
    kategori_topik: 'Operasional Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana langkah Kasir ketika kertas struk habis atau printer kasir tiba-tiba error di tengah antrean?',
    kategori_topik: 'Transaksi Kendala',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Apa saja larangan penting di area Kasir terkait penyimpanan barang pribadi dan penggunaan ponsel?',
    kategori_topik: 'Disiplin Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana cara Kasir menginformasikan syarat garansi atau ketentuan tukar barang sebelum transaksi selesai?',
    kategori_topik: 'Operasional Kasir',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Apa prosedur pengisian voucher belanja, member poin, atau potongan promo khusus di kasir?',
    kategori_topik: 'Promo & Member',
    jabatan_target: 'Kasir',
  },
  {
    pertanyaan: 'Bagaimana etika interaksi Kasir dengan pelanggan ketika antrean pembayaran mulai memanjang?',
    kategori_topik: 'Pelayanan Kasir',
    jabatan_target: 'Kasir',
  },

  // 35-52: Leader / SPV / JS (Kepemimpinan & Buka-Tutup Toko)
  {
    pertanyaan: 'Sebelum toko buka di pagi hari, apa saja urutan pengecekan dan persiapan yang wajib dilakukan Leader?',
    kategori_topik: 'Opening Toko',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Bagaimana alur serah terima kunci dan pendampingan pembukaan pintu toko bersama Security atau tim Gudang?',
    kategori_topik: 'Opening Toko',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Apa saja agenda penting yang wajib dibahas SPV atau JS saat briefing pagi bersama seluruh tim toko?',
    kategori_topik: 'Briefing Tim',
    jabatan_target: 'SPV',
  },
  {
    pertanyaan: 'Bagaimana pembagian tugas dan pengawasan area konter antara SPV dan JS saat shift berjalan?',
    kategori_topik: 'Koordinasi Tim',
    jabatan_target: 'JS',
  },
  {
    pertanyaan: 'Apa tanggung jawab utama Leader ketika menangani eskalasi keluhan pelanggan yang belum selesai di konter?',
    kategori_topik: 'Eskalasi Komplain',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Bagaimana prosedur approval SPV atau Leader untuk transaksi void kasir maupun penukaran barang khusus?',
    kategori_topik: 'Otorisasi Leader',
    jabatan_target: 'SPV',
  },
  {
    pertanyaan: 'Apa saja hal yang harus dicek Leader saat berkeliling melakukan kontrol kebersihan dan grooming staf?',
    kategori_topik: 'Kontrol Kualitas',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Bagaimana mekanisme pengaturan jadwal shift, jam istirahat bergiliran, dan pengisian kekosongan area?',
    kategori_topik: 'Jadwal & Shift',
    jabatan_target: 'SPV',
  },
  {
    pertanyaan: 'Apa prosedur penutupan toko malam hari mulai dari pengecekan kas, listrik, hingga penguncian pintu?',
    kategori_topik: 'Closing Toko',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Bagaimana peran JS dalam membantu kaderisasi anggota tim baru dan pemantauan target harian toko?',
    kategori_topik: 'Pengembangan Tim',
    jabatan_target: 'JS',
  },
  {
    pertanyaan: 'Apa yang harus dilakukan SPV saat terjadi kendala teknis listrik padam, internet putus, atau AC toko bermasalah?',
    kategori_topik: 'Keadaan Darurat',
    jabatan_target: 'SPV',
  },
  {
    pertanyaan: 'Bagaimana cara Leader memantau pencapaian omzet harian dan menyusun evaluasi singkat akhir shift?',
    kategori_topik: 'Laporan Toko',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Apa aturan pengawasan brankas, setoran uang tunai penjualan, dan penyimpanan kunci toko?',
    kategori_topik: 'Keamanan Kas',
    jabatan_target: 'SPV',
  },
  {
    pertanyaan: 'Bagaimana prosedur JS mengevaluasi kelengkapan laporan harian sebelum diserahkan ke atasan?',
    kategori_topik: 'Laporan Toko',
    jabatan_target: 'JS',
  },
  {
    pertanyaan: 'Kapan Leader atau SPV perlu segera melaporkan kejadian luar biasa di toko kepada manajemen pusat?',
    kategori_topik: 'Eskalasi Pusat',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Bagaimana langkah SPV memastikan program promo atau perubahan harga baru sudah terpasang rapi di semua rak?',
    kategori_topik: 'Promo & Display',
    jabatan_target: 'SPV',
  },
  {
    pertanyaan: 'Apa kewajiban Leader terkait pemeriksaan toilet tamu, ruang istirahat staf, dan area belakang sebelum buka?',
    kategori_topik: 'Kebersihan Toko',
    jabatan_target: 'Leader',
  },
  {
    pertanyaan: 'Bagaimana cara JS memberikan teguran pembinaan yang sopan namun tegas jika ada staf melanggar SOP?',
    kategori_topik: 'Pembinaan Tim',
    jabatan_target: 'JS',
  },

  // 53-64: Gudang & Stok Barang
  {
    pertanyaan: 'Apa saja tugas harian utama staf Gudang dalam menjaga ketersediaan stok dan kerapian rak penyimpanan?',
    kategori_topik: 'Operasional Gudang',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Bagaimana alur penerimaan barang datang dari pusat atau ekspedisi serta pengecekan surat jalan?',
    kategori_topik: 'Penerimaan Barang',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Apa yang harus dilakukan staf Gudang jika jumlah fisik barang yang diterima tidak sesuai dengan surat jalan?',
    kategori_topik: 'Selisih Stok',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Bagaimana cara penanganan barang reject, cacat pabrik, atau rusak saat pengiriman agar tidak tercampur stok layak jual?',
    kategori_topik: 'Barang Reject',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Bagaimana standar kecepatan dan ketelitian staf Gudang saat merespons permintaan ukuran dari SA di area jual?',
    kategori_topik: 'Layanan Stok',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Apa aturan penyusunan dus sepatu dan tas di rak gudang berdasarkan kode artikel, warna, dan ukuran?',
    kategori_topik: 'Penataan Gudang',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Bagaimana persiapan dan pelaksanaan stock opname rutin agar hasil penghitungan stok akurat?',
    kategori_topik: 'Stock Opname',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Bagaimana prosedur pengemasan dan pencatatan mutasi atau retur barang yang dikirim balik ke pusat?',
    kategori_topik: 'Mutasi Barang',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Apa langkah pengecekan stok display dan pengisian ulang barang (replenishment) dari gudang ke rak konter?',
    kategori_topik: 'Isi Ulang Rak',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Apa saja aturan keselamatan kerja dan larangan merokok atau makan di dalam area penyimpanan Gudang?',
    kategori_topik: 'Keamanan Gudang',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Bagaimana memastikan pasangan sepatu kiri dan kanan selalu dicek cocok sebelum dus masuk kembali ke rak gudang?',
    kategori_topik: 'Kontrol Kualitas',
    jabatan_target: 'Gudang',
  },
  {
    pertanyaan: 'Apa prosedur pengelolaan stok kemasan, paper bag, dan perlengkapan pembungkus di toko?',
    kategori_topik: 'Perlengkapan Toko',
    jabatan_target: 'Gudang',
  },

  // 65-72: Security & Keamanan Toko
  {
    pertanyaan: 'Apa saja tugas pokok Security mulai dari pembukaan toko pagi hingga pengamanan saat tutup toko?',
    kategori_topik: 'Tugas Security',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Bagaimana etika sapa dan pengawasan Security di area pintu masuk agar ramah namun tetap waspada?',
    kategori_topik: 'Keamanan Area',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Bagaimana prosedur pemeriksaan tas karyawan (body check dan bag check) saat jam pulang kerja?',
    kategori_topik: 'Body Check',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Apa yang harus dilakukan Security ketika mencurigai adanya upaya pencurian atau barang terbawa keluar tanpa struk?',
    kategori_topik: 'Penanganan Insiden',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Bagaimana peran Security dalam menjaga ketertiban area parkir dan membantu kenyamanan pelanggan lanjut usia atau membawa anak?',
    kategori_topik: 'Pelayanan Parkir',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Bagaimana pencatatan buku log tamu, kurir ekspedisi, atau teknisi yang masuk ke area belakang toko?',
    kategori_topik: 'Kontrol Akses',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Apa prosedur pengawasan CCTV, kunci darurat, dan kesiapsiagaan APAR oleh tim Security?',
    kategori_topik: 'Keselamatan Toko',
    jabatan_target: 'Security',
  },
  {
    pertanyaan: 'Bagaimana koordinasi Security dengan Leader saat terjadi situasi darurat atau keributan di area sekitar toko?',
    kategori_topik: 'Keadaan Darurat',
    jabatan_target: 'Security',
  },

  // 73-84: Retur, Tukar Barang & Penanganan Komplain (Semua)
  {
    pertanyaan: 'Kalau ada pelanggan datang membawa keluhan atau komplain, langkah pertama apa yang harus dilakukan tim toko?',
    kategori_topik: 'Komplain Pelanggan',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apa saja syarat dan batas waktu penukaran barang atau tukar ukuran agar bisa diproses di toko?',
    kategori_topik: 'Retur & Tukar',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana ketentuan jika pelanggan ingin menukar produk yang dibeli saat promo atau diskon khusus?',
    kategori_topik: 'Retur & Tukar',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apa yang harus dilakukan jika pelanggan ingin tukar barang tetapi struk belanja aslinya hilang atau tertinggal?',
    kategori_topik: 'Retur & Tukar',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana skrip komunikasi yang sopan dan tidak defensif saat menenangkan pelanggan yang sedang emosi?',
    kategori_topik: 'Role Play Komplain',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana alur pengecekan kerusakan produk seperti sol lepas atau jahitan cacat untuk pengajuan klaim garansi?',
    kategori_topik: 'Klaim Kerusakan',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apakah pelanggan boleh menukar barang di cabang toko yang berbeda dari tempat pembelian awal?',
    kategori_topik: 'Retur & Tukar',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana prosedur jika pelanggan ingin menukar ke model lain dengan harga lebih tinggi atau lebih rendah?',
    kategori_topik: 'Retur & Tukar',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Kapan staf konter harus langsung melibatkan Leader atau SPV saat menghadapi komplain pelanggan?',
    kategori_topik: 'Eskalasi Komplain',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana menjaga suara, ekspresi wajah, dan bahasa tubuh agar situasi komplain tidak mengganggu pembeli lain?',
    kategori_topik: 'Role Play Komplain',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apa prosedur pencatatan barang tukar atau retur harian agar laporan stok dan kasir tetap klop?',
    kategori_topik: 'Administrasi Retur',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana menyampaikan penolakan secara halus dan profesional apabila pengajuan retur tidak memenuhi syarat SOP?',
    kategori_topik: 'Komunikasi Pelanggan',
    jabatan_target: 'Semua',
  },

  // 85-92: Disiplin Kerja, Seragam, Grooming & Tata Tertib (Semua)
  {
    pertanyaan: 'Apa standar lengkap seragam kerja, sepatu kerja, rambut, riasan, dan grooming seluruh karyawan toko?',
    kategori_topik: 'Grooming & Seragam',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana ketentuan absensi kehadiran, batas toleransi keterlambatan, dan prosedur izin tidak masuk kerja?',
    kategori_topik: 'Disiplin & Absensi',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apa aturan pengajuan tukar jadwal shift atau cuti tahunan agar operasional toko tetap berjalan lancar?',
    kategori_topik: 'Jadwal & Cuti',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana tata tertib penggunaan handphone pribadi, makan, minum, dan penyimpanan barang di loker karyawan?',
    kategori_topik: 'Tata Tertib Toko',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apa standar sikap dasar 5S dan budaya kerja tim selama bertugas di area toko maupun area belakang?',
    kategori_topik: 'Budaya Kerja 5S',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana aturan pembelian produk toko oleh karyawan sendiri (employee purchase) sesuai ketentuan perusahaan?',
    kategori_topik: 'Tata Tertib Toko',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Apa saja pelanggaran disiplin berat yang tidak diperbolehkan selama bekerja di lingkungan toko?',
    kategori_topik: 'Disiplin Kerja',
    jabatan_target: 'Semua',
  },
  {
    pertanyaan: 'Bagaimana etika berkomunikasi antarkaryawan di area konter ketika sedang melayani pembeli?',
    kategori_topik: 'Etika Kerja',
    jabatan_target: 'Semua',
  },

  // 93-100: Online / Host Live / Admin & Administrasi Operasional
  {
    pertanyaan: 'Apa persiapan teknis dan produk yang wajib dicek Host Live sebelum sesi siaran langsung dimulai?',
    kategori_topik: 'Live Streaming',
    jabatan_target: 'Host Live',
  },
  {
    pertanyaan: 'Bagaimana cara Host Live menjelaskan detail bahan, ukuran, dan promo agar penonton tertarik checkout?',
    kategori_topik: 'Live Streaming',
    jabatan_target: 'Host Live',
  },
  {
    pertanyaan: 'Apa hal yang dilarang diucapkan atau ditampilkan selama siaran live streaming berlangsung?',
    kategori_topik: 'Etika Live',
    jabatan_target: 'Host Live',
  },
  {
    pertanyaan: 'Bagaimana alur koordinasi tim Online dengan Gudang toko saat memproses dan mengemas pesanan marketplace?',
    kategori_topik: 'Pesanan Online',
    jabatan_target: 'Admin',
  },
  {
    pertanyaan: 'Apa batas waktu pengemasan (SLA) pesanan online agar tidak terkena penalti keterlambatan pengiriman?',
    kategori_topik: 'Pesanan Online',
    jabatan_target: 'Admin',
  },
  {
    pertanyaan: 'Bagaimana penanganan komplain atau pengajuan retur dari pembeli marketplace yang masuk lewat chat Admin?',
    kategori_topik: 'Layanan Online',
    jabatan_target: 'Admin',
  },
  {
    pertanyaan: 'Apa saja laporan harian dan arsip administrasi operasional yang wajib direkap rapi oleh Admin toko?',
    kategori_topik: 'Administrasi Toko',
    jabatan_target: 'Admin',
  },
  {
    pertanyaan: 'Bagaimana memastikan stok produk yang tayang di marketplace selalu sinkron dengan stok fisik yang tersedia?',
    kategori_topik: 'Sinkronisasi Stok',
    jabatan_target: 'Admin',
  },
];

export const DEFAULT_BANK_SOAL_AI: BankSoalAI[] = RAW_SEED_BANK_SOAL.map((item, idx) => ({
  soal_id: `bs-${String(idx + 1).padStart(3, '0')}`,
  pertanyaan: item.pertanyaan,
  kategori_topik: item.kategori_topik,
  jabatan_target: item.jabatan_target,
  is_aktif: true,
  urutan: idx + 1,
}));
