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
import { Dealer, Payment, VendorPayment } from "@/lib/types";
import { exportToExcel, formatPKR, getCurrentMonth } from "@/lib/utils";
import toast from "react-hot-toast";
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineDownload,
  HiOutlineCash,
} from "react-icons/hi";

export default function PaymentsPage() {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<"customer" | "vendor">("customer");
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [vendorPayments, setVendorPayments] = useState<VendorPayment[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [filterMethod, setFilterMethod] = useState<"all" | "cash" | "bank">("all");

  const [custForm, setCustForm] = useState({
    dealerId: "",
    dealerName: "",
    date: new Date().toISOString().slice(0, 10),
    amount: 0,
    paymentMethod: "cash" as "cash" | "bank",
    bankName: "",
    chequeNumber: "",
    transactionId: "",
    notes: "",
  });

  const [vendorForm, setVendorForm] = useState({
    vendorName: "",
    date: new Date().toISOString().slice(0, 10),
    amount: 0,
    paymentMethod: "cash" as "cash" | "bank",
    description: "",
  });

  useEffect(() => {
    const unsubDealers = onSnapshot(collection(db, "dealers"), (snap) => {
      setDealers(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Dealer[]
      );
    });
    return () => unsubDealers();
  }, []);

  // Customer payments
  useEffect(() => {
    const monthStart = `${selectedMonth}-01`;
    const monthEnd = `${selectedMonth}-31`;
    const q = query(
      collection(db, "payments"),
      where("date", ">=", monthStart),
      where("date", "<=", monthEnd),
      orderBy("date", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      let data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Payment[];
      if (filterMethod !== "all") {
        data = data.filter((p) => p.paymentMethod === filterMethod);
      }
      setPayments(data);
    });
    return () => unsub();
  }, [selectedMonth, filterMethod]);

  // Vendor payments
  useEffect(() => {
    const monthStart = `${selectedMonth}-01`;
    const monthEnd = `${selectedMonth}-31`;
    const q = query(
      collection(db, "vendorPayments"),
      where("date", ">=", monthStart),
      where("date", "<=", monthEnd),
      orderBy("date", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setVendorPayments(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as VendorPayment[]
      );
    });
    return () => unsub();
  }, [selectedMonth]);

  const handleDealerSelect = (dealerId: string) => {
    const dealer = dealers.find((d) => d.id === dealerId);
    setCustForm({ ...custForm, dealerId, dealerName: dealer?.name || "" });
  };

  const handleCustomerPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custForm.dealerId || custForm.amount <= 0) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      // Record payment
      await addDoc(collection(db, "payments"), {
        ...custForm,
        createdAt: new Date().toISOString(),
      });

      // Add ledger entry (credit for payment)
      await addDoc(collection(db, "ledger"), {
        dealerId: custForm.dealerId,
        dealerName: custForm.dealerName,
        date: custForm.date,
        description: `Payment received (${custForm.paymentMethod === "cash" ? "Cash" : "Bank"})${custForm.chequeNumber ? ` - Cheque: ${custForm.chequeNumber}` : ""}`,
        debit: 0,
        credit: custForm.amount,
        referenceType: "payment",
        referenceId: "",
        createdAt: new Date().toISOString(),
      });

      toast.success("Payment recorded successfully");
      setShowModal(false);
      setCustForm({
        dealerId: "",
        dealerName: "",
        date: new Date().toISOString().slice(0, 10),
        amount: 0,
        paymentMethod: "cash",
        bankName: "",
        chequeNumber: "",
        transactionId: "",
        notes: "",
      });
    } catch {
      toast.error("Error recording payment");
    }
  };

  const handleVendorPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm.vendorName || vendorForm.amount <= 0) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      await addDoc(collection(db, "vendorPayments"), {
        ...vendorForm,
        createdAt: new Date().toISOString(),
      });
      toast.success("Vendor payment recorded");
      setShowModal(false);
      setVendorForm({
        vendorName: "",
        date: new Date().toISOString().slice(0, 10),
        amount: 0,
        paymentMethod: "cash",
        description: "",
      });
    } catch {
      toast.error("Error recording vendor payment");
    }
  };

  const handleDelete = async (id: string, type: "customer" | "vendor") => {
    if (!confirm("Delete this payment?")) return;
    try {
      await deleteDoc(
        doc(db, type === "customer" ? "payments" : "vendorPayments", id)
      );
      toast.success("Payment deleted");
    } catch {
      toast.error("Error deleting payment");
    }
  };

  const handleExport = () => {
    if (activeTab === "customer") {
      const data = payments.map((p) => ({
        Date: p.date,
        Dealer: p.dealerName,
        Amount: p.amount,
        Method: p.paymentMethod,
        "Bank Name": p.bankName || "",
        "Cheque #": p.chequeNumber || "",
        "Txn ID": p.transactionId || "",
        Notes: p.notes,
      }));
      exportToExcel(data, `CustomerPayments_${selectedMonth}`);
    } else {
      const data = vendorPayments.map((p) => ({
        Date: p.date,
        Vendor: p.vendorName,
        Amount: p.amount,
        Method: p.paymentMethod,
        Description: p.description,
      }));
      exportToExcel(data, `VendorPayments_${selectedMonth}`);
    }
    toast.success("Exported to Excel");
  };

  const totalCustomerPayments = payments.reduce((s, p) => s + p.amount, 0);
  const totalCash = payments
    .filter((p) => p.paymentMethod === "cash")
    .reduce((s, p) => s + p.amount, 0);
  const totalBank = payments
    .filter((p) => p.paymentMethod === "bank")
    .reduce((s, p) => s + p.amount, 0);
  const totalVendorPayments = vendorPayments.reduce((s, p) => s + p.amount, 0);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {t("payments", lang)}
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="erp-btn erp-btn-secondary">
            <HiOutlineDownload /> {t("export", lang)}
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="erp-btn erp-btn-primary"
          >
            <HiOutlinePlus />{" "}
            {activeTab === "customer"
              ? t("addPayment", lang)
              : t("addVendorPayment", lang)}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 rounded-lg p-1 mb-6 max-w-md">
        <button
          onClick={() => setActiveTab("customer")}
          className={`flex-1 px-4 py-2 text-sm rounded-lg transition ${
            activeTab === "customer"
              ? "bg-white shadow text-emerald-600 font-medium"
              : "text-slate-600"
          }`}
        >
          <HiOutlineCash className="inline me-1" />
          {t("customerPayments", lang)}
        </button>
        <button
          onClick={() => setActiveTab("vendor")}
          className={`flex-1 px-4 py-2 text-sm rounded-lg transition ${
            activeTab === "vendor"
              ? "bg-white shadow text-emerald-600 font-medium"
              : "text-slate-600"
          }`}
        >
          {t("vendorPayments", lang)}
        </button>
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
          {activeTab === "customer" && (
            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value as typeof filterMethod)}
              className="erp-select max-w-xs"
            >
              <option value="all">{t("all", lang)}</option>
              <option value="cash">{t("cash", lang)}</option>
              <option value="bank">{t("bank", lang)}</option>
            </select>
          )}
        </div>
      </div>

      {/* Summary */}
      {activeTab === "customer" ? (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="erp-card text-center">
            <p className="text-xs text-slate-500">{t("total", lang)}</p>
            <p className="text-2xl font-bold text-emerald-600">
              {formatPKR(totalCustomerPayments)}
            </p>
          </div>
          <div className="erp-card text-center">
            <p className="text-xs text-slate-500">{t("cash", lang)}</p>
            <p className="text-2xl font-bold text-green-600">
              {formatPKR(totalCash)}
            </p>
          </div>
          <div className="erp-card text-center">
            <p className="text-xs text-slate-500">{t("bank", lang)}</p>
            <p className="text-2xl font-bold text-blue-600">
              {formatPKR(totalBank)}
            </p>
          </div>
        </div>
      ) : (
        <div className="erp-card text-center mb-6">
          <p className="text-xs text-slate-500">{t("total", lang)} {t("vendorPayments", lang)}</p>
          <p className="text-2xl font-bold text-red-600">
            {formatPKR(totalVendorPayments)}
          </p>
        </div>
      )}

      {/* Table */}
      <div className="erp-card overflow-x-auto">
        {activeTab === "customer" ? (
          <table className="erp-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{t("date", lang)}</th>
                <th>{t("dealerName", lang)}</th>
                <th>{t("amount", lang)}</th>
                <th>{t("paymentMethod", lang)}</th>
                <th>{t("bankName", lang)}/{t("chequeNumber", lang)}</th>
                <th>{t("notes", lang)}</th>
                <th>{t("actions", lang)}</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    {t("noData", lang)}
                  </td>
                </tr>
              ) : (
                payments.map((p, i) => (
                  <tr key={p.id}>
                    <td className="text-slate-400">{i + 1}</td>
                    <td>{p.date}</td>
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
                    <td className="text-sm text-slate-500">
                      {p.bankName && <span>{p.bankName}</span>}
                      {p.chequeNumber && <span> / {p.chequeNumber}</span>}
                      {p.transactionId && <span> / {p.transactionId}</span>}
                    </td>
                    <td className="text-sm text-slate-500">{p.notes}</td>
                    <td>
                      <button
                        onClick={() => handleDelete(p.id, "customer")}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <HiOutlineTrash />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="erp-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{t("date", lang)}</th>
                <th>{t("vendorName", lang)}</th>
                <th>{t("amount", lang)}</th>
                <th>{t("paymentMethod", lang)}</th>
                <th>{t("description", lang)}</th>
                <th>{t("actions", lang)}</th>
              </tr>
            </thead>
            <tbody>
              {vendorPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    {t("noData", lang)}
                  </td>
                </tr>
              ) : (
                vendorPayments.map((p, i) => (
                  <tr key={p.id}>
                    <td className="text-slate-400">{i + 1}</td>
                    <td>{p.date}</td>
                    <td className="font-medium">{p.vendorName}</td>
                    <td className="font-semibold text-red-600">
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
                    <td className="text-sm">{p.description}</td>
                    <td>
                      <button
                        onClick={() => handleDelete(p.id, "vendor")}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <HiOutlineTrash />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h2 className="text-lg font-semibold">
                {activeTab === "customer"
                  ? t("addPayment", lang)
                  : t("addVendorPayment", lang)}
              </h2>
            </div>
            {activeTab === "customer" ? (
              <form onSubmit={handleCustomerPayment} className="p-6 space-y-4">
                <div>
                  <label className="erp-label">
                    {t("selectDealer", lang)} *
                  </label>
                  <select
                    value={custForm.dealerId}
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
                      value={custForm.date}
                      onChange={(e) =>
                        setCustForm({ ...custForm, date: e.target.value })
                      }
                      className="erp-input"
                      required
                    />
                  </div>
                  <div>
                    <label className="erp-label">
                      {t("amount", lang)} (PKR) *
                    </label>
                    <input
                      type="number"
                      value={custForm.amount || ""}
                      onChange={(e) =>
                        setCustForm({
                          ...custForm,
                          amount: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="1"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="erp-label">
                    {t("paymentMethod", lang)}
                  </label>
                  <select
                    value={custForm.paymentMethod}
                    onChange={(e) =>
                      setCustForm({
                        ...custForm,
                        paymentMethod: e.target.value as "cash" | "bank",
                      })
                    }
                    className="erp-select"
                  >
                    <option value="cash">{t("cash", lang)}</option>
                    <option value="bank">{t("bank", lang)}</option>
                  </select>
                </div>
                {custForm.paymentMethod === "bank" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="erp-label">
                        {t("bankName", lang)}
                      </label>
                      <input
                        type="text"
                        value={custForm.bankName}
                        onChange={(e) =>
                          setCustForm({ ...custForm, bankName: e.target.value })
                        }
                        className="erp-input"
                      />
                    </div>
                    <div>
                      <label className="erp-label">
                        {t("chequeNumber", lang)}
                      </label>
                      <input
                        type="text"
                        value={custForm.chequeNumber}
                        onChange={(e) =>
                          setCustForm({
                            ...custForm,
                            chequeNumber: e.target.value,
                          })
                        }
                        className="erp-input"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="erp-label">
                        {t("transactionId", lang)}
                      </label>
                      <input
                        type="text"
                        value={custForm.transactionId}
                        onChange={(e) =>
                          setCustForm({
                            ...custForm,
                            transactionId: e.target.value,
                          })
                        }
                        className="erp-input"
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="erp-label">{t("notes", lang)}</label>
                  <input
                    type="text"
                    value={custForm.notes}
                    onChange={(e) =>
                      setCustForm({ ...custForm, notes: e.target.value })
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
            ) : (
              <form onSubmit={handleVendorPayment} className="p-6 space-y-4">
                <div>
                  <label className="erp-label">
                    {t("vendorName", lang)} *
                  </label>
                  <input
                    type="text"
                    value={vendorForm.vendorName}
                    onChange={(e) =>
                      setVendorForm({
                        ...vendorForm,
                        vendorName: e.target.value,
                      })
                    }
                    className="erp-input"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="erp-label">{t("date", lang)} *</label>
                    <input
                      type="date"
                      value={vendorForm.date}
                      onChange={(e) =>
                        setVendorForm({ ...vendorForm, date: e.target.value })
                      }
                      className="erp-input"
                      required
                    />
                  </div>
                  <div>
                    <label className="erp-label">
                      {t("amount", lang)} (PKR) *
                    </label>
                    <input
                      type="number"
                      value={vendorForm.amount || ""}
                      onChange={(e) =>
                        setVendorForm({
                          ...vendorForm,
                          amount: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="erp-input"
                      min="1"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="erp-label">
                    {t("paymentMethod", lang)}
                  </label>
                  <select
                    value={vendorForm.paymentMethod}
                    onChange={(e) =>
                      setVendorForm({
                        ...vendorForm,
                        paymentMethod: e.target.value as "cash" | "bank",
                      })
                    }
                    className="erp-select"
                  >
                    <option value="cash">{t("cash", lang)}</option>
                    <option value="bank">{t("bank", lang)}</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label">
                    {t("description", lang)}
                  </label>
                  <input
                    type="text"
                    value={vendorForm.description}
                    onChange={(e) =>
                      setVendorForm({
                        ...vendorForm,
                        description: e.target.value,
                      })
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
