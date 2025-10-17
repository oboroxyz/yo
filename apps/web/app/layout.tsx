import { minikitConfig } from "@/minikit.config";
import { SafeArea } from "@coinbase/onchainkit/minikit";
import type { Metadata } from "next";
import { Geist_Mono, Nunito, } from "next/font/google";
import { RootProvider } from "./rootProvider";
import "./web.css";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `${minikitConfig.frame.name} - ${minikitConfig.frame.description}`,
    description: minikitConfig.frame.description,
    other: {
      "fc:frame": JSON.stringify({
        version: minikitConfig.frame.version,
        imageUrl: minikitConfig.frame.heroImageUrl,
        button: {
          title: `Launch ${minikitConfig.frame.name}`,
          action: {
            name: `Launch ${minikitConfig.frame.name}`,
            type: "launch_frame",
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
