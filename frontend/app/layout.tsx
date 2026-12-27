import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { WorkOrderSaveDock } from "@/components/dashboard/work-order-save-dock";
import { StockConfirmationDialog } from "@/components/dashboard/stock-confirmation-dialog";
import { ToastContainer } from "@/components/ui/toast";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Dorra — لوحة التحكم",
  description: "نظام إدارة متكامل لدراء للطباعة",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${inter.variable} antialiased`}>
        {children}
        <ToastContainer />
        <WorkOrderSaveDock />
        <StockConfirmationDialog />
      </body>
    </html>
  );
}
