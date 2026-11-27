// ============================================================
// AssistCheck — popup.js
// Toma de asistencia automática multiplataforma (Meet, Zoom, Discord, etc.)
// Procesa archivos Excel (.xlsx/.xls) y CSV. 100% en el navegador.
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  const fileInput = document.getElementById("fileInput");
  const fileNameLabel = document.getElementById("fileName");
  const fileDetails = document.getElementById("fileDetails");
  const processBtn = document.getElementById("processBtn");
  const statusDiv = document.getElementById("status");
  const summaryDiv = document.getElementById("summary");
  const platformBadge = document.getElementById("platformBadge");
  const resultSection = document.getElementById("resultSection");
  const resultBody = document.getElementById("resultBody");
  const downloadBtn = document.getElementById("downloadBtn");

  // Estado en memoria
  let loadedFileData = null;   // { arrayBuffer, workbook, fileType, fileName, sheetName, colAlumnos, colAsistencia, headerRow, alumnosList }
  let processedBlob = null;
  let processedFileName = "";

  // ── 1. Manejo de archivo (Excel / CSV) ─────────────────────
  fileInput.addEventListener("change", async (e) => {
    resetState();
    const file = e.target.files[0];
    if (!file) {
      fileNameLabel.textContent = "Ningún archivo seleccionado";
      fileNameLabel.className = "";
      fileDetails.style.display = "none";
      return;
    }

    fileNameLabel.textContent = file.name;
    fileNameLabel.className = "selected";

    try {
      setStatus("loading", "Leyendo archivo...");
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", cellStyles: true, cellFormula: true, cellNF: true });

      const firstSheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[firstSheetName];
      const analysis = analyzeWorksheet(sheet);

      if (analysis.alumnosList.length === 0) {
        setStatus("warning", "No se detectaron nombres de alumnos en la hoja. Verificá el formato.");
        fileDetails.style.display = "none";
        return;
      }

      loadedFileData = {
        arrayBuffer: buffer,
        workbook: workbook,
        fileName: file.name,
        fileType: file.name.endsWith(".csv") ? "csv" : "xlsx",
        sheetName: firstSheetName,
        colAlumnos: analysis.colAlumnos,
        colAsistencia: analysis.colAsistencia,
        headerRow: analysis.headerRow,
        alumnosList: analysis.alumnosList,
      };

      const colLetraAlumnos = XLSX.utils.encode_col(analysis.colAlumnos);
      const colLetraAsist = XLSX.utils.encode_col(analysis.colAsistencia);

      fileDetails.style.display = "block";
      fileDetails.innerHTML = `
        <div class="meta-row"><span>Hoja:</span> <strong>${firstSheetName}</strong></div>
        <div class="meta-row"><span>Columna Alumnos:</span> <strong>Col ${colLetraAlumnos}</strong> (${analysis.alumnosList.length} detectados)</div>
        <div class="meta-row"><span>Columna Asistencia:</span> <strong>Col ${colLetraAsist}</strong> (adyacente)</div>
        <div class="meta-row"><span>Fecha:</span> <strong>${getFechaActual()}</strong> (en fila de encabezado)</div>
      `;

      setStatus("success", `Archivo cargado: ${analysis.alumnosList.length} alumnos encontrados.`);
    } catch (err) {
      console.error("[AssistCheck] Error leyendo archivo:", err);
      setStatus("error", "Error al leer el archivo Excel/CSV: " + err.message);
    }
  });

  // ── 2. Procesar asistencia con la llamada ─────────────────
  processBtn.addEventListener("click", async () => {
    if (!loadedFileData) {
      setStatus("warning", "Por favor, cargá primero un archivo Excel (.xlsx/.xls) o CSV con la lista de alumnos.");
      return;
    }

    setStatus("loading", "Detectando llamada y participantes en la pestaña activa...");
    resultSection.style.display = "none";
    downloadBtn.style.display = "none";
    platformBadge.style.display = "none";

    try {
      // 1. Obtener la pestaña activa
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        setStatus("error", "No se encontró una pestaña activa.");
        return;
      }

      // 2. Inyectar el scraper universal en todos los frames
      const injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: scrapeCallDataUniversal,
      });

      // 3. Buscar el frame que devolvió participantes
      let callData = null;
      for (const fr of injectionResults) {
        if (fr.result && fr.result.count > 0) {
          callData = fr.result;
          break;
        }
      }

      // Si ningún frame tuvo participantes, ver si alguno reconoció la plataforma
      if (!callData) {
        const identified = injectionResults.find(r => r.result && r.result.platform && r.result.platform !== "Desconocida");
        const platName = identified ? identified.result.platform : "la videollamada";
        setStatus("warning", `No se detectaron participantes. Abrí el panel de "Participantes" o "Personas" en ${platName} e intentá nuevamente.`);
        return;
      }

      // Mostrar badge de la plataforma detectada
      platformBadge.style.display = "inline-block";
      platformBadge.textContent = `${callData.platform} • ${callData.count} participantes`;

      setStatus("loading", `Cruzando ${loadedFileData.alumnosList.length} alumnos con ${callData.count} participantes de ${callData.platform}...`);

      // 4. Cruzar asistencia con algoritmo de coincidencia flexible
      const { resultados, resumen } = cruzarAsistencia(loadedFileData.alumnosList, callData.participants);

      // 5. Modificar el Excel original (misma planilla)
      aplicarAsistenciaAExcel(loadedFileData, resultados);

      // 6. Preparar archivo para descarga
      prepararDescarga(loadedFileData);

      // 7. Mostrar resultados en el popup
      renderTabla(resultados);
      summaryDiv.textContent = `Presentes: ${resumen.presentes} | Ausentes: ${resumen.ausentes} | Total: ${resumen.total}`;
      resultSection.style.display = "block";
      downloadBtn.style.display = "block";

      setStatus("success", `¡Asistencia completada con éxito! Descargá tu Excel actualizado.`);

    } catch (err) {
      console.error("[AssistCheck] Error procesando:", err);
      setStatus("error", "Error inesperado: " + err.message);
    }
  });

  // ── 3. Descargar archivo procesado ────────────────────────
  downloadBtn.addEventListener("click", () => {
    if (!processedBlob) return;
    const url = URL.createObjectURL(processedBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = processedFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus("success", "¡Archivo descargado correctamente!");
  });

  // ── Helpers de Estado e Interfaz ──────────────────────────
  function resetState() {
    loadedFileData = null;
    processedBlob = null;
    processedFileName = "";
    resultSection.style.display = "none";
    downloadBtn.style.display = "none";
    statusDiv.style.display = "none";
    platformBadge.style.display = "none";
    summaryDiv.textContent = "";
  }

  function setStatus(type, msg) {
    statusDiv.style.display = "flex";
    statusDiv.textContent = msg;
    statusDiv.className = "status " + type;
  }

  function renderTabla(resultados) {
    resultBody.innerHTML = "";
    resultados.forEach(item => {
      const tr = document.createElement("tr");
      const presente = item.presente;
      const camara = item.camara;
      tr.innerHTML = `
        <td class="nombre" title="${item.nombreLlamada ? 'Detectado en llamada: ' + item.nombreLlamada : ''}">
          ${item.nombreAlumno}
          ${item.nombreLlamada && item.nombreLlamada !== item.nombreAlumno ? `<span class="matched-sub">(${item.nombreLlamada})</span>` : ''}
        </td>
        <td class="${presente ? 'presente' : 'ausente'}">${presente ? "✓ Presente" : "✗ Ausente"}</td>
        <td class="${camara === 'Encendida' ? 'cam-on' : 'cam-off'}">${camara === 'Encendida' ? "🟢 On" : "🔴 Off"}</td>
      `;
      resultBody.appendChild(tr);
    });
  }
});

// ============================================================
// ANÁLISIS Y ACTUALIZACIÓN DE HOJA EXCEL
// ============================================================

/** Obtiene la fecha actual en formato DD/MM/AAAA */
function getFechaActual() {
  const hoy = new Date();
  const dd = String(hoy.getDate()).padStart(2, "0");
  const mm = String(hoy.getMonth() + 1).padStart(2, "0");
  const yyyy = hoy.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Analiza la hoja para detectar automáticamente la columna de alumnos,
 * la fila de encabezado y la columna adyacente para asistencia.
 */
function analyzeWorksheet(sheet) {
  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1:A1");
  const nameKeywords = ["alumno", "alumnos", "estudiante", "estudiantes", "nombre", "nombres", "apellido", "student", "name"];

  let bestCol = -1;
  let bestHeaderRow = 0;
  let maxScore = -1;
  let bestAlumnos = [];

  for (let c = range.s.c; c <= range.e.c; c++) {
    let score = 0;
    let headerRowCandidate = -1;
    let rowsWithNames = [];

    for (let r = range.s.r; r <= range.e.r; r++) {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[cellRef];
      if (!cell || cell.v === undefined || cell.v === null) continue;
      const valStr = String(cell.v).trim();
      if (!valStr) continue;

      const norm = valStr.toLowerCase();
      const isHeaderWord = nameKeywords.some(kw => norm.includes(kw));

      if (headerRowCandidate === -1 && isHeaderWord) {
        headerRowCandidate = r;
        score += 40;
      } else if (/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(valStr) && !/^\d+$/.test(valStr)) {
        score += 1;
        rowsWithNames.push({ row: r, nombre: valStr });
      }
    }

    if (score > maxScore && rowsWithNames.length > 0) {
      maxScore = score;
      bestCol = c;
      bestHeaderRow = headerRowCandidate !== -1 ? headerRowCandidate : (rowsWithNames[0].row > 0 ? rowsWithNames[0].row - 1 : 0);
      bestAlumnos = rowsWithNames.filter(item => item.row > bestHeaderRow || headerRowCandidate === -1);
    }
  }

  // Fallback a columna A si no se detectó nada con certeza
  if (bestCol === -1) {
    bestCol = range.s.c;
    bestHeaderRow = range.s.r;
    for (let r = range.s.r + 1; r <= range.e.r; r++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c: bestCol })];
      if (cell && cell.v) {
        bestAlumnos.push({ row: r, nombre: String(cell.v).trim() });
      }
    }
  }

  // Columna de asistencia es inmediatamente la adyacente (a la derecha)
  const colAsistencia = bestCol + 1;

  return {
    colAlumnos: bestCol,
    colAsistencia: colAsistencia,
    headerRow: bestHeaderRow,
    alumnosList: bestAlumnos,
  };
}

/**
 * Modifica el mismo libro de Excel cargado:
 * - Coloca la fecha actual en la casilla de encabezado de la columna de asistencia.
 * - Escribe "Presente" o "Ausente" en cada fila correspondiente al alumno.
 * - Expande el rango de la hoja para incluir la columna de asistencia.
 */
function aplicarAsistenciaAExcel(loadedData, resultados) {
  const { workbook, sheetName, colAsistencia, headerRow } = loadedData;
  const sheet = workbook.Sheets[sheetName];
  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1:A1");

  // 1. Escribir fecha actual en la casilla de la grilla (encabezado de la columna de asistencia)
  const fechaHoy = getFechaActual();
  const dateCellRef = XLSX.utils.encode_cell({ r: headerRow, c: colAsistencia });
  sheet[dateCellRef] = {
    t: "s",
    v: `Asistencia (${fechaHoy})`,
  };

  // 2. Escribir asistencia para cada alumno en su fila correspondiente
  resultados.forEach(item => {
    const cellRef = XLSX.utils.encode_cell({ r: item.row, c: colAsistencia });
    sheet[cellRef] = {
      t: "s",
      v: item.presente ? "Presente" : "Ausente",
    };
  });

  // 3. Ajustar el rango de la hoja para abarcar la columna de asistencia
  if (colAsistencia > range.e.c) {
    range.e.c = colAsistencia;
    sheet["!ref"] = XLSX.utils.encode_range(range);
  }
}

/** Prepara el Blob para descarga manteniendo el formato de Excel */
function prepararDescarga(loadedData) {
  const { workbook, fileName, fileType } = loadedData;
  const fechaClean = getFechaActual().replace(/\//g, "-");
  const baseName = fileName.replace(/\.[^/.]+$/, "");

  if (fileType === "csv") {
    // Si fue CSV, exportamos como nuevo CSV actualizado
    const sheet = workbook.Sheets[loadedData.sheetName];
    const csvContent = XLSX.utils.sheet_to_csv(sheet);
    processedBlob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    processedFileName = `${baseName}_asistencia_${fechaClean}.csv`;
  } else {
    // Exportamos el mismo archivo Excel (.xlsx)
    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    processedBlob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    processedFileName = `${baseName}_asistencia_${fechaClean}.xlsx`;
  }
}

// ============================================================
// ALGORITMO DE NORMALIZACIÓN Y COINCIDENCIA DE NOMBRES
// ============================================================

/**
 * Normaliza una cadena de texto:
 * - Remueve tildes y diacríticos (María -> Maria)
 * - Pasa a minúsculas
 * - Remueve sufijos típicos de llamadas (yo, tu, anfitrión, host, etc.)
 * - Remueve caracteres especiales y números aislados
 */
function normalizar(texto) {
  if (!texto) return "";
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // quita tildes
    .toLowerCase()
    .replace(/\s*\((yo|tu|tú|anfitrion|anfitrión|coanfitrion|coanfitrión|host|co-host|me|you|guest|invitado|organizador|presentador)[^)]*\)/gi, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tokeniza un nombre descartando números puros y palabras conectoras (de, del, la, etc.)
 */
function tokenizar(textoNorm) {
  const stopWords = new Set(["de", "del", "la", "las", "los", "y", "e"]);
  return textoNorm
    .split(/\s+/)
    .filter(t => t.length > 0 && !/^\d+$/.test(t) && !stopWords.has(t));
}

/**
 * Compara el nombre del alumno con un nombre de la llamada.
 * Reglas de coincidencia:
 * 1. Igualdad exacta normalizada.
 * 2. Inclusión completa de cadena (un nombre está contenido en el otro).
 * 3. Subconjunto de tokens:
 *    Ejemplo: Alumno "Juan Gimenez Rodriguez" vs Llamada "Juan Rodriguez"
 *    -> Todos los tokens de la llamada ("juan", "rodriguez") están en el alumno. => COINCIDENCIA.
 *    Ejemplo inverso: Alumno "Juan Rodriguez" vs Llamada "Juan Gimenez Rodriguez"
 *    -> Todos los tokens del alumno están en la llamada. => COINCIDENCIA.
 * 4. Tokens significativos compartidos: si comparten 2 o más palabras clave (>= 3 caracteres).
 */
function coinciden(nombreAlumno, nombreLlamada) {
  const normA = normalizar(nombreAlumno);
  const normL = normalizar(nombreLlamada);

  if (!normA || !normL) return false;

  // 1. Igualdad exacta
  if (normA === normL) return true;

  // 2. Inclusión directa como subcadena
  if (normA.includes(normL) || normL.includes(normA)) return true;

  const tokensA = tokenizar(normA);
  const tokensL = tokenizar(normL);

  if (tokensA.length === 0 || tokensL.length === 0) return false;

  // 3. Subconjunto de tokens (el más corto debe estar contenido en el más largo)
  const [menores, mayores] = tokensA.length <= tokensL.length
    ? [tokensA, tokensL]
    : [tokensL, tokensA];

  const subsetMatch = menores.every(tokenMenor => {
    // Coincidencia exacta de token
    if (mayores.includes(tokenMenor)) return true;
    // Coincidencia de inicial (ej. "g" con "gimenez")
    if (tokenMenor.length === 1 && mayores.some(m => m.startsWith(tokenMenor))) return true;
    return false;
  });

  if (subsetMatch) return true;

  // 4. Múltiples tokens significativos compartidos (>= 2 palabras de 3+ letras)
  const compartidos = tokensA.filter(t => t.length >= 3 && tokensL.includes(t));
  if (compartidos.length >= 2) return true;

  return false;
}

/** Cruza la lista de alumnos con los participantes de la llamada */
function cruzarAsistencia(alumnosList, callParticipants) {
  const callEntries = Object.entries(callParticipants).map(([nombre, info]) => ({
    nombreOriginal: nombre,
    norm: normalizar(nombre),
    info,
  }));

  const resultados = [];
  let presentes = 0;
  let ausentes = 0;

  for (const item of alumnosList) {
    const nombreAlumno = item.nombre;
    const match = callEntries.find(p => coinciden(nombreAlumno, p.nombreOriginal));

    if (match) {
      presentes++;
      resultados.push({
        row: item.row,
        nombreAlumno,
        nombreLlamada: match.nombreOriginal,
        presente: true,
        camara: match.info.camera_on ? "Encendida" : "Apagada",
      });
    } else {
      ausentes++;
      resultados.push({
        row: item.row,
        nombreAlumno,
        nombreLlamada: null,
        presente: false,
        camara: "Apagada",
      });
    }
  }

  return {
    resultados,
    resumen: { presentes, ausentes, total: presentes + ausentes },
  };
}

// ============================================================
// SCRAPER UNIVERSAL DE PARTICIPANTES (Se inyecta en la pestaña)
// Esta función es 100% autocontenida: no depende de variables externas.
// Soporta Google Meet, Zoom, Discord, Microsoft Teams, Jitsi y Genérico.
// ============================================================
async function scrapeCallDataUniversal() {
  const hostname = window.location.hostname.toLowerCase();
  const result = {
    platform: "Desconocida",
    participants: {},
    count: 0,
  };

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function addParticipant(rawName, cameraOn) {
    if (!rawName) return;
    let clean = rawName
      .replace(/\s*\((yo|tu|tú|anfitrion|anfitrión|coanfitrion|coanfitrión|host|co-host|me|you|guest|invitado|organizador|presentador)[^)]*\)/gi, "")
      .replace(/[\r\n\t]+/g, " ")
      .trim();

    const ignoreList = [
      "participantes", "participants", "personas", "people", "miembros", "members",
      "mute all", "silenciar a todos", "invitar", "invite", "chat", "levantar la mano",
      "raise hand", "camara", "cámara", "microfono", "micrófono", "audio", "video", "detalles", "details"
    ];
    if (!clean || clean.length < 2 || ignoreList.includes(clean.toLowerCase())) return;
    if (/^\d+$/.test(clean)) return;

    const camVal = cameraOn !== null && cameraOn !== undefined ? Boolean(cameraOn) : true;

    if (!(clean in result.participants)) {
      result.participants[clean] = { camera_on: camVal };
    } else if (camVal && !result.participants[clean].camera_on) {
      result.participants[clean].camera_on = true;
    }
  }

  // ── 1. GOOGLE MEET (meet.google.com) ───────────────────────
  if (hostname.includes("meet.google.com")) {
    result.platform = "Google Meet";

    // A. Panel de Personas
    const listItems = document.querySelectorAll(
      'div[role="list"] div[role="listitem"], div[aria-label*="Personas" i] div[role="listitem"], div[aria-label*="People" i] div[role="listitem"]'
    );
    if (listItems && listItems.length > 0) {
      listItems.forEach(item => {
        const nameSpan = item.querySelector('span[class*="zWGUib"], span[jsname], span');
        const name = nameSpan ? nameSpan.innerText.trim() : item.innerText.split("\n")[0].trim();
        const videoOff = item.querySelector('i[class*="google-material-icons"][data-video-off], [aria-label*="cámara apagada" i], [aria-label*="camera off" i]');
        addParticipant(name, !videoOff);
      });
    }

    // Scroll en panel de personas si es virtualizado
    const scrollableMeet = document.querySelector(
      'div[role="tabpanel"], div[aria-label*="Personas" i], div[aria-label*="People" i], div[role="list"]'
    );
    if (scrollableMeet && scrollableMeet.scrollHeight > scrollableMeet.clientHeight) {
      const step = Math.max(scrollableMeet.clientHeight * 0.75, 120);
      const max = scrollableMeet.scrollHeight - scrollableMeet.clientHeight;
      let curr = 0;
      while (curr < max) {
        curr = Math.min(curr + step, max);
        scrollableMeet.scrollTop = curr;
        await sleep(100);
        const moreItems = scrollableMeet.querySelectorAll('div[role="listitem"]');
        moreItems.forEach(item => {
          const nameSpan = item.querySelector('span[class*="zWGUib"], span[jsname], span');
          const name = nameSpan ? nameSpan.innerText.trim() : item.innerText.split("\n")[0].trim();
          addParticipant(name, true);
        });
      }
      scrollableMeet.scrollTop = 0;
    }

    // B. Mosaico de video / Tiles en pantalla
    const selfNameEls = document.querySelectorAll("[data-self-name]");
    selfNameEls.forEach(el => addParticipant(el.getAttribute("data-self-name"), true));

    const participantTiles = document.querySelectorAll("[data-participant-id], [data-requested-participant-id]");
    participantTiles.forEach(tile => {
      const nameEl = tile.querySelector('span, div[class*="XE8e1b"], div[class*="poVWJY"]');
      if (nameEl && nameEl.innerText) {
        addParticipant(nameEl.innerText.split("\n")[0], true);
      }
    });
  }

  // ── 2. ZOOM WEB (*.zoom.us) ────────────────────────────────
  else if (hostname.includes("zoom.us")) {
    result.platform = "Zoom";

    function scrapeVisibleZoom() {
      let items = document.querySelectorAll("#participants-ul .participants-li, [id^='participants-list-'], .participants-li");
      if (!items || items.length === 0) {
        const container = document.querySelector('[aria-label="Participants list"], [aria-label="Lista de participantes"]');
        if (container) {
          items = container.querySelectorAll(".participants-li, [id^='participants-list-'], [role='listitem']");
        }
      }

      items.forEach(el => {
        const nameEl = el.querySelector(".participants-item__display-name");
        let name = nameEl ? nameEl.innerText.trim() : "";
        const aria = el.getAttribute("aria-label") || "";
        if (!name && aria) {
          name = aria.split(",")[0].replace(/\s*\([^)]*\)/g, "").trim();
        }
        if (!name) return;

        const ariaLower = aria.toLowerCase();
        const videoOffSvg = el.querySelector('svg[class*="video-off"]');
        const videoOffAria = ariaLower.includes("video off") || ariaLower.includes("video apagado");
        const camOn = !(videoOffSvg || videoOffAria);

        addParticipant(name, camOn);
      });
    }

    scrapeVisibleZoom();

    // Scroll virtual de Zoom
    const scrollEl = document.getElementById("participants-ul") ||
      document.querySelector('[aria-label="Participants list"], [aria-label="Lista de participantes"], .participants-ul');
    if (scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight) {
      const step = Math.max(scrollEl.clientHeight * 0.75, 100);
      const max = scrollEl.scrollHeight - scrollEl.clientHeight;
      let curr = 0;
      while (curr < max) {
        curr = Math.min(curr + step, max);
        scrollEl.scrollTop = curr;
        await sleep(120);
        scrapeVisibleZoom();
      }
      scrollEl.scrollTop = 0;
    }
  }

  // ── 3. DISCORD WEB (discord.com) ───────────────────────────
  else if (hostname.includes("discord.com")) {
    result.platform = "Discord";

    // Usuarios en canal de voz / llamada
    const voiceUsers = document.querySelectorAll('div[class*="voiceUser-"], div[class*="voiceUser"]');
    voiceUsers.forEach(vu => {
      const nameEl = vu.querySelector('span[class*="username-"], [class*="username"]');
      const name = nameEl ? nameEl.innerText.trim() : vu.innerText.split("\n")[0].trim();
      const videoOff = vu.querySelector('svg[class*="videoOff"], [aria-label*="cámara apagada" i]');
      addParticipant(name, !videoOff);
    });

    // Miembros en lista lateral
    const memberItems = document.querySelectorAll('div[class*="member-"], div[class*="memberInner-"]');
    memberItems.forEach(mi => {
      const nameEl = mi.querySelector('span[class*="username-"], [class*="nameAndDecorators-"]');
      const name = nameEl ? nameEl.innerText.trim() : mi.innerText.split("\n")[0].trim();
      addParticipant(name, true);
    });
  }

  // ── 4. MICROSOFT TEAMS (teams.microsoft.com / teams.live.com)
  else if (hostname.includes("teams.microsoft.com") || hostname.includes("teams.live.com")) {
    result.platform = "Microsoft Teams";

    const rosterItems = document.querySelectorAll(
      '[data-tid="roster-participant"], [data-tid="participant-item"], div[role="treeitem"], div[role="listitem"]'
    );
    rosterItems.forEach(item => {
      const nameEl = item.querySelector('[data-tid="roster-avatar-name"], span[data-tid*="name"], span');
      const name = nameEl ? nameEl.innerText.trim() : item.innerText.split("\n")[0].trim();
      addParticipant(name, true);
    });

    const videoTiles = document.querySelectorAll('[data-tid="video-tile-avatar"], span[data-tid="tile-display-name"]');
    videoTiles.forEach(tile => addParticipant(tile.innerText.trim(), true));
  }

  // ── 5. JITSI MEET ──────────────────────────────────────────
  else if (hostname.includes("meet.jit.si") || hostname.includes("8x8.vc") || document.querySelector(".videocontainer")) {
    result.platform = "Jitsi Meet";
    const jitsiNames = document.querySelectorAll(".participant-item, .displayname, .videocontainer span.displayname");
    jitsiNames.forEach(el => addParticipant(el.innerText.trim(), true));
  }

  // ── 6. CUALQUIER OTRA PLATAFORMA (Genérico) ────────────────
  if (Object.keys(result.participants).length === 0) {
    if (result.platform === "Desconocida") {
      result.platform = "Web (" + (document.title || hostname) + ")";
    }

    // Buscar paneles y listas de asistentes
    const containers = document.querySelectorAll(
      '[aria-label*="participant" i], [aria-label*="participante" i], ' +
      '[aria-label*="people" i], [aria-label*="persona" i], ' +
      '[aria-label*="member" i], [aria-label*="miembro" i], ' +
      '[aria-label*="roster" i], [aria-label*="asistent" i]'
    );

    containers.forEach(cont => {
      const items = cont.querySelectorAll('[role="listitem"], li, tr, [role="treeitem"]');
      if (items.length > 0) {
        items.forEach(it => {
          const firstSpan = it.querySelector("span, strong, p, div");
          const text = firstSpan ? firstSpan.innerText.trim() : it.innerText.split("\n")[0].trim();
          addParticipant(text, true);
        });
      } else {
        const lines = cont.innerText.split("\n");
        lines.forEach(line => addParticipant(line.trim(), true));
      }
    });

    // Buscar nombres sobre elementos de video
    const videos = document.querySelectorAll("video");
    videos.forEach(v => {
      let p = v.parentElement;
      for (let i = 0; i < 3 && p; i++) {
        const label = p.querySelector('[class*="name" i], [class*="label" i], span');
        if (label && label.innerText) {
          addParticipant(label.innerText.split("\n")[0].trim(), true);
          break;
        }
        p = p.parentElement;
      }
    });
  }

  result.count = Object.keys(result.participants).length;
  return result;
}
