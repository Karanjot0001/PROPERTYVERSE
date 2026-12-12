export default function CountryFlag({ code, className = "country-flag", title }) {
  if (!code) return null;
  const c = String(code).toLowerCase();

  return (
    <svg
      className={className}
      viewBox="0 0 24 18"
      role="img"
      aria-label={title || c.toUpperCase()}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        borderRadius: 2,
        boxShadow: "0 0 2px rgba(0,0,0,0.6)",
        flexShrink: 0,
      }}
    >
      {c === "pt" && (
        <>
          <rect width="9" height="18" fill="#046A38" />
          <rect x="9" width="15" height="18" fill="#DA291C" />
          <circle cx="9" cy="9" r="3.2" fill="#FFE900" />
        </>
      )}
      {c === "mx" && (
        <>
          <rect width="8" height="18" fill="#006847" />
          <rect x="8" width="8" height="18" fill="#FFFFFF" />
          <rect x="16" width="8" height="18" fill="#CE1126" />
          <circle cx="12" cy="9" r="2.2" fill="#8B5A2B" />
        </>
      )}
      {c === "th" && (
        <>
          <rect width="24" height="3" fill="#A51931" />
          <rect y="3" width="24" height="3" fill="#F4F5F8" />
          <rect y="6" width="24" height="6" fill="#2D2A4A" />
          <rect y="12" width="24" height="3" fill="#F4F5F8" />
          <rect y="15" width="24" height="3" fill="#A51931" />
        </>
      )}
      {c === "tr" && (
        <>
          <rect width="24" height="18" fill="#E30A17" />
          <circle cx="9.5" cy="9" r="4.5" fill="#FFFFFF" />
          <circle cx="10.8" cy="9" r="3.6" fill="#E30A17" />
          <polygon points="15.5,7 16.2,8.8 18,8.8 16.5,9.9 17.1,11.6 15.5,10.5 13.9,11.6 14.5,9.9 13,8.8 14.8,8.8" fill="#FFFFFF" />
        </>
      )}
      {c === "es" && (
        <>
          <rect width="24" height="4.5" fill="#AA151B" />
          <rect y="4.5" width="24" height="9" fill="#F1BF00" />
          <rect y="13.5" width="24" height="4.5" fill="#AA151B" />
          <rect x="6" y="6.8" width="3" height="4.4" rx="1" fill="#AA151B" />
        </>
      )}
      {c === "kr" && (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <path d="M12 4.5 A4.5 4.5 0 0 1 12 13.5 A2.25 2.25 0 0 1 12 9 A2.25 2.25 0 0 0 12 4.5 Z" fill="#CD2E3A" />
          <path d="M12 13.5 A4.5 4.5 0 0 1 12 4.5 A2.25 2.25 0 0 1 12 9 A2.25 2.25 0 0 0 12 13.5 Z" fill="#0047A0" />
          <line x1="3.5" y1="5.5" x2="6.5" y2="3" stroke="#111" strokeWidth="1.3" />
          <line x1="17.5" y1="3" x2="20.5" y2="5.5" stroke="#111" strokeWidth="1.3" />
          <line x1="3.5" y1="12.5" x2="6.5" y2="15" stroke="#111" strokeWidth="1.3" />
          <line x1="17.5" y1="15" x2="20.5" y2="12.5" stroke="#111" strokeWidth="1.3" />
        </>
      )}
      {c === "jp" && (
        <>
          <rect width="24" height="18" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="4.8" fill="#BC002D" />
        </>
      )}
      {c === "in" && (
        <>
          <rect width="24" height="6" fill="#FF9933" />
          <rect y="6" width="24" height="6" fill="#FFFFFF" />
          <rect y="12" width="24" height="6" fill="#138808" />
          <circle cx="12" cy="9" r="2.3" fill="none" stroke="#000080" strokeWidth="0.9" />
        </>
      )}
      {c === "ae" && (
        <>
          <rect x="6" width="18" height="6" fill="#00732F" />
          <rect x="6" y="6" width="18" height="6" fill="#FFFFFF" />
          <rect x="6" y="12" width="18" height="6" fill="#000000" />
          <rect width="6" height="18" fill="#FF0000" />
        </>
      )}
      {c === "ch" && (
        <>
          <rect width="24" height="18" fill="#D52B1E" />
          <rect x="10" y="3.5" width="4" height="11" fill="#FFFFFF" />
          <rect x="6.5" y="7" width="11" height="4" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}
