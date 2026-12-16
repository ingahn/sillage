// Sillage brand marks: Nadia's pink lily and the vintage perfume bottle loader.
(function () {
  const LILY = "assets/logos/lily-192.png";

  // The lily logo, as an image (decorative: the link around it carries the name)
  function lily(cls = "") {
    return `<img class="lily ${cls}" src="${LILY}" alt="" width="96" height="96">`;
  }

  // A vintage bottle with a shell stopper, a ribbon and a framed label.
  // Everything is drawn in one color (currentColor) so the loader can change color.
  let uid = 0;
  function bottle(cls = "") {
    const id = `b${++uid}`;
    const body = "M34 74 L46 62 L94 62 L106 74 L106 166 L94 178 L46 178 L34 166 Z";
    return `<svg class="bottle ${cls}" viewBox="0 0 140 190" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="${id}-glass"><path d="${body}"/></clipPath>
        <filter id="${id}-mono" color-interpolation-filters="sRGB">
          <feFlood class="mono-flood" result="ink"/>
          <feComposite in="ink" in2="SourceAlpha" operator="in"/>
        </filter>
      </defs>
      <path class="b-solid" d="M52 44 C45 31 51 17 63 12 C67 8 73 8 77 12 C89 17 95 31 88 44 Z"/>
      <path class="b-rib" d="M70 44 L57 21 M70 44 L63 14 M70 44 L70 11 M70 44 L77 14 M70 44 L83 21"/>
      <rect class="b-solid" x="59" y="43" width="22" height="7" rx="2"/>
      <rect class="b-glass" x="62" y="50" width="16" height="12"/>
      <path class="b-line" d="M62 55 C54 50 48 54 52 59 C55 62 60 58 62 56 M78 55 C86 50 92 54 88 59 C85 62 80 58 78 56 M64 57 L57 70 M76 57 L83 70"/>
      <path class="b-glass" d="${body}"/>
      <g clip-path="url(#${id}-glass)"><rect class="bottle-liquid" x="30" y="60" width="80" height="122"/></g>
      <path class="b-outline" d="${body}"/>
      <path class="b-line" d="M40 78 L40 162 M100 78 L100 162"/>
      <rect class="b-label" x="47" y="88" width="46" height="66" rx="5"/>
      <rect class="b-line thin" x="51" y="92" width="38" height="58" rx="3"/>
      <circle class="b-solid" cx="70" cy="88" r="3"/><circle class="b-solid" cx="70" cy="154" r="3"/>
      <image href="${LILY}" x="54" y="95" width="32" height="32" filter="url(#${id}-mono)"/>
      <text class="b-word" x="70" y="141" text-anchor="middle">sillage</text>
    </svg>`;
  }

  window.BRAND = { lily, bottle };
})();
