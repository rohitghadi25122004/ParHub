📘 SIMPLE PRD — LAN Office Hub (No Login System)
Project Name

LAN Hub
(Rename anytime)

1. 🎯 Objective

Create a local network web platform for small offices (≤10 users) that enables:

File sharing

Group chat

Internal announcements

Simple profiles

Zero authentication

Accessible via browser on LAN.

2. 👥 Users
User Type: Member

No accounts

No passwords

No roles

Identity = Display Name

On first visit, user sets name.

Stored locally (browser + server).

3. 🏗️ System Architecture
Browser
   ↓
LAN
   ↓
Node.js Server
   ↓
SQLite + File Storage


Single server PC.

4. 🔑 Core Features
4.1 Identity (Name System)
Purpose

Identify users without login.

Requirements

First visit → "Enter Your Name"

Saved in browser (localStorage)

Synced to server

Editable in profile

Flow
Open → Enter Name → Dashboard

4.2 Dashboard
Purpose

Main hub.

Components

Welcome: "Hi, Ro 👋"

Quick actions

Recent files

Latest messages

4.3 File Sharing
Features

Upload files

Download files

Delete own uploads

Public shared folder

Search

Rules

Files tagged with uploader name

Max size configurable

Preview (PDF/images)

4.4 Group Chat
Features

One main room

Real-time messages

Username tag

File sharing

Message history

No private chat (keeps it simple).

4.5 Profile (Optional)
Features

Edit display name

Change avatar (optional)

View uploads

Clear local data

5. 🧭 Navigation & UX
5.1 Navigation Bar

Minimal top bar:

🏠 Home | 📁 Files | 💬 Chat | 👤 Profile


Mobile → Menu.

5.2 UX Principles

One-click access

No forms except name

Big buttons

Auto-save

No reload delays

6. 🧑‍💻 Technology Stack
Backend
Layer	Tech
Server	Node.js + Express
Realtime	Socket.IO
DB	SQLite
Upload	Multer
Storage	Local FS
Frontend
Layer	Tech
UI	HTML + Tailwind
JS	Vanilla / Alpine
State	localStorage
7. 📂 Data Models
User (Temporary Identity)
{
  id: UUID,
  name: "Ro",
  avatar: "img.png",
  lastSeen: timestamp
}

File
{
  id,
  filename,
  uploader,
  path,
  size,
  time
}

Message
{
  id,
  user,
  text,
  time,
  file?
}

8. 🔄 Key User Flows
First Time User
Open Site
 → Enter Name
 → Save
 → Dashboard

Share File
Files → Upload → Select → Share → Visible to All

Chat
Chat → Type → Send → Everyone Sees

9. ⚡ Performance Requirements

Page load < 2 sec

Chat latency < 200ms (LAN)

Supports 15 users

24/7 uptime