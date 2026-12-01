import type {
  IsiSilabus,
  LogPerubahan,
  MasterDokumen,
  StrukturBagian,
} from '../types/portal';
import { createId } from '../utils/portalLogic';

export function createSampleSaSyllabusBundle(
  todayIso: string = new Date().toISOString().slice(0, 10)
): {
  doc: MasterDokumen;
  sections: StrukturBagian[];
  silabusItems: IsiSilabus[];
  log: LogPerubahan;
} {
  const docId = createId('doc');
  const secB1 = createId('sec');
  const secB2 = createId('sec');
  const secB3 = createId('sec');

  const doc: MasterDokumen = {
    doc_id: docId,
    tipe_template: 'Silabus',
    kategori_menu: 'Silabus',
    judul_dokumen: 'Silabus Operasional House of Donatello (Training) — Sales Associate',
    kode_dokumen: 'T-SA/O/01',
    bagian: 'Toko',
    jabatan_terkait: 'SA',
    divisi: 'Operasional Toko',
    versi_revisi: 'v2.0',
    tanggal_revisi: todayIso,
    tanggal_berlaku: todayIso,
    dibuat_oleh: 'Training & Store Operations Pusat',
    disetujui_oleh: 'Direktur Operasional PT Sinar Bintang Buana',
    status_badge: 'BARU',
    catatan_pembuka: [
      'Posisi: Sales Associate (Training) · Divisi: Operasional · Durasi: 3 (tiga) bulan',
      '',
      'Kegiatan Utama:',
      '• KU1 : Kerapihan & Kebersihan, kegiatan yang berfokus pada menjaga kebersihan, kerapihan, dan keteraturan seluruh area toko demi mendukung kenyamanan dan efektivitas operasional toko;',
      '• KU2 : Customer Service, kegiatan yang bertujuan memberikan pengalaman belanja yang positif dan memuaskan melalui pelayanan pelanggan yang responsif dan komunikatif;',
      '• KU3 : Pengetahuan Produk & Penjualan, kegiatan yang memastikan staf toko memahami detail produk serta mampu meningkatkan penjualan melalui pendekatan strategis dan upselling.',
    ].join('\n'),
    alur_singkat: 'Durasi: 3 (tiga) bulan · B1 (M1–M4) → B2 (M1–M8) → B3 (M1–M12)',
    pdf_url: '',
    is_published: false,
  };

  const sections: StrukturBagian[] = [
    {
      section_id: secB1,
      doc_id: docId,
      parent_section_id: '',
      kode_label: 'B1',
      judul_bagian: 'Bulan 1 — Kerapihan, Kebersihan & Komunikasi Efektif (M1–M4)',
      tipe_tampilan: 'tabel_silabus',
      urutan: 1,
    },
    {
      section_id: secB2,
      doc_id: docId,
      parent_section_id: '',
      kode_label: 'B2',
      judul_bagian: 'Bulan 2 — Layanan Pelanggan & QC Produk (M1–M8)',
      tipe_tampilan: 'tabel_silabus',
      urutan: 2,
    },
    {
      section_id: secB3,
      doc_id: docId,
      parent_section_id: '',
      kode_label: 'B3',
      judul_bagian: 'Bulan 3 — Pengetahuan Produk & Penjualan Upselling (M1–M12)',
      tipe_tampilan: 'tabel_silabus',
      urutan: 3,
    },
  ];

  const silabusItems: IsiSilabus[] = [
    {
      silabus_id: createId('sil'),
      doc_id: docId,
      section_id: secB1,
      urutan: 1,
      bulan: 'B1',
      minggu: 'M1',
      kegiatan_utama: 'KU1 - Kerapihan & Kebersihan',
      sub_kegiatan_utama: 'KU1.1 - Kerapihan dan Kebersihan Pribadi',
      kegiatan_operasional: [
        '1. Cek kerapihan & kelengkapan (alat kerja) secara mandiri sebelum bekerja;',
        '2. Cek performance saat melakukan briefing untuk mengecek kerapihan oleh rekan kerja.',
      ].join('\n'),
      durasi: 'Maks. minggu ke-1',
      indikator_capaian: [
        '1. Kondisi grooming : (1) Pria, rambut rapih, tidak berkumis & jenggot; dan (2) Wanita, memakai hairnet & tidak memakai perias berlebih;',
        '2. Mengenakan seragam : (1) Memakai seragam (baju) sesuai jadwal yang ditetapkan dalam keadaan rapih, bersih dan harum; (2) Memakai sepatu formal dan/atau sepatu seragam (weekday) dalam keadaan bersih dan disemir (untuk Pria); (3) Memakai sepatu casual dan/atau sepatu seragam (weekend) dengan keadaan bersih; dan',
      ].join('\n'),
      catatan_penyesuaian: '',
      is_updated: false,
    },
    {
      silabus_id: createId('sil'),
      doc_id: docId,
      section_id: secB1,
      urutan: 2,
      bulan: 'B1',
      minggu: 'M1',
      kegiatan_utama: 'KU1 - Kerapihan & Kebersihan',
      sub_kegiatan_utama: 'KU1.2 - Kerapihan dan Kebersihan Area Kerja (Counter)',
      kegiatan_operasional: [
        '1. Melakukan pembersihan rutin pada meubel, kaca, akrilik, dan lantai setiap pagi serta saat jadwal piket mingguan (rutin);',
        '2. Merapikan pajangan secara konsisten saat proses pembersihan meubel berlangsung;',
        '3. Mengganti stok kaki secara berkala dan/atau sesuai jadwal piket mingguan yang berlaku, khususnya jika terdapat stok yang sudah banyak ditandai merah (maksimal 3 item);',
        '4. Menjaga kebersihan akrilik dan pajangan secara berkala untuk memastikan tampilan tetap menarik;',
        '5. Membersihkan semua jenis sampah di area counter guna menjaga kebersihan lingkungan kerja;',
        '6. Melakukan perhitungan kapasitas pajangan dan kapasitas model di counter untuk memastikan ketersediaan (sesuai) dan kerapihan display produk.',
      ].join('\n'),
      durasi: 'Maks. minggu ke-1',
      indikator_capaian: [
        '1. Meubel, kaca, akrilik, dan lantai harus dalam kondisi bersih tanpa noda dan/atau debu;',
        '2. Meubel, kaca, akrilik, dan lantai harus dalam kondisi bersih tanpa noda atau debu;',
        '3. Seluruh stok kaki harus diperbarui secara berkala agar tidak ada tanda merah-merah pada size yang terjual dalam jumlah banyak (lebih dari 3 item);',
        '4. Area meubel dan counter harus bebas dari sampah yang berserakan;',
        '5. Hasil perhitungan kapasitas pajangan dan model harus selalu akurat serta sesuai dengan data sebelumnya.',
      ].join('\n'),
      catatan_penyesuaian: '',
      is_updated: false,
    },
    {
      silabus_id: createId('sil'),
      doc_id: docId,
      section_id: secB1,
      urutan: 3,
      bulan: 'B1',
      minggu: 'M1 - M4',
      kegiatan_utama: 'KU2 - Customer Service',
      sub_kegiatan_utama: 'KU2.1 - Komunikasi Efektif',
      kegiatan_operasional: [
        '1. Mampu menyambut (greeting) customer dengan sikap yang ramah dan profesional saat memasuki area Toko dan/atau counter;',
        '2. Memahami prosedur penggunaan earphone dalam berkomunikasi dengan gudang untuk permintaan barang sesuai kebutuhan customer;',
        '3. Mengetahui serta dapat menjelaskan secara jelas kepada customer mengenai program yang sedang dan/atau akan berlangsung, seperti promo, hadiah (gift), dan event;',
        '4. Mengetahui serta dapat menyampaikan informasi terkait prosedur penanganan komplain, termasuk ketidakpuasan terhadap pelayanan dan/atau produk, serta proses penukaran barang jika diperlukan.',
      ].join('\n'),
      durasi: 'Maks. minggu ke-4',
      indikator_capaian: [
        '1. Dapat menyambut (greeting) customer dengan sapaan dengan senyum, salam, sapa, sopan, dan santun serta menggunakan bahasa yang sesuai dengan standar pelayanan toko (SOP Greeting);',
        '2. Dapat menggunakan earphone dengan benar, komunikasi dengan tim gudang efektif (lancar), dan permintaan barang tersampaikan dengan jelas tanpa kendala;',
        '3. Informasi promo, hadiah, dan event tersampaikan dengan baik kepada customer, sehingga customer dapat memahami manfaat dan ketentuannya.',
        '4. Customer menerima informasi yang jelas tentang prosedur komplain dan penukaran barang, serta tidak ada komplain fatal dari customer di semua platform informasi (Google Ulasan, WhatsApp Official dan/atau WhatsApp Toko, dsb.).',
      ].join('\n'),
      catatan_penyesuaian: '',
      is_updated: false,
    },
    {
      silabus_id: createId('sil'),
      doc_id: docId,
      section_id: secB2,
      urutan: 1,
      bulan: 'B2',
      minggu: 'M1 - M8',
      kegiatan_utama: 'KU2 - Customer Service',
      sub_kegiatan_utama: 'KU2.2 - Melayani Customer',
      kegiatan_operasional: [
        '1. Melayani customer dari permintaan barang hingga mengantar barang jadi ke Kasir, termasuk pembuatan dan pemberian nota penjualan kepada customer;',
        '2. Selalu memastikan kondisi produk (QC) dalam keadaan baik dan aman (upper, insole, outsole) serta kesesuaian artikel, ukuran, dan warna antara model dan dus baik untuk barang jadi;',
        '3. Selalu melakukan pengecekan produk sebelum dikembalikan ke Gudang untuk setiap produk (barang) yang tidak jadi dibeli (batal) oleh customer;',
        '4. Setelah melayani barang jadi selalu menandai dus (belakang tutup dus, pojok kanan atas) dengan inisial SA yang menangani, memperbarui stok kaki (menandai size yang terjual dengan pulpen merah), mengecek kesesuaian stok di komputer (POS), serta mencatat nota penjualan pada buku penjualan;',
        '5. Selalu mendengarkan, menangani, dan mencatat keluhan atau permintaan customer terkait produk atau operasional (pelayanan), serta melaporkannya kepada Leader Toko;',
        '6. Selalu berada dalam jangkauan customer, siap melayani permintaan barang dari customer.',
      ].join('\n'),
      durasi: 'Maks. minggu ke-8',
      indikator_capaian: [
        '1. Customer menerima barang dengan cepat dan tepat, nota penjualan diberikan dengan benar, dan tidak ada kesalahan dalam proses pelayanan tersebut (tidak ada komplain);',
        '2. Barang jadi diperiksa dengan teliti sebelum nantinya ditransaksikan oleh Kasir, memastikan kondisi barang tersebut sesuai artikel, ukuran, warna, dan model dengan dusnya (tidak ada barang yang tidak sesuai data dan/atau barang cacat yang diberikan kepada customer);',
        '3. Barang batal diperiksa dengan teliti sebelum dikembalikan ke Gudang, memastikan kondisi barang tersebut sesuai artikel, ukuran, warna, dan model dengan dusnya;',
        '4. Pencatatan stok akurat, penandaan SA pada dus jelas, dan stok di sistem sesuai dengan stok pada stok kaki barang yang terjual;',
        '5. Keluhan dan permintaan customer terdokumentasi dengan baik dan segera ditindaklanjuti untuk perbaikan pelayanan;',
        '6. Customer merasa terlayani dengan cepat dan tidak kesulitan mencari bantuan di dalam toko (tidak ada atau minim komplain terkait kualitas pelayanan).',
      ].join('\n'),
      catatan_penyesuaian: '',
      is_updated: false,
    },
    {
      silabus_id: createId('sil'),
      doc_id: docId,
      section_id: secB3,
      urutan: 1,
      bulan: 'B3',
      minggu: 'M1 - M12',
      kegiatan_utama: 'KU3 - Pengetahuan Produk & Penjualan',
      sub_kegiatan_utama: 'KU3.1 - Pengetahuan Produk',
      kegiatan_operasional: [
        '1. Memahami karakteristik produk (minimal sesuai counter yang ditempati) meliputi jenis model, bahan, kelebihan & kekurangan, serta cara perawatan;',
        '2. Memahami dan dapat melakukan rotasi pajangan berdasarkan kebutuhan, seperti fast moving, dead moving, broken size, size komplit, dan new arrival;',
        '3. Mengetahui dan memahami produk new arrival serta best seller sebagai referensi dalam pelayanan kepada customer.',
      ].join('\n'),
      durasi: 'Maks. minggu ke-12',
      indikator_capaian: [
        '1. Dapat menjelaskan produk secara detail kepada customer, termasuk keunggulan, kekurangan, dan cara perawatannya;',
        '2. Pajangan tertata sesuai dengan jenis kebutuhan strategi penjualan, seperti fast moving, dead moving, broken size, size komplit dan new arrival, dan memudahkan customer memilih produk;',
        '3. Mampu memberikan rekomendasi produk yang sesuai trend dan kebutuhan customer, meningkatkan penjualan.',
      ].join('\n'),
      catatan_penyesuaian: '',
      is_updated: false,
    },
    {
      silabus_id: createId('sil'),
      doc_id: docId,
      section_id: secB3,
      urutan: 2,
      bulan: 'B3',
      minggu: 'M1 - M12',
      kegiatan_utama: 'KU3 - Pengetahuan Produk & Penjualan',
      sub_kegiatan_utama: 'KU3.2 - Penjualan (Upselling)',
      kegiatan_operasional: [
        '1. Menawarkan produk tambahan seperti warna lain, model serupa, atau aksesoris. Mengetahui dan bisa menawarkan promo bundling (yang sedang berlangsung), informasikan peluang diskon saat membeli produk tertentu bersama;',
        '2. Menjelaskan keunggulan produk dengan jelas agar customer lebih tertarik membeli, terutama saat ada peluang menambah jumlah atau jenis barang.',
      ].join('\n'),
      durasi: 'Maks. minggu ke-12',
      indikator_capaian: [
        '1. Customer mendapatkan informasi lengkap tentang produk tambahan dan promo, serta mampu melakukan upselling untuk meningkatkan penjualan (setidaknya tidak dalam posisi 3 (tiga) terbawah).',
      ].join('\n'),
      catatan_penyesuaian: '',
      is_updated: false,
    },
  ];

  const log: LogPerubahan = {
    log_id: createId('log'),
    tanggal_update: todayIso,
    doc_id: docId,
    judul_dokumen: doc.judul_dokumen,
    versi_revisi: doc.versi_revisi,
    jenis_perubahan: 'Dokumen Baru',
    ringkasan_perubahan:
      'Impor silabus operasional Sales Associate (Training) 3 bulan (KU1–KU3).',
    diupdate_oleh: doc.dibuat_oleh,
  };

  return { doc, sections, silabusItems, log };
}
