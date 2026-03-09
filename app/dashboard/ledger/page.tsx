"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/translations";
import { db } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { Dealer, LedgerEntry } from "@/lib/types";
import { exportToExcel, formatPKR, printContent } from "@/lib/utils";
import toast from "react-hot-toast";
import {
  HiOutlineDownload,
  HiOutlinePrinter,
} from "react-icons/hi";

function LedgerContent() {
  const { lang } = useLanguage();
  const searchParams = useSearchParams();
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [selectedDealer, setSelectedDealer] = useState(
    searchParams.get("dealer") || ""
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const unsubDealers = onSnapshot(collection(db, "dealers"), (snap) => {
      setDealers(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Dealer[]
      );
    });
    return () => unsubDealers();
  }, []);

  useEffect(() => {
    if (!selectedDealer) {
      setLedgerEntries([]);
      return;
    }

    let q = query(
      collection(db, "ledger"),
      where("dealerId", "==", selectedDealer)
    );

    const unsub = onSnapshot(q, (snap) => {
      let entries = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as LedgerEntry[];

      // Filter and sort client-side to avoid composite index requirement
      if (dateFrom) {
        entries = entries.filter((e) => e.date >= dateFrom);
      }
      if (dateTo) {
        entries = entries.filter((e) => e.date <= dateTo);
      }
      entries.sort((a, b) => a.date.localeCompare(b.date));

      // Calculate running balance
      let runningBalance = 0;
      entries = entries.map((entry) => {
        runningBalance += entry.debit - entry.credit;
        return { ...entry, balance: runningBalance };
      });

      setLedgerEntries(entries);
    });

    return () => unsub();
  }, [selectedDealer, dateFrom, dateTo]);

  const totalDebit = ledgerEntries.reduce((s, e) => s + e.debit, 0);
  const totalCredit = ledgerEntries.reduce((s, e) => s + e.credit, 0);
  const closingBalance = totalDebit - totalCredit;

  const handleExport = () => {
    const dealer = dealers.find((d) => d.id === selectedDealer);
    const data = ledgerEntries.map((e) => ({
      Date: e.date,
      Description: e.description,
      Debit: e.debit,
      Credit: e.credit,
      Balance: e.balance,
      "Ref Type": e.referenceType,
    }));
    exportToExcel(data, `Ledger_${dealer?.name || "All"}`);
    toast.success("Exported to Excel");
  };

  const selectedDealerData = dealers.find((d) => d.id === selectedDealer);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {t("customerLedger", lang)}
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="erp-btn erp-btn-secondary">
            <HiOutlineDownload /> {t("export", lang)}
          </button>
          <button
            onClick={() => printContent("ledger-content")}
            className="erp-btn erp-btn-secondary"
          >
            <HiOutlinePrinter /> {t("print", lang)}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="erp-card mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-50">
            <label className="erp-label">{t("selectDealer", lang)}</label>
            <select
              value={selectedDealer}
              onChange={(e) => setSelectedDealer(e.target.value)}
              className="erp-select"
            >
              <option value="">{t("selectDealer", lang)}</option>
              {dealers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} - {d.city}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="erp-label">{t("from", lang)}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="erp-input"
            />
          </div>
          <div>
            <label className="erp-label">{t("to", lang)}</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="erp-input"
            />
          </div>
        </div>
      </div>

      {!selectedDealer ? (
        <div className="erp-card text-center py-16">
          <p className="text-slate-400 text-lg">{t("selectDealer", lang)}</p>
        </div>
      ) : (
        <>
          {/* Dealer Info & Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="erp-card md:col-span-1">
              <h3 className="font-semibold text-slate-800 mb-2">
                {selectedDealerData?.name}
              </h3>
              {selectedDealerData?.nameUrdu && (
                <p className="text-sm text-slate-500" dir="rtl">
                  {selectedDealerData.nameUrdu}
                </p>
              )}
              <p className="text-sm text-slate-500 mt-1">
                {selectedDealerData?.city}
              </p>
              <p className="text-sm text-slate-500">
                {selectedDealerData?.phone}
              </p>
            </div>
            <div className="erp-card text-center">
              <p className="text-xs text-slate-500">{t("debit", lang)}</p>
              <p className="text-xl font-bold text-red-600">
                {formatPKR(totalDebit)}
              </p>
            </div>
            <div className="erp-card text-center">
              <p className="text-xs text-slate-500">{t("credit", lang)}</p>
              <p className="text-xl font-bold text-emerald-600">
                {formatPKR(totalCredit)}
              </p>
            </div>
            <div className="erp-card text-center">
              <p className="text-xs text-slate-500">
                {t("closingBalance", lang)}
              </p>
              <p
                className={`text-xl font-bold ${
                  closingBalance > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {formatPKR(Math.abs(closingBalance))}
                <span className="text-xs ms-1">
                  {closingBalance > 0 ? `(${t("debit", lang)})` : `(${t("credit", lang)})`}
                </span>
              </p>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="erp-card overflow-x-auto" id="ledger-content">
            <div className="mb-4 text-center">
              <h2 className="text-lg font-bold">
                {t("customerLedger", lang)} - {selectedDealerData?.name}
              </h2>
              {dateFrom && dateTo && (
                <p className="text-sm text-slate-500">
                  {dateFrom} {t("to", lang)} {dateTo}
                </p>
              )}
            </div>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t("date", lang)}</th>
                  <th>{t("description", lang)}</th>
                  <th>{t("referenceType", lang)}</th>
                  <th>{t("debit", lang)}</th>
                  <th>{t("credit", lang)}</th>
                  <th>{t("runningBalance", lang)}</th>
                </tr>
              </thead>
              <tbody>
                {ledgerEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center py-8 text-slate-400"
                    >
                      {t("noData", lang)}
                    </td>
                  </tr>
                ) : (
                  ledgerEntries.map((entry, i) => (
                    <tr key={entry.id}>
                      <td className="text-slate-400">{i + 1}</td>
                      <td>{entry.date}</td>
                      <td>{entry.description}</td>
                      <td>
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            entry.referenceType === "dispatch"
                              ? "bg-blue-100 text-blue-700"
                              : entry.referenceType === "payment"
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {entry.referenceType}
                        </span>
                      </td>
                      <td className="text-red-600">
                        {entry.debit > 0 ? formatPKR(entry.debit) : "-"}
                      </td>
                      <td className="text-emerald-600">
                        {entry.credit > 0 ? formatPKR(entry.credit) : "-"}
                      </td>
                      <td
                        className={`font-semibold ${
                          entry.balance > 0
                            ? "text-red-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {formatPKR(Math.abs(entry.balance))}
                        <span className="text-xs ms-1">
                          {entry.balance > 0 ? "DR" : entry.balance < 0 ? "CR" : ""}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
                {ledgerEntries.length > 0 && (
                  <tr className="font-bold bg-slate-50">
                    <td colSpan={4}>{t("total", lang)}</td>
                    <td className="text-red-600">{formatPKR(totalDebit)}</td>
                    <td className="text-emerald-600">
                      {formatPKR(totalCredit)}
                    </td>
                    <td
                      className={
                        closingBalance > 0
                          ? "text-red-600"
                          : "text-emerald-600"
                      }
                    >
                      {formatPKR(Math.abs(closingBalance))}
                      <span className="text-xs ms-1">
                        {closingBalance > 0 ? "DR" : "CR"}
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default function LedgerPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading...</div>}>
      <LedgerContent />
    </Suspense>
  );
}
