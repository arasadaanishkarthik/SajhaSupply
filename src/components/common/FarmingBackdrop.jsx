const baseUrl = import.meta.env.BASE_URL;

/**
 * Vivid, serene farming landscape backdrop with smooth GPU-composited animations:
 * - Lush terraced green paddy & golden wheat sunrise vista
 * - Gentle breathing morning sunbeams and drifting valley mist
 * - Swaying foreground crop stalks and floating golden pollen/leaf motes
 */
export default function FarmingBackdrop({ variant = 'farm' }) {
  const imageSrc =
    variant === 'grains'
      ? `${baseUrl}images/farming-meadow-bg.jpg`
      : `${baseUrl}images/farming-meadow-bg.jpg`;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Lush farming landscape photograph with gentle breeze breathing motion */}
      <img
        src={imageSrc}
        alt=""
        className="animate-meadow-breathe absolute inset-0 w-full h-full object-cover"
      />

      {/* Light, non-washing atmospheric tint so crops & fields remain clearly visible */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(244,250,244,0.12) 48%, rgba(13,46,34,0.22) 100%)',
        }}
      />

      {/* Warm breathing morning sunrise halo aligned with the horizon sun */}
      <div
        className="animate-sun-pulse absolute top-[8%] right-[16%] w-[360px] h-[360px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 224, 145, 0.45) 0%, rgba(244, 184, 96, 0.16) 45%, transparent 72%)',
        }}
      />

      {/* Soft drifting morning mist across the valley */}
      <div
        className="animate-mist-drift absolute top-[42%] -left-[10%] w-[120%] h-28"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,252,242,0.28) 35%, rgba(255,255,255,0.34) 55%, transparent 100%)',
        }}
      />

      {/* Swaying golden wheat & green crop stalks along bottom-left */}
      <svg
        viewBox="0 0 240 220"
        fill="none"
        className="absolute -bottom-2 left-0 sm:left-6 w-40 sm:w-56 h-40 sm:h-52 text-[#F7DC88]/75 drop-shadow"
      >
        <g className="animate-gentle-sway">
          <path d="M52 220 C56 160, 62 110, 76 48" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="64" cy="96" rx="7" ry="15" transform="rotate(-28 64 96)" fill="currentColor" />
          <ellipse cx="80" cy="112" rx="7" ry="15" transform="rotate(26 80 112)" fill="currentColor" />
          <ellipse cx="69" cy="68" rx="6" ry="13" transform="rotate(-24 69 68)" fill="currentColor" />
          <ellipse cx="83" cy="83" rx="6" ry="13" transform="rotate(24 83 83)" fill="currentColor" />
          <ellipse cx="77" cy="45" rx="5" ry="11" transform="rotate(8 77 45)" fill="currentColor" />
        </g>
        <g className="animate-gentle-sway-slow">
          <path d="M118 220 C114 168, 108 124, 96 76" stroke="#C5DFC9" strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="94" cy="118" rx="6" ry="14" transform="rotate(-25 94 118)" fill="#C5DFC9" />
          <ellipse cx="112" cy="130" rx="6" ry="14" transform="rotate(25 112 130)" fill="#C5DFC9" />
          <ellipse cx="92" cy="92" rx="5" ry="12" transform="rotate(-18 92 92)" fill="#C5DFC9" />
          <ellipse cx="106" cy="104" rx="5" ry="12" transform="rotate(22 106 104)" fill="#C5DFC9" />
        </g>
      </svg>

      {/* Swaying crop stalks along bottom-right */}
      <svg
        viewBox="0 0 240 220"
        fill="none"
        className="absolute -bottom-2 right-0 sm:right-6 w-40 sm:w-56 h-40 sm:h-52 text-[#F7DC88]/75 drop-shadow"
      >
        <g className="animate-gentle-sway-slow">
          <path d="M170 220 C164 162, 158 112, 144 54" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="138" cy="102" rx="7" ry="15" transform="rotate(-28 138 102)" fill="currentColor" />
          <ellipse cx="158" cy="115" rx="7" ry="15" transform="rotate(28 158 115)" fill="currentColor" />
          <ellipse cx="138" cy="74" rx="6" ry="13" transform="rotate(-24 138 74)" fill="currentColor" />
          <ellipse cx="154" cy="86" rx="6" ry="13" transform="rotate(24 154 86)" fill="currentColor" />
          <ellipse cx="143" cy="50" rx="5" ry="11" transform="rotate(-6 143 50)" fill="currentColor" />
        </g>
      </svg>

      {/* Drifting fresh leaves & golden harvest motes */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="animate-leaf-drift absolute bottom-[22%] left-[14%] w-5 h-5 text-emerald-200"
      >
        <path d="M4 20C6 12 12 6 20 4C18 12 12 18 4 20Z" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="animate-leaf-drift absolute bottom-[18%] right-[18%] w-4 h-4 text-amber-200"
        style={{ animationDelay: '4s' }}
      >
        <path d="M4 20C6 12 12 6 20 4C18 12 12 18 4 20Z" fill="currentColor" />
      </svg>

      <span className="animate-float-mote absolute top-[26%] left-[16%] w-2.5 h-2.5 rounded-full bg-amber-200/80 shadow-[0_0_10px_rgba(253,230,138,0.8)]" />
      <span
        className="animate-float-mote absolute top-[32%] right-[22%] w-2 h-2 rounded-full bg-amber-100/80 shadow-[0_0_8px_rgba(254,243,199,0.8)]"
        style={{ animationDelay: '2s' }}
      />
      <span
        className="animate-float-mote absolute bottom-[30%] left-[24%] w-2 h-2 rounded-full bg-emerald-200/80 shadow-[0_0_8px_rgba(167,243,208,0.8)]"
        style={{ animationDelay: '3.5s' }}
      />
      <span
        className="animate-float-mote absolute bottom-[34%] right-[14%] w-2.5 h-2.5 rounded-full bg-amber-200/75 shadow-[0_0_10px_rgba(253,230,138,0.8)]"
        style={{ animationDelay: '5s' }}
      />
    </div>
  );
}
