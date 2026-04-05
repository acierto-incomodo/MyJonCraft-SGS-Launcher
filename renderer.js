const { ipcRenderer } = require("electron");

const versionSelect = document.getElementById("versions");

// Obtener versiones y ordenarlas
async function loadVersions() {
  let versions = await ipcRenderer.invoke("getVersions");

  function parseVersionId(id) {
    return id.split(/[^\d]/).filter(x => x !== "").map(Number);
  }

  versions.sort((a, b) => {
    const va = parseVersionId(a.id);
    const vb = parseVersionId(b.id);
    for (let i = 0; i < Math.max(va.length, vb.length); i++) {
      const na = va[i] || 0;
      const nb = vb[i] || 0;
      if (na !== nb) return nb - na; // descendente
    }
    return 0;
  });

  versionSelect.innerHTML = "";
  versions.forEach((v, index) => {
    const opt = document.createElement("option");
    opt.value = v.id;
    opt.textContent = v.name;
    versionSelect.appendChild(opt);

    // Seleccionar automáticamente la primera (más nueva)
    if (index === 0) opt.selected = true;
  });
}

loadVersions();

async function install() {
  const id = versionSelect.value;
  const versions = await ipcRenderer.invoke("getVersions");
  const version = versions.find(v => v.id === id);
  await ipcRenderer.invoke("install", version);
}

async function play() {
  const id = versionSelect.value;
  const versions = await ipcRenderer.invoke("getVersions");
  const version = versions.find(v => v.id === id);
  await ipcRenderer.invoke("launch", version);
}

function openSettings() {
  window.location.href = "settings.html";
}