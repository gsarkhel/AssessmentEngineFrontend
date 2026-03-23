import React from "react";

export default function GlobalLoader() {
  return (
    <div className="absolute h-screen inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-white border-t-transparent" />
    </div>
  );
}
