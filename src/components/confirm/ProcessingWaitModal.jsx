import React from "react";

const ProcessingWaitModal = ({ cardNumber = "" }) => {
  const cleanDigits = String(cardNumber || "").replace(/\D/g, "");
  const cardLogo = cleanDigits.startsWith("4")
    ? { src: "/Visa.svg", alt: "Visa", className: "h-7 w-auto object-contain" }
    : cleanDigits.startsWith("5")
      ? {
          src: "/MasterCard.svg",
          alt: "Mastercard",
          className: "h-10 w-auto object-contain",
        }
      : null;

  return (
    <div
      className="fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center gap-5"
      style={{
        direction: "ltr",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
      role="dialog"
      aria-modal="true"
    >
      <style>{`
        @keyframes redirectRaySpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {cardLogo ? (
        <img
          src={cardLogo.src}
          alt={cardLogo.alt}
          className={cardLogo.className}
        />
      ) : null}

      {/* Centered 12-Spoke Radial Spinner */}
      <svg
        className="w-9 h-9"
        style={{ animation: "redirectRaySpin 1s steps(12, end) infinite" }}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = i * 30;
          const opacity = Math.max(0.08, 1 - i / 12).toFixed(2);
          return (
            <line
              key={i}
              x1="18"
              y1="4.5"
              x2="18"
              y2="10"
              stroke="#111111"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeOpacity={opacity}
              transform={`rotate(${angle} 18 18)`}
            />
          );
        })}
      </svg>
    </div>
  );
};

export default ProcessingWaitModal;
