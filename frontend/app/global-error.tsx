"use client";

/**
 * Last-resort screen if the root layout itself fails. It replaces the whole
 * document, so it can't rely on global styles: everything is inline.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 16,
          textAlign: "center",
          fontFamily: "ui-rounded, 'Segoe UI', system-ui, sans-serif",
          background: "#131f24",
          color: "#f1f7fb",
        }}
      >
        <title>Something went wrong | LingoLeap</title>
        <div style={{ fontSize: 64 }} aria-hidden>
          🐸
        </div>
        <h1 style={{ fontSize: 28, margin: 0 }}>Something went wrong</h1>
        <p style={{ maxWidth: 360, margin: 0, color: "#9fb0b8" }}>Your progress is saved. Please try again.</p>
        <button
          onClick={() => retry()}
          style={{
            marginTop: 8,
            height: 48,
            padding: "0 24px",
            border: 0,
            borderRadius: 16,
            background: "#58cc02",
            color: "#fff",
            fontWeight: 800,
            fontSize: 15,
            letterSpacing: 0.8,
            textTransform: "uppercase",
            boxShadow: "0 4px 0 #58a700",
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
