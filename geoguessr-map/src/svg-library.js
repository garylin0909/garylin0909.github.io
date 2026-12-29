/**
 * Inline SVG Visual Clue Library for GeoGuessr World Learning Map
 * Zero external dependencies, 100% self-contained crisp vector diagrams.
 */

const SIZE_SCALES = {
  sm: 0.6,
  md: 1,
  lg: 1.75,
};

const SVG_SPECS = {
  // =========================================================================
  // 1. UTILITY POLES (viewBox="0 0 120 140")
  // =========================================================================
  "pole-tw-stripes": {
    w: 120,
    h: 140,
    label: "台灣黑黃斜紋電線桿 (Taiwan Black-Yellow Striped Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" rx="0" fill="#1e293b"/>
      <line x1="15" y1="30" x2="105" y2="30" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <rect x="26" y="24" width="5" height="6" rx="1" fill="#cbd5e1"/>
      <rect x="89" y="24" width="5" height="6" rx="1" fill="#cbd5e1"/>
      <rect x="49" y="12" width="22" height="114" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
      <defs>
        <clipPath id="tw-pole-clip">
          <rect x="49" y="58" width="22" height="68" rx="1"/>
        </clipPath>
      </defs>
      <g clip-path="url(#tw-pole-clip)">
        <rect x="49" y="58" width="22" height="68" fill="#facc15"/>
        <path d="M44 66 L76 54 L76 62 L44 74 Z" fill="#111827"/>
        <path d="M44 82 L76 70 L76 78 L44 90 Z" fill="#111827"/>
        <path d="M44 98 L76 86 L76 94 L44 106 Z" fill="#111827"/>
        <path d="M44 114 L76 102 L76 110 L44 122 Z" fill="#111827"/>
        <path d="M44 130 L76 118 L76 126 L44 138 Z" fill="#111827"/>
      </g>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">TW 纏繞到底</text>
    `,
  },

  "pole-jp-reflector": {
    w: 120,
    h: 140,
    label: "日本黃黑斜紋反光片與 NTT 牌 (Japan Pole Reflector)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <line x1="20" y1="26" x2="100" y2="26" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="49" y="12" width="22" height="114" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
      <!-- Yellow/Black diagonal reflector plate -->
      <rect x="51" y="46" width="18" height="28" rx="1.5" fill="#facc15" stroke="#0f172a" stroke-width="1.5"/>
      <line x1="51" y1="54" x2="69" y2="48" stroke="#111827" stroke-width="3"/>
      <line x1="51" y1="64" x2="69" y2="58" stroke="#111827" stroke-width="3"/>
      <line x1="51" y1="73" x2="69" y2="67" stroke="#111827" stroke-width="3"/>
      <!-- NTT white vertical plate -->
      <rect x="53" y="84" width="14" height="24" rx="1.5" fill="#ffffff" stroke="#334155" stroke-width="1"/>
      <text x="60" y="99" text-anchor="middle" font-size="6.5" font-weight="bold" font-family="sans-serif" fill="#0f172a">NTT</text>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">JP 反光片+NTT</text>
    `,
  },

  "pole-eu-holey": {
    w: 120,
    h: 140,
    label: "中東歐鏤空孔洞水泥電線桿 (Holey Concrete Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <line x1="22" y1="22" x2="98" y2="22" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="52,12 68,12 73,124 47,124" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
      <!-- Holey rectangular/oval cutouts -->
      <rect x="56" y="26" width="8" height="11" rx="3" fill="#111c2e"/>
      <rect x="56" y="43" width="8" height="11" rx="3" fill="#111c2e"/>
      <rect x="55" y="60" width="10" height="11" rx="3" fill="#111c2e"/>
      <rect x="55" y="77" width="10" height="11" rx="3" fill="#111c2e"/>
      <rect x="54" y="94" width="12" height="11" rx="3" fill="#111c2e"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">PL / HU / RO 孔洞桿</text>
    `,
  },

  "pole-fr-blue": {
    w: 120,
    h: 140,
    label: "法國藍白識別鐵牌電線桿 (France Blue Tag Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <polygon points="52,14 68,14 71,124 49,124" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
      <!-- Small holes near top -->
      <circle cx="60" cy="24" r="2.2" fill="#111c2e"/>
      <circle cx="60" cy="34" r="2.2" fill="#111c2e"/>
      <circle cx="60" cy="44" r="2.2" fill="#111c2e"/>
      <!-- Blue metal tag -->
      <rect x="53" y="68" width="14" height="20" rx="2" fill="#2563eb" stroke="#ffffff" stroke-width="1.2"/>
      <line x1="56" y1="74" x2="64" y2="74" stroke="#ffffff" stroke-width="1.5"/>
      <line x1="56" y1="80" x2="64" y2="80" stroke="#93c5fd" stroke-width="1.5"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">FR 藍白鐵牌</text>
    `,
  },

  "pole-br-ladder": {
    w: 120,
    h: 140,
    label: "巴西梯形雙柱水泥電線桿 (Brazil Ladder Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#7c2d12"/>
      <line x1="20" y1="22" x2="100" y2="22" stroke="#94a3b8" stroke-width="3.5"/>
      <!-- Two outer concrete rails -->
      <polygon points="48,12 55,12 51,122 43,122" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>
      <polygon points="65,12 72,12 77,122 69,122" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>
      <!-- Ladder rungs -->
      <rect x="51" y="28" width="18" height="5" fill="#cbd5e1"/>
      <rect x="50" y="45" width="20" height="5" fill="#cbd5e1"/>
      <rect x="49" y="62" width="22" height="5" fill="#cbd5e1"/>
      <rect x="48" y="79" width="24" height="5" fill="#cbd5e1"/>
      <rect x="47" y="96" width="26" height="5" fill="#cbd5e1"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#fdba74">BR 梯形水泥桿</text>
    `,
  },

  "pole-mx-octagonal": {
    w: 120,
    h: 140,
    label: "墨西哥八角形水泥電線桿 (Mexico Octagonal Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <!-- Top horizontal crossarm -->
      <rect x="20" y="22" width="80" height="5" rx="1" fill="#94a3b8"/>
      <circle cx="28" cy="19" r="3" fill="#e2e8f0"/>
      <circle cx="60" cy="19" r="3" fill="#e2e8f0"/>
      <circle cx="92" cy="19" r="3" fill="#e2e8f0"/>
      <!-- Faceted octagonal concrete pole (3 shaded vertical facets) -->
      <polygon points="50,14 55,14 53,124 46,124" fill="#94a3b8"/>
      <polygon points="55,14 65,14 67,124 53,124" fill="#e2e8f0"/>
      <polygon points="65,14 70,14 74,124 67,124" fill="#64748b"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">MX 八角實心桿</text>
    `,
  },

  "pole-nordic-cap": {
    w: 120,
    h: 140,
    label: "北歐木頭電線桿與金屬防水尖帽 (Nordic Wooden Pole Cap)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <line x1="22" y1="38" x2="98" y2="38" stroke="#94a3b8" stroke-width="3.5"/>
      <!-- Dark wooden pole -->
      <rect x="50" y="24" width="20" height="100" rx="2" fill="#78350f" stroke="#451a03" stroke-width="1.5"/>
      <line x1="56" y1="32" x2="56" y2="118" stroke="#92400e" stroke-width="1.2"/>
      <line x1="63" y1="42" x2="63" y2="112" stroke="#451a03" stroke-width="1.2"/>
      <!-- Conical metal rain cap -->
      <polygon points="60,8 46,26 74,26" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">SE / FI 木桿尖帽</text>
    `,
  },

  "pole-pe-striped": {
    w: 120,
    h: 140,
    label: "秘魯黑白相間條紋電線桿 (Peru Black-White Striped Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <rect x="49" y="14" width="22" height="110" rx="3" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
      <!-- Horizontal black-white bands -->
      <rect x="49" y="28" width="22" height="12" fill="#0f172a"/>
      <rect x="49" y="52" width="22" height="12" fill="#0f172a"/>
      <rect x="49" y="76" width="22" height="12" fill="#0f172a"/>
      <rect x="49" y="100" width="22" height="12" fill="#0f172a"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">PE 黑白條紋桿</text>
    `,
  },

  "pole-ro-white": {
    w: 120,
    h: 140,
    label: "羅馬尼亞底部白漆孔洞電線桿 (Romania White-Base Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <polygon points="52,14 68,14 72,124 48,124" fill="#94a3b8" stroke="#475569" stroke-width="1.5"/>
      <!-- Holes in upper section -->
      <rect x="56" y="24" width="8" height="10" rx="2" fill="#111c2e"/>
      <rect x="56" y="40" width="8" height="10" rx="2" fill="#111c2e"/>
      <rect x="55" y="56" width="10" height="10" rx="2" fill="#111c2e"/>
      <!-- White painted lower section -->
      <polygon points="50,74 70,74 72,124 48,124" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">RO 底部刷白漆</text>
    `,
  },

  "pole-th-square": {
    w: 120,
    h: 140,
    label: "泰國方形密集孔洞水泥桿 (Thailand Square Holey Pole)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <line x1="20" y1="22" x2="100" y2="22" stroke="#94a3b8" stroke-width="3.5"/>
      <rect x="49" y="14" width="22" height="110" rx="1" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
      <!-- Dense small square/circle holes along center -->
      <circle cx="60" cy="30" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="40" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="50" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="60" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="70" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="80" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="90" r="2.3" fill="#111c2e"/>
      <circle cx="60" cy="100" r="2.3" fill="#111c2e"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">TH 方形密集孔</text>
    `,
  },

  // =========================================================================
  // 2. BOLLARDS (viewBox="0 0 120 140")
  // =========================================================================
  "bollard-au": {
    w: 120,
    h: 140,
    label: "澳洲全白扁柱與單側紅色反光片 (Australia Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <rect x="48" y="20" width="24" height="104" rx="4" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
      <!-- Vertical red reflector strip on right/front -->
      <rect x="55" y="34" width="10" height="28" rx="1.5" fill="#ef4444"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">AU 白柱紅長條</text>
    `,
  },

  "bollard-nz": {
    w: 120,
    h: 140,
    label: "紐西蘭頂端紅色反光環護柱 (New Zealand Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <rect x="48" y="20" width="24" height="104" rx="5" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
      <!-- Red wrap-around band near top -->
      <rect x="48" y="32" width="24" height="14" fill="#ef4444"/>
      <circle cx="60" cy="39" r="3" fill="#fca5a5"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">NZ 頂部紅環</text>
    `,
  },

  "bollard-de-at": {
    w: 120,
    h: 140,
    label: "德國與奧地利黑斜頂護柱對比 (DE vs AT Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <!-- Left: Germany (white square reflector) -->
      <path d="M22 30 L44 22 L44 122 L22 122 Z" fill="#f8fafc" stroke="#64748b" stroke-width="1.2"/>
      <path d="M22 30 L44 22 L44 48 L22 56 Z" fill="#0f172a"/>
      <rect x="29" y="36" width="8" height="8" rx="1" fill="#f8fafc"/>
      <!-- Right: Austria (orange-red vertical reflector with black frame) -->
      <path d="M74 30 L96 22 L96 122 L74 122 Z" fill="#f8fafc" stroke="#64748b" stroke-width="1.2"/>
      <path d="M74 30 L96 22 L96 48 L74 56 Z" fill="#0f172a"/>
      <rect x="81" y="32" width="7" height="18" rx="1" fill="#f97316"/>
      <text x="33" y="135" text-anchor="middle" font-size="8.5" font-family="sans-serif" fill="#94a3b8">DE 白方</text>
      <text x="85" y="135" text-anchor="middle" font-size="8.5" font-family="sans-serif" fill="#fdba74">AT 橘長條</text>
    `,
  },

  "bollard-fr": {
    w: 120,
    h: 140,
    label: "法國白圓柱紅環護柱 (France Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <rect x="47" y="22" width="26" height="100" rx="10" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
      <!-- Blue optional cap accent -->
      <path d="M47 32 C47 22 73 22 73 32 L73 36 L47 36 Z" fill="#2563eb"/>
      <!-- Red horizontal reflector band -->
      <rect x="47" y="48" width="26" height="10" fill="#ef4444"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">FR 圓柱紅環</text>
    `,
  },

  "bollard-it": {
    w: 120,
    h: 140,
    label: "義大利黑頂斜角紅反光片護柱 (Italy Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <rect x="47" y="22" width="26" height="100" rx="3" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
      <rect x="47" y="22" width="26" height="26" rx="2" fill="#0f172a"/>
      <!-- Angled red reflector -->
      <polygon points="52,32 68,28 68,38 52,42" fill="#ef4444"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">IT 黑頂斜紅片</text>
    `,
  },

  "bollard-pl": {
    w: 120,
    h: 140,
    label: "波蘭紅橫帶與道路編號護柱 (Poland Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <rect x="47" y="20" width="26" height="102" rx="3" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
      <!-- Red horizontal band -->
      <rect x="47" y="34" width="26" height="14" fill="#ef4444"/>
      <!-- Black road number -->
      <text x="60" y="64" text-anchor="middle" font-size="11" font-weight="bold" font-family="sans-serif" fill="#0f172a">78</text>
      <text x="60" y="78" text-anchor="middle" font-size="7" font-family="sans-serif" fill="#475569">km</text>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">PL 紅帶+黑字</text>
    `,
  },

  "bollard-cz-sk": {
    w: 120,
    h: 140,
    label: "捷克與斯洛伐克雙橘條護柱 (Czech/Slovakia Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <path d="M47 28 L73 20 L73 122 L47 122 Z" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
      <path d="M47 28 L73 20 L73 48 L47 56 Z" fill="#0f172a"/>
      <!-- Two orange horizontal reflectors -->
      <rect x="52" y="32" width="16" height="5" rx="1" fill="#f97316"/>
      <rect x="52" y="41" width="16" height="5" rx="1" fill="#f97316"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#fdba74">CZ / SK 雙橘條</text>
    `,
  },

  "bollard-ru-ua": {
    w: 120,
    h: 140,
    label: "俄羅斯與烏克蘭黑白斜紋護柱 (RU/UA Striped Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#1e293b"/>
      <defs>
        <clipPath id="ru-bollard-clip">
          <rect x="48" y="20" width="24" height="102" rx="3"/>
        </clipPath>
      </defs>
      <g clip-path="url(#ru-bollard-clip)">
        <rect x="48" y="20" width="24" height="102" fill="#f8fafc"/>
        <path d="M44 36 L76 22 L76 34 L44 48 Z" fill="#0f172a"/>
        <path d="M44 60 L76 46 L76 58 L44 72 Z" fill="#0f172a"/>
        <path d="M44 84 L76 70 L76 82 L44 96 Z" fill="#0f172a"/>
        <path d="M44 108 L76 94 L76 106 L44 120 Z" fill="#0f172a"/>
      </g>
      <rect x="48" y="20" width="24" height="102" rx="3" fill="none" stroke="#64748b" stroke-width="1.5"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">RU / UA 黑白斜紋</text>
    `,
  },

  "bollard-is": {
    w: 120,
    h: 140,
    label: "冰島全黃反光護柱 (Iceland Yellow Bollard)",
    body: `
      <rect width="120" height="140" rx="10" fill="#111c2e"/>
      <rect x="0" y="122" width="120" height="18" fill="#334155"/>
      <rect x="48" y="22" width="24" height="100" rx="4" fill="#facc15" stroke="#ca8a04" stroke-width="1.5"/>
      <!-- White/silver reflector near top -->
      <rect x="50" y="32" width="20" height="10" rx="1" fill="#fef08a" stroke="#0f172a" stroke-width="1"/>
      <text x="60" y="135" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#fde047">IS 冰島黃柱</text>
    `,
  },

  // =========================================================================
  // 3. SIGNS & ROAD MARKINGS (viewBox="0 0 160 100")
  // =========================================================================
  "sign-diamond-yellow": {
    w: 160,
    h: 100,
    label: "黃色菱形警告標誌對比歐式紅框三角 (Yellow Diamond vs EU Triangle)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Left: Yellow Diamond (US/CA/AU/JP/TW/IE/LatAm) -->
      <polygon points="46,14 76,44 46,74 16,44" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M46 31 L46 54 M38 39 L46 31 L54 39" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="46" y="90" text-anchor="middle" font-size="8.5" font-family="sans-serif" fill="#fde047">美/加/澳/日/台/愛</text>
      <!-- Right: EU Red-border White Triangle -->
      <polygon points="116,18 144,68 88,68" fill="#ffffff" stroke="#ef4444" stroke-width="5" stroke-linejoin="round"/>
      <line x1="116" y1="36" x2="116" y2="52" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <circle cx="116" cy="59" r="2" fill="#0f172a"/>
      <text x="116" y="90" text-anchor="middle" font-size="8.5" font-family="sans-serif" fill="#fca5a5">歐洲紅框三角</text>
    `,
  },

  "sign-eu-priority-diamond": {
    w: 160,
    h: 100,
    label: "歐洲優先路權黃底白框菱形標誌 (EU Priority Road Diamond)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="77" y="64" width="6" height="24" fill="#94a3b8"/>
      <!-- Outer white diamond -->
      <polygon points="80,10 112,42 80,74 48,42" fill="#ffffff" stroke="#334155" stroke-width="1.5"/>
      <!-- Inner yellow diamond -->
      <polygon points="80,18 104,42 80,66 56,42" fill="#facc15" stroke="#0f172a" stroke-width="1"/>
      <text x="80" y="95" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#fde047">Priority Road 優先路權菱形</text>
    `,
  },

  "sign-pedestrian-stripes": {
    w: 160,
    h: 100,
    label: "歐洲行人穿越標誌斑馬線條數對比 (Pedestrian Sign Stripes)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Spain: 8 stripes -->
      <rect x="10" y="14" width="40" height="40" rx="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5"/>
      <polygon points="30,19 46,49 14,49" fill="#ffffff"/>
      <circle cx="30" cy="27" r="2.2" fill="#0f172a"/>
      <line x1="30" y1="30" x2="30" y2="39" stroke="#0f172a" stroke-width="2"/>
      <line x1="18" y1="46" x2="42" y2="46" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="2,1.5"/>
      <text x="30" y="68" text-anchor="middle" font-size="9" font-weight="bold" fill="#93c5fd">ES: 8 條</text>
      <!-- Italy/Sweden: 5 stripes -->
      <rect x="60" y="14" width="40" height="40" rx="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5"/>
      <polygon points="80,19 96,49 64,49" fill="#ffffff"/>
      <circle cx="80" cy="27" r="2.2" fill="#0f172a"/>
      <line x1="80" y1="30" x2="80" y2="39" stroke="#0f172a" stroke-width="2"/>
      <line x1="68" y1="46" x2="92" y2="46" stroke="#0f172a" stroke-width="2" stroke-dasharray="3,2"/>
      <text x="80" y="68" text-anchor="middle" font-size="9" font-weight="bold" fill="#cbd5e1">IT/SE: 5 條</text>
      <!-- Switzerland: 7 stripes / yellow -->
      <rect x="110" y="14" width="40" height="40" rx="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5"/>
      <polygon points="130,19 146,49 114,49" fill="#ffffff"/>
      <circle cx="130" cy="27" r="2.2" fill="#0f172a"/>
      <line x1="130" y1="30" x2="130" y2="39" stroke="#0f172a" stroke-width="2"/>
      <line x1="118" y1="46" x2="142" y2="46" stroke="#0f172a" stroke-width="1.8" stroke-dasharray="2.2,1.5"/>
      <text x="130" y="68" text-anchor="middle" font-size="9" font-weight="bold" fill="#fde047">CH: 7 條</text>
      <text x="80" y="88" text-anchor="middle" font-size="8.5" fill="#94a3b8">行人穿越標誌底部白色條紋數量差異</text>
    `,
  },

  "sign-chevron-compare": {
    w: 160,
    h: 100,
    label: "彎道反光牌配色對比 (Chevron Curve Signs)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- 1. Black + Yellow -->
      <rect x="12" y="18" width="38" height="46" rx="3" fill="#0f172a" stroke="#64748b" stroke-width="1.2"/>
      <polyline points="24,28 38,41 24,54" fill="none" stroke="#facc15" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="31" y="79" text-anchor="middle" font-size="8" fill="#fde047">美/澳/日/台</text>
      <!-- 2. Red + White -->
      <rect x="61" y="18" width="38" height="46" rx="3" fill="#ef4444" stroke="#ffffff" stroke-width="1.2"/>
      <polyline points="73,28 87,41 73,54" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="80" y="79" text-anchor="middle" font-size="8" fill="#fca5a5">歐洲多國</text>
      <!-- 3. Yellow + Black -->
      <rect x="110" y="18" width="38" height="46" rx="3" fill="#facc15" stroke="#0f172a" stroke-width="1.2"/>
      <polyline points="122,28 136,41 122,54" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="129" y="79" text-anchor="middle" font-size="8" fill="#cbd5e1">NO / SE</text>
      <text x="80" y="94" text-anchor="middle" font-size="8" fill="#94a3b8">Chevron 彎道指引箭頭配色</text>
    `,
  },

  "marking-jp-diamond": {
    w: 160,
    h: 100,
    label: "日本路面白色空心菱形預告標線 (Japan White Road Diamond)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Asphalt road -->
      <polygon points="36,12 124,12 150,88 10,88" fill="#334155"/>
      <!-- Road edge lines -->
      <line x1="40" y1="12" x2="18" y2="88" stroke="#f8fafc" stroke-width="2.5"/>
      <line x1="120" y1="12" x2="142" y2="88" stroke="#f8fafc" stroke-width="2.5"/>
      <!-- Zebra crossing ahead -->
      <rect x="52" y="18" width="8" height="12" fill="#f8fafc"/>
      <rect x="68" y="18" width="8" height="12" fill="#f8fafc"/>
      <rect x="84" y="18" width="8" height="12" fill="#f8fafc"/>
      <rect x="100" y="18" width="8" height="12" fill="#f8fafc"/>
      <!-- Hollow white diamond on asphalt -->
      <polygon points="80,38 96,58 80,78 64,58" fill="none" stroke="#ffffff" stroke-width="3.5"/>
      <text x="80" y="96" text-anchor="middle" font-size="8.5" fill="#e2e8f0">JP 路面白色菱形 (斑馬線預告)</text>
    `,
  },

  "marking-nordic-dashed": {
    w: 160,
    h: 100,
    label: "北歐白色短虛線邊線與挪威黃中線 (Nordic Dashed Edge Markings)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="14" y="12" width="132" height="68" rx="4" fill="#334155"/>
      <!-- Left short dashed white edge -->
      <line x1="26" y1="16" x2="26" y2="76" stroke="#ffffff" stroke-width="3" stroke-dasharray="6,6"/>
      <!-- Right short dashed white edge -->
      <line x1="134" y1="16" x2="134" y2="76" stroke="#ffffff" stroke-width="3" stroke-dasharray="6,6"/>
      <!-- Center long dashed yellow (Norway) -->
      <line x1="80" y1="16" x2="80" y2="76" stroke="#facc15" stroke-width="3" stroke-dasharray="14,10"/>
      <text x="80" y="93" text-anchor="middle" font-size="8.5" fill="#fde047">SE/FI/NO 短虛線邊線 (NO 黃中線)</text>
    `,
  },

  "sign-ca-maximum": {
    w: 160,
    h: 100,
    label: "加拿大 MAXIMUM 與美國 SPEED LIMIT 速限牌對比",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Left: Canada MAXIMUM -->
      <rect x="20" y="14" width="50" height="64" rx="4" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
      <text x="45" y="29" text-anchor="middle" font-size="7.5" font-weight="bold" font-family="sans-serif" fill="#0f172a">MAXIMUM</text>
      <text x="45" y="55" text-anchor="middle" font-size="22" font-weight="bold" font-family="sans-serif" fill="#0f172a">80</text>
      <text x="45" y="70" text-anchor="middle" font-size="6.5" font-family="sans-serif" fill="#475569">km/h</text>
      <text x="45" y="92" text-anchor="middle" font-size="8.5" fill="#fca5a5">CA 加拿大</text>
      <!-- Right: US SPEED LIMIT -->
      <rect x="90" y="14" width="50" height="64" rx="4" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
      <text x="115" y="26" text-anchor="middle" font-size="7" font-weight="bold" font-family="sans-serif" fill="#0f172a">SPEED</text>
      <text x="115" y="34" text-anchor="middle" font-size="7" font-weight="bold" font-family="sans-serif" fill="#0f172a">LIMIT</text>
      <text x="115" y="58" text-anchor="middle" font-size="22" font-weight="bold" font-family="sans-serif" fill="#0f172a">55</text>
      <text x="115" y="92" text-anchor="middle" font-size="8.5" fill="#93c5fd">US 美國</text>
    `,
  },

  // =========================================================================
  // 4. LICENSE PLATES (viewBox="0 0 160 100")
  // =========================================================================
  "plate-eu-blue": {
    w: 160,
    h: 100,
    label: "歐盟標準白底左藍條車牌 (EU Standard Blue Strip Plate)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="14" y="28" width="132" height="36" rx="4" fill="#f8fafc" stroke="#475569" stroke-width="2"/>
      <rect x="14" y="28" width="18" height="36" rx="3" fill="#1d4ed8"/>
      <circle cx="23" cy="39" r="4" fill="none" stroke="#facc15" stroke-width="1.2" stroke-dasharray="1.5,1.5"/>
      <text x="23" y="56" text-anchor="middle" font-size="7" font-weight="bold" fill="#ffffff">EU</text>
      <!-- Blurred plate text effect -->
      <rect x="42" y="40" width="90" height="12" rx="3" fill="#cbd5e1"/>
      <text x="80" y="84" text-anchor="middle" font-size="9" fill="#93c5fd">歐盟標準：白底左側藍條</text>
    `,
  },

  "plate-it-al": {
    w: 160,
    h: 100,
    label: "義大利與阿爾巴尼亞雙藍條車牌 (Italy/Albania Double Blue Strip)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="16" y="28" width="128" height="36" rx="4" fill="#f8fafc" stroke="#475569" stroke-width="2"/>
      <rect x="16" y="28" width="16" height="36" rx="3" fill="#1d4ed8"/>
      <rect x="128" y="28" width="16" height="36" rx="3" fill="#1d4ed8"/>
      <rect x="40" y="40" width="80" height="12" rx="3" fill="#cbd5e1"/>
      <text x="80" y="84" text-anchor="middle" font-size="9" fill="#93c5fd">IT / AL：左右雙藍條 (義大利前牌偏短)</text>
    `,
  },

  "plate-uk-nl": {
    w: 160,
    h: 100,
    label: "英國後牌與荷蘭全黃車牌 (UK Rear / Netherlands Yellow Plate)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="14" y="28" width="132" height="36" rx="4" fill="#facc15" stroke="#ca8a04" stroke-width="2"/>
      <rect x="14" y="28" width="16" height="36" rx="3" fill="#1d4ed8"/>
      <rect x="38" y="40" width="96" height="12" rx="3" fill="#eab308" stroke="#713f12" stroke-width="0.6"/>
      <text x="80" y="84" text-anchor="middle" font-size="9" fill="#fde047">NL/LU 全黃雙牌 · GB 後牌全黃</text>
    `,
  },

  "plate-mercosur": {
    w: 160,
    h: 100,
    label: "南美南方共市頂部藍條車牌 (Mercosur Top Blue Strip Plate)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="20" y="26" width="120" height="40" rx="4" fill="#f8fafc" stroke="#475569" stroke-width="2"/>
      <!-- Top horizontal blue band -->
      <rect x="20" y="26" width="120" height="10" rx="3" fill="#1d4ed8"/>
      <rect x="34" y="44" width="92" height="12" rx="3" fill="#cbd5e1"/>
      <text x="80" y="84" text-anchor="middle" font-size="9" fill="#93c5fd">Mercosur (BR/AR/UY)：頂部橫藍條</text>
    `,
  },

  "plate-co": {
    w: 160,
    h: 100,
    label: "哥倫比亞全黃短車牌 (Colombia Short Yellow Plate)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="35" y="22" width="90" height="46" rx="5" fill="#facc15" stroke="#ca8a04" stroke-width="2"/>
      <rect x="47" y="37" width="66" height="14" rx="3" fill="#eab308" stroke="#713f12" stroke-width="0.6"/>
      <text x="80" y="84" text-anchor="middle" font-size="9" fill="#fde047">CO 哥倫比亞：全黃短型車牌</text>
    `,
  },

  "plate-jp": {
    w: 160,
    h: 100,
    label: "日本白牌與輕自動車黃牌 (Japan White & Kei Yellow Plates)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Standard White/Green -->
      <rect x="14" y="24" width="60" height="36" rx="3" fill="#f8fafc" stroke="#475569" stroke-width="1.5"/>
      <rect x="22" y="38" width="44" height="10" rx="2" fill="#22c55e" opacity="0.7"/>
      <text x="44" y="74" text-anchor="middle" font-size="8.5" fill="#e2e8f0">一般白牌</text>
      <!-- Kei Car Yellow -->
      <rect x="86" y="24" width="60" height="36" rx="3" fill="#facc15" stroke="#ca8a04" stroke-width="1.5"/>
      <rect x="94" y="38" width="44" height="10" rx="2" fill="#334155" opacity="0.75"/>
      <text x="116" y="74" text-anchor="middle" font-size="8.5" fill="#fde047">輕自動車黃牌</text>
      <text x="80" y="91" text-anchor="middle" font-size="8" fill="#94a3b8">JP 方形短比例車牌</text>
    `,
  },

  "plate-be-red": {
    w: 160,
    h: 100,
    label: "比利時白底紅字車牌 (Belgium Red-Text Plate)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <rect x="14" y="28" width="132" height="36" rx="4" fill="#f8fafc" stroke="#dc2626" stroke-width="2"/>
      <rect x="14" y="28" width="17" height="36" rx="3" fill="#1d4ed8"/>
      <rect x="40" y="40" width="92" height="12" rx="3" fill="#ef4444" opacity="0.75"/>
      <text x="80" y="84" text-anchor="middle" font-size="9" fill="#fca5a5">BE 比利時：歐盟唯一紅字白牌</text>
    `,
  },

  // =========================================================================
  // 5. GOOGLE CAR META (viewBox="0 0 160 100")
  // =========================================================================
  "car-ghana-tape": {
    w: 160,
    h: 100,
    label: "迦納車頂架右前黑色絕緣膠帶 (Ghana Black Tape)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Hood/Roof silhouette -->
      <path d="M22 72 Q80 54 138 72 L138 82 L22 82 Z" fill="#475569"/>
      <!-- Silver Roof Rack bars -->
      <rect x="34" y="44" width="92" height="6" rx="2" fill="#cbd5e1"/>
      <rect x="44" y="50" width="6" height="14" fill="#94a3b8"/>
      <rect x="110" y="50" width="6" height="14" fill="#94a3b8"/>
      <!-- Iconic Black Tape on front-right bar -->
      <rect x="104" y="43" width="22" height="8" rx="1" fill="#090d16" stroke="#facc15" stroke-width="1"/>
      <text x="80" y="94" text-anchor="middle" font-size="9" fill="#fde047">GH 迦納：車頂架右前黑膠帶</text>
    `,
  },

  "car-kenya-snorkel": {
    w: 160,
    h: 100,
    label: "肯亞車頭右側黑色涉水呼吸管 (Kenya Snorkel)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Car hood / A-pillar silhouette -->
      <path d="M18 76 L50 56 L110 56 L142 76 Z" fill="#64748b"/>
      <polygon points="48,56 62,36 98,36 112,56" fill="#334155"/>
      <!-- Black snorkel rising on right side -->
      <path d="M114 66 L114 26 L124 26 L124 34 L120 34 L120 66 Z" fill="#0f172a" stroke="#f97316" stroke-width="1.2"/>
      <text x="80" y="93" text-anchor="middle" font-size="9" fill="#fdba74">KE 肯亞：右側黑色涉水呼吸管</text>
    `,
  },

  "car-mongolia": {
    w: 160,
    h: 100,
    label: "蒙古街景車頂帆布裝備與綁帶 (Mongolia Roof Tent & Straps)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <path d="M20 74 Q80 60 140 74 L140 82 L20 82 Z" fill="#475569"/>
      <!-- Roof rack & bundled tarp/tent -->
      <rect x="34" y="42" width="92" height="22" rx="6" fill="#991b1b" stroke="#f8fafc" stroke-width="1.2"/>
      <rect x="44" y="42" width="12" height="22" fill="#e2e8f0" opacity="0.85"/>
      <rect x="100" y="42" width="12" height="22" fill="#e2e8f0" opacity="0.85"/>
      <!-- Orange/red tie-down straps -->
      <line x1="68" y1="40" x2="68" y2="66" stroke="#facc15" stroke-width="3"/>
      <line x1="92" y1="40" x2="92" y2="66" stroke="#facc15" stroke-width="3"/>
      <text x="80" y="94" text-anchor="middle" font-size="9" fill="#fde047">MN 蒙古：車頂紅白帆布與綁帶</text>
    `,
  },

  "car-follow": {
    w: 160,
    h: 100,
    label: "護衛警車跟隨街景車 (Follow Car Meta)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Road perspective -->
      <polygon points="48,14 112,14 146,82 14,82" fill="#334155"/>
      <!-- Police / Escort car following behind -->
      <rect x="58" y="34" width="44" height="24" rx="5" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5"/>
      <rect x="64" y="36" width="32" height="10" rx="2" fill="#1e293b"/>
      <!-- Red/Blue lightbar -->
      <rect x="70" y="30" width="10" height="4" rx="1" fill="#ef4444"/>
      <rect x="80" y="30" width="10" height="4" rx="1" fill="#3b82f6"/>
      <circle cx="66" cy="51" r="3" fill="#facc15"/>
      <circle cx="94" cy="51" r="3" fill="#facc15"/>
      <text x="80" y="94" text-anchor="middle" font-size="8.5" fill="#93c5fd">NG / TN / PH：後方警車跟隨</text>
    `,
  },

  "car-ua-red": {
    w: 160,
    h: 100,
    label: "烏克蘭紅色街景車車身與長天線 (Ukraine Red Google Car)",
    body: `
      <rect width="160" height="100" rx="10" fill="#111c2e"/>
      <!-- Red car hood/trunk visible at bottom -->
      <path d="M20 74 Q80 56 140 74 L140 84 L20 84 Z" fill="#dc2626" stroke="#fca5a5" stroke-width="1"/>
      <!-- Long thin antenna -->
      <line x1="112" y1="66" x2="124" y2="16" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>
      <circle cx="124" cy="16" r="2.5" fill="#facc15"/>
      <text x="80" y="95" text-anchor="middle" font-size="9" fill="#fca5a5">UA 烏克蘭：紅色車身 + 長天線</text>
    `,
  },
};

function escapeXmlAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderFallbackSvg(w, h) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${w}" height="${h}" role="img" aria-label="GeoGuessr Clue Badge" class="clue-svg clue-svg--fallback">
    <rect width="120" height="120" rx="12" fill="#131e30" stroke="#334155" stroke-width="2"/>
    <circle cx="60" cy="52" r="22" fill="none" stroke="#72d9c0" stroke-width="3"/>
    <circle cx="60" cy="52" r="6" fill="#72d9c0"/>
    <path d="M60 22 L60 30 M60 74 L60 82 M30 52 L38 52 M82 52 L90 52" stroke="#72d9c0" stroke-width="2.5" stroke-linecap="round"/>
    <text x="60" y="102" text-anchor="middle" font-size="9" font-family="sans-serif" fill="#94a3b8">CLUE</text>
  </svg>`;
}

/**
 * Returns a safe, self-contained inline <svg> string for the given clue svgId.
 * Falls back to a clean geometric badge if svgId is unknown or invalid.
 */
export function getClueSvg(svgId, options = {}) {
  const opts = options && typeof options === "object" ? options : {};
  const safeSize =
    typeof opts.size === "string" && Object.prototype.hasOwnProperty.call(SIZE_SCALES, opts.size)
      ? opts.size
      : "md";
  const scale = SIZE_SCALES[safeSize];
  if (typeof svgId !== "string" || !Object.prototype.hasOwnProperty.call(SVG_SPECS, svgId)) {
    const dim = Math.round(120 * scale);
    return renderFallbackSvg(dim, dim);
  }
  const spec = SVG_SPECS[svgId];
  const width = Math.round(spec.w * scale);
  const height = Math.round(spec.h * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${spec.w} ${spec.h}" width="${width}" height="${height}" role="img" aria-label="${escapeXmlAttr(spec.label)}" class="clue-svg clue-svg--${safeSize}">${spec.body}</svg>`;
}

/**
 * Returns true if svgId exists in the library.
 */
export function hasClueSvg(svgId) {
  return typeof svgId === "string" && Object.prototype.hasOwnProperty.call(SVG_SPECS, svgId);
}

/**
 * Returns an array of all available svgId strings.
 */
export function listClueSvgIds() {
  return Object.keys(SVG_SPECS);
}
