/** Base URL of the API (REST, Socket.IO and `/uploads/*`), without a trailing slash. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
