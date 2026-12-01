import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { ThemeSync } from "@/components/ThemeSync";
import { Toaster } from "@/components/ui/primitives";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

export const metadata: Metadata = {
  title: {
    default: "LingoLeap - Learn German one leap at a time",
    template: "%s | LingoLeap",
  },
  description: "Learn German from English with bite-sized lessons, listening and speaking practice, streaks, XP and leaderboards.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131f24" },
  ],
};

/**
 * Runs before first paint so the saved theme is applied without a flash.
 * Kept in sync afterwards by <ThemeSync />.
 */
const themeScript = `(function(){try{var s=JSON.parse(localStorage.getItem("lingoleap:prefs")||"{}");var t=s.theme||"system";if(t==="system"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}var d=document.documentElement;d.dataset.theme=t;d.dataset.motion=s.animations===false?"reduced":"full"}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full antialiased`} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <ThemeSync />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
