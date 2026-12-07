// Isotipo oficial de neo: dos semicírculos desplazados (#2B3BFF + #FF6A3D) + wordmark "neo".
const LEFT_SEMICIRCLE = "M46 1A42 42 0 0 0 46 85Z";
const RIGHT_SEMICIRCLE = "M54 15A42 42 0 0 1 54 99Z";

export function Isotype({
  size = 28,
  color,
  title,
}: {
  size?: number;
  /** Si se omite, renderiza el bicolor oficial (#2B3BFF + #FF6A3D). Si se pasa un color, renderiza monocromático. */
  color?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path fill={color ?? "#2B3BFF"} d={LEFT_SEMICIRCLE} />
      <path fill={color ?? "#FF6A3D"} d={RIGHT_SEMICIRCLE} />
    </svg>
  );
}

export function Logo({
  size = 28,
  color = "currentColor",
  monochrome = false,
}: {
  size?: number;
  color?: string;
  monochrome?: boolean;
}) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: Math.round(size * 0.34) }}>
      <Isotype size={size} color={monochrome ? color : undefined} />
      <span
        style={{
          fontFamily: "var(--font-sans)",
          fontWeight: 800,
          fontSize: Math.round(size * 0.88),
          letterSpacing: "-0.04em",
          color,
          lineHeight: 1,
        }}
      >
        neo
      </span>
    </span>
  );
}
