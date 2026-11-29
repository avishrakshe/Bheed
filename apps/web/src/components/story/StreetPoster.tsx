/**
 * Flat illustrated frame of the street, shown before the 3D scene loads, when WebGL is
 * unavailable, and as the still for reduced motion. Same palette as the diorama.
 */
export function StreetPoster() {
  return (
    <svg
      viewBox="0 0 1200 800"
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <rect width="1200" height="800" fill="#f3ebdd" />
      <g transform="translate(600 470) skewY(-12)">
        {/* buildings */}
        {[
          [-560, 160, '#e9ddc8'],
          [-470, 230, '#dda98f'],
          [-380, 190, '#cdb68d'],
          [-290, 260, '#e8c7a4'],
          [-200, 170, '#bfc7b2'],
          [-110, 240, '#d9b7a6'],
          [-20, 200, '#e9ddc8'],
          [70, 280, '#dda98f'],
          [160, 210, '#cdb68d'],
          [250, 250, '#e8c7a4'],
          [340, 180, '#bfc7b2'],
          [430, 230, '#d9b7a6'],
        ].map(([x, h, fill]) => (
          <g key={String(x)}>
            <rect
              x={Number(x)}
              y={-120 - Number(h)}
              width="80"
              height={Number(h)}
              rx="6"
              fill={String(fill)}
            />
            <rect
              x={Number(x) + 46}
              y={-138 - Number(h)}
              width="22"
              height="20"
              rx="4"
              fill="#3b4a6b"
            />
          </g>
        ))}
        {/* bridge and train */}
        <rect x="-620" y="-112" width="1240" height="14" fill="#cbbd9f" />
        {[-520, -320, -120, 80, 280, 480].map((x) => (
          <rect key={x} x={x} y="-98" width="18" height="90" fill="#cbbd9f" />
        ))}
        {[-260, -150, -40, 70].map((x) => (
          <g key={x}>
            <rect x={x} y="-150" width="104" height="38" rx="8" fill="#efe6d2" />
            <rect x={x + 6} y="-144" width="92" height="12" rx="3" fill="#2f3a40" opacity="0.7" />
            <rect x={x} y="-124" width="104" height="5" fill="#8a2c3b" />
          </g>
        ))}
        {/* road */}
        <rect x="-620" y="-8" width="1240" height="96" fill="#5a544b" />
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={-600 + i * 80} y="38" width="40" height="4" fill="#f3ebdd" />
        ))}
        <rect x="-620" y="-8" width="1240" height="6" fill="#3e7b5a" />
        {/* bus and taxis */}
        <rect x="-180" y="40" width="150" height="52" rx="12" fill="#c8281e" />
        <rect x="-172" y="48" width="134" height="16" rx="4" fill="#2f3a40" opacity="0.75" />
        <rect x="120" y="6" width="62" height="18" rx="6" fill="#f2b705" />
        <rect x="112" y="20" width="78" height="18" rx="6" fill="#26241f" />
        {/* beach and sea */}
        <rect x="-620" y="88" width="1240" height="120" fill="#e9cf9b" />
        <rect x="-620" y="208" width="1240" height="160" fill="#2c5f7c" />
        {Array.from({ length: 40 }, (_, i) => (
          <circle
            key={i}
            cx={-580 + ((i * 97) % 1160)}
            cy={110 + ((i * 53) % 86)}
            r="6"
            fill={['#c8281e', '#f2b705', '#2c5f7c', '#3e7b5a', '#e9835b'][i % 5]}
          />
        ))}
      </g>
      <circle cx="1020" cy="160" r="54" fill="#e9835b" opacity="0.9" />
    </svg>
  );
}
