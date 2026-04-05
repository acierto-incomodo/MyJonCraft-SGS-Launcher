const { ipcRenderer } = require("electron");

const maxMemoryInput = document.getElementById("maxMemory");
const useRecommendedCheckbox = document.getElementById("useRecommended");
const saveBtn = document.getElementById("saveBtn");
const backBtn = document.getElementById("backBtn");

async function loadSettings() {
  const config = await ipcRenderer.invoke("getConfig");
  maxMemoryInput.value = parseInt(config.maxMemory) || 4;
  useRecommendedCheckbox.checked = config.useRecommended;
}

saveBtn.addEventListener("click", async () => {
  const config = {
    maxMemory: maxMemoryInput.value,
    useRecommended: useRecommendedCheckbox.checked
  };
  await ipcRenderer.invoke("saveConfig", config);
  alert("Configuración guardada!");
});

backBtn.addEventListener("click", () => {
  window.location.href = "index.html";
});

loadSettings();