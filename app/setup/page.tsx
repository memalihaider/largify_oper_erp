"use client";

import React, { useState } from "react";
import { auth } from "@/lib/firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";

const TEST_ACCOUNTS = [
  {
    email: "admin@buildblock.pk",
    password: "Admin@123",
    role: "Admin",
  },
  {
    email: "accounts@buildblock.pk",
    password: "Accounts@123",
    role: "Accounts",
  },
  {
    email: "manager@buildblock.pk",
    password: "Manager@123",
    role: "Manager",
  },
];

export default function SetupPage() {
  const [results, setResults] = useState<
    { email: string; status: "idle" | "success" | "exists" | "error"; message: string }[]
  >(TEST_ACCOUNTS.map((a) => ({ email: a.email, status: "idle", message: "" })));
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  const createAccounts = async () => {
    setRunning(true);
    const updated = [...results];

    for (let i = 0; i < TEST_ACCOUNTS.length; i++) {
      const account = TEST_ACCOUNTS[i];
      try {
        await createUserWithEmailAndPassword(auth, account.email, account.password);
        updated[i] = { email: account.email, status: "success", message: "Created successfully" };
      } catch (err: unknown) {
        const code = (err as { code?: string }).code;
        if (code === "auth/email-already-in-use") {
          updated[i] = { email: account.email, status: "exists", message: "Already exists" };
        } else {
          updated[i] = { email: account.email, status: "error", message: String(err) };
        }
      }
      setResults([...updated]);
    }

    setRunning(false);
    setDone(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-lg p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-500 rounded-2xl mb-4">
            <span className="text-2xl font-bold text-white">BB</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">
            BuildBlock ERP — Setup
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            Create test Firebase Authentication accounts
          </p>
        </div>

        {/* Accounts table */}
        <div className="space-y-3 mb-8">
          {TEST_ACCOUNTS.map((account, i) => {
            const result = results[i];
            const statusStyle =
              result.status === "success"
                ? "bg-green-50 border-green-200"
                : result.status === "exists"
                ? "bg-yellow-50 border-yellow-200"
                : result.status === "error"
                ? "bg-red-50 border-red-200"
                : "bg-slate-50 border-slate-200";

            const badge =
              result.status === "success"
                ? "bg-green-100 text-green-700"
                : result.status === "exists"
                ? "bg-yellow-100 text-yellow-700"
                : result.status === "error"
                ? "bg-red-100 text-red-700"
                : "bg-slate-100 text-slate-600";

            return (
              <div
                key={account.email}
                className={`border rounded-xl p-4 transition-colors ${statusStyle}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-slate-800">
                    {account.role}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${badge}`}>
                    {result.status === "idle"
                      ? "Pending"
                      : result.status === "success"
                      ? "✓ Created"
                      : result.status === "exists"
                      ? "Already exists"
                      : "Error"}
                  </span>
                </div>
                <div className="text-sm text-slate-600">
                  <span className="font-mono">{account.email}</span>
                </div>
                <div className="text-sm text-slate-500">
                  Password:{" "}
                  <span className="font-mono font-medium">{account.password}</span>
                </div>
                {result.message && result.status === "error" && (
                  <p className="text-xs text-red-600 mt-1">{result.message}</p>
                )}
              </div>
            );
          })}
        </div>

        <button
          onClick={createAccounts}
          disabled={running || done}
          className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors"
        >
          {running
            ? "Creating accounts..."
            : done
            ? "✓ Setup Complete"
            : "Create Test Accounts in Firebase"}
        </button>

        {done && (
          <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
            <p className="text-sm font-semibold text-emerald-700 mb-1">
              Setup complete!
            </p>
            <p className="text-xs text-emerald-600">
              Go to{" "}
              <a href="/" className="underline font-medium">
                /
              </a>{" "}
              and log in with any account above.
            </p>
          </div>
        )}

        <p className="text-xs text-slate-400 text-center mt-4">
          This page is for initial setup only. Remove it before going to production.
        </p>
      </div>
    </div>
  );
}
