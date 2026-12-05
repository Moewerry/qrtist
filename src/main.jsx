import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

function Startup() {
  useEffect(() => {
    // Wait for the committed interface to paint before fading the cover away.
    let fadeFrame;
    let cleanupTimer;
    const frame = requestAnimationFrame(() => {
      fadeFrame = requestAnimationFrame(() => {
        const loader = document.getElementById("startup-loader");
        document.getElementById("root").removeAttribute("aria-busy");
        if (!loader) return;
        loader.setAttribute("data-ready", "");
        cleanupTimer = window.setTimeout(() => loader.remove(), 240);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(fadeFrame);
      clearTimeout(cleanupTimer);
    };
  }, []);
  return <App />;
}
createRoot(document.getElementById("root")).render(<Startup />);
if ("serviceWorker" in navigator) {
  if (import.meta.env.PROD)
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  else
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) =>
        regs
          .filter(
            (reg) =>
              reg.scope ===
              new URL(import.meta.env.BASE_URL, location.href).href,
          )
          .forEach((reg) => reg.unregister()),
      );
}
