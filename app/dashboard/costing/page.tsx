"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/translations";
import { db } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { CostingEntry } from "@/lib/types";
import {
  exportToExcel,
  formatPKR,
  getCurrentMonth,
  getToday,
  printContent,
} from "@/lib/utils";
import toast from "react-hot-toast";
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineDownload,
  HiOutlinePrinter,
} from "react-icons/hi";

export default function CostingPage() {
  const { lang } = useLanguage();
  const [entries, setEntries] = useState<CostingEntry[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    date: getToday(),
    rawMaterialCost: 0,
    laborCost: 0,
    overheadCost: 0,
    totalBlocksProduced: 0,
    totalSalesRevenue: 0,
    totalBlocksSold: 0,
  });

  useEffect(() => {
    const monthStart = `${selectedMonth}-01`;
    const monthEnd = `${selectedMonth}-31`;
    const q = query(
      collection(db, "costing"),
      where("date", ">=", monthStart),
      where("date", "<=", monthEnd),
      orderBy("date", "asc")
    );

    const unsub = onSnapshot(q, (snap) => {
      setEntries(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CostingEntry[]
      );
    });

    return () => unsub();
  }, [selectedMonth]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalProductionCost =
      form.rawMaterialCost + form.laborCost + form.overheadCost;
    const costPerBlock =
      form.totalBlocksProduced > 0
        ? totalProductionCost / form.totalBlocksProduced
        : 0;
    const grossProfit = form.totalSalesRevenue - totalProductionCost;
    const profitMargin =
      form.totalSalesRevenue > 0
        ? (grossProfit / form.totalSalesRevenue) * 100
        : 0;

    try {
      await addDoc(collection(db, "costing"), {
        date: form.date,
        rawMaterialCost: form.rawMaterialCost,
        laborCost: form.laborCost,
        overheadCost: form.overheadCost,
        totalProductionCost,
        totalBlocksProduced: form.totalBlocksProduced,
        costPerBlock: Math.round(costPerBlock * 100) / 100,
        totalSalesRevenue: form.totalSalesRevenue,
        totalBlocksSold: form.totalBlocksSold,
        grossProfit,
        profitMargin: Math.round(profitMargin * 100) / 100,
        createdAt: new Date().toISOString(),
      });
      toast.success("Costing entry added");
      setShowModal(false);
      setForm({
        date: getToday(),
        rawMaterialCost: 0,
        laborCost: 0,
        overheadCost: 0,
        totalBlocksProduced: 0,
        totalSalesRevenue: 0,
        totalBlocksSold: 0,
      });
    } catch {
      toast.error("Error saving costing entry");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this entry?")) return;
    try {
      await deleteDoc(doc(db, "costing", id));
      toast.success("Entry deleted");
    } catch {
      toast.error("Error deleting entry");
    }
  };

  const handleExport = () => {
    const data = entries.map((e) => ({
      Date: e.date,
      "Raw Material Cost": e.rawMaterialCost,
      "Labor Cost": e.laborCost,
      "Overhead Cost": e.overheadCost,
      "Total Cost": e.totalProductionCost,
      "Blocks Produced": e.totalBlocksProduced,
      "Cost/Block": e.costPerBlock,
      "Sales Revenue": e.totalSalesRevenue,
      "Blocks Sold": e.totalBlocksSold,
      "Gross Profit": e.grossProfit,
      "Profit Margin %": e.profitMargin,
    }));
    exportToExcel(data, `Costing_${selectedMonth}`);
    toast.success("Exported to Excel");
  };

  // Monthly totals
  const monthlyTotals = entries.reduce(
    (acc, e) => ({
      rawMaterialCost: acc.rawMaterialCost + e.rawMaterialCost,
      laborCost: acc.laborCost + e.laborCost,
      overheadCost: acc.overheadCost + e.overheadCost,
      totalProductionCost: acc.totalProductionCost + e.totalProductionCost,
      totalBlocksProduced: acc.totalBlocksProduced + e.totalBlocksProduced,
      totalSalesRevenue: acc.totalSalesRevenue + e.totalSalesRevenue,
      totalBlocksSold: acc.totalBlocksSold + e.totalBlocksSold,
      grossProfit: acc.grossProfit + e.grossProfit,
    }),
    {
      rawMaterialCost: 0,
      laborCost: 0,
      overheadCost: 0,
      totalProductionCost: 0,
      totalBlocksProduced: 0,
      totalSalesRevenue: 0,
      totalBlocksSold: 0,
      grossProfit: 0,
    }
  );

  const avgProfitMargin =
    monthlyTotals.totalSalesRevenue > 0
      ? (monthlyTotals.grossProfit / monthlyTotals.totalSalesRevenue) * 100
      : 0;

  const calculatedTotal =
    form.rawMaterialCost + form.laborCost + form.overheadCost;
  const calculatedCostPerBlock =
    form.totalBlocksProduced > 0
      ? calculatedTotal / form.totalBlocksProduced
      : 0;
  const calculatedProfit = form.totalSalesRevenue - calculatedTotal;
  const calculatedMargin =
    form.totalSalesRevenue > 0
      ? (calculatedProfit / form.totalSalesRevenue) * 100
      : 0;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {t("costing", lang)}
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="erp-btn erp-btn-secondary">
            <HiOutlineDownload /> {t("export", lang)}
          </button>
          <button
            onClick={() => printContent("costing-table")}
            className="erp-btn erp-btn-secondary"
          >
            <HiOutlinePrinter /> {t("print", lang)}
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="erp-btn erp-btn-primary"
          >
            <HiOutlinePlus /> {t("addCostingEntry", lang)}
          </button>
        </div>
      </div>

      {/* Month Filter */}
      <div className="erp-card mb-6">
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="erp-input max-w-xs"
        />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">
            {t("totalProductionCost", lang)}
          </p>
          <p className="text-xl font-bold text-red-600">
            {formatPKR(monthlyTotals.totalProductionCost)}
          </p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">
            {t("totalSalesRevenue", lang)}
          </p>
          <p className="text-xl font-bold text-blue-600">
            {formatPKR(monthlyTotals.totalSalesRevenue)}
          </p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("grossProfit", lang)}</p>
          <p
            className={`text-xl font-bold ${
              monthlyTotals.grossProfit >= 0
                ? "text-emerald-600"
                : "text-red-600"
            }`}
          >
            {formatPKR(monthlyTotals.grossProfit)}
          </p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("profitMargin", lang)}</p>
          <p
            className={`text-xl font-bold ${
              avgProfitMargin >= 0 ? "text-emerald-600" : "text-red-600"
            }`}
          >
            {avgProfitMargin.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Cost Breakdown */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("rawMaterialCost", lang)}</p>
          <p className="text-lg font-bold text-orange-600">
            {formatPKR(monthlyTotals.rawMaterialCost)}
          </p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("laborCost", lang)}</p>
          <p className="text-lg font-bold text-purple-600">
            {formatPKR(monthlyTotals.laborCost)}
          </p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("overheadCost", lang)}</p>
          <p className="text-lg font-bold text-slate-600">
            {formatPKR(monthlyTotals.overheadCost)}
          </p>
        </div>
      </div>

      {/* Daily Costing Table */}
      <div className="erp-card overflow-x-auto" id="costing-table">
        <h2 className="text-lg font-semibold mb-4">
          {t("dailyCostingSheet", lang)}
        </h2>
        <table className="erp-table">
          <thead>
            <tr>
              <th>{t("date", lang)}</th>
              <th>{t("rawMaterialCost", lang)}</th>
              <th>{t("laborCost", lang)}</th>
              <th>{t("overheadCost", lang)}</th>
              <th>{t("totalProductionCost", lang)}</th>
              <th>{t("totalBlocksProduced", lang)}</th>
              <th>{t("costPerBlock", lang)}</th>
              <th>{t("totalSalesRevenue", lang)}</th>
              <th>{t("grossProfit", lang)}</th>
              <th>{t("profitMargin", lang)}</th>
              <th>{t("actions", lang)}</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={11} className="text-center py-8 text-slate-400">
                  {t("noData", lang)}
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.date}</td>
                  <td>{formatPKR(entry.rawMaterialCost)}</td>
                  <td>{formatPKR(entry.laborCost)}</td>
                  <td>{formatPKR(entry.overheadCost)}</td>
                  <td className="font-semibold">
                    {formatPKR(entry.totalProductionCost)}
                  </td>
                  <td>{entry.totalBlocksProduced.toLocaleString()}</td>
                  <td>{formatPKR(entry.costPerBlock)}</td>
                  <td className="text-blue-600">
                    {formatPKR(entry.totalSalesRevenue)}
                  </td>
                  <td
                    className={`font-semibold ${
                      entry.grossProfit >= 0
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                  >
                    {formatPKR(entry.grossProfit)}
                  </td>
                  <td
                    className={
                      entry.profitMargin >= 0
                        ? "text-emerald-600"
                        : "text-red-600"
                    }
                  >
                    {entry.profitMargin.toFixed(1)}%
                  </td>
                  <td>
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    >
                      <HiOutlineTrash />
                    </button>
                  </td>
                </tr>
              ))
            )}
            {entries.length > 0 && (
              <tr className="font-bold bg-slate-50">
                <td>{t("total", lang)}</td>
                <td>{formatPKR(monthlyTotals.rawMaterialCost)}</td>
                <td>{formatPKR(monthlyTotals.laborCost)}</td>
                <td>{formatPKR(monthlyTotals.overheadCost)}</td>
                <td>{formatPKR(monthlyTotals.totalProductionCost)}</td>
                <td>{monthlyTotals.totalBlocksProduced.toLocaleString()}</td>
                <td>-</td>
                <td>{formatPKR(monthlyTotals.totalSalesRevenue)}</td>
                <td
                  className={
                    monthlyTotals.grossProfit >= 0
                      ? "text-emerald-600"
                      : "text-red-600"
                  }
                >
                  {formatPKR(monthlyTotals.grossProfit)}
                </td>
                <td
                  className={
                    avgProfitMargin >= 0
                      ? "text-emerald-600"
                      : "text-red-600"
                  }
                >
                  {avgProfitMargin.toFixed(1)}%
                </td>
                <td></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Costing Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h2 className="text-lg font-semibold">
                {t("addCostingEntry", lang)}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="erp-label">{t("date", lang)} *</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm({ ...form, date: e.target.value })
                  }
                  className="erp-input"
                  required
                />
              </div>

              <div className="border-t pt-4">
                <h3 className="text-sm font-semibold text-slate-600 mb-3">
                  Production Costs
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="erp-label">
                      {t("rawMaterialCost", lang)}
                    </label>
                    <input
                      type="number"
                      value={form.rawMaterialCost || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          rawMaterialCost: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="erp-label">
                      {t("laborCost", lang)}
                    </label>
                    <input
                      type="number"
                      value={form.laborCost || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          laborCost: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="erp-label">
                      {t("overheadCost", lang)}
                    </label>
                    <input
                      type="number"
                      value={form.overheadCost || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          overheadCost: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="0"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="erp-label">
                  {t("totalBlocksProduced", lang)}
                </label>
                <input
                  type="number"
                  value={form.totalBlocksProduced || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      totalBlocksProduced: parseInt(e.target.value) || 0,
                    })
                  }
                  className="erp-input"
                  min="0"
                />
              </div>

              <div className="border-t pt-4">
                <h3 className="text-sm font-semibold text-slate-600 mb-3">
                  Sales
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="erp-label">
                      {t("totalSalesRevenue", lang)}
                    </label>
                    <input
                      type="number"
                      value={form.totalSalesRevenue || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          totalSalesRevenue: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="erp-label">
                      {t("totalBlocksSold", lang)}
                    </label>
                    <input
                      type="number"
                      value={form.totalBlocksSold || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          totalBlocksSold: parseInt(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="0"
                    />
                  </div>
                </div>
              </div>

              {/* Calculated Summary */}
              <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span>{t("totalProductionCost", lang)}:</span>
                  <span className="font-semibold text-red-600">
                    {formatPKR(calculatedTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{t("costPerBlock", lang)}:</span>
                  <span className="font-semibold">
                    {formatPKR(Math.round(calculatedCostPerBlock * 100) / 100)}
                  </span>
                </div>
                <div className="flex justify-between text-sm border-t pt-2">
                  <span>{t("grossProfit", lang)}:</span>
                  <span
                    className={`font-bold text-lg ${
                      calculatedProfit >= 0
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                  >
                    {formatPKR(calculatedProfit)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{t("profitMargin", lang)}:</span>
                  <span
                    className={`font-semibold ${
                      calculatedMargin >= 0
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                  >
                    {calculatedMargin.toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="erp-btn erp-btn-secondary"
                >
                  {t("cancel", lang)}
                </button>
                <button type="submit" className="erp-btn erp-btn-primary">
                  {t("save", lang)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
