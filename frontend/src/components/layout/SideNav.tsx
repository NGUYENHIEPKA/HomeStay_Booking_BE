"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_NAV_ITEMS, MAIN_NAV_ITEMS } from "./nav-items";

export function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  function itemClass(href: string) {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
      active ? "bg-teal-50 text-teal-700" : "text-slate-600 hover:bg-slate-100"
    }`;
  }

  return (
    <nav className="hidden w-60 shrink-0 flex-col gap-1 border-r border-slate-200 bg-white p-4 md:flex">
      <div className="mb-4 flex items-center gap-2 px-2">
        <span className="text-2xl">🏡</span>
        <span className="text-base font-semibold text-slate-900">My booking</span>
      </div>

      {MAIN_NAV_ITEMS.map((item) => (
        <Link key={item.href} href={item.href} className={itemClass(item.href)}>
          <span className="text-lg">{item.icon}</span>
          {item.label}
        </Link>
      ))}

      {isAdmin && (
        <>
          <div className="mt-4 px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Quản lý
          </div>
          {ADMIN_NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className={itemClass(item.href)}>
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </>
      )}
    </nav>
  );
}
