"use client";

import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// Replaces the root layout, so fonts and styles are loaded again here.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <title>Something went wrong · Shipyard</title>
        <main className="center-screen sys-fallback">
          <div className="empty" role="alert">
            <h1>Something went wrong</h1>
            <p className="muted">Shipyard could not show this page.</p>
            <button type="button" className="btn btn-primary" onClick={() => retry()}>
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
