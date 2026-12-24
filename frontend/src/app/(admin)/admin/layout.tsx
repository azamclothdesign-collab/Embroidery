import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { getStorefront } from "@/features/store/data";
import { mediaUrl } from "@/lib/mediaLoader";
import { nastaliq, nourd } from "../../fonts";
import "../../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const storefront = await getStorefront().catch(() => null);
  const logo = storefront?.store.logo ?? "";
  return {
    title: { default: "Store admin", template: "%s · Store admin" },
    robots: { index: false, follow: false },
    icons: { icon: logo.length > 0 ? mediaUrl(logo, 400) : "/favicon.svg" },
  };
}

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${nourd.variable} ${nastaliq.variable}`}>
      <body className="min-h-dvh bg-ivory">
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
