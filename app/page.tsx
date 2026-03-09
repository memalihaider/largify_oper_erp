"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/translations";
import toast from "react-hot-toast";
import { HiOutlineTranslate } from "react-icons/hi";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn, user } = useAuth();
  const { lang, setLang } = useLanguage();
  const router = useRouter();

  React.useEffect(() => {
    if (user) router.push("/dashboard");
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please enter email and password");
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
      toast.success("Login successful!");
      router.push("/dashboard");
    } catch {
      toast.error("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-slate-900 via-slate-800 to-emerald-900 relative">
      {/* Language Toggle */}
      <button
        onClick={() => setLang(lang === "en" ? "ur" : "en")}
        className="absolute top-6 inset-e-6 flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur rounded-lg text-white text-sm hover:bg-white/20 transition"
      >
        <HiOutlineTranslate />
        {lang === "en" ? "اردو" : "English"}
      </button>

      <div className="w-full max-w-md">
        {/* Logo Card */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-500 rounded-2xl mb-4 shadow-lg shadow-emerald-500/30">
            <span className="text-3xl font-bold text-white">BB</span>
          </div>
          <h1 className="text-3xl font-bold text-white">{t("appName", lang)}</h1>
          <p className="text-emerald-300 mt-2 text-sm">{t("appTagline", lang)}</p>
        </div>

        {/* Login Form */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-semibold text-slate-800 mb-1">
            {t("welcomeBack", lang)}
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            {t("loginSubtitle", lang)}
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="erp-label">{t("email", lang)}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="erp-input"
                placeholder="admin@buildblock.pk"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="erp-label">{t("password", lang)}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="erp-input"
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="erp-btn erp-btn-primary w-full justify-center text-base py-3 disabled:opacity-50"
            >
              {loading ? t("loading", lang) : t("signIn", lang)}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-400 text-xs mt-6">
          BuildBlock Pvt Ltd © 2026. All rights reserved.
        </p>
      </div>
    </div>
  );
}
