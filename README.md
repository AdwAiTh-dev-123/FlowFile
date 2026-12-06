<div align="center">

# FlowFile

### Cloud storage and instant file sharing — zero friction required.

**[Try the Live App →](https://your-live-app-url.vercel.app)**

[![React](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Supabase](https://img.shields.io/badge/Supabase_Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-zinc?style=flat-square)](LICENSE)

[Features](#-features) • [How It Works](#-how-it-works) • [Security](#-security-by-default) • [Run Locally](#-run-locally)

</div>

---

## Why FlowFile?

Sharing files shouldn't force you through sign-up walls, clunky email attachments, or bloated cloud drives. **FlowFile** lets you drop files and get a shareable link and QR code in seconds—while giving you full folder organization, password locks, link expiration, and in-browser media previews whenever you need them.

Use the **[hosted app](https://your-live-app-url.vercel.app)** right away, or fork and self-host your own instance.

---

## ✨ Features

### ⚡ Zero-Friction Sharing
- **Upload Without Signing Up:** Drag and drop up to 20 files at once and get a short link + shareable folder immediately.
- **Instant QR Code Handoff:** Every shared file and folder generates a scannable QR code so you can transfer files straight to your phone.
- **One-Click ZIP Downloads:** Recipients can download individual files or package an entire shared folder into a single streamed `.zip` archive.

### 🔒 Privacy & Link Controls
- **Password Protection:** Lock any shared file or folder behind a password before sharing.
- **Auto-Expiring Links:** Set links to expire automatically after `1 hour`, `24 hours`, `7 days`, `30 days`, or `Never`. Expired items become inaccessible immediately and are purged automatically.
- **Public & Private Visibility:** Keep files private in your workspace and toggle public links on or off whenever you want.

### 🎬 Built-In Media & File Previews
- **Stream Video & Audio:** Watch videos and listen to audio directly in the browser with seeking support.
- **Inspect Documents & Code:** View images, embedded PDFs, and plain-text or code files inline before downloading.
- **Full Folder Workspace:** Create nested folders, rename or move files, track download counts, and switch between multiple saved accounts.

### 👤 Seamless Account Sync
- **Guest-to-Account Upgrade:** Upload first as a guest, then verify via **6-digit Email OTP** or **Google Sign-In** to keep your files permanently synced.

---

## 🧭 How It Works

1. **Drop & Scan** — Drag files into the dropzone. Every upload is automatically screened for unsafe executables and malware signatures.
2. **Lock & Share** — Copy your instant short link or scan the QR code. Optionally add a password or set an expiration timer.
3. **Preview & Download** — Recipients preview images, video, audio, PDFs, or text right in the browser, or grab the whole folder as a ZIP.

---

## 🛡️ Security by Default

- **Executable & Binary Shield:** Blocks dangerous executable extensions (`.exe`, `.dll`, `.bat`, `.ps1`, `.sh`, `.jar`, etc.) and inspects magic bytes to catch disguised binaries and scripts.
- **Malware Signature Scanning:** Screens uploads for EICAR test signatures and supports optional ClamAV (`ENABLE_CLAMAV=true`) scanning.
- **Sandboxed Previews:** Active web formats like HTML and SVG are served inside a sandboxed `Content-Security-Policy`.
- **Rate Limiting:** Built-in sliding-window rate limits across API, upload, auth, and OTP endpoints.

---

## 🛠️ Run Locally

**Requirements:** Node.js 18+ and a MongoDB instance.

```bash
git clone https://github.com/AdwAiTh-dev-123/FlowFile.git
cd FlowFile
npm run install:all

cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set `MONGO_URI` and `JWT_SECRET` in `server/.env`, then start both frontend and backend:

```bash
npm run dev
```

Open `http://localhost:5173`.

> **Production / Optional Services:** Check `server/.env.example` and `client/.env.example` to wire up **Supabase Storage** (`STORAGE_DRIVER=supabase`), **Email OTP** (`SMTP_*`), **Google OAuth** (`GOOGLE_CLIENT_ID`), or **Vercel + Render** deployment (`VITE_API_URL` & `CLIENT_URL`).

---

## 📄 License

MIT — fork, modify, and self-host freely. See [LICENSE](LICENSE) for details.
