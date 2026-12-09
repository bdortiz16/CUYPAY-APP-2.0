export function BreBLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center" }} aria-label="Bre-B Colombia">
      <svg width="88" height="26" viewBox="0 0 436 130" fill="none" aria-hidden>
        <defs>
          <linearGradient id="brebGrad" x1="0" y1="65" x2="436" y2="65" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00C9F3" />
            <stop offset="48%" stopColor="#00DCC5" />
            <stop offset="100%" stopColor="#00FB77" />
          </linearGradient>
        </defs>
        {/* B inicial con muesca angular izquierda */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M5 4H74C93 4 105 15 105 33C105 47 97 57 84 61C99 66 108 77 108 93C108 115 92 126 68 126H5L22 63L5 4ZM35 23L42 52H68C77 52 82 47 82 37C82 28 77 23 68 23H35ZM42 73L35 107H69C80 107 85 101 85 90C85 79 79 73 68 73H42Z"
          fill="url(#brebGrad)"
        />
        {/* r con hombro curvo tipo hoja */}
        <path
          d="M123 26H147V42C155 29 169 24 185 24H197C186 43 173 53 153 55H147V126H123V26Z"
          fill="url(#brebGrad)"
        />
        {/* e */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M239 24C270 24 289 45 289 75V83H213C216 98 226 106 242 106C254 106 263 102 271 95L285 111C274 122 259 128 240 128C207 128 187 107 187 76C187 45 208 24 239 24ZM213 65H264C263 51 253 43 239 43C225 43 216 51 213 65Z"
          fill="url(#brebGrad)"
        />
        {/* guion con punta angular */}
        <path d="M296 55H328L334 65L328 75H296V55Z" fill="url(#brebGrad)" />
        {/* B final con muesca angular izquierda */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M335 4H402C421 4 433 15 433 33C433 47 425 57 412 61C427 66 436 77 436 93C436 115 420 126 396 126H335L352 63L335 4ZM365 23L372 52H396C405 52 410 47 410 37C410 28 405 23 396 23H365ZM372 73L365 107H397C408 107 413 101 413 90C413 79 407 73 396 73H372Z"
          fill="url(#brebGrad)"
        />
      </svg>
    </span>
  );
}

export function PixLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }} aria-label="Pix Brasil">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M15.88 15.42L12.78 12.32C12.35 11.89 11.65 11.89 11.22 12.32L8.12 15.42C7.53 16.01 6.73 16.34 5.9 16.34H5.26L9.16 20.24C10.73 21.81 13.27 21.81 14.84 20.24L18.74 16.34H18.1C17.27 16.34 16.47 16.01 15.88 15.42Z"
          fill="#32BCAD"
        />
        <path
          d="M8.12 8.58L11.22 11.68C11.65 12.11 12.35 12.11 12.78 11.68L15.88 8.58C16.47 7.99 17.27 7.66 18.1 7.66H18.74L14.84 3.76C13.27 2.19 10.73 2.19 9.16 3.76L5.26 7.66H5.9C6.73 7.66 7.53 7.99 8.12 8.58Z"
          fill="#32BCAD"
        />
        <path
          d="M20.24 9.16L19.44 8.36C19.34 8.42 19.22 8.45 19.1 8.45H18.1C17.48 8.45 16.89 8.7 16.45 9.14L13.35 12.24C12.97 12.62 12.48 12.82 12 12.82C11.52 12.82 11.03 12.62 10.65 12.24L7.55 9.14C7.11 8.7 6.52 8.45 5.9 8.45H4.9C4.78 8.45 4.66 8.42 4.56 8.36L3.76 9.16C2.19 10.73 2.19 13.27 3.76 14.84L4.56 15.64C4.66 15.58 4.78 15.55 4.9 15.55H5.9C6.52 15.55 7.11 15.3 7.55 14.86L10.65 11.76C11.39 11.02 12.61 11.02 13.35 11.76L16.45 14.86C16.89 15.3 17.48 15.55 18.1 15.55H19.1C19.22 15.55 19.34 15.58 19.44 15.64L20.24 14.84C21.81 13.27 21.81 10.73 20.24 9.16Z"
          fill="#32BCAD"
        />
      </svg>
      <span
        style={{
          fontFamily: "var(--font-sans)",
          fontWeight: 700,
          fontSize: 18,
          letterSpacing: "-0.03em",
          color: "#0B1238",
        }}
      >
        pix
      </span>
    </span>
  );
}

export function ApplePayLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }} aria-label="Apple Pay">
      <svg width="18" height="22" viewBox="0 0 18 22" fill="none" aria-hidden>
        <path
          d="M14.78 11.67C14.76 9.21 16.79 8.01 16.88 7.95C15.73 6.27 13.95 6.04 13.32 5.96C11.82 5.8 10.36 6.86 9.6 6.86C8.83 6.86 7.66 5.98 6.4 6.01C4.78 6.04 3.27 6.97 2.44 8.41C0.72 11.39 2.01 15.79 3.66 18.19C4.48 19.37 5.44 20.69 6.7 20.64C7.93 20.59 8.4 19.85 9.88 19.85C11.35 19.85 11.79 20.64 13.07 20.61C14.39 20.59 15.22 19.42 16.01 18.23C16.96 16.86 17.34 15.51 17.36 15.44C17.33 15.42 14.81 14.46 14.78 11.67ZM12.35 4.39C13.02 3.57 13.48 2.45 13.35 1.31C12.38 1.35 11.18 1.97 10.48 2.78C9.87 3.49 9.32 4.64 9.47 5.74C10.56 5.82 11.67 5.2 12.35 4.39Z"
          fill="#0B1238"
        />
      </svg>
      <span
        style={{
          fontFamily: "var(--font-sans)",
          fontWeight: 600,
          fontSize: 18,
          letterSpacing: "-0.03em",
          color: "#0B1238",
          marginTop: 2,
        }}
      >
        Pay
      </span>
    </span>
  );
}

export function SumsubLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }} aria-label="Sumsub KYC">
      <svg width="28" height="21" viewBox="0 0 15 11" fill="none" shapeRendering="crispEdges" aria-hidden>
        {/* Corona menta oficial de Sumsub */}
        <rect x="6" y="0" width="3" height="1" fill="#19EEBA" />
        <rect x="5" y="1" width="5" height="1" fill="#19EEBA" />
        <rect x="4" y="2" width="7" height="1" fill="#19EEBA" />
        {/* Silueta pixel-art del bulldog Sumsub */}
        <path
          d="M0 3H2V4H1V5H0V3ZM13 3H15V5H14V4H13V3ZM2 5H5V6H4V7H2V5ZM6 5H9V7H6V5ZM10 5H13V7H11V6H10V5ZM5 7H10V8H9V9H11V10H12V9H13V10H12V11H10V10H9V8H6V10H5V11H3V10H2V9H3V10H4V9H6V8H5V7Z"
          fill="#0B1238"
        />
      </svg>
      <span
        style={{
          fontFamily: "var(--font-sans)",
          fontWeight: 700,
          fontSize: 17,
          letterSpacing: "-0.025em",
          color: "#0B1238",
        }}
      >
        sumsub
      </span>
      <span
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: "0.06em",
          color: "var(--blue)",
          background: "rgba(43, 59, 255, 0.08)",
          padding: "2px 6px",
          borderRadius: 6,
        }}
      >
        KYC
      </span>
    </span>
  );
}

export function MonoLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }} aria-label="Mono">
      <svg width="26" height="24" viewBox="0 0 28 26" fill="none" aria-hidden>
        <defs>
          <linearGradient id="monoGrad" x1="2" y1="3" x2="26" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6535C9" />
            <stop offset="55%" stopColor="#7A30B5" />
            <stop offset="100%" stopColor="#942BA8" />
          </linearGradient>
        </defs>
        {/* Trazo curvo izquierdo oficial de Mono */}
        <path
          d="M1.6 3.1H6.6C6.9 7.8 8.3 12.1 10.2 15.2L9.3 22.8L3.4 24.3L3.2 17.5C2.1 13.1 1.6 8.3 1.6 3.1Z"
          fill="url(#monoGrad)"
        />
        {/* Bucle derecho característico de Mono */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M9.1 5.1C11.4 2.7 14.7 1.4 18.2 1.8C23.4 2.4 26.8 6.8 26.4 12.2C26.0 17.7 21.7 21.8 16.0 21.8C13.6 21.8 11.4 21.0 9.7 19.6L11.2 14.3C12.3 15.6 14.0 16.5 16.0 16.5C19.0 16.5 21.2 14.5 21.4 11.7C21.6 8.8 19.6 6.8 16.7 6.8C14.7 6.8 13.0 7.7 11.9 9.2L9.1 5.1Z"
          fill="url(#monoGrad)"
        />
      </svg>
      <span
        style={{
          fontSize: 17.5,
          fontWeight: 700,
          letterSpacing: "-0.04em",
          color: "#0B1238",
          lineHeight: 1,
        }}
      >
        mono
      </span>
    </span>
  );
}
