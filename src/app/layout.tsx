import type { Metadata } from "next";
import { fetchSeoSettings } from "@/lib/seo-content-api";
import { buildSiteMetadata } from "@/lib/seo-metadata";
import { Poppins } from "next/font/google";
import { HeaderSwitcher } from "@/components/layout/HeaderSwitcher";
import "./globals.css";
import { FooterSwitcher } from "@/components/layout/FooterSwitcher";
import { DisclaimerModal } from "@/components/common/DisclaimerModal";
import { CookieConsentBanner } from "@/components/common/CookieConsentBanner";
import { SiteLayoutProvider } from "@/components/layout/SiteLayoutProvider";
import Script from "next/script";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchSeoSettings();
  return buildSiteMetadata(settings);
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
     <Script id="gtm" strategy="afterInteractive">
          {`
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','GTM-5ZH2DRQV');
          `}
        </Script>
      <body className="flex min-h-full flex-col bg-white font-sans text-[#263238]">
        <SiteLayoutProvider>
          <HeaderSwitcher />
          <DisclaimerModal />
          <CookieConsentBanner />
          <div className="flex flex-1 flex-col">{children}</div>
          <FooterSwitcher />
        </SiteLayoutProvider>
     
      </body>
    </html>
  );
}
