"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { t } from "@/lib/translations";
import {
  HiOutlineHome,
  HiOutlineUserGroup,
  HiOutlineTruck,
  HiOutlineDocumentText,
  HiOutlineBookOpen,
  HiOutlineCash,
  HiOutlineChartBar,
  HiOutlineLogout,
  HiOutlineTranslate,
} from "react-icons/hi";

const navItems = [
  { key: "dashboard", href: "/dashboard", icon: HiOutlineHome },
  { key: "dealers", href: "/dashboard/dealers", icon: HiOutlineUserGroup },
  { key: "dispatch", href: "/dashboard/dispatch", icon: HiOutlineTruck },
  { key: "billing", href: "/dashboard/billing", icon: HiOutlineDocumentText },
  { key: "ledger", href: "/dashboard/ledger", icon: HiOutlineBookOpen },
  { key: "payments", href: "/dashboard/payments", icon: HiOutlineCash },
  { key: "costing", href: "/dashboard/costing", icon: HiOutlineChartBar },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { lang, setLang } = useLanguage();
  const { signOut } = useAuth();

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  return (
    <aside className="fixed top-0 inset-s-0 h-screen w-64 bg-slate-900 text-white flex flex-col z-50">
      {/* Logo */}
      <div className="p-6 border-b border-slate-700">
        <h1 className="text-xl font-bold text-emerald-400">
          {t("appName", lang)}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {t("appTagline", lang)}
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-colors ${
                active
                  ? "bg-emerald-600 text-white border-s-4 border-emerald-400"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="text-lg shrink-0" />
              <span>{t(item.key, lang)}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="border-t border-slate-700 p-4 space-y-2">
        <button
          onClick={() => setLang(lang === "en" ? "ur" : "en")}
          className="flex items-center gap-3 w-full px-2 py-2 text-sm text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
        >
          <HiOutlineTranslate className="text-lg" />
          <span>{lang === "en" ? "اردو" : "English"}</span>
        </button>
        <button
          onClick={signOut}
          className="flex items-center gap-3 w-full px-2 py-2 text-sm text-slate-300 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
        >
          <HiOutlineLogout className="text-lg" />
          <span>{t("logout", lang)}</span>
        </button>
      </div>
    </aside>
  );
}
