import type { Metadata } from "next";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-800.css";
import "@fontsource/noto-sans-arabic/arabic-400.css";
import "@fontsource/noto-sans-arabic/arabic-500.css";
import "@fontsource/noto-sans-arabic/arabic-600.css";
import "@fontsource/noto-sans-arabic/arabic-700.css";
import "@fontsource/noto-sans-arabic/arabic-800.css";
import ERPLayout from "@/components/ERPLayout";
import "./globals.css";
import "./erp-screen-theme.css";

export const metadata: Metadata = {
  title: "Dubai ERP - UAE Cloud Business Suite",
  description: "Enterprise Resource Planning system tailored for UAE businesses with VAT compliance",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className="m-0 p-0 w-full min-h-screen antialiased print:bg-white print:text-black print:overflow-visible"
      suppressHydrationWarning
    >
      <body
        className="m-0 p-0 w-full min-h-screen bg-slate-900 text-slate-100 antialiased overflow-x-hidden print:bg-white print:text-black print:overflow-visible"
        suppressHydrationWarning
      >
        <ERPLayout>{children}</ERPLayout>
      </body>
    </html>
  );
}
