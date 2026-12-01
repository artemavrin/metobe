import "@metobe/ui/globals.css";
import "./site.css";
import { cn } from "@metobe/ui/lib/utils";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";

const fontSans = Geist({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
});
const fontMono = Geist_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  description:
    "Сильные модели в одном окне — с памятью о ваших делах, задачами по расписанию и инструментами компании. Облако на серверах в России или свой сервер.",
  metadataBase: new URL("https://metobe.ru"),
  title: "Metobe — ИИ-рабочее место для всей команды",
};

const RootLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => (
  <html
    className={cn(
      "font-sans antialiased",
      fontSans.variable,
      fontMono.variable
    )}
    lang="ru"
    suppressHydrationWarning
  >
    <body>
      <ThemeProvider>{children}</ThemeProvider>
    </body>
  </html>
);

export default RootLayout;
