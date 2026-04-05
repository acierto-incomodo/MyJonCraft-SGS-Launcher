const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const axios = require("axios");
const fs = require("fs-extra");
const AdmZip = require("adm-zip");
const os = require("os");
const { spawn } = require("child_process");
const { autoUpdater } = require("electron-updater");

let win;

// 📂 rutas
const baseDir = path.join(os.homedir(), ".myjoncraft-sgs-launcher"); // cambiado
const configPath = path.join(baseDir, "config.json");
const localVersionPath = path.join(baseDir, "version-local.json");

// 🌐 URL del version.json
const VERSION_URL = "https://github.com/acierto-incomodo/MyJonCraft-SGS/releases/latest/download/version.json";

// 🪟 ventana
function createWindow() {
  win = new BrowserWindow({
    width: 1000,
    height: 650,
    minWidth: 800,
    minHeight: 500,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadFile("index.html");
  autoUpdater.checkForUpdatesAndNotify();
}

app.whenReady().then(createWindow);

// =============================
// 📥 CONFIGURACIÓN
// =============================
function loadConfig() {
  if (!fs.existsSync(configPath)) {
    const defaultConfig = { maxMemory: "4", useRecommended: true };
    fs.writeJsonSync(configPath, defaultConfig, { spaces: 2 });
    return defaultConfig;
  }
  return fs.readJsonSync(configPath);
}

function saveConfig(config) {
  fs.writeJsonSync(configPath, config, { spaces: 2 });
}

ipcMain.handle("getConfig", () => loadConfig());
ipcMain.handle("saveConfig", (e, config) => saveConfig(config));

// =============================
// 📥 VERSIONES LOCALES
// =============================
function loadLocalVersions() {
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });

  if (!fs.existsSync(localVersionPath)) {
    fs.writeJsonSync(localVersionPath, { versions: [] }, { spaces: 2 });
    console.log("version-local.json creado automáticamente");
    return [];
  }

  const data = fs.readJsonSync(localVersionPath);
  return data.versions || [];
}

function saveLocalVersion(version) {
  const localVersions = loadLocalVersions();

  if (!localVersions.find(v => v.id === version.id)) {
    localVersions.push(version);
    fs.writeJsonSync(localVersionPath, { versions: localVersions }, { spaces: 2 });
  }
}

// =============================
// 📥 VERSIONES (DESDE GITHUB)
// =============================
ipcMain.handle("getVersions", async () => {
  const res = await axios.get(VERSION_URL);
  const remoteVersions = res.data.versions || [];
  const localVersions = loadLocalVersions();

  const combined = [...remoteVersions];
  localVersions.forEach(v => {
    if (!combined.find(rv => rv.id === v.id)) combined.push(v);
  });

  return combined;
});

// =============================
// 📦 DESCARGA
// =============================
async function downloadZip(url, dest) {
  await fs.ensureDir(path.dirname(dest));
  const writer = fs.createWriteStream(dest);
  const response = await axios({ url, method: "GET", responseType: "stream" });
  response.data.pipe(writer);
  return new Promise((resolve, reject) => {
    writer.on("finish", resolve);
    writer.on("error", reject);
  });
}

function extractZip(zipPath, extractTo) {
  const zip = new AdmZip(zipPath);
  zip.extractAllTo(extractTo, true);
}

// =============================
// 📦 INSTALAR
// =============================
ipcMain.handle("install", async (e, version) => {
  const baseDownload = version.base || "1";
  const url = `https://github.com/acierto-incomodo/MyJonCraft-SGS/releases/download/${baseDownload}/${version.file}`;
  const zipPath = path.join(baseDir, `${version.id}.zip`);
  const extractPath = path.join(baseDir, version.id);
  await fs.ensureDir(baseDir);

  console.log("Descargando:", url);
  await downloadZip(url, zipPath);

  console.log("Extrayendo...");
  extractZip(zipPath, extractPath);

  console.log("Instalado");

  saveLocalVersion(version);
});

// =============================
// 🔍 BUSCAR ARCHIVOS
// =============================
function findFiles(dir) {
  const files = fs.readdirSync(dir);
  let jar, json, subfolder;
  for (const f of files) {
    const full = path.join(dir, f);
    if (fs.lstatSync(full).isDirectory()) subfolder = full;
    if (f.endsWith(".jar")) jar = full;
    if (f.endsWith(".json")) json = full;
  }
  if (subfolder) return findFiles(subfolder);
  return { jar, json, dir };
}

// =============================
// ▶️ LANZAR MINECRAFT
// =============================
ipcMain.handle("launch", async (e, version) => {
  const versionPath = path.join(baseDir, version.id);
  const { jar, json, dir } = findFiles(versionPath);
  const data = JSON.parse(fs.readFileSync(json));
  const config = loadConfig();

  let memoryArg = "-Xmx" + (config.maxMemory || "4") + "G";
  if (config.useRecommended && version.javaArgs) memoryArg = version.javaArgs;

  const args = [memoryArg, "-cp", `${jar};${dir}/libraries/*`, data.mainClass];

  console.log("Lanzando:", args);
  spawn("java", args, { cwd: dir, stdio: "inherit" });
});