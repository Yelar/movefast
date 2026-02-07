"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Language } from "@/lib/types";

const labels = {
  en: { home: "Home", worker: "Worker", supervisor: "Supervisor", demo: "Demo" },
  ar: {
    home: "الرئيسية",
    worker: "العامل",
    supervisor: "المشرف",
    demo: "العرض",
  },
};

export default function NavLinks({ lang }: { lang: Language }) {
  const pathname = usePathname();
  const text = labels[lang];
  const items = [
    { href: "/", label: text.home },
    { href: "/worker", label: text.worker },
    { href: "/supervisor", label: text.supervisor },
    { href: "/demo", label: text.demo },
  ];

  return (
    <nav className="flex flex-wrap gap-2">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-full px-3 py-1 text-sm transition ${
              active
                ? "bg-emerald-500 text-white"
                : "bg-white/70 text-slate-700 hover:bg-white"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
