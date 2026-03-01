<div align="center">
  <!-- Tutaj w przyszłości możesz wrzucić logo, wystarczy zmienić link -->
  <img src="https://img.shields.io/badge/Project-X-blueviolet?style=for-the-badge&logo=rocket" alt="Project X Logo" height="80">

  <h1>Project X</h1>
  <p><strong>Next-Generation File Manager for Power Users</strong></p>

  <p>
    Built with <strong>Rust</strong>, <strong>Tauri</strong>, and <strong>React</strong> to deliver unparalleled performance and a modern, fluid user experience. ⚡️
  </p>

  <!-- Odznaki technologii -->
  <img src="https://img.shields.io/badge/Rust-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Tauri-FFC131?style=flat-square&logo=tauri&logoColor=white" alt="Tauri" />
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
</div>

<br />

> **Note:** This repository is **Private & Closed Source**. The code is intellectual property and is not licensed for public use or distribution.

---

## ✨ Features Overview

Project X is not just another file browser. It is a highly optimized environment designed to handle massive file systems with ease, prioritizing speed, aesthetics, and advanced functionality.

- **🚀 Native Performance:** The core engine is written purely in **Rust**, interacting directly with the OS file system for zero-delay operations.
- **🎨 State-of-the-Art UI:** A sleek, custom-designed interface built in **React/Vite**. It features custom theming, glassmorphism, and smooth micro-animations that make browsing a joy.
- **🗂️ Virtual Collections:** Group files from disparate locations into unified, smart collections without moving the actual data.
- **🖥️ Dashboard & Analytics:** A dedicated home dashboard providing instant insights into disk usage, connected devices, and quick access to cloud storage.
- **⚡ Advanced Core Engine:** Asynchronous file operations, background indexing, and intelligent caching ensure the UI never blocks, even when handling thousands of files.

---

## 🏗️ Architecture

The application follows a strictly typed, dual-layer architecture:

### Frontend (React/Vite)
- **Component-Driven:** Modular design using custom CSS Modules for encapsulated styling.
- **State Management:** Custom hooks and stores optimized for rapid UI updates.
- **IPC (Inter-Process Communication):** Strongly typed event bridges communicating seamlessly with the backend.

### Backend (Rust/Tauri)
- **Commands:** Isolated modules handling OS-level tasks (`fs`, `collections`, `sys`, `net`).
- **Memory Safety:** Rust's strict compiler guarantees a secure, crash-resistant core.
- **Optimized Payloads:** Data is serialized rapidly and sent to the frontend with minimal overhead.

---

## 🚀 Getting Started (Development)

Even though this repository is private, authorized developers can run the project locally using the following steps:

### Prerequisites
- [Node.js](https://nodejs.org/) (v16+)
- [Rust](https://www.rust-lang.org/tools/install) (latest stable)
- Build tools for your specific OS (as required by Tauri).

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YourUsername/project-x.git
   cd project-x
   ```

2. **Install frontend dependencies:**
   ```bash
   npm install
   ```

3. **Run the development server:**
   ```bash
   npm run tauri dev
   ```

---

## 🔒 License & Copyright

**Copyright © 2026.** All Rights Reserved.

This software is **proprietary and closed-source**. You may not copy, modify, distribute, sublicense, or sell this software without explicit permission. See the `LICENSE` file for full details.
