// Sillage sketch library: minimal black ink line drawings, tattoo-flash style.
// Every drawing uses a 120 x 120 box and is stroked, never filled.

// Repeat a shape around a center point (for petals, pods, etc.)
function around(n, path, cx = 60, cy = 60, offset = 0) {
  let out = "";
  for (let i = 0; i < n; i++) {
    out += `<path d="${path}" transform="rotate(${offset + (360 / n) * i} ${cx} ${cy})"/>`;
  }
  return out;
}

// Tiny 4 point sparkle, used as an accent in several drawings
function sparkle(x, y, s = 1) {
  return `<path class="thin" d="M${x} ${y - 7 * s} Q${x + 1 * s} ${y - 1 * s} ${x + 7 * s} ${y} Q${x + 1 * s} ${y + 1 * s} ${x} ${y + 7 * s} Q${x - 1 * s} ${y + 1 * s} ${x - 7 * s} ${y} Q${x - 1 * s} ${y - 1 * s} ${x} ${y - 7 * s}"/>`;
}

function dot(x, y, r = 1.4) {
  return `<circle class="dot" cx="${x}" cy="${y}" r="${r}"/>`;
}

function lavenderBuds() {
  let s = "";
  for (let i = 0; i < 7; i++) {
    const y = 20 + i * 8;
    s += `<ellipse cx="${55.5 + i * 0.3}" cy="${y + 2}" rx="3.2" ry="5.2" transform="rotate(-28 ${55.5 + i * 0.3} ${y + 2})"/>`;
    s += `<ellipse cx="${65 + i * 0.3}" cy="${y + 5}" rx="3.2" ry="5.2" transform="rotate(28 ${65 + i * 0.3} ${y + 5})"/>`;
  }
  return s;
}

function herbLeaves() {
  let s = "";
  for (let i = 0; i < 5; i++) {
    const y = 96 - i * 16;
    const sc = 1 - i * 0.12;
    s += `<path d="M60 ${y} C${60 - 10 * sc} ${y - 2} ${60 - 20 * sc} ${y - 10 * sc} ${60 - 22 * sc} ${y - 16 * sc} C${60 - 12 * sc} ${y - 16 * sc} ${60 - 4 * sc} ${y - 10 * sc} 60 ${y}"/>`;
    s += `<path d="M60 ${y - 6} C${60 + 10 * sc} ${y - 8} ${60 + 20 * sc} ${y - 16 * sc} ${60 + 22 * sc} ${y - 22 * sc} C${60 + 12 * sc} ${y - 22 * sc} ${60 + 4 * sc} ${y - 16 * sc} 60 ${y - 6}"/>`;
  }
  return s;
}

function bean(cx, cy, rot) {
  return `<g transform="rotate(${rot} ${cx} ${cy})"><ellipse cx="${cx}" cy="${cy}" rx="11" ry="15"/><path class="thin" d="M${cx} ${cy - 14} C${cx - 6} ${cy - 5} ${cx + 6} ${cy + 5} ${cx} ${cy + 14}"/></g>`;
}

function littleFlower(cx, cy, r) {
  return around(5, `M${cx} ${cy} C${cx - r * 0.7} ${cy - r * 0.6} ${cx - r * 0.5} ${cy - r * 1.3} ${cx} ${cy - r * 1.3} C${cx + r * 0.5} ${cy - r * 1.3} ${cx + r * 0.7} ${cy - r * 0.6} ${cx} ${cy}`, cx, cy, 12) + dot(cx, cy, 1.6);
}

// A sprig of evergreen needles along one branch (fir, cypress, juniper)
function needles() {
  let s = `<path d="M24 104 L96 16"/>`;
  for (let i = 0; i < 8; i++) {
    const t = 0.12 + i * 0.1, x = 24 + 72 * t, y = 104 - 88 * t;
    s += `<path class="thin" d="M${x} ${y} L${x - 6} ${y - 15} M${x} ${y} L${x + 16} ${y + 3}"/>`;
  }
  return s;
}

// Grains along a curved stalk (rice, sesame)
function grains() {
  let s = `<path d="M48 112 C52 82 60 50 80 16"/><path class="thin" d="M50 104 C40 92 30 82 22 64"/>`;
  for (let i = 0; i < 6; i++) {
    const cx = 53 + i * 5, cy = 90 - i * 13;
    s += `<ellipse cx="${cx - 8}" cy="${cy - 3}" rx="3.2" ry="7" transform="rotate(-30 ${cx - 8} ${cy - 3})"/>`;
    s += `<ellipse cx="${cx + 8}" cy="${cy + 1}" rx="3.2" ry="7" transform="rotate(35 ${cx + 8} ${cy + 1})"/>`;
  }
  return s;
}

// Little chevrons across a pineapple's skin
function pineSkin() {
  let s = "";
  for (let y = 62; y <= 100; y += 9) {
    const half = 24 * Math.sqrt(1 - ((y - 80) / 30) ** 2) - 7;
    for (let x = 60 - half; x <= 60 + half + 0.1; x += 9) s += `<path class="thin" d="M${x - 4} ${y - 3} L${x} ${y} L${x + 4} ${y - 3}"/>`;
  }
  return s;
}

const S = {
  /* ---------- NOTES ---------- */
  citrus: () => `
    <path d="M12 60 A48 48 0 0 0 108 60"/>
    <path d="M10 60 L110 60"/>
    <path class="thin" d="M21 62 A39 39 0 0 0 99 62"/>
    <path class="thin" d="M60 63 Q80 68 93 80 M60 63 Q74 80 78 96 M60 63 Q58 84 60 101 M60 63 Q46 80 42 96 M60 63 Q40 68 27 80"/>
    ${dot(72, 78)}${dot(50, 86)}${dot(66, 90)}
    ${sparkle(98, 30, 1.2)}`,

  jasmine: () => `
    ${around(5, "M60 58 C50 46 49 28 60 18 C71 28 70 46 60 58", 60, 58, 6)}
    <circle class="thin" cx="60" cy="58" r="3.2"/>
    <path d="M62 62 Q66 90 56 114"/>
    <path class="thin" d="M60 96 C70 88 82 90 86 94 C78 102 68 102 60 96"/>`,

  rose: () => `
    <path d="M60 46 c6 -4 12 2 8 8 c-5 7 -16 3 -16 -6 c0 -11 15 -16 24 -8 c10 9 4 26 -10 28 c-16 2 -26 -12 -22 -26"/>
    <path d="M36 44 C30 66 44 82 60 82 C78 82 90 66 84 44"/>
    <path class="thin" d="M40 38 C48 28 72 26 82 38"/>
    <path d="M60 82 Q57 98 62 114"/>
    <path class="thin" d="M60 98 C70 90 82 92 86 96 C78 104 68 104 60 98"/>
    <path class="thin" d="M59 104 C50 98 40 100 36 104 C44 110 52 110 59 104"/>`,

  lily: () => `
    ${around(6, "M60 60 C53 47 52 32 60 14 C68 32 67 47 60 60", 60, 60, 10)}
    <path class="thin" d="M60 60 L52 42 M60 60 L66 40 M60 60 L74 48"/>
    ${dot(52, 41, 1.8)}${dot(66, 39, 1.8)}${dot(74, 47, 1.8)}`,

  bells: () => `
    <path d="M28 112 C28 72 48 42 94 30"/>
    <path class="thin" d="M28 112 C10 84 16 54 32 40 C36 64 36 90 28 112"/>
    ${[[46, 62], [62, 48], [80, 40]].map(([x, y]) => `
      <path class="thin" d="M${x} ${y - 10} L${x} ${y - 4}"/>
      <path d="M${x - 7} ${y + 8} C${x - 7} ${y} ${x - 4} ${y - 4} ${x} ${y - 4} C${x + 4} ${y - 4} ${x + 7} ${y} ${x + 7} ${y + 8} l-2.5 -2 l-2.3 2 l-2.2 -2 l-2.2 2 l-2.3 -2 l-2.5 2"/>`).join("")}`,

  orchid: () => `
    <path d="M60 56 C52 44 52 28 60 20 C68 28 68 44 60 56"/>
    <path d="M57 58 C44 42 24 44 18 56 C30 66 46 64 57 58"/>
    <path d="M63 58 C76 42 96 44 102 56 C90 66 74 64 63 58"/>
    <path d="M57 63 C48 74 40 86 36 94 C48 92 56 80 60 66"/>
    <path d="M63 63 C72 74 80 86 84 94 C72 92 64 80 60 66"/>
    <path class="thin" d="M54 63 C52 76 68 76 66 63 C64 70 56 70 54 63"/>`,

  iris: () => `
    <path d="M60 52 C50 40 52 22 60 12 C68 22 70 40 60 52"/>
    <path d="M58 56 C42 56 28 70 32 84 C46 82 56 72 60 60"/>
    <path d="M62 56 C78 56 92 70 88 84 C74 82 64 72 60 60"/>
    <path class="thin" d="M56 50 C48 44 40 34 42 28 M64 50 C72 44 80 34 78 28"/>
    <path d="M60 62 L60 114"/>
    <path class="thin" d="M60 114 C50 98 46 84 48 72"/>`,

  sprig: () => `
    <path d="M50 114 C52 84 58 60 72 30"/>
    <path class="thin" d="M55 80 C64 74 68 64 70 56 M52 96 C42 90 38 80 38 72"/>
    ${littleFlower(73, 26, 9)}${littleFlower(72, 54, 7)}${littleFlower(38, 68, 7)}`,

  lavender: () => `
    <path d="M60 114 Q58 70 61 16"/>
    ${lavenderBuds()}
    <path class="thin" d="M59 92 C52 84 44 82 38 84"/>`,

  herb: () => `
    <path d="M60 114 L60 18"/>
    ${herbLeaves()}`,

  vanilla: () => `
    <path d="M26 102 C40 74 68 40 98 20 C100 22 100 26 96 30 C68 50 44 80 32 104 Z"/>
    <path d="M18 92 C36 70 64 46 102 34 C103 37 101 40 97 41 C62 54 38 76 24 96 Z"/>
    <path class="thin" d="M60 58 C50 48 44 50 46 56 C48 62 56 60 60 58 C64 64 72 66 72 60 C72 54 64 54 60 58"/>
    <path class="thin" d="M59 60 L50 74 M61 60 L66 76"/>
    ${sparkle(28, 30, 1)}`,

  bean: () => `${bean(42, 50, -24)}${bean(76, 46, 18)}${bean(60, 82, -6)}`,

  dessert: () => `
    <path d="M24 90 L96 90"/>
    <path d="M28 90 C34 104 86 104 92 90"/>
    <path d="M34 88 C26 78 38 68 48 72 C46 58 64 52 68 64 C78 60 88 72 82 80 C92 82 90 90 86 88"/>
    <path class="thin" d="M58 62 C54 52 62 44 60 34"/>
    <path class="thin" d="M44 80 C52 76 62 78 70 74"/>
    ${sparkle(92, 40, 1)}`,

  caramel: () => `
    <path d="M38 48 C38 40 44 36 52 36 L72 36 C80 36 86 40 86 48 L86 70 C86 78 80 82 72 82 L52 82 C44 82 38 78 38 70 Z"/>
    <path d="M38 52 L18 40 L22 59 L16 78 L38 66"/>
    <path d="M86 52 L106 40 L102 59 L108 78 L86 66"/>
    <path class="thin" d="M24 50 L36 56 M22 68 L36 62 M100 50 L88 56 M102 68 L88 62"/>
    <path class="thin" d="M48 50 C56 46 66 54 76 48"/>
    <path class="thin" d="M52 82 C52 90 56 92 56 98 C56 102 52 102 52 98 M68 82 C68 88 71 90 71 94"/>
    ${dot(62, 106)}${sparkle(98, 24, .9)}`,

  flacon: () => `
    <path d="M50 22 L70 22 L70 36 L50 36 Z"/>
    <path d="M54 36 L54 44 M66 36 L66 44"/>
    <path d="M30 56 C30 48 36 44 44 44 L76 44 C84 44 90 48 90 56 L90 96 C90 104 84 108 76 108 L44 108 C36 108 30 104 30 96 Z"/>
    <path class="thin" d="M42 64 L78 64 L78 92 L42 92 Z"/>
    <path class="thin" d="M50 76 C56 70 64 82 70 76"/>
    <path class="thin" d="M76 26 C84 22 92 24 98 20 M76 30 C86 30 94 32 102 30"/>
    ${dot(104, 18, 1.2)}${dot(108, 28, 1.2)}`,

  sugar: () => `
    <path d="M44 70 C30 68 26 52 38 44 C36 30 54 22 62 30 C70 20 90 26 86 40 C98 44 96 64 82 66 C78 74 62 76 56 70 C52 74 46 74 44 70 Z"/>
    <path class="thin" d="M42 54 C50 47 58 56 66 48 C72 43 80 49 78 56"/>
    <path class="thin" d="M50 40 C56 36 62 40 66 36"/>
    <path d="M52 72 L60 112 L68 72"/>
    <path class="thin" d="M55 82 L65 80 M57 92 L63 91"/>
    <path d="M82 92 L98 88 L102 102 L86 106 Z"/>
    <path class="thin" d="M82 92 L86 86 L102 82 L98 88 M102 82 L106 96 L102 102"/>
    ${sparkle(28, 30, 1)}${dot(96, 74)}${dot(24, 58)}`,

  cherry: () => `
    <path d="M38 70 C24 70 20 92 32 100 C42 106 56 100 56 86 C56 74 48 68 38 70"/>
    <path d="M80 76 C68 76 64 96 74 104 C84 110 98 104 98 90 C98 80 90 74 80 76"/>
    <path d="M42 70 C48 50 60 36 74 24"/>
    <path d="M80 76 C78 56 76 40 74 24"/>
    <path class="thin" d="M74 24 C86 14 100 20 106 32 C92 36 80 34 74 24"/>
    <path class="thin" d="M30 82 C30 78 32 76 34 76"/>`,

  berry: () => `
    <path d="M60 108 C36 92 28 64 36 48 C46 38 74 38 84 48 C92 64 84 92 60 108 Z"/>
    <path d="M40 46 L46 34 L54 44 L60 30 L66 44 L74 34 L80 46"/>
    <path d="M60 30 L62 18"/>
    ${[[48, 58], [60, 56], [72, 58], [44, 72], [56, 70], [68, 70], [78, 72], [52, 84], [64, 84], [58, 96]].map(([x, y]) => `<path class="thin" d="M${x} ${y} l1.2 2.4"/>`).join("")}`,

  pear: () => `
    <path d="M60 22 C54 22 54 34 52 42 C46 56 32 66 32 84 C32 102 46 110 60 110 C74 110 88 102 88 84 C88 66 74 56 68 42 C66 34 66 22 60 22 Z"/>
    <path d="M60 22 C60 16 62 12 66 8"/>
    <path class="thin" d="M64 14 C72 6 84 8 88 14 C80 20 70 20 64 14"/>
    <path class="thin" d="M44 80 C42 90 46 98 52 100"/>`,

  apple: () => `
    <path d="M60 38 C48 28 26 32 26 58 C26 86 44 104 58 100 C60 99 62 99 64 100 C78 104 96 86 94 58 C94 32 72 28 60 38 Z"/>
    <path d="M60 38 C60 30 62 24 66 18"/>
    <path class="thin" d="M64 26 C72 16 86 18 90 24 C82 30 72 32 64 26"/>
    <path class="thin" d="M38 58 C36 68 38 78 44 84"/>`,

  coconut: () => `
    <path d="M14 58 A46 46 0 0 0 106 58"/>
    <path class="thin" d="M24 60 A36 36 0 0 0 96 60"/>
    <path d="M12 58 C30 52 44 62 60 56 C76 50 90 60 108 58"/>
    <path class="thin" d="M30 92 l4 -3 M44 100 l4 -2 M62 104 l4 -1 M80 98 l3 -3 M92 86 l3 -3"/>
    ${sparkle(92, 26, 1)}`,

  nut: () => `
    <path d="M40 30 C26 48 26 80 40 96 C54 80 54 48 40 30 Z"/>
    <path class="thin" d="M40 36 C36 54 36 76 40 90"/>
    <path d="M80 26 C64 40 62 76 76 96 C92 78 94 42 80 26 Z"/>
    <path class="thin" d="M79 32 C74 50 74 72 77 90"/>`,

  wood: () => `
    <path d="M32 50 L94 38"/>
    <path d="M36 82 L98 70"/>
    <ellipse cx="34" cy="66" rx="11" ry="16" transform="rotate(-10 34 66)"/>
    <path class="thin" d="M34 58 C40 60 40 72 34 74 C29 74 28 64 33 62 C36 62 37 68 34 69"/>
    <path d="M94 38 C102 44 104 62 98 70"/>
    <path class="thin" d="M52 58 L70 54 M58 72 L80 68"/>
    <path d="M72 41 C74 30 80 22 88 18"/>
    <path class="thin" d="M84 21 C90 12 102 12 106 18 C98 24 90 24 84 21"/>`,

  grass: () => `
    <path d="M48 112 C48 84 42 54 24 30"/>
    <path d="M58 112 C58 80 60 46 66 16"/>
    <path d="M68 112 C70 86 80 60 100 42"/>
    <path class="thin" d="M40 112 C38 94 32 80 20 70"/>
    <path class="thin" d="M76 112 C80 100 86 92 96 86"/>`,

  amber: () => `
    <path d="M60 14 C70 34 90 50 90 72 C90 92 76 106 60 106 C44 106 30 92 30 72 C30 50 50 34 60 14 Z"/>
    <path class="thin" d="M44 70 C44 58 50 50 56 44"/>
    <path class="thin" d="M30 72 L60 84 L90 72 M60 84 L60 106"/>
    ${sparkle(96, 26, 1.1)}`,

  musk: () => `
    <path d="M30 70 C18 70 18 52 32 52 C30 36 52 30 58 42 C64 26 90 30 88 48 C102 48 102 70 88 70 Z"/>
    <path class="thin" d="M30 86 C40 80 46 92 56 88 C66 84 70 94 80 90"/>
    <path class="thin" d="M44 100 C52 96 58 104 66 100"/>`,

  incense: () => `
    <path d="M26 110 L66 44"/>
    <path class="thin" d="M20 112 L40 112"/>
    ${dot(67, 42, 2.4)}
    <path class="thin" d="M70 38 C60 28 80 22 72 12 M76 40 C84 32 78 24 88 18 C94 14 92 8 98 6"/>`,

  spice: () => `
    ${around(8, "M60 60 C54 50 55 36 60 30 C65 36 66 50 60 60", 60, 60, 0)}
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => {
      const a = (i * 45 - 90) * Math.PI / 180;
      return dot(60 + Math.cos(a) * 18, 60 + Math.sin(a) * 18, 1.8);
    }).join("")}
    <circle class="thin" cx="60" cy="60" r="4"/>`,

  pepper: () => `
    <path d="M22 100 C44 86 60 64 74 36"/>
    <path class="thin" d="M50 78 C60 74 70 74 80 78 M64 56 C56 50 50 44 46 36"/>
    ${[[76, 32], [84, 38], [80, 24], [90, 30], [82, 80], [90, 74], [92, 84], [44, 32], [40, 40], [50, 28]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2"/>`).join("")}`,

  sea: () => `
    <path d="M8 44 C22 30 34 30 44 44 C54 58 66 58 76 44 C86 30 98 30 112 44"/>
    <path class="thin" d="M14 60 C26 50 34 52 42 60 C50 68 62 68 70 60"/>
    <path d="M60 108 L38 84 C38 68 82 68 82 84 Z"/>
    <path class="thin" d="M60 106 L46 76 M60 106 L56 72 M60 106 L66 72 M60 106 L75 76"/>`,

  leather: () => `
    <path d="M8 62 C40 52 80 52 112 62"/>
    <path d="M8 80 C40 70 80 70 112 80"/>
    <path class="dash" d="M10 67 C40 58 80 58 110 67 M10 75 C40 66 80 66 110 75"/>
    <path d="M46 50 L74 48 L76 80 L48 82 Z"/>
    <path class="thin" d="M50 66 L84 64"/>`,

  chocolate: () => `
    <path d="M28 22 L92 22 L92 74 C84 74 82 84 86 90 C78 92 74 98 76 104 L28 104 Z"/>
    <path class="thin" d="M28 49 L92 49 M28 76 L80 76 M60 22 L60 104"/>
    ${sparkle(102, 18, 1)}`,

  leaf: () => `
    <path d="M22 98 C20 52 56 22 102 18 C100 64 70 96 22 98 Z"/>
    <path class="thin" d="M22 98 C46 74 70 46 96 24"/>
    <path class="thin" d="M44 76 L40 56 M58 62 L56 42 M72 48 L72 32 M48 72 L66 74 M62 58 L80 60 M76 44 L90 46"/>`,

  passion: () => `
    <circle cx="58" cy="62" r="38"/>
    <circle class="thin" cx="58" cy="62" r="30"/>
    ${[[50, 50], [62, 46], [70, 56], [46, 64], [58, 62], [70, 70], [52, 76], [64, 80], [40, 54], [76, 62]].map(([x, y]) => dot(x, y, 2.2)).join("")}
    ${sparkle(100, 22, 1)}`,

  truffle: () => `
    <path d="M30 70 C24 56 32 40 44 38 C48 28 64 26 70 34 C80 30 94 38 92 52 C100 60 98 78 86 82 C84 94 66 98 58 90 C46 96 30 90 32 80 C26 78 26 72 30 70 Z"/>
    ${dot(48, 54)}${dot(62, 46)}${dot(74, 58)}${dot(56, 70)}${dot(70, 76)}${dot(44, 72)}${dot(82, 68)}`,

  fig: () => `
    <path d="M60 18 C56 30 34 46 30 72 C26 96 44 110 60 110 C76 110 94 96 90 72 C86 46 64 30 60 18 Z"/>
    <path d="M60 18 L60 10"/>
    <path class="thin" d="M62 14 C70 6 82 8 86 14 C78 20 68 20 62 14"/>
    <path class="thin" d="M60 56 C48 62 42 76 46 90 C52 100 68 100 74 90 C78 76 72 62 60 56 Z"/>
    ${dot(54, 74)}${dot(62, 70)}${dot(66, 82)}${dot(56, 86)}${dot(60, 78)}${dot(68, 74)}`,
  peach: () => `
    <path d="M60 34 C40 26 18 42 20 68 C22 94 42 108 60 108 C78 108 98 94 100 68 C102 42 80 26 60 34 Z"/>
    <path class="thin" d="M60 36 C52 54 52 86 60 106"/>
    <path d="M60 34 C60 26 62 20 66 16"/>
    <path class="thin" d="M66 18 C74 6 92 8 98 16 C88 26 74 26 66 18"/>
    <path class="thin" d="M70 16 L94 15"/>
    ${sparkle(26, 30, 0.9)}`,
  tea: () => `
    <path d="M22 56 L98 56 C98 80 82 98 60 98 C38 98 22 80 22 56 Z"/>
    <path d="M98 62 C112 62 112 82 94 82"/>
    <path d="M14 104 C30 110 90 110 106 104"/>
    <path class="thin" d="M44 46 C38 38 50 32 44 22 M60 46 C54 38 66 32 60 22 M76 46 C70 38 82 32 76 22"/>
    <path class="thin" d="M34 66 C38 78 46 86 54 89"/>`,
  honey: () => `
    <g transform="rotate(-30 60 60)">
      <path d="M60 11 L60 58"/>
      <circle cx="60" cy="8" r="3"/>
      <ellipse cx="60" cy="76" rx="15" ry="18"/>
      <path class="thin" d="M47 66 L73 66 M45 76 L75 76 M47 86 L73 86"/>
    </g>
    <path d="M77 92 C77 97 77 100 77 104 C73 108 73 114 77 114 C81 114 81 108 77 104"/>
    ${dot(90, 110)}${sparkle(28, 88, 0.9)}`,
  conifer: () => needles(),
  resin: () => `
    <path d="M46 26 C38 44 28 56 28 70 C28 84 38 92 46 92 C54 92 64 84 64 70 C64 56 54 44 46 26 Z"/>
    <path class="thin" d="M37 72 C37 80 41 84 46 85"/>
    <path d="M84 52 C79 63 74 70 74 78 C74 86 79 90 84 90 C89 90 94 86 94 78 C94 70 89 63 84 52 Z"/>
    <path d="M70 96 C67 102 64 106 64 110 C64 114 67 116 70 116 C73 116 76 114 76 110 C76 106 73 102 70 96 Z"/>
    ${sparkle(92, 26, 1)}`,
  grain: () => grains(),
  tropical: () => `
    <ellipse cx="60" cy="80" rx="24" ry="30"/>
    ${pineSkin()}
    <path d="M60 50 C58 34 60 22 60 8"/>
    <path d="M58 50 C50 38 40 32 28 30"/>
    <path d="M62 50 C70 38 80 32 92 30"/>
    <path class="thin" d="M59 50 C54 36 46 26 42 14 M61 50 C66 36 74 26 78 14"/>`,
  milk: () => `
    <path d="M36 30 L42 106 C42 110 78 110 78 106 L84 30"/>
    <ellipse cx="60" cy="30" rx="24" ry="5"/>
    <path class="thin" d="M38 50 C46 54 52 46 60 50 C68 54 74 46 82 50"/>
    <path class="thin" d="M45 66 L48 98"/>
    ${dot(96, 30)}${dot(101, 42, 2)}${sparkle(98, 14, 0.8)}`,
  sparkle: () => `
    <path d="M60 10 Q63 57 110 60 Q63 63 60 110 Q57 63 10 60 Q57 57 60 10"/>
    <path class="thin" d="M60 40 L60 80 M40 60 L80 60"/>`,

  /* ---------- QUIZ + PAGE ILLUSTRATIONS ---------- */
  record: () => `
    <circle cx="54" cy="64" r="44"/>
    <path class="thin" d="M24 64 A30 30 0 0 1 54 34 M84 64 A30 30 0 0 1 54 94 M32 52 A24 24 0 0 1 44 42"/>
    <circle cx="54" cy="64" r="11"/>
    ${dot(54, 64, 2)}
    <path d="M104 10 L104 28 L78 58"/>
    <path class="thin" d="M74 62 L82 54"/>
    <path class="thin" d="M100 86 L100 106 M100 86 L112 82 L112 100"/>
    <ellipse class="thin" cx="96" cy="107" rx="4" ry="3"/><ellipse class="thin" cx="108" cy="101" rx="4" ry="3"/>`,

  candle: () => `
    <path d="M34 52 L34 102 C34 108 86 108 86 102 L86 52"/>
    <path d="M34 52 C34 46 86 46 86 52 C86 58 34 58 34 52"/>
    <path d="M60 50 L60 42"/>
    <path d="M60 42 C52 34 57 22 60 12 C63 22 68 34 60 42"/>
    <path class="thin" d="M46 70 C54 66 66 66 74 70 M46 82 C54 78 66 78 74 82"/>
    ${sparkle(92, 24, 1)}${sparkle(26, 32, 0.7)}`,

  martini: () => `
    <path d="M20 30 L100 30 L60 70 Z"/>
    <path class="thin" d="M32 42 L88 42"/>
    <path d="M60 70 L60 104"/>
    <path d="M40 108 C46 102 74 102 80 108"/>
    <path class="thin" d="M44 18 L78 52"/>
    <circle cx="70" cy="44" r="6"/>
    ${dot(70, 44, 1.6)}`,

  dress: () => `
    <path d="M60 16 C60 10 68 9 68 14 C68 18 61 18 60 22"/>
    <path d="M60 22 L30 34 L90 34 Z"/>
    <path d="M48 34 L48 44 M72 34 L72 44"/>
    <path d="M46 44 C44 54 46 62 50 66 C38 84 28 100 22 114 L98 114 C92 100 82 84 70 66 C74 62 76 54 74 44 C66 48 54 48 46 44 Z"/>
    <path class="thin" d="M50 66 L70 66"/>
    <path class="thin" d="M60 66 C54 60 48 62 50 68 C52 72 58 70 60 66 C62 70 68 72 70 68 C72 62 66 60 60 66"/>
    <path class="thin" d="M34 98 C50 94 70 94 88 98 M42 86 L38 98 M60 80 L60 96 M78 86 L82 98"/>`,

  camera: () => `
    <path d="M14 42 L106 42 L106 98 L14 98 Z"/>
    <path d="M40 42 L46 30 L74 30 L80 42"/>
    <circle cx="60" cy="70" r="19"/>
    <circle class="thin" cx="60" cy="70" r="12"/>
    <path class="thin" d="M54 64 C56 61 60 60 63 61"/>
    <path class="thin" d="M86 52 L98 52 L98 58 L86 58 Z"/>
    <path class="thin" d="M20 36 L30 36"/>
    ${sparkle(100, 18, 1)}`,

  tote: () => `
    <path d="M28 54 L92 54 L100 114 L20 114 Z"/>
    <path d="M40 54 C40 34 54 34 54 54 M66 54 C66 34 80 34 80 54"/>
    <path d="M72 52 L94 16 C98 12 104 16 100 22 L82 54"/>
    <path class="thin" d="M86 26 L92 30 M82 34 L88 38 M78 42 L84 46"/>
    <path class="thin" d="M40 54 C40 44 36 36 32 28"/>
    <path d="M32 28 C26 24 26 14 30 10 L32 16 L36 10 C40 16 38 24 32 28"/>
    <path class="thin" d="M50 54 C50 46 52 40 56 34"/>
    ${littleFlower(57, 30, 6)}`,

  cake: () => `
    <path d="M16 62 L104 46 L104 92 L16 106 Z"/>
    <path class="thin" d="M16 84 L104 70"/>
    <path d="M16 62 C22 70 28 62 34 70 C40 62 46 66 50 60"/>
    <path class="thin" d="M104 46 C108 50 108 56 104 58"/>
    <path d="M68 40 C58 40 56 52 64 56 C70 58 78 54 76 46 C75 42 72 40 68 40"/>
    <path class="thin" d="M68 40 L66 32 M62 36 L68 40 L74 35"/>
    ${dot(64, 48, 1)}${dot(70, 50, 1)}`,

  suitcase: () => `
    <path d="M18 46 L102 46 L102 104 L18 104 Z"/>
    <path d="M46 46 L46 34 L74 34 L74 46"/>
    <path class="thin" d="M34 46 L34 104 M86 46 L86 104"/>
    <circle class="thin" cx="58" cy="70" r="10"/>
    <path class="thin" d="M56 84 L78 80 L76 94 L54 98 Z"/>
    ${sparkle(58, 70, 0.6)}
    <path class="thin" d="M24 112 L24 106 M96 112 L96 106"/>`,

  bouquet: () => `
    <g transform="translate(14 4) scale(.46)">${"" /* rose */}<path d="M60 46 c6 -4 12 2 8 8 c-5 7 -16 3 -16 -6 c0 -11 15 -16 24 -8 c10 9 4 26 -10 28 c-16 2 -26 -12 -22 -26"/><path d="M36 44 C30 66 44 82 60 82 C78 82 90 66 84 44"/></g>
    <g transform="translate(52 0) scale(.46)">${around(6, "M60 60 C53 47 52 32 60 14 C68 32 67 47 60 60", 60, 60, 10)}</g>
    <g transform="translate(36 22) scale(.4)">${around(5, "M60 58 C50 46 49 28 60 18 C71 28 70 46 60 58", 60, 58, 6)}</g>
    <path d="M42 42 L56 86 M80 28 L64 86 M60 46 L60 86"/>
    <path d="M50 84 L70 84 L66 114 L54 114 Z"/>
    <path class="thin" d="M60 88 C50 80 42 84 46 90 C50 94 58 90 60 88 C62 90 70 94 74 90 C78 84 70 80 60 88"/>
    <path class="thin" d="M58 90 L50 104 M62 90 L70 104"/>`,

  letter: () => `
    <path d="M16 40 L104 40 L104 98 L16 98 Z"/>
    <path d="M16 40 L60 74 L104 40"/>
    <path class="thin" d="M16 98 L48 66 M104 98 L72 66"/>
    <path d="M60 92 C42 80 46 66 55 69 C58 70 60 73 60 75 C60 73 62 70 65 69 C74 66 78 80 60 92 Z"/>
    <path class="thin" d="M84 24 C80 18 74 22 78 26 L84 32 L90 26 C94 22 88 18 84 24"/>
    <path class="thin" d="M28 26 C26 22 22 24 24 27 L28 30 L32 27 C34 24 30 22 28 26"/>`,

  heel: () => `
    <path d="M12 92 C28 92 42 82 54 66 C60 58 68 54 76 58 C84 62 94 72 104 76 L106 86 C94 86 86 90 82 96 L16 96 C10 96 8 92 12 92"/>
    <path d="M96 86 L98 112 L104 112 L104 84"/>
    <path class="thin" d="M24 90 C40 88 52 80 62 68"/>
    <path class="thin" d="M70 62 C66 54 60 52 56 56 C54 60 60 64 66 63"/>
    ${sparkle(36, 34, 1.2)}${sparkle(86, 30, 0.8)}`,

  leaves: () => `
    <path d="M30 30 C20 44 28 62 40 64 C50 52 44 36 30 30 Z"/>
    <path class="thin" d="M30 30 C34 42 38 54 40 64 M40 64 L44 72"/>
    <path d="M74 50 C88 52 98 66 92 78 C78 80 70 66 74 50 Z"/>
    <path class="thin" d="M74 50 C80 60 86 70 92 78 M92 78 L98 84"/>
    <path d="M38 86 C48 80 64 84 66 96 C56 104 40 98 38 86 Z"/>
    <path class="thin" d="M38 86 C46 90 56 92 66 96"/>
    <path class="thin" d="M56 26 C62 30 62 36 58 40 M96 28 C100 34 98 40 94 42 M20 80 C16 86 18 92 22 94"/>`,

  sweater: () => `
    <path d="M42 22 L28 28 L10 62 L22 68 L32 50 L32 106 L88 106 L88 50 L98 68 L110 62 L92 28 L78 22 C74 32 46 32 42 22 Z"/>
    <path class="thin" d="M32 98 L88 98 M12 58 L24 64 M108 58 L96 64"/>
    <path class="thin" d="M60 76 C50 68 52 60 57 61 C59 62 60 64 60 65 C60 64 61 62 63 61 C68 60 70 68 60 76 Z"/>`,

  bottle: () => `
    <path d="M32 54 C32 48 88 48 88 54 L92 98 C92 108 28 108 28 98 Z"/>
    <path d="M50 48 L50 38 L70 38 L70 48"/>
    <path d="M46 38 L46 22 L74 22 L74 38"/>
    <path class="thin" d="M60 42 C48 32 40 42 48 46 C54 48 58 44 60 42 C62 44 66 48 72 46 C80 42 72 32 60 42"/>
    <path class="thin" d="M58 44 L50 60 M62 44 L70 60"/>
    <path class="thin" d="M40 66 C38 76 38 86 40 94"/>
    ${sparkle(102, 30, 1.1)}`,

  wilted: () => `
    <path d="M40 112 L36 84 L64 84 L60 112 Z"/>
    <path d="M50 84 C50 58 58 36 76 32 C88 30 94 40 90 50"/>
    <path d="M90 50 C80 50 76 60 80 68 C84 74 94 74 98 68 C102 60 98 52 90 50"/>
    <path class="thin" d="M84 58 C82 62 84 66 86 68 M94 58 C96 62 95 66 93 68"/>
    <path class="thin" d="M52 70 C60 62 70 62 74 66 C68 72 58 74 52 70"/>
    <path class="thin" d="M92 92 C88 88 89 84 94 82 C97 86 96 90 92 92"/>
    <path class="thin" d="M100 104 C96 102 96 98 100 96 C103 99 103 102 100 104"/>
    <path class="thin" d="M74 108 L100 108"/>`,

  book: () => `
    <path d="M60 36 C46 28 28 28 12 34 L12 98 C28 92 46 92 60 100 C74 92 92 92 108 98 L108 34 C92 28 74 28 60 36 Z"/>
    <path class="thin" d="M60 36 L60 100"/>
    <path class="thin" d="M22 50 C32 46 42 46 50 50 M22 62 C32 58 42 58 50 62 M22 74 C32 70 42 70 50 74"/>
    <path class="thin" d="M72 88 C76 72 82 60 92 50"/>
    ${littleFlower(92, 50, 8)}`,

  headphones: () => `
    <path d="M22 74 C22 36 98 36 98 74"/>
    <path d="M16 72 L30 72 L30 102 L16 102 Z"/>
    <path d="M90 72 L104 72 L104 102 L90 102 Z"/>
    <path class="thin" d="M50 66 L50 84 M50 66 L64 62 L64 80"/>
    <ellipse class="thin" cx="46" cy="85" rx="4" ry="3"/><ellipse class="thin" cx="60" cy="81" rx="4" ry="3"/>
    ${sparkle(60, 22, 0.9)}`,

  swan: () => `
    <path d="M44 84 C36 72 44 60 49 50 C54 39 52 27 42 25 C35 24 31 29 32 34 L22 40 L34 38 C38 34 43 37 42 44 C41 54 31 64 34 80"/>
    <path d="M34 80 C34 96 76 100 98 88 C106 84 110 74 110 62 C102 70 92 72 84 66 C76 74 62 78 50 78"/>
    <path class="thin" d="M58 84 C70 80 82 80 92 76"/>
    ${dot(40, 31, 1.3)}
    <path class="thin" d="M14 102 C26 98 38 106 50 102 C62 98 74 106 86 102"/>
    <path class="thin" d="M98 98 C106 98 110 102 118 100 M90 108 C100 110 108 114 118 112 M60 112 C70 110 80 114 90 112"/>`,

  trail: () => `
    <path d="M12 70 C12 62 54 62 54 70 L56 108 C56 116 10 116 10 108 Z"/>
    <path d="M25 62 L25 54 L41 54 L41 62"/>
    <path d="M22 54 L22 42 L44 42 L44 54"/>
    <path class="thin" d="M44 47 L52 47"/>
    <path class="thin" d="M20 78 C18 88 18 98 20 104"/>
    <path d="M56 44 C68 32 78 50 92 38 C102 30 108 26 118 28"/>
    <path class="thin" d="M56 50 C70 44 82 60 96 50 C104 44 110 44 118 46"/>
    <path class="thin" d="M58 38 C66 26 76 34 86 22"/>
    <g transform="translate(78 54) scale(.26)">${S.citrus()}</g>
    <g transform="translate(96 4) scale(.22)">${S.jasmine()}</g>
    <g transform="translate(64 70) scale(.2)">${S.cherry()}</g>`,
};

// Which drawing to use for each note in perfumes.json
const NOTE_MAP = {
  "bergamot": "citrus", "grapefruit": "citrus", "orange": "citrus", "mandarin": "citrus",
  "lemon": "citrus", "sicilian lemon": "citrus",
  "jasmine": "jasmine", "orange blossom": "jasmine", "neroli": "jasmine", "white flowers": "jasmine",
  "ylang-ylang": "lily", "tuberose": "lily", "magnolia": "lily",
  "rose": "rose", "peony": "rose", "sugared petals": "rose",
  "lily of the valley": "bells",
  "orchid": "orchid", "vanilla orchid": "orchid",
  "iris": "iris", "violet": "sprig", "freesia": "sprig", "floral notes": "sprig", "rangoon creeper": "sprig",
  "lavender": "lavender",
  "sage": "herb", "rosemary": "herb", "mint": "herb",
  "vanilla": "vanilla", "bourbon vanilla": "vanilla",
  "tonka bean": "bean", "coffee": "bean", "cocoa": "bean",
  "praline": "dessert", "caramel": "caramel", "salted caramel": "caramel", "toffee": "caramel", "brown sugar": "sugar", "black sugar": "sugar", "demerara sugar": "sugar", "cotton candy": "sugar", "whipped cream": "dessert", "marshmallow": "dessert",
  "black cherry": "cherry", "cherry liqueur": "cherry",
  "strawberry": "berry", "raspberry": "berry", "blackberry": "berry",
  "pear": "pear", "quince": "pear", "green apple": "apple",
  "coconut": "coconut", "coconut milk": "coconut",
  "pistachio": "nut", "bitter almond": "nut", "chestnut": "nut",
  "sandalwood": "wood", "cedar": "wood", "oud": "wood", "smoky woods": "wood", "cashmeran": "wood",
  "vetiver": "grass", "bamboo": "grass",
  "amber": "amber", "ambrox": "amber", "ambroxan": "amber", "ambergris": "amber",
  "musk": "musk", "white musk": "musk", "ambrette": "musk",
  "incense": "incense",
  "cardamom": "spice", "clove": "spice", "cinnamon": "spice", "saffron": "spice", "ginger": "spice",
  "pink pepper": "pepper", "pepper": "pepper",
  "sea salt": "sea", "sea notes": "sea",
  "leather": "leather",
  "dark chocolate": "chocolate",
  "patchouli": "leaf",
  "passionfruit": "passion",
  "black truffle": "truffle",
  // Added for the niche perfumes. Very specific notes share a general drawing.
  "cedarwood": "wood", "guaiac wood": "wood", "cashmere wood": "wood", "blonde woods": "wood",
  "oak": "wood", "fig": "fig", "green fig": "fig", "fig leaf": "fig", "fig milk": "fig",
  "peach": "peach", "white peach": "peach", "plum": "peach", "black plum": "peach",
  "mirabelle plum": "peach", "lychee": "peach", "iso e super": "musk", "milky skin": "milk",
  "moss": "leaf", "oakmoss": "leaf", "galbanum": "leaf", "tobacco": "leaf", "tobacco leaf": "leaf",
  "honey": "honey", "orris": "iris", "almond": "nut", "marzipan": "nut", "hazelnut leaf": "nut",
  "black pepper": "pepper", "timut pepper": "pepper", "benzoin": "resin", "myrrh": "resin",
  "labdanum": "resin", "frankincense": "resin", "pine resin": "resin", "palo santo": "incense",
  "bitter orange": "citrus", "yuzu": "citrus", "chamomile": "sprig", "lilac": "sprig",
  "dandelion": "sprig", "pollen": "sprig", "mimosa": "sprig", "marigold": "sprig",
  "rum": "martini", "cognac": "martini", "white amber": "amber", "milk": "milk",
  "rice milk": "milk", "salted butter": "milk", "papaya": "tropical", "pineapple": "tropical",
  "honeydew melon": "tropical", "black tea": "tea", "green tea": "tea", "earl grey tea": "tea",
  "maté": "tea", "matcha": "tea", "juniper": "conifer", "douglas fir": "conifer", "fir": "conifer",
  "cypress": "conifer", "bay leaf": "herb", "basil": "herb", "thai basil": "herb",
  "clary sage": "herb", "raspberry blossom": "berry", "blackcurrant": "berry",
  "black currant": "berry", "wild strawberry": "berry", "nutmeg": "spice", "cumin": "spice",
  "coriander": "spice", "candied ginger": "spice", "papyrus": "grass", "pandan": "grass",
  "green stem": "grass", "rhubarb": "grass", "vanilla leaf": "vanilla", "vanilla bean": "vanilla",
  "chantilly cream": "dessert", "toasted marshmallow": "dessert", "baked meringue": "dessert",
  "meringue": "dessert", "waffle cone": "dessert", "pastry crust": "cake",
  "graham cracker": "cake", "cherry": "cherry", "rice": "grain", "rice steam": "grain",
  "sesame": "grain", "bubblegum": "sugar", "sugar": "sugar", "espresso": "bean", "mocha": "bean",
  "ylang ylang": "lily", "lily": "lily", "waterlily": "lily", "sea air": "sea", "apple": "apple",
  "red apple": "apple", "apple blossom": "jasmine", "white chocolate": "chocolate",
  "chocolate marshmallow": "chocolate", "gardenia": "jasmine", "orange flower": "jasmine",
  "tiare": "jasmine", "geranium": "rose", "coconut cream": "coconut",
};

// Returns a complete <svg> string. label becomes the accessible name.
function sketch(name, label, cls = "") {
  const draw = S[name] || S.sparkle;
  const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
  return `<svg class="sketch ${cls}" viewBox="0 0 120 120" ${a11y} focusable="false"><g filter="url(#ink)">${draw()}</g></svg>`;
}

function noteSketch(note, cls = "") {
  const key = NOTE_MAP[note.toLowerCase()] || "sparkle";
  return sketch(key, `${note} sketch`, cls);
}

export { sketch, noteSketch, NOTE_MAP };
