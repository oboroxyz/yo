import { minikitConfig } from "@/minikit.config";
import { SafeArea } from "@coinbase/onchainkit/minikit";
import type { Metadata } from "next";
import { Geist_Mono, Nunito, } from "next/font/google";
import { RootProvider } from "./rootProvider";
import "./web.css";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: minikitConfig.miniapp.name,
    description: minikitConfig.miniapp.description,
    other: {
      "fc:frame": JSON.stringify({
        version: "1",
        imageUrl: minikitConfig.miniapp.heroImageUrl,
        button: {
          title: `Launch ${minikitConfig.miniapp.name}`,
          action: {
            type: "launch_frame",
            url: process.env.NEXT_PUBLIC_URL
          },
        },
      }),
    },
  };
}

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const nuinto = Nunito({
  variable: "--font-nuinto",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <RootProvider>
      <html lang="en">
        <body className={`${nuinto.variable} ${geistMono.variable}`}>
          <SafeArea>{children}</SafeArea>
        </body>
      </html>
    </RootProvider>
  );
}
