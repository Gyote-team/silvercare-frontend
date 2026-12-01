import { TextSizeSync } from "@/components/TextSizeSettings";
import type { Metadata } from "next";
import "./theme.css";
import "./globals.css";
import "./accessibility.css";

export const metadata: Metadata = {
  title: "SilverCare AI",
  description: "개인과 보호자가 함께 잇는 건강기록",
  icons: {
    icon: "/brand/favicon-blue.png",
    shortcut: "/brand/favicon-blue.png",
    apple: "/brand/favicon-blue.png"
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head><link rel="preload" href="/fonts/pretendard/PretendardVariable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body><script dangerouslySetInnerHTML={{ __html: '(function(){try{var s=localStorage.getItem("silvercare:text-size");if(["normal","large","extra"].includes(s))document.documentElement.dataset.textSize=s;document.documentElement.dataset.easyMode=String(localStorage.getItem("silvercare:easy-mode")==="true");}catch(e){}})();' }} /><TextSizeSync />{children}</body>
    </html>
  );
}
