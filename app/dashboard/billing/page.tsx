"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/translations";
import { db } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { Bill, Dealer, DispatchEntry } from "@/lib/types";
import { exportToExcel, formatPKR, getCurrentMonth, printContent } from "@/lib/utils";
import toast from "react-hot-toast";
import {
  HiOutlineDocumentText,
  HiOutlineDownload,
  HiOutlinePrinter,
  HiOutlineTrash,
  HiOutlineEye,
} from "react-icons/hi";

export default function BillingPage() {
  const { lang } = useLanguage();
  const [bills, setBills] = useState<Bill[]>([]);
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [filterType, setFilterType] = useState<"all" | "daily" | "monthly">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "paid" | "partial">("all");
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    const unsubDealers = onSnapshot(collection(db, "dealers"), (snap) => {
      setDealers(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Dealer[]
      );
    });
    return () => unsubDealers();
  }, []);

  useEffect(() => {
    const monthStart = `${selectedMonth}-01`;
    const monthEnd = `${selectedMonth}-31`;
    const q = query(
      collection(db, "bills"),
      where("date", ">=", monthStart),
      where("date", "<=", monthEnd)
    );

    const unsub = onSnapshot(q, (snap) => {
      let data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Bill[];

      if (filterType !== "all") {
        data = data.filter((b) => b.billType === filterType);
      }
      if (filterStatus !== "all") {
        data = data.filter((b) => b.status === filterStatus);
      }

      setBills(data);
    });

    return () => unsub();
  }, [selectedMonth, filterType, filterStatus]);

  const generateMonthlyBills = async () => {
    const monthlyDealers = dealers.filter((d) => d.billingType === "monthly");
    if (monthlyDealers.length === 0) {
      toast.error("No monthly billing dealers found");
      return;
    }

    const monthStart = `${selectedMonth}-01`;
    const monthEnd = `${selectedMonth}-31`;

    let generated = 0;
    for (const dealer of monthlyDealers) {
      // Get all dispatches for this dealer in the month
      const dispatchQuery = query(
        collection(db, "dispatches"),
        where("dealerId", "==", dealer.id),
        where("date", ">=", monthStart),
        where("date", "<=", monthEnd)
      );
      const dispatchSnap = await getDocs(dispatchQuery);
      const dispatchEntries = dispatchSnap.docs.map((d) => d.data()) as DispatchEntry[];

      if (dispatchEntries.length === 0) continue;

      // Check if monthly bill already exists
      const existingBillQuery = query(
        collection(db, "bills"),
        where("dealerId", "==", dealer.id),
        where("billType", "==", "monthly"),
        where("periodFrom", "==", monthStart),
        where("periodTo", "==", monthEnd)
      );
      const existingSnap = await getDocs(existingBillQuery);
      if (!existingSnap.empty) continue;

      const items = dispatchEntries.map((d) => ({
        date: d.date,
        blockType: d.blockType,
        quantity: d.quantity,
        rate: d.ratePerBlock,
        amount: d.totalAmount,
      }));

      const totalQuantity = items.reduce((sum, it) => sum + it.quantity, 0);
      const totalAmount = items.reduce((sum, it) => sum + it.amount, 0);
      const billNumber = `MB-${selectedMonth.replace("-", "")}-${dealer.id.slice(0, 4)}`;

      await addDoc(collection(db, "bills"), {
        billNumber,
        dealerId: dealer.id,
        dealerName: dealer.name,
        billType: "monthly",
        date: monthEnd,
        periodFrom: monthStart,
        periodTo: monthEnd,
        items,
        totalQuantity,
        totalAmount,
        status: "pending",
        paidAmount: 0,
        createdAt: new Date().toISOString(),
      });
      generated++;
    }

    if (generated > 0) {
      toast.success(`${generated} monthly bills generated`);
    } else {
      toast.error("No new bills to generate (already exist or no dispatches)");
    }
  };

  const handleStatusUpdate = async (bill: Bill, status: "pending" | "paid" | "partial") => {
    try {
      await updateDoc(doc(db, "bills", bill.id), { status });
      toast.success("Bill status updated");
    } catch {
      toast.error("Error updating status");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this bill?")) return;
    try {
      await deleteDoc(doc(db, "bills", id));
      toast.success("Bill deleted");
    } catch {
      toast.error("Error deleting bill");
    }
  };

  const handleExport = () => {
    const data = bills.map((b) => ({
      "Bill #": b.billNumber,
      Dealer: b.dealerName,
      Type: b.billType,
      Date: b.date,
      "Total Qty": b.totalQuantity,
      "Total Amount": b.totalAmount,
      "Paid Amount": b.paidAmount,
      Status: b.status,
    }));
    exportToExcel(data, `Bills_${selectedMonth}`);
    toast.success("Exported to Excel");
  };

  const totalBillAmount = bills.reduce((s, b) => s + b.totalAmount, 0);
  const totalPaid = bills.reduce((s, b) => s + b.paidAmount, 0);

  const statusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "bg-green-100 text-green-700";
      case "partial":
        return "bg-yellow-100 text-yellow-700";
      default:
        return "bg-red-100 text-red-700";
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {t("billing", lang)}
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="erp-btn erp-btn-secondary">
            <HiOutlineDownload /> {t("export", lang)}
          </button>
          <button
            onClick={generateMonthlyBills}
            className="erp-btn erp-btn-primary"
          >
            <HiOutlineDocumentText /> {t("generateMonthlyBills", lang)}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="erp-card mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="erp-input max-w-xs"
          />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as typeof filterType)}
            className="erp-select max-w-xs"
          >
            <option value="all">{t("all", lang)} {t("billType", lang)}</option>
            <option value="daily">{t("dailyBill", lang)}</option>
            <option value="monthly">{t("monthlyBill", lang)}</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
            className="erp-select max-w-xs"
          >
            <option value="all">{t("all", lang)} {t("status", lang)}</option>
            <option value="pending">{t("pending", lang)}</option>
            <option value="paid">{t("paid", lang)}</option>
            <option value="partial">{t("partial", lang)}</option>
          </select>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("total", lang)} {t("billing", lang)}</p>
          <p className="text-2xl font-bold text-slate-800">{formatPKR(totalBillAmount)}</p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("paidAmount", lang)}</p>
          <p className="text-2xl font-bold text-emerald-600">{formatPKR(totalPaid)}</p>
        </div>
        <div className="erp-card text-center">
          <p className="text-xs text-slate-500">{t("outstandingAmount", lang)}</p>
          <p className="text-2xl font-bold text-red-600">{formatPKR(totalBillAmount - totalPaid)}</p>
        </div>
      </div>

      {/* Bills Table */}
      <div className="erp-card overflow-x-auto">
        <table className="erp-table">
          <thead>
            <tr>
              <th>{t("billNumber", lang)}</th>
              <th>{t("dealerName", lang)}</th>
              <th>{t("billType", lang)}</th>
              <th>{t("date", lang)}</th>
              <th>{t("totalQuantity", lang)}</th>
              <th>{t("totalAmount", lang)}</th>
              <th>{t("paidAmount", lang)}</th>
              <th>{t("status", lang)}</th>
              <th>{t("actions", lang)}</th>
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-8 text-slate-400">
                  {t("noData", lang)}
                </td>
              </tr>
            ) : (
              bills.map((bill) => (
                <tr key={bill.id}>
                  <td className="font-mono text-sm">{bill.billNumber}</td>
                  <td className="font-medium">{bill.dealerName}</td>
                  <td>
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        bill.billType === "daily"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-purple-100 text-purple-700"
                      }`}
                    >
                      {t(bill.billType === "daily" ? "dailyBill" : "monthlyBill", lang)}
                    </span>
                  </td>
                  <td>{bill.date}</td>
                  <td>{bill.totalQuantity?.toLocaleString()}</td>
                  <td className="font-semibold">{formatPKR(bill.totalAmount)}</td>
                  <td className="text-emerald-600">{formatPKR(bill.paidAmount)}</td>
                  <td>
                    <select
                      value={bill.status}
                      onChange={(e) =>
                        handleStatusUpdate(bill, e.target.value as "pending" | "paid" | "partial")
                      }
                      className={`px-2 py-1 rounded-full text-xs border-0 cursor-pointer ${statusColor(bill.status)}`}
                    >
                      <option value="pending">{t("pending", lang)}</option>
                      <option value="paid">{t("paid", lang)}</option>
                      <option value="partial">{t("partial", lang)}</option>
                    </select>
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setSelectedBill(bill);
                          setShowDetail(true);
                        }}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                      >
                        <HiOutlineEye />
                      </button>
                      <button
                        onClick={() => handleDelete(bill.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <HiOutlineTrash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Bill Detail Modal */}
      {showDetail && selectedBill && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {t("billDetails", lang)} - {selectedBill.billNumber}
              </h2>
              <button
                onClick={() => printContent("bill-detail-content")}
                className="erp-btn erp-btn-secondary"
              >
                <HiOutlinePrinter /> {t("print", lang)}
              </button>
            </div>
            <div className="p-6" id="bill-detail-content">
              {/* Bill Header */}
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold">BuildBlock Pvt Ltd</h1>
                <p className="text-sm text-slate-500">
                  Concrete Block Manufacturer & Supplier
                </p>
                <div className="mt-4 flex justify-between text-sm">
                  <div className="text-start">
                    <p>
                      <strong>{t("dealerName", lang)}:</strong>{" "}
                      {selectedBill.dealerName}
                    </p>
                    <p>
                      <strong>{t("billType", lang)}:</strong>{" "}
                      {t(selectedBill.billType === "daily" ? "dailyBill" : "monthlyBill", lang)}
                    </p>
                  </div>
                  <div className="text-end">
                    <p>
                      <strong>{t("billNumber", lang)}:</strong>{" "}
                      {selectedBill.billNumber}
                    </p>
                    <p>
                      <strong>{t("date", lang)}:</strong> {selectedBill.date}
                    </p>
                    {selectedBill.billType === "monthly" && (
                      <p>
                        <strong>{t("periodFrom", lang)}:</strong>{" "}
                        {selectedBill.periodFrom} - {selectedBill.periodTo}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Bill Items */}
              <table className="erp-table mb-6">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t("date", lang)}</th>
                    <th>{t("blockType", lang)}</th>
                    <th>{t("quantity", lang)}</th>
                    <th>{t("ratePerBlock", lang)}</th>
                    <th>{t("amount", lang)}</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedBill.items?.map((item, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{item.date}</td>
                      <td>{item.blockType}</td>
                      <td>{item.quantity}</td>
                      <td>{formatPKR(item.rate)}</td>
                      <td className="font-semibold">{formatPKR(item.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-slate-50">
                    <td colSpan={3}>{t("total", lang)}</td>
                    <td>{selectedBill.totalQuantity}</td>
                    <td></td>
                    <td className="text-emerald-600">
                      {formatPKR(selectedBill.totalAmount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Bill Footer */}
              <div className="flex justify-between border-t pt-4">
                <div>
                  <p className="text-sm">
                    <strong>{t("status", lang)}:</strong>{" "}
                    <span className={`px-2 py-1 rounded-full text-xs ${statusColor(selectedBill.status)}`}>
                      {t(selectedBill.status, lang)}
                    </span>
                  </p>
                  <p className="text-sm mt-2">
                    <strong>{t("paidAmount", lang)}:</strong>{" "}
                    {formatPKR(selectedBill.paidAmount)}
                  </p>
                </div>
                <div className="text-end">
                  <p className="text-lg font-bold">
                    {t("balance", lang)}: {formatPKR(selectedBill.totalAmount - selectedBill.paidAmount)}
                  </p>
                </div>
              </div>
            </div>
            <div className="p-6 border-t flex justify-end">
              <button
                onClick={() => setShowDetail(false)}
                className="erp-btn erp-btn-secondary"
              >
                {t("close", lang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
