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
} from "firebase/firestore";
import { Dealer, DispatchEntry } from "@/lib/types";
import {
  exportToExcel,
  formatPKR,
  getToday,
  getCurrentMonth,
  printContent,
} from "@/lib/utils";
import toast from "react-hot-toast";
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineDownload,
  HiOutlinePrinter,
  HiOutlineCalendar,
} from "react-icons/hi";

const BLOCK_TYPES = [
  "4 inch Block",
  "6 inch Block",
  "8 inch Block",
  "Solid Block",
  "Hollow Block",
  "Paver Block",
];

export default function DispatchPage() {
  const { lang } = useLanguage();
  const [dispatches, setDispatches] = useState<DispatchEntry[]>([]);
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [viewMode, setViewMode] = useState<"daily" | "monthly">("daily");
  const [filterDealer, setFilterDealer] = useState("");
  const [form, setForm] = useState({
    dealerId: "",
    dealerName: "",
    date: getToday(),
    blockType: BLOCK_TYPES[0],
    quantity: 0,
    ratePerBlock: 0,
    vehicleNumber: "",
    notes: "",
  });

  useEffect(() => {
    const unsubDealers = onSnapshot(collection(db, "dealers"), (snap) => {
      setDealers(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Dealer[]
      );
    });
    return () => unsubDealers();
  }, []);

  // Real-time dispatches based on view mode
  useEffect(() => {
    let q;
    if (viewMode === "daily") {
      q = query(
        collection(db, "dispatches"),
        where("date", "==", selectedDate)
      );
    } else {
      const monthStart = `${selectedMonth}-01`;
      const monthEnd = `${selectedMonth}-31`;
      q = query(
        collection(db, "dispatches"),
        where("date", ">=", monthStart),
        where("date", "<=", monthEnd)
      );
    }

    const unsub = onSnapshot(q, (snap) => {
      let data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as DispatchEntry[];

      if (filterDealer) {
        data = data.filter((d) => d.dealerId === filterDealer);
      }

      // Sort client-side to avoid composite index requirement
      if (viewMode === "daily") {
        data.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
      } else {
        data.sort((a, b) => a.date.localeCompare(b.date));
      }

      setDispatches(data);
    });

    return () => unsub();
  }, [viewMode, selectedDate, selectedMonth, filterDealer]);

  const handleDealerSelect = (dealerId: string) => {
    const dealer = dealers.find((d) => d.id === dealerId);
    setForm({
      ...form,
      dealerId,
      dealerName: dealer?.name || "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.dealerId || form.quantity <= 0 || form.ratePerBlock <= 0) {
      toast.error("Please fill all required fields");
      return;
    }

    const totalAmount = form.quantity * form.ratePerBlock;

    try {
      // Add dispatch
      await addDoc(collection(db, "dispatches"), {
        dealerId: form.dealerId,
        dealerName: form.dealerName,
        date: form.date,
        blockType: form.blockType,
        quantity: form.quantity,
        ratePerBlock: form.ratePerBlock,
        totalAmount,
        vehicleNumber: form.vehicleNumber,
        notes: form.notes,
        createdAt: new Date().toISOString(),
      });

      // Add ledger entry (debit for dispatch)
      await addDoc(collection(db, "ledger"), {
        dealerId: form.dealerId,
        dealerName: form.dealerName,
        date: form.date,
        description: `Dispatch: ${form.quantity} x ${form.blockType}`,
        debit: totalAmount,
        credit: 0,
        referenceType: "dispatch",
        referenceId: "",
        createdAt: new Date().toISOString(),
      });

      // Auto-generate daily bill for daily-billing dealers
      const dealer = dealers.find((d) => d.id === form.dealerId);
      if (dealer?.billingType === "daily") {
        const billNumber = `DB-${Date.now()}`;
        await addDoc(collection(db, "bills"), {
          billNumber,
          dealerId: form.dealerId,
          dealerName: form.dealerName,
          billType: "daily",
          date: form.date,
          periodFrom: form.date,
          periodTo: form.date,
          items: [
            {
              date: form.date,
              blockType: form.blockType,
              quantity: form.quantity,
              rate: form.ratePerBlock,
              amount: totalAmount,
            },
          ],
          totalQuantity: form.quantity,
          totalAmount,
          status: "pending",
          paidAmount: 0,
          createdAt: new Date().toISOString(),
        });
      }

      toast.success("Dispatch recorded successfully");
      setShowModal(false);
      setForm({
        dealerId: "",
        dealerName: "",
        date: getToday(),
        blockType: BLOCK_TYPES[0],
        quantity: 0,
        ratePerBlock: 0,
        vehicleNumber: "",
        notes: "",
      });
    } catch {
      toast.error("Error saving dispatch");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this dispatch entry?")) return;
    try {
      await deleteDoc(doc(db, "dispatches", id));
      toast.success("Dispatch deleted");
    } catch {
      toast.error("Error deleting dispatch");
    }
  };

  const handleExport = () => {
    const data = dispatches.map((d) => ({
      Date: d.date,
      Dealer: d.dealerName,
      "Block Type": d.blockType,
      Quantity: d.quantity,
      "Rate/Block": d.ratePerBlock,
      "Total Amount": d.totalAmount,
      Vehicle: d.vehicleNumber,
      Notes: d.notes,
    }));
    exportToExcel(
      data,
      `Dispatches_${viewMode === "daily" ? selectedDate : selectedMonth}`
    );
    toast.success("Exported to Excel");
  };

  const totalQty = dispatches.reduce((sum, d) => sum + d.quantity, 0);
  const totalAmt = dispatches.reduce((sum, d) => sum + d.totalAmount, 0);

  // Monthly summary by dealer
  const monthlySummary = React.useMemo(() => {
    if (viewMode !== "monthly") return [];
    const summary: Record<
      string,
      { dealerName: string; totalQty: number; totalAmt: number; days: number }
    > = {};
    dispatches.forEach((d) => {
      if (!summary[d.dealerId]) {
        summary[d.dealerId] = {
          dealerName: d.dealerName,
          totalQty: 0,
          totalAmt: 0,
          days: 0,
        };
      }
      summary[d.dealerId].totalQty += d.quantity;
      summary[d.dealerId].totalAmt += d.totalAmount;
      summary[d.dealerId].days += 1;
    });
    return Object.entries(summary).map(([id, data]) => ({ dealerId: id, ...data }));
  }, [dispatches, viewMode]);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {t("dispatch", lang)}
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="erp-btn erp-btn-secondary">
            <HiOutlineDownload /> {t("export", lang)}
          </button>
          <button
            onClick={() => printContent("dispatch-table")}
            className="erp-btn erp-btn-secondary"
          >
            <HiOutlinePrinter /> {t("print", lang)}
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="erp-btn erp-btn-primary"
          >
            <HiOutlinePlus /> {t("addDispatch", lang)}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="erp-card mb-6">
        <div className="flex flex-wrap items-center gap-4">
          {/* View Toggle */}
          <div className="flex bg-slate-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode("daily")}
              className={`px-4 py-2 text-sm rounded-lg transition ${
                viewMode === "daily"
                  ? "bg-white shadow text-emerald-600 font-medium"
                  : "text-slate-600"
              }`}
            >
              <HiOutlineCalendar className="inline me-1" />
              {t("daily", lang)}
            </button>
            <button
              onClick={() => setViewMode("monthly")}
              className={`px-4 py-2 text-sm rounded-lg transition ${
                viewMode === "monthly"
                  ? "bg-white shadow text-emerald-600 font-medium"
                  : "text-slate-600"
              }`}
            >
              {t("monthly", lang)}
            </button>
          </div>

          {/* Date/Month picker */}
          {viewMode === "daily" ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="erp-input max-w-xs"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="erp-input max-w-xs"
            />
          )}

          {/* Dealer filter */}
          <select
            value={filterDealer}
            onChange={(e) => setFilterDealer(e.target.value)}
            className="erp-select max-w-xs"
          >
            <option value="">{t("all", lang)} {t("dealers", lang)}</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("totalQuantity", lang)}</p>
          <p className="text-2xl font-bold text-slate-800">{totalQty.toLocaleString()}</p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("totalAmount", lang)}</p>
          <p className="text-2xl font-bold text-emerald-600">{formatPKR(totalAmt)}</p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("todayDispatches", lang)}</p>
          <p className="text-2xl font-bold text-slate-800">{dispatches.length}</p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("dealers", lang)}</p>
          <p className="text-2xl font-bold text-slate-800">
            {new Set(dispatches.map((d) => d.dealerId)).size}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="erp-card overflow-x-auto" id="dispatch-table">
        {viewMode === "daily" ? (
          <table className="erp-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{t("dealerName", lang)}</th>
                <th>{t("blockType", lang)}</th>
                <th>{t("quantity", lang)}</th>
                <th>{t("ratePerBlock", lang)}</th>
                <th>{t("totalAmount", lang)}</th>
                <th>{t("vehicleNumber", lang)}</th>
                <th>{t("actions", lang)}</th>
              </tr>
            </thead>
            <tbody>
              {dispatches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    {t("noData", lang)}
                  </td>
                </tr>
              ) : (
                dispatches.map((d, i) => (
                  <tr key={d.id}>
                    <td className="text-slate-400">{i + 1}</td>
                    <td className="font-medium">{d.dealerName}</td>
                    <td>{d.blockType}</td>
                    <td>{d.quantity.toLocaleString()}</td>
                    <td>{formatPKR(d.ratePerBlock)}</td>
                    <td className="font-semibold text-emerald-600">
                      {formatPKR(d.totalAmount)}
                    </td>
                    <td>{d.vehicleNumber}</td>
                    <td>
                      <button
                        onClick={() => handleDelete(d.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <HiOutlineTrash />
                      </button>
                    </td>
                  </tr>
                ))
              )}
              {dispatches.length > 0 && (
                <tr className="font-bold bg-slate-50">
                  <td colSpan={3}>{t("total", lang)}</td>
                  <td>{totalQty.toLocaleString()}</td>
                  <td></td>
                  <td className="text-emerald-600">{formatPKR(totalAmt)}</td>
                  <td colSpan={2}></td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          /* Monthly Summary */
          <>
            <h2 className="text-lg font-semibold mb-4">
              {t("monthlyDispatch", lang)}
            </h2>
            <table className="erp-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t("dealerName", lang)}</th>
                  <th>{t("totalQuantity", lang)}</th>
                  <th>{t("totalAmount", lang)}</th>
                  <th>Dispatch Days</th>
                </tr>
              </thead>
              <tbody>
                {monthlySummary.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-slate-400">
                      {t("noData", lang)}
                    </td>
                  </tr>
                ) : (
                  monthlySummary.map((s, i) => (
                    <tr key={s.dealerId}>
                      <td className="text-slate-400">{i + 1}</td>
                      <td className="font-medium">{s.dealerName}</td>
                      <td>{s.totalQty.toLocaleString()}</td>
                      <td className="font-semibold text-emerald-600">
                        {formatPKR(s.totalAmt)}
                      </td>
                      <td>{s.days}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </>
        )}
      </div>

      {/* Add Dispatch Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h2 className="text-lg font-semibold">
                {t("addDispatch", lang)}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="erp-label">
                  {t("selectDealer", lang)} *
                </label>
                <select
                  value={form.dealerId}
                  onChange={(e) => handleDealerSelect(e.target.value)}
                  className="erp-select"
                  required
                >
                  <option value="">{t("selectDealer", lang)}</option>
                  {dealers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} - {d.city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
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
                <div>
                  <label className="erp-label">{t("blockType", lang)} *</label>
                  <select
                    value={form.blockType}
                    onChange={(e) =>
                      setForm({ ...form, blockType: e.target.value })
                    }
                    className="erp-select"
                  >
                    {BLOCK_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="erp-label">{t("quantity", lang)} *</label>
                  <input
                    type="number"
                    value={form.quantity || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        quantity: parseInt(e.target.value) || 0,
                      })
                    }
                    className="erp-input"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label className="erp-label">
                    {t("ratePerBlock", lang)} (PKR) *
                  </label>
                  <input
                    type="number"
                    value={form.ratePerBlock || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        ratePerBlock: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="erp-input"
                    min="0"
                    step="0.5"
                    required
                  />
                </div>
              </div>

              {/* Calculated Total */}
              <div className="bg-emerald-50 rounded-lg p-4 text-center">
                <p className="text-sm text-emerald-600">
                  {t("totalAmount", lang)}
                </p>
                <p className="text-2xl font-bold text-emerald-700">
                  {formatPKR(form.quantity * form.ratePerBlock)}
                </p>
              </div>

              <div>
                <label className="erp-label">{t("vehicleNumber", lang)}</label>
                <input
                  type="text"
                  value={form.vehicleNumber}
                  onChange={(e) =>
                    setForm({ ...form, vehicleNumber: e.target.value })
                  }
                  className="erp-input"
                  placeholder="e.g., LEA-1234"
                />
              </div>

              <div>
                <label className="erp-label">{t("notes", lang)}</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  className="erp-input"
                />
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
