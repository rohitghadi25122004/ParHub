# 🚀 ParHub - Direct LAN Setup Guide

Follow these steps to set up ParHub as a background Windows Service on any machine in your network.

## 1️⃣ Prerequisites
*   **Node.js**: Download and install the LTS version from [nodejs.org](https://nodejs.org/).
*   **Administrator Access**: Required to install Windows Services.

## 2️⃣ Transfer & Install
1.  Copy the entire `ParHub` project folder to the destination PC (e.g., `C:\ParHub`).
2.  Open **PowerShell** or **Command Prompt** as **Administrator**.
3.  Navigate to the folder:
    ```powershell
    cd C:\ParHub
    ```
4.  Install dependencies:


    ```powershell
    npm install
    ```

## 3️⃣ Run as a Background Service
To make ParHub start automatically even after a reboot:
1.  While still in the Administrator terminal, run:
    ```powershell
    node install-service.js
    ```
2.  You will see a confirmation once the service is installed and started.
3.  The app is now running in the background. You don't need to keep any terminal windows open.

## 4️⃣ Network Sharing (Firewall)
To allow other PCs to join the hub:
1.  Open **Windows Firewall** (Windows Search: "Firewall").
2.  Go to **Inbound Rules** > **New Rule**.
3.  Choose **Port** > **TCP** > **Specific local ports: 3000**.
4.  Select **Allow the connection** and apply to **Domain/Private/Public** networks.
5.  Name it `ParHub Port 3000`.

## 5️⃣ Accessing from Other PCs
1.  Find the host PC's IP address (run `ipconfig` in a terminal). Look for `IPv4 Address` (e.g., `192.168.1.15`).
2.  On any other PC in the same LAN, open a browser and go to:
    `http://192.168.1.15:3000`

---
### 🛠️ Maintenance Commands
*   **Stop Service**: Go to "Services" in Windows and find `ParHub_LAN_Service`.
*   **Uninstall Service**: Run `node uninstall-service.js` (if you create it) or use the Windows Services manager.
*   **Update Code**: Replace files and restart the service from the "Services" panel.
