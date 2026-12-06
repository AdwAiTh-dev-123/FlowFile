# FlowFile — Cloud Storage Made Simple

A full-stack **MERN (MongoDB, Express, React, Node.js)** file sharing platform written in clean ESM JavaScript, inspired by Gofile's dark-navy UI.

## Features
- **Instant Drag & Drop Uploads**: Drop files from the homepage for an instant shareable `/d/:shortId` link.
- **QR Code Mobile Sharing**: Scannable QR codes in both the quick-share banner and Share modal.
- **Full File Manager**: Nested folders, rename, move, search, sort, list/grid toggle, and bulk delete.
- **Security & Expiration**: Toggle public/private access, lock folders with passwords, and auto-expire links (`1h`, `24h`, `7d`, `30d`).
- **In-Browser Previews & ZIP Bundles**: Preview images, video/audio (HTTP `Range` seeking), PDFs, and text/code files, or download entire folders as `.zip`.
- **Guest-First + Multi-Account**: Automatic guest workspace with optional account registration/upgrade and account switching.

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   npm run install:all
   ```

2. **Configure environment**:
   ```bash
   cp server/.env.example server/.env
   ```
   Ensure MongoDB (`mongod`) is running locally on `mongodb://127.0.0.1:27017/flowfile` (or update `MONGO_URI` in `server/.env`). Set `SMTP_USER` / `SMTP_PASS` for registration OTP emails and `GOOGLE_CLIENT_ID` for Google Sign-In.

3. **Run development servers** (API `:5000` + Web `:5173`):
   ```bash
   npm run dev
   ```

4. **Run tests & production build**:
   ```bash
   npm test
   npm run build
   ```
