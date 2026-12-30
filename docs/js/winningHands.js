export const WINNING_HANDS_CATALOG = {
  riichi: {
    intro: 'Mode Riichi wajib memiliki minimal 1 Yaku (pola menang) selain Dora. Ubin Dora dan Ura Dora menambah Han setelah Yaku terpenuhi.',
    groups: [
      {
        title: 'Paling Mudah untuk Pemula (1 Han)',
        items: [
          {
            id: 'riichi_tanyao',
            matchPatterns: ['Tanyao'],
            name: 'Tanyao (Semua Angka Tengah)',
            value: '1 Han',
            openRule: 'Boleh Terbuka',
            desc: 'Seluruh 14 ubin hanya angka 2 sampai 8 (tanpa angka 1, 9, Angin, atau Naga).',
            tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '3p', '4p', '5p', '6s', '6s', '6s', '4p', '4p']
          },
          {
            id: 'riichi_yakuhai',
            matchPatterns: ['Yakuhai'],
            name: 'Yakuhai (Triplet Naga / Angin Bernilai)',
            value: '1 Han / triplet',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki 3 kembar (Pon/Kan) Naga Putih, Naga Hijau, Naga Merah, Angin Kursi sendiri, atau Angin Ronde.',
            tiles: ['7z', '7z', '7z', '2m', '3m', '4m', '5p', '6p', '7p', '3s', '4s', '5s', '8m', '8m']
          },
          {
            id: 'riichi_pinfu',
            matchPatterns: ['Pinfu'],
            name: 'Pinfu (Semua Urutan Tertutup)',
            value: '1 Han',
            openRule: 'Wajib Tertutup',
            desc: '4 grup berupa urutan (Chi), pasang bukan Naga/Angin bernilai, dan tunggu dua sisi (contoh tunggu 4 atau 7).',
            tiles: ['1m', '2m', '3m', '4p', '5p', '6p', '2s', '3s', '4s', '5s', '6s', '7s', '8p', '8p']
          },
          {
            id: 'riichi_riichi',
            matchPatterns: ['Riichi', 'Double Riichi'],
            name: 'Riichi / Double Riichi',
            value: '1 Han / 2 Han',
            openRule: 'Wajib Tertutup',
            desc: 'Deklarasi Riichi (-1.000 poin) saat tangan tertutup tinggal butuh 1 ubin. Double Riichi jika dilakukan di giliran pertama.',
            tiles: ['1m', '2m', '3m', '6m', '6m', '6m', '3p', '4p', '5p', '7s', '8s', '9s', '5p', '5p']
          },
          {
            id: 'riichi_tsumo',
            matchPatterns: ['Menzen Tsumo'],
            name: 'Menzen Tsumo (Ambil Sendiri Tertutup)',
            value: '1 Han',
            openRule: 'Wajib Tertutup',
            desc: 'Menang dengan menarik ubin kemenangan sendiri (Tsumo) dalam kondisi belum pernah Pon/Chi.',
            tiles: ['2m', '3m', '4m', '1p', '2p', '3p', '7p', '8p', '9p', '4s', '4s', '4s', '2s', '2s']
          },
          {
            id: 'riichi_iipeikou',
            matchPatterns: ['Iipeikou'],
            name: 'Iipeikou (Satu Pasang Urutan Identik)',
            value: '1 Han',
            openRule: 'Wajib Tertutup',
            desc: 'Memiliki dua urutan angka yang persis sama dalam satu jenis (contoh dua kali 3-4-5 Lingkaran).',
            tiles: ['3p', '4p', '5p', '3p', '4p', '5p', '2m', '3m', '4m', '6s', '7s', '8s', '9m', '9m']
          },
          {
            id: 'riichi_situational',
            matchPatterns: ['Ippatsu', 'Haitei', 'Houtei', 'Rinshan'],
            name: 'Ippatsu / Haitei / Rinshan Kaihou',
            value: '+1 Han',
            openRule: 'Bonus Situasi',
            desc: 'Ippatsu: menang dalam 1 putaran usai Riichi. Haitei/Houtei: menang di ubin terakhir. Rinshan: menang dari ubin pengganti Kan.',
            tiles: ['5z', '5z', '5z', '5z']
          }
        ]
      },
      {
        title: 'Nilai Menengah (2–3 Han)',
        items: [
          {
            id: 'riichi_chiitoitsu',
            matchPatterns: ['Chiitoitsu'],
            name: 'Chiitoitsu (Tujuh Pasang)',
            value: '2 Han',
            openRule: 'Wajib Tertutup',
            desc: 'Terdiri dari 7 pasang ubin yang semuanya berbeda jenis/angka (bukan format 4 grup + 1 pasang).',
            tiles: ['1m', '1m', '4m', '4m', '2p', '2p', '8p', '8p', '3s', '3s', '7s', '7s', '6z', '6z']
          },
          {
            id: 'riichi_toitoi',
            matchPatterns: ['Toitoi'],
            name: 'Toitoi (Semua Triplet)',
            value: '2 Han',
            openRule: 'Boleh Terbuka',
            desc: 'Keempat grup semuanya berupa 3 kembar (Pon) atau 4 kembar (Kan) ditambah 1 pasang.',
            tiles: ['2m', '2m', '2m', '5p', '5p', '5p', '8s', '8s', '8s', '1z', '1z', '1z', '6m', '6m']
          },
          {
            id: 'riichi_sanankou',
            matchPatterns: ['Sanankou'],
            name: 'Sanankou (Tiga Triplet Tertutup)',
            value: '2 Han',
            openRule: 'Boleh Terbuka (grup ke-4)',
            desc: 'Memiliki 3 grup triplet yang dibentuk sendiri tanpa Pon dari lawan.',
            tiles: ['3m', '3m', '3m', '7p', '7p', '7p', '2s', '2s', '2s', '4m', '5m', '6m', '9p', '9p']
          },
          {
            id: 'riichi_sanshoku',
            matchPatterns: ['Sanshoku Doujun'],
            name: 'Sanshoku Doujun (3 Jenis Urutan Sama)',
            value: '2 Han (1 Terbuka)',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki urutan angka yang identik di ketiga jenis: Karakter (M), Lingkaran (P), dan Bambu (S).',
            tiles: ['4m', '5m', '6m', '4p', '5p', '6p', '4s', '5s', '6s', '2m', '2m', '2m', '8p', '8p']
          },
          {
            id: 'riichi_ittsu',
            matchPatterns: ['Ittsu'],
            name: 'Ittsu (Urutan Penuh 1 sampai 9)',
            value: '2 Han (1 Terbuka)',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki urutan lengkap 1-2-3, 4-5-6, dan 7-8-9 dalam satu jenis yang sama.',
            tiles: ['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '5p', '5p', '5p', '2m', '2m']
          },
          {
            id: 'riichi_shousangen',
            matchPatterns: ['Shousangen'],
            name: 'Shousangen (Tiga Naga Kecil)',
            value: '2 Han (+2 Yakuhai)',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki 2 triplet Naga ditambah 1 pasang Naga yang tersisa.',
            tiles: ['5z', '5z', '5z', '6z', '6z', '6z', '7z', '7z', '3m', '4m', '5m', '6p', '7p', '8p']
          },
          {
            id: 'riichi_chanta',
            matchPatterns: ['Chanta', 'Junchan', 'Honroutou'],
            name: 'Chanta / Junchan / Honroutou',
            value: '2–3 Han',
            openRule: 'Boleh Terbuka',
            desc: 'Chanta (2/1): tiap grup punya 1, 9, atau Huruf. Junchan (3/2): tiap grup punya 1 atau 9 tanpa Huruf. Honroutou (2): semua ubin 1, 9, dan Huruf.',
            tiles: ['1m', '2m', '3m', '7m', '8m', '9m', '1p', '2p', '3p', '9s', '9s', '9s', '1s', '1s']
          },
          {
            id: 'riichi_ryanpeikou',
            matchPatterns: ['Ryanpeikou'],
            name: 'Ryanpeikou (Dua Pasang Urutan Identik)',
            value: '3 Han',
            openRule: 'Wajib Tertutup',
            desc: 'Memiliki dua pasang urutan Chi yang kembar (contoh 2x 2-3-4M dan 2x 6-7-8P).',
            tiles: ['2m', '3m', '4m', '2m', '3m', '4m', '6p', '7p', '8p', '6p', '7p', '8p', '5s', '5s']
          },
          {
            id: 'riichi_honitsu',
            matchPatterns: ['Honitsu'],
            name: 'Honitsu (Satu Jenis + Huruf)',
            value: '3 Han (2 Terbuka)',
            openRule: 'Boleh Terbuka',
            desc: 'Seluruh tangan hanya memakai satu jenis angka (M/P/S) dicampur ubin Angin atau Naga.',
            tiles: ['1p', '2p', '3p', '4p', '5p', '6p', '8p', '8p', '8p', '1z', '1z', '1z', '6z', '6z']
          }
        ]
      },
      {
        title: 'Nilai Tinggi & Yakuman (6–13 Han)',
        items: [
          {
            id: 'riichi_chinitsu',
            matchPatterns: ['Chinitsu'],
            name: 'Chinitsu (Satu Jenis Penuh)',
            value: '6 Han (5 Terbuka)',
            openRule: 'Boleh Terbuka',
            desc: 'Seluruh 14 ubin berasal dari satu jenis angka saja tanpa Angin atau Naga sama sekali.',
            tiles: ['1m', '2m', '3m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '8m', '8m', '9m', '9m']
          },
          {
            id: 'riichi_kokushi',
            matchPatterns: ['Kokushi Musou'],
            name: 'Kokushi Musou (Tiga Belas Yatim)',
            value: 'Yakuman (13 Han)',
            openRule: 'Wajib Tertutup',
            desc: 'Masing-masing satu dari 1M, 9M, 1P, 9P, 1S, 9S, 4 Angin, dan 3 Naga, ditambah 1 duplikat salah satunya.',
            tiles: ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z', '7z']
          },
          {
            id: 'riichi_suuankou',
            matchPatterns: ['Suuankou'],
            name: 'Suuankou (Empat Triplet Tertutup)',
            value: 'Yakuman (13 Han)',
            openRule: 'Wajib Tertutup',
            desc: 'Semua 4 grup triplet dibentuk tertutup di tangan sendiri tanpa Pon lawan.',
            tiles: ['2m', '2m', '2m', '5m', '5m', '5m', '4p', '4p', '4p', '8s', '8s', '8s', '1z', '1z']
          },
          {
            id: 'riichi_daisangen',
            matchPatterns: ['Daisangen'],
            name: 'Daisangen (Tiga Naga Besar)',
            value: 'Yakuman (13 Han)',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki triplet ketiga Naga sekaligus: Putih, Hijau, dan Merah.',
            tiles: ['5z', '5z', '5z', '6z', '6z', '6z', '7z', '7z', '7z', '3p', '4p', '5p', '2m', '2m']
          },
          {
            id: 'riichi_tsuuiisou',
            matchPatterns: ['Tsuuiisou'],
            name: 'Tsuuiisou (Semua Huruf)',
            value: 'Yakuman (13 Han)',
            openRule: 'Boleh Terbuka',
            desc: 'Seluruh 14 ubin hanya terdiri dari ubin Angin dan Naga.',
            tiles: ['1z', '1z', '1z', '2z', '2z', '2z', '5z', '5z', '5z', '7z', '7z', '7z', '3z', '3z']
          },
          {
            id: 'riichi_suushii',
            matchPatterns: ['Shousuushii', 'Daisuushii'],
            name: 'Shousuushii / Daisuushii (4 Angin Kecil/Besar)',
            value: 'Yakuman (13 Han)',
            openRule: 'Boleh Terbuka',
            desc: 'Shousuushii: 3 triplet Angin + 1 pasang Angin. Daisuushii: 4 triplet Angin sekaligus.',
            tiles: ['1z', '1z', '1z', '2z', '2z', '2z', '3z', '3z', '3z', '4z', '4z', '4z', '5p', '5p']
          }
        ]
      }
    ]
  },
  hongkong: {
    intro: 'Mode Hong Kong paling santai: pada setelan 0 Fan, tangan lengkap 4 grup + 1 pasang langsung sah menang. Semakin banyak Fan, semakin besar bayaran poin (maksimal Limit 8+ Fan = 12.800 Ron / 19.200 Tsumo).',
    groups: [
      {
        title: 'Dasar & 1 Fan (Paling Sering Terjadi)',
        items: [
          {
            id: 'hk_chicken',
            matchPatterns: ['Chicken Hand'],
            name: 'Chicken Hand (Tangan Lengkap Bebas)',
            value: '0 Fan (400 pt)',
            openRule: 'Syarat Minimal Fan = 0',
            desc: 'Susunan 4 grup + 1 pasang apa saja yang tidak memenuhi kategori Fan khusus.',
            tiles: ['1m', '2m', '3m', '5p', '5p', '5p', '6s', '7s', '8s', '2p', '3p', '4p', '9m', '9m']
          },
          {
            id: 'hk_ping_hu',
            matchPatterns: ['Ping Hu'],
            name: 'Ping Hu (Semua Urutan)',
            value: '1 Fan',
            openRule: 'Boleh Terbuka',
            desc: 'Semua 4 grup berupa urutan angka (Chi) dan pasangnya bukan ubin Angin/Naga.',
            tiles: ['1m', '2m', '3m', '4m', '5m', '6m', '2p', '3p', '4p', '6s', '7s', '8s', '5p', '5p']
          },
          {
            id: 'hk_dragon_wind',
            matchPatterns: ['Triplet Naga', 'Angin Kursi', 'Angin Ronde'],
            name: 'Triplet Naga / Angin Kursi / Angin Ronde',
            value: '1 Fan / grup',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki 3 kembar (Pon/Kan) Naga Putih, Hijau, Merah, Angin posisimu, atau Angin ronde.',
            tiles: ['6z', '6z', '6z', '1z', '1z', '1z', '2m', '3m', '4m', '5s', '6s', '7s', '4p', '4p']
          },
          {
            id: 'hk_bonus_cond',
            matchPatterns: ['Zi Mo', 'Men Qing', 'Menang Setelah Kong', 'Ubin Terakhir'],
            name: 'Zi Mo / Men Qing / Kong / Ubin Terakhir',
            value: '+1 Fan tiap syarat',
            openRule: 'Bonus Kondisi',
            desc: 'Zi Mo: ambil sendiri (Tsumo). Men Qing: tangan tertutup penuh. Bonus +1 Fan juga untuk menang usai Kong atau di ubin terakhir.',
            tiles: ['3m', '4m', '5m', '6p', '7p', '8p', '2s', '3s', '4s', '7m', '7m', '7m', '5s', '5s']
          },
          {
            id: 'hk_flowers',
            matchPatterns: ['Bunga Kursi', 'Musim Kursi', 'Set Lengkap 4 Bunga', 'Set Lengkap 4 Musim', 'Tanpa Bunga', 'Delapan Bunga'],
            name: 'Bonus Ubin Bunga & Musim (8 Ubin)',
            value: '+1 s/d +8 Fan',
            openRule: 'Otomatis Terbuka (HK)',
            desc: 'Ubin Bunga (B1–B4) & Musim (M1–M4) langsung dibuka & diganti ubin baru. +1 Fan jika cocok angin kursimu (1=Timur, 2=Selatan, 3=Barat, 4=Utara), +1 Fan jika Tanpa Bunga sama sekali, +2 Fan jika 1 set lengkap (4 Bunga atau 4 Musim), dan 8 Fan (Limit) jika terkumpul semua 8 ubin.',
            tiles: ['1f', '2f', '3f', '4f', '5f', '6f', '7f', '8f']
          }
        ]
      },
      {
        title: 'Nilai Menengah (3–5 Fan)',
        items: [
          {
            id: 'hk_dui_dui',
            matchPatterns: ['Dui Dui Hu'],
            name: 'Dui Dui Hu (Semua Triplet)',
            value: '3 Fan',
            openRule: 'Boleh Terbuka',
            desc: 'Semua 4 grup berupa 3 kembar (Pon/Kan) ditambah 1 pasang.',
            tiles: ['2m', '2m', '2m', '6p', '6p', '6p', '9s', '9s', '9s', '5z', '5z', '5z', '4m', '4m']
          },
          {
            id: 'hk_hun_yi_se',
            matchPatterns: ['Hun Yi Se'],
            name: 'Hun Yi Se (Satu Jenis + Huruf)',
            value: '3 Fan',
            openRule: 'Boleh Terbuka',
            desc: 'Semua ubin hanya memakai 1 jenis angka (M/P/S) dicampur Angin atau Naga.',
            tiles: ['2s', '3s', '4s', '5s', '6s', '7s', '9s', '9s', '9s', '7z', '7z', '7z', '2z', '2z']
          },
          {
            id: 'hk_qi_dui',
            matchPatterns: ['Qi Dui'],
            name: 'Qi Dui (Tujuh Pasang)',
            value: '4 Fan',
            openRule: 'Wajib Tertutup',
            desc: '7 pasang ubin berbeda tanpa grup 3-an. Bisa bertumpuk dengan Hun Yi Se, Qing Yi Se, dan Zi Mo.',
            tiles: ['1m', '1m', '3m', '3m', '5p', '5p', '9p', '9p', '2s', '2s', '6s', '6s', '5z', '5z']
          },
          {
            id: 'hk_xiao_san_yuan',
            matchPatterns: ['Xiao San Yuan'],
            name: 'Xiao San Yuan (Tiga Naga Kecil)',
            value: '5 Fan',
            openRule: 'Boleh Terbuka',
            desc: 'Memiliki 2 triplet Naga ditambah 1 pasang Naga ketiga.',
            tiles: ['5z', '5z', '5z', '7z', '7z', '7z', '6z', '6z', '1p', '2p', '3p', '7s', '8s', '9s']
          }
        ]
      },
      {
        title: 'Nilai Besar & Limit (7–13 Fan)',
        items: [
          {
            id: 'hk_qing_yi_se',
            matchPatterns: ['Qing Yi Se'],
            name: 'Qing Yi Se (Satu Jenis Penuh)',
            value: '7 Fan',
            openRule: 'Boleh Terbuka',
            desc: 'Seluruh 14 ubin murni satu jenis angka saja (semua M, semua P, atau semua S).',
            tiles: ['1p', '2p', '3p', '3p', '4p', '5p', '6p', '7p', '8p', '9p', '9p', '9p', '2p', '2p']
          },
          {
            id: 'hk_hun_yao_jiu',
            matchPatterns: ['Hun Yao Jiu'],
            name: 'Hun Yao Jiu (Semua 1, 9 & Huruf)',
            value: '7 Fan',
            openRule: 'Boleh Terbuka',
            desc: 'Semua ubin hanya berisi angka ujung (1 dan 9) serta ubin Angin/Naga.',
            tiles: ['1m', '1m', '1m', '9p', '9p', '9p', '1s', '1s', '1s', '1z', '1z', '1z', '6z', '6z']
          },
          {
            id: 'hk_da_san_yuan',
            matchPatterns: ['Da San Yuan'],
            name: 'Da San Yuan (Tiga Naga Besar)',
            value: '8 Fan (Limit)',
            openRule: 'Boleh Terbuka',
            desc: 'Mengumpulkan triplet seluruh 3 Naga (Putih, Hijau, Merah).',
            tiles: ['5z', '5z', '5z', '6z', '6z', '6z', '7z', '7z', '7z', '4m', '5m', '6m', '8p', '8p']
          },
          {
            id: 'hk_zi_yi_se',
            matchPatterns: ['Zi Yi Se'],
            name: 'Zi Yi Se (Semua Huruf)',
            value: '10 Fan (Limit)',
            openRule: 'Boleh Terbuka',
            desc: 'Seluruh 14 ubin hanya terdiri dari Angin dan Naga tanpa ubin angka.',
            tiles: ['1z', '1z', '1z', '3z', '3z', '3z', '4z', '4z', '4z', '6z', '6z', '6z', '7z', '7z']
          },
          {
            id: 'hk_shi_san_yao',
            matchPatterns: ['Shi San Yao'],
            name: 'Shi San Yao (Tiga Belas Yatim)',
            value: '13 Fan (Limit)',
            openRule: 'Wajib Tertutup',
            desc: 'Masing-masing 1 dari seluruh 1, 9, 4 Angin, dan 3 Naga + 1 duplikat salah satunya.',
            tiles: ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z', '1m']
          }
        ]
      }
    ],
    payoutTable: [
      { fan: '0 Fan', ron: '400', tsumo: '200 x 3 (600)' },
      { fan: '1 Fan', ron: '800', tsumo: '400 x 3 (1.200)' },
      { fan: '2 Fan', ron: '1.600', tsumo: '800 x 3 (2.400)' },
      { fan: '3 Fan', ron: '3.200', tsumo: '1.600 x 3 (4.800)' },
      { fan: '4 Fan', ron: '4.800', tsumo: '2.400 x 3 (7.200)' },
      { fan: '5 Fan', ron: '6.400', tsumo: '3.200 x 3 (9.600)' },
      { fan: '6 Fan', ron: '8.000', tsumo: '4.000 x 3 (12.000)' },
      { fan: '7 Fan', ron: '9.600', tsumo: '4.800 x 3 (14.400)' },
      { fan: '8+ Fan (Limit)', ron: '12.800', tsumo: '6.400 x 3 (19.200)' }
    ]
  }
};

export function getAllCatalogHandIds(mode) {
  const data = WINNING_HANDS_CATALOG[mode === 'riichi' ? 'riichi' : 'hongkong'];
  if (!data) return [];
  const ids = [];
  for (const grp of data.groups) {
    for (const item of grp.items) {
      if (item.id) ids.push(item.id);
    }
  }
  return ids;
}

export function matchCatalogHandIds(mode, yakuNames = []) {
  const data = WINNING_HANDS_CATALOG[mode === 'riichi' ? 'riichi' : 'hongkong'];
  if (!data || !Array.isArray(yakuNames) || yakuNames.length === 0) return [];
  const matched = new Set();
  for (const grp of data.groups) {
    for (const item of grp.items) {
      const patterns = item.matchPatterns || [];
      const hit = yakuNames.some((raw) => {
        const text = String(raw || '');
        return patterns.some((pat) => text.includes(pat));
      });
      if (hit && item.id) matched.add(item.id);
    }
  }
  return Array.from(matched);
}
