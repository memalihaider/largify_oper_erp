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
} from "firebase/firestore";
import { Dealer } from "@/lib/types";
import { exportToExcel, importFromExcel } from "@/lib/utils";
import toast from "react-hot-toast";
import {
  HiOutlinePlus,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlineSearch,
  HiOutlineDownload,
  HiOutlineUpload,
} from "react-icons/hi";
import Link from "next/link";

export default function DealersPage() {
  const { lang } = useLanguage();
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedDealer, setSelectedDealer] = useState<Dealer | null>(null);
  const [form, setForm] = useState({
    name: "",
    nameUrdu: "",
    city: "",
    phone: "",
    address: "",
    billingType: "monthly" as "daily" | "monthly",
  });

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "dealers"), (snap) => {
      const data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Dealer[];
      setDealers(data);
    });
    return () => unsubscribe();
  }, []);

  const filteredDealers = dealers.filter(
    (d) =>
      d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.phone.includes(searchTerm) ||
      (d.nameUrdu && d.nameUrdu.includes(searchTerm))
  );

  const resetForm = () => {
    setForm({
      name: "",
      nameUrdu: "",
      city: "",
      phone: "",
      address: "",
      billingType: "monthly",
    });
    setEditMode(false);
    setSelectedDealer(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.city) {
      toast.error("Name and City are required");
      return;
    }

    try {
      if (editMode && selectedDealer) {
        await updateDoc(doc(db, "dealers", selectedDealer.id), {
          ...form,
        });
        toast.success("Dealer updated successfully");
      } else {
        await addDoc(collection(db, "dealers"), {
          ...form,
          createdAt: new Date().toISOString(),
        });
        toast.success("Dealer added successfully");
      }
      setShowModal(false);
      resetForm();
    } catch {
      toast.error("Error saving dealer");
    }
  };

  const handleEdit = (dealer: Dealer) => {
    setForm({
      name: dealer.name,
      nameUrdu: dealer.nameUrdu || "",
      city: dealer.city,
      phone: dealer.phone || "",
      address: dealer.address || "",
      billingType: dealer.billingType,
    });
    setSelectedDealer(dealer);
    setEditMode(true);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this dealer?")) return;
    try {
      await deleteDoc(doc(db, "dealers", id));
      toast.success("Dealer deleted");
    } catch {
      toast.error("Error deleting dealer");
    }
  };

  const handleExport = () => {
    const exportData = dealers.map((d) => ({
      Name: d.name,
      "Name (Urdu)": d.nameUrdu,
      City: d.city,
      Phone: d.phone,
      Address: d.address,
      "Billing Type": d.billingType,
    }));
    exportToExcel(exportData, "Dealers");
    toast.success("Exported to Excel");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await importFromExcel(file);
      for (const row of data) {
        await addDoc(collection(db, "dealers"), {
          name: String(row["Name"] || ""),
          nameUrdu: String(row["Name (Urdu)"] || ""),
          city: String(row["City"] || ""),
          phone: String(row["Phone"] || ""),
          address: String(row["Address"] || ""),
          billingType: String(row["Billing Type"] || "monthly"),
          createdAt: new Date().toISOString(),
        });
      }
      toast.success(`${data.length} dealers imported`);
    } catch {
      toast.error("Error importing file");
    }
    e.target.value = "";
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {t("dealers", lang)}
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="erp-btn erp-btn-secondary">
            <HiOutlineDownload /> {t("export", lang)}
          </button>
          <label className="erp-btn erp-btn-secondary cursor-pointer">
            <HiOutlineUpload /> {t("import", lang)}
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImport}
              className="hidden"
            />
          </label>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="erp-btn erp-btn-primary"
          >
            <HiOutlinePlus /> {t("addDealer", lang)}
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="erp-card mb-6">
        <div className="relative">
          <HiOutlineSearch className="absolute inset-s-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={t("search", lang) + "..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="erp-input ps-10"
          />
        </div>
      </div>

      {/* Table */}
      <div className="erp-card overflow-x-auto">
        <table className="erp-table">
          <thead>
            <tr>
              <th>#</th>
              <th>{t("dealerName", lang)}</th>
              <th>{t("dealerNameUrdu", lang)}</th>
              <th>{t("city", lang)}</th>
              <th>{t("phone", lang)}</th>
              <th>{t("billingType", lang)}</th>
              <th>{t("actions", lang)}</th>
            </tr>
          </thead>
          <tbody>
            {filteredDealers.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-400">
                  {t("noData", lang)}
                </td>
              </tr>
            ) : (
              filteredDealers.map((dealer, index) => (
                <tr key={dealer.id}>
                  <td className="text-slate-400">{index + 1}</td>
                  <td className="font-medium">{dealer.name}</td>
                  <td className="font-urdu">{dealer.nameUrdu}</td>
                  <td>{dealer.city}</td>
                  <td>{dealer.phone}</td>
                  <td>
                    <span
                      className={`px-2 py-1 rounded-full text-xs ${
                        dealer.billingType === "daily"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-purple-100 text-purple-700"
                      }`}
                    >
                      {t(
                        dealer.billingType === "daily"
                          ? "dailyBilling"
                          : "monthlyBilling",
                        lang
                      )}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/ledger?dealer=${dealer.id}`}
                        className="text-emerald-600 hover:text-emerald-800 text-sm"
                      >
                        {t("viewLedger", lang)}
                      </Link>
                      <button
                        onClick={() => handleEdit(dealer)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                      >
                        <HiOutlinePencil />
                      </button>
                      <button
                        onClick={() => handleDelete(dealer.id)}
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-100 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h2 className="text-lg font-semibold">
                {editMode ? t("editDealer", lang) : t("addDealer", lang)}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="erp-label">{t("dealerName", lang)} *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    className="erp-input"
                    required
                  />
                </div>
                <div>
                  <label className="erp-label">
                    {t("dealerNameUrdu", lang)}
                  </label>
                  <input
                    type="text"
                    value={form.nameUrdu}
                    onChange={(e) =>
                      setForm({ ...form, nameUrdu: e.target.value })
                    }
                    className="erp-input"
                    dir="rtl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="erp-label">{t("city", lang)} *</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) =>
                      setForm({ ...form, city: e.target.value })
                    }
                    className="erp-input"
                    required
                  />
                </div>
                <div>
                  <label className="erp-label">{t("phone", lang)}</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="erp-input"
                  />
                </div>
              </div>
              <div>
                <label className="erp-label">{t("address", lang)}</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  className="erp-input"
                />
              </div>
              <div>
                <label className="erp-label">{t("billingType", lang)}</label>
                <select
                  value={form.billingType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      billingType: e.target.value as "daily" | "monthly",
                    })
                  }
                  className="erp-select"
                >
                  <option value="monthly">{t("monthlyBilling", lang)}</option>
                  <option value="daily">{t("dailyBilling", lang)}</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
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
