"use client";

import React, { useState } from "react";
import "../globals.css";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    /* trunk-ignore(git-diff-check/error) */
    console.log("Login:", { username, password });   
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-8 rounded-2xl shadow-md w-full max-w-sm"
      >
     <h2 className="text-2xl font-semibold mb-6 text-center dark:text-black placeholder-zinc-400">Login</h2>
         <div className="mb-4">
          <label className="block text-black mb-2" htmlFor="username">
            Username
          </label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full border border-black-300 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:text-black placeholder-zinc-400 dark:placeholder-zinc-500"
            placeholder="Enter your username"
          />
        </div>

        <div className="mb-6">
          <label className="block text-black mb-2" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full border border-black-300 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-black-400 dark:text-black placeholder-zinc-400"
            placeholder="Enter your password"
          />
        </div>

        <button
          type="submit"
          className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
        >
          Sign In
        </button>
      </form>
    </div>
  );
}
