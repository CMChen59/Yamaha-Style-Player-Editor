/** 測試用的音色參數 (原取自已移除的舊版創作器音色表) */
export const TEST_BASS_VOICE = {
  "id": "finger-bass",
  "name": "Finger Bass (標準指彈電貝斯)",
  "panelPc": 34,
  "pc": 33,
  "msb": 0,
  "lsb": 112,
  "icon": "🎸",
  "category": "Electric",
  "description": "SX920 最經典泛用的標準電貝斯，圓潤沉穩，流行/民謠首選。"
} as const;

export const TEST_CHORD_VOICES = [
  {
    "id": "concert-grand",
    "name": "Concert Grand (音樂會大鋼琴)",
    "panelPc": 1,
    "pc": 0,
    "msb": 0,
    "lsb": 122,
    "icon": "🎹",
    "category": "Piano",
    "categoryLabel": "🎹 鋼琴類 (Piano)",
    "description": "PSR-SX920 標準音樂會大鋼琴，流行樂與抒情歌柱狀和弦首選，原生支援原廠彩色鋼琴縮圖。"
  },
  {
    "id": "suitcase-ep",
    "name": "Suitcase EP (經典手提箱電鋼琴)",
    "panelPc": 5,
    "pc": 4,
    "msb": 0,
    "lsb": 118,
    "icon": "⚡",
    "category": "E.Piano",
    "categoryLabel": "⚡ 電鋼琴類 (E.Piano)",
    "description": "70年代溫暖飽滿的復古音叉電鋼琴，爵士、R&B 與慢板抒情和弦必備。"
  },
  {
    "id": "steel-guitar",
    "name": "Steel Guitar (民謠鋼弦木吉他)",
    "panelPc": 26,
    "pc": 25,
    "msb": 0,
    "lsb": 112,
    "icon": "🎸",
    "category": "Guitar",
    "categoryLabel": "🎸 木吉他與電吉他 (Guitar)",
    "description": "SX920 標準伴奏鋼弦民謠吉他，清脆撥弦與刷弦共鳴，伴奏專屬音色，原生點亮彩色吉他圖標。"
  },
  {
    "id": "kino-strings",
    "name": "Kino Strings (電影大片史詩弦樂)",
    "panelPc": 50,
    "pc": 49,
    "msb": 12,
    "lsb": 1,
    "icon": "🎻",
    "category": "Strings",
    "categoryLabel": "🎻 弦樂群 (Strings)",
    "description": "荷里活電影級大編制立體聲弦樂團，壯麗磅礡。"
  },
  {
    "id": "pop-brass",
    "name": "Pop Brass (流行樂強勁銅管組)",
    "panelPc": 63,
    "pc": 62,
    "msb": 0,
    "lsb": 117,
    "icon": "🎺",
    "category": "Brass",
    "categoryLabel": "🎺 銅管與薩克斯風 (Brass & Sax)",
    "description": "極具爆發力的現代流行管樂團切音與長音。"
  }
] as const;
