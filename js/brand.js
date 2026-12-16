// Sillage brand marks: the pink lily logo and the perfume bottle loader.
(function () {
  // One lily petal pointing straight up from the center (60, 60)
  const PETAL_LONG = "M60 62 C47 50 45 30 52 14 C55 8 58 5 60 3 C62 5 65 8 68 14 C75 30 73 50 60 62 Z";
  const PETAL_SHORT = "M60 62 C49 52 48 36 54 22 C56 17 58 14 60 12 C62 14 64 17 66 22 C72 36 71 52 60 62 Z";

  function petals(path, angles, cls) {
    return angles.map(a => `<path class="${cls}" d="${path}" transform="rotate(${a} 60 60)"/>`).join("");
  }

  function speckles(angles) {
    return angles.map(a => `<g transform="rotate(${a} 60 60)">
      <ellipse class="lily-dot" cx="57" cy="40" rx="1.1" ry="2"/>
      <ellipse class="lily-dot" cx="63" cy="34" rx="1" ry="1.8"/>
      <ellipse class="lily-dot" cx="58.5" cy="29" rx=".9" ry="1.6"/>
    </g>`).join("");
  }

  function stamens() {
    return [20, 75, 140, 200, 255, 320].map(a => `<g transform="rotate(${a} 60 60)">
      <path class="lily-filament" d="M60 60 C61 50 59 42 61 33"/>
      <ellipse class="lily-anther" cx="61" cy="31" rx="2.2" ry="3.6" transform="rotate(12 61 31)"/>
    </g>`).join("");
  }

  const outer = [-6, 114, 234];
  const inner = [54, 174, 294];

  const lilyInner = `
    ${petals(PETAL_SHORT, inner, "lily-petal back")}
    ${petals(PETAL_LONG, outer, "lily-petal")}
    ${[...outer, ...inner].map(a => `<path class="lily-rib" d="M60 58 C60 44 60 30 60 16" transform="rotate(${a} 60 60)"/>`).join("")}
    ${speckles([...outer, ...inner])}
    <circle class="lily-throat" cx="60" cy="60" r="7"/>
    ${stamens()}`;

  function lily(cls = "", label = "") {
    const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
    return `<svg class="lily ${cls}" viewBox="0 0 120 120" ${a11y} focusable="false">${lilyInner}</svg>`;
  }

  // Perfume bottle that fills up while things load
  function bottle(cls = "") {
    return `<svg class="bottle ${cls}" viewBox="0 0 120 160" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="bottle-glass"><path d="M22 66 C22 56 30 52 40 52 L80 52 C90 52 98 56 98 66 L98 136 C98 146 90 150 80 150 L40 150 C30 150 22 146 22 136 Z"/></clipPath>
      </defs>
      <rect class="bottle-cap" x="44" y="10" width="32" height="26"/>
      <rect class="bottle-neck" x="50" y="36" width="20" height="16"/>
      <path class="bottle-glass" d="M22 66 C22 56 30 52 40 52 L80 52 C90 52 98 56 98 66 L98 136 C98 146 90 150 80 150 L40 150 C30 150 22 146 22 136 Z"/>
      <g clip-path="url(#bottle-glass)"><rect class="bottle-liquid" x="0" y="52" width="120" height="100"/></g>
      <g transform="translate(36 76) scale(.4)">${lilyInner}</g>
    </svg>`;
  }

  window.BRAND = { lily, bottle };
})();
