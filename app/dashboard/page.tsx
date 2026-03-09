"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/translations";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  limit,
} from "firebase/firestore";
import { formatPKR, getToday, getCurrentMonth } from "@/lib/utils";
import {
  HiOutlineUserGroup,
  HiOutlineTruck,
  HiOutlineCash,
  HiOutlineExclamationCircle,
  HiOutlineTrendingUp,
} from "react-icons/hi";
import { DispatchEntry, Payment } from "@/lib/types";

export default function DashboardPage() {
  const { lang } = useLanguage();
  const [dealerCount, setDealerCount] = useState(0);
  const [todayDispatches, setTodayDispatches] = useState<DispatchEntry[]>([]);
  const [monthlyRevenue, setMonthlyRevenue] = useState(0);
  const [outstanding, setOutstanding] = useState(0);
  const [recentPayments, setRecentPayments] = useState<Payment[]>([]);
  const [todayProfit, setTodayProfit] = useState(0);

  useEffect(() => {
    // Real-time dealer count
    const unsubDealers = onSnapshot(collection(db, "dealers"), (snap) => {
      setDealerCount(snap.size);
    });

    // Real-time today's dispatches
    const today = getToday();
    const dispatchQuery = query(
      collection(db, "dispatches"),
      where("date", "==", today)
    );
    const unsubDispatches = onSnapshot(dispatchQuery, (snap) => {
      const entries = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as DispatchEntry[];
      setTodayDispatches(entries);
    });

    // Real-time monthly revenue from dispatches
    const currentMonth = getCurrentMonth();
    const monthStart = `${currentMonth}-01`;
    const monthEnd = `${currentMonth}-31`;
    const monthQuery = query(
      collection(db, "dispatches"),
      where("date", ">=", monthStart),
      where("date", "<=", monthEnd)
    );
    const unsubMonthly = onSnapshot(monthQuery, (snap) => {
      let total = 0;
      snap.docs.forEach((doc) => {
        total += doc.data().totalAmount || 0;
      });
      setMonthlyRevenue(total);
    });

    // Real-time outstanding bills
    const outstandingQuery = query(
      collection(db, "bills"),
      where("status", "in", ["pending", "partial"])
    );
    const unsubOutstanding = onSnapshot(outstandingQuery, (snap) => {
      let total = 0;
      snap.docs.forEach((doc) => {
        const data = doc.data();
        total += (data.totalAmount || 0) - (data.paidAmount || 0);
      });
      setOutstanding(total);
    });

    // Real-time recent payments
    const paymentQuery = query(
      collection(db, "payments"),
      orderBy("createdAt", "desc"),
      limit(5)
    );
    const unsubPayments = onSnapshot(paymentQuery, (snap) => {
      setRecentPayments(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Payment[]
      );
    });

    // Real-time today's profit
    const costingQuery = query(
      collection(db, "costing"),
      where("date", "==", today)
    );
    const unsubCosting = onSnapshot(costingQuery, (snap) => {
      let profit = 0;
      snap.docs.forEach((doc) => {
        profit += doc.data().grossProfit || 0;
      });
      setTodayProfit(profit);
    });

    return () => {
      unsubDealers();
      unsubDispatches();
      unsubMonthly();
      unsubOutstanding();
      unsubPayments();
      unsubCosting();
    };
  }, []);

  const statCards = [
    {
      label: t("totalDealers", lang),
      value: dealerCount,
      icon: HiOutlineUserGroup,
      color: "bg-blue-500",
      format: false,
    },
    {
      label: t("todayDispatches", lang),
      value: todayDispatches.length,
      icon: HiOutlineTruck,
      color: "bg-emerald-500",
      format: false,
    },
    {
      label: t("monthlyRevenue", lang),
      value: monthlyRevenue,
      icon: HiOutlineCash,
      color: "bg-purple-500",
      format: true,
    },
    {
      label: t("outstandingAmount", lang),
      value: outstanding,
      icon: HiOutlineExclamationCircle,
      color: "bg-red-500",
      format: true,
    },
    {
      label: t("todayProfit", lang),
      value: todayProfit,
      icon: HiOutlineTrendingUp,
      color: "bg-amber-500",
      format: true,
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800 mb-6">
        {t("dashboard", lang)}
      </h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="erp-card flex items-start gap-4">
              <div
                className={`${card.color} p-3 rounded-xl text-white shrink-0`}
              >
                <Icon className="text-xl" />
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">{card.label}</p>
                <p className="text-xl font-bold text-slate-800">
                  {card.format ? formatPKR(card.value as number) : card.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Dispatches */}
        <div className="erp-card">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">
            {t("recentDispatches", lang)}
          </h2>
          {todayDispatches.length === 0 ? (
            <p className="text-slate-400 text-sm py-8 text-center">
              {t("noData", lang)}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>{t("dealerName", lang)}</th>
                    <th>{t("blockType", lang)}</th>
                    <th>{t("quantity", lang)}</th>
                    <th>{t("totalAmount", lang)}</th>
                  </tr>
                </thead>
                <tbody>
                  {todayDispatches.slice(0, 5).map((d) => (
                    <tr key={d.id}>
                      <td className="font-medium">{d.dealerName}</td>
                      <td>{d.blockType}</td>
                      <td>{d.quantity}</td>
                      <td className="font-semibold text-emerald-600">
                        {formatPKR(d.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Payments */}
        <div className="erp-card">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">
            {t("recentPayments", lang)}
          </h2>
          {recentPayments.length === 0 ? (
            <p className="text-slate-400 text-sm py-8 text-center">
              {t("noData", lang)}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>{t("dealerName", lang)}</th>
                    <th>{t("amount", lang)}</th>
                    <th>{t("paymentMethod", lang)}</th>
                    <th>{t("date", lang)}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="font-medium">{p.dealerName}</td>
                      <td className="font-semibold text-emerald-600">
                        {formatPKR(p.amount)}
                      </td>
                      <td>
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            p.paymentMethod === "cash"
                              ? "bg-green-100 text-green-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {t(p.paymentMethod, lang)}
                        </span>
                      </td>
                      <td className="text-slate-500">{p.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
