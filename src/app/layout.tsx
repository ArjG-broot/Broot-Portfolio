import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Chatbot from "./landing-components/chatbot";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Broot-Portfolio",
  description: "Portfolio website of Arjit Gupta",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning={true}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* <link rel="preload" href="/ArjitGupta_Resume.pdf" as="fetch" type="application/pdf"/> */}
        {/* <link rel="preload" as="image" href="/media/BrootW.png" /> */}
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=League+Gothic&family=Oleo+Script:wght@400;700&family=Oswald:wght@200..700&family=Play:wght@400;700&family=Rubik+Mono+One&&family=Syncopate:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Chatbot />
      </body>
    </html>
  );
}
