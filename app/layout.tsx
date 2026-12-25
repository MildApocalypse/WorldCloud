import type { Metadata } from "next";
import Image from "next/image";
import bg from "@/public/images/bg.webp"
import "./globals.css"
import Link from "next/link";
import { SS4 } from "./ui/fonts";

export const metadata: Metadata = {
  title: "World Cloud",
  description: "A summary of the Internet's gestalt.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="relative h-full flex flex-col isolate">
        <Image
          src={bg}
          alt=""
          fill
          priority
          sizes="100vw"
          unoptimized
          className="fixed inset-0 -z-10 object-cover opacity-50"
        />
        <div className={`h-9 flex border-b-2 border-b-border bg-navbg
        [&_a]:px-7 [&_a]:py-1  [&_a]:text-[16px] [&_a]:opacity-75 ${SS4.className}`}>
          <Link href="/" className="pl-10!">Home</Link>
          <Link href="/about">About</Link>
        </div>
        <main className="flex-1 min-h-0">{children}</main>
      </body>
    </html>
  );
}
