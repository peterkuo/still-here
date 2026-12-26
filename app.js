'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'still-here.language';
const STORE_KEY = 'still-here.projects.v1';
const PREF_KEY = 'still-here.prefs.v1';
const MAX_UNDO = 30;
const EXPORT_WIDTH = 1080;
const STATUS_ORDER = ['available', 'reserved', 'sold'];

const languageSelect = el('language');
const helpDialog = el('helpDialog');
const exportDialog = el('exportDialog');
const projectBar = el('projectBar');
const workspaceEl = el('workspace');
const statsRow = el('statsRow');
const sidePane = el('sidePane');
const photoInput = el('photoInput');
const dropZone = el('dropZone');
const emptyState = el('emptyState');
const canvasStage = el('canvasStage');
const photoCanvas = el('photoCanvas');
const photoCtx = photoCanvas.getContext('2d');
const markerLayer = el('markerLayer');
const stageToolbar = el('stageToolbar');
const stageHint = el('stageHint');
const toastEl = el('toast');
const exportPreviewCanvas = el('exportPreviewCanvas');

// Language setup
let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
el('version').textContent = RELEASE;
languageSelect.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  languageSelect.add(new Option(text.name, code));
}

function activeLang() {
  return langChoice || detectLanguage(navigator.languages, navigator.language);
}
function t(key, vars) {
  const dict = messages[activeLang()] || messages.en;
  let str = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll('{' + k + '}', String(v));
    }
  }
  return str;
}

// App state
const defaultPrefs = {
  dotSize: 'md',
  showPricesOnImage: true,
  showFrameBar: true,
  includeReserved: true,
  includeSold: false,
  currency: '$'
};

function makeEmptyProject(title = '') {
  return {
    id: 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    title,
    photoData: '',
    photoW: 0,
    photoH: 0,
    markers: [],
    updatedAt: Date.now()
  };
}

function sanitizeMarker(m, fallbackNum) {
  if (!m || typeof m !== 'object') return null;
  const num = Number.isInteger(m.num) && m.num > 0 ? m.num : fallbackNum;
  const x = Math.max(0.02, Math.min(0.98, Number.isFinite(Number(m.x)) ? Number(m.x) : 0.5));
  const y = Math.max(0.02, Math.min(0.98, Number.isFinite(Number(m.y)) ? Number(m.y) : 0.5));
  const status = STATUS_ORDER.includes(m.status) ? m.status : 'available';
  const priceRaw = typeof m.price === 'string' || typeof m.price === 'number' ? String(m.price).trim() : '';
  const price = /^\d{0,9}(?:\.\d{0,2})?$/.test(priceRaw) ? priceRaw : '';
  const note = typeof m.note === 'string' ? m.note.slice(0, 60) : '';
  const id = typeof m.id === 'string' && m.id ? m.id : 'm_' + num + '_' + Math.random().toString(36).slice(2, 6);
  return { id, num, x, y, status, price, note };
}

function sanitizeProject(p, idx) {
  if (!p || typeof p !== 'object') return null;
  const rawMarkers = Array.isArray(p.markers) ? p.markers : [];
  const markers = [];
  rawMarkers.forEach((m, i) => {
    const clean = sanitizeMarker(m, i + 1);
    if (clean) markers.push(clean);
  });
  return {
    id: typeof p.id === 'string' && p.id ? p.id : 'p_init_' + idx,
    title: typeof p.title === 'string' ? p.title.slice(0, 40) : '',
    photoData: typeof p.photoData === 'string' && p.photoData.startsWith('data:image/') ? p.photoData : '',
    photoW: Number.isFinite(Number(p.photoW)) && Number(p.photoW) > 0 ? Number(p.photoW) : 0,
    photoH: Number.isFinite(Number(p.photoH)) && Number(p.photoH) > 0 ? Number(p.photoH) : 0,
    markers,
    updatedAt: Number.isFinite(Number(p.updatedAt)) ? Number(p.updatedAt) : Date.now()
  };
}

let prefs = { ...defaultPrefs };
let projects = [];
let currentProjectId = '';
let selectedMarkerId = '';
let undoStack = [];
let activeImageBitmap = null;
let toastTimer = null;
let lastExportBlob = null;
let lastExportFilename = 'still-here.png';
let activeTab = 'items';
let storageWarned = false;
let dragState = null;
let deletedProjectBackup = null;

function loadState() {
  try {
    const rawPrefs = localStorage.getItem(PREF_KEY);
    if (rawPrefs) {
      const parsed = JSON.parse(rawPrefs);
      if (parsed && typeof parsed === 'object') {
        if (['sm', 'md', 'lg'].includes(parsed.dotSize)) prefs.dotSize = parsed.dotSize;
        if (typeof parsed.showPricesOnImage === 'boolean') prefs.showPricesOnImage = parsed.showPricesOnImage;
        if (typeof parsed.showFrameBar === 'boolean') prefs.showFrameBar = parsed.showFrameBar;
        if (typeof parsed.includeReserved === 'boolean') prefs.includeReserved = parsed.includeReserved;
        if (typeof parsed.includeSold === 'boolean') prefs.includeSold = parsed.includeSold;
        if (['$', 'NT$', '¥', '₩', 'USD '].includes(parsed.currency)) prefs.currency = parsed.currency;
      }
    }
  } catch {}

  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.projects)) {
        projects = parsed.projects.map((p, i) => sanitizeProject(p, i)).filter(Boolean);
        if (typeof parsed.activeId === 'string' && projects.some(p => p.id === parsed.activeId)) {
          currentProjectId = parsed.activeId;
        }
      }
    }
  } catch {
    projects = [];
  }

  if (!projects.length) {
    const first = makeEmptyProject('');
    projects = [first];
    currentProjectId = first.id;
  } else if (!currentProjectId || !projects.some(p => p.id === currentProjectId)) {
    currentProjectId = projects[0].id;
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {}
}

function saveProjects() {
  const payload = JSON.stringify({ activeId: currentProjectId, projects });
  try {
    localStorage.setItem(STORE_KEY, payload);
    storageWarned = false;
    return true;
  } catch {
    // Try re-compressing active photo once to stay under browser quota.
    const proj = getProject();
    if (proj?.photoData && activeImageBitmap && proj.photoData.length > 220000) {
      try {
        proj.photoData = encodeBitmapToDataUrl(activeImageBitmap, 1080, 0.65);
        localStorage.setItem(STORE_KEY, JSON.stringify({ activeId: currentProjectId, projects }));
        return true;
      } catch {}
    }
    if (!storageWarned) {
      storageWarned = true;
      showToast(t('toastStorageTight'), 3200);
    }
    return false;
  }
}

function getProject() {
  return projects.find(p => p.id === currentProjectId) || projects[0];
}

function snapshotMarkers() {
  const proj = getProject();
  if (!proj) return;
  const snap = JSON.stringify(proj.markers);
  if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
  undoStack.push(snap);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  el('undoBtn').disabled = undoStack.length === 0;
}

function performUndo() {
  if (!undoStack.length) return;
  const proj = getProject();
  if (!proj) return;
  const prev = undoStack.pop();
  try {
    const parsed = JSON.parse(prev);
    if (Array.isArray(parsed)) {
      proj.markers = parsed;
      proj.updatedAt = Date.now();
      if (!proj.markers.some(m => m.id === selectedMarkerId)) selectedMarkerId = '';
      saveProjects();
      renderAll();
      showToast(t('toastUndo'));
    }
  } catch {}
  el('undoBtn').disabled = undoStack.length === 0;
}

function hideToast() {
  if (!toastEl) return;
  clearTimeout(toastTimer);
  try {
    if (typeof toastEl.hidePopover === 'function' && toastEl.matches(':popover-open')) {
      toastEl.hidePopover();
    }
  } catch {}
  toastEl.hidden = true;
  toastEl.classList.remove('has-action');
}

function showToast(message, duration = 1900, action = null) {
  if (!toastEl) return;
  clearTimeout(toastTimer);
  toastEl.replaceChildren();
  const msgSpan = document.createElement('span');
  msgSpan.textContent = message;
  toastEl.append(msgSpan);

  if (action && action.label && typeof action.onClick === 'function') {
    toastEl.classList.add('has-action');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.onclick = () => {
      hideToast();
      action.onClick();
    };
    toastEl.append(btn);
  } else {
    toastEl.classList.remove('has-action');
  }

  toastEl.hidden = false;
  try {
    if (typeof toastEl.showPopover === 'function') {
      if (toastEl.matches(':popover-open')) toastEl.hidePopover();
      toastEl.showPopover();
    }
  } catch {}

  toastTimer = setTimeout(() => {
    hideToast();
  }, duration);
}

// Image encoding & decoding (without setting forbidden literal attributes in offline output)
function encodeBitmapToDataUrl(source, maxDim = 1440, quality = 0.82) {
  const sw = source.width || source.naturalWidth;
  const sh = source.height || source.naturalHeight;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f3ec';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  return c.toDataURL('image/jpeg', quality);
}

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);/.exec(parts[0]);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function decodeBlobToBitmap(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      try {
        return await createImageBitmap(blob);
      } catch {}
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error('Read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(Error('Decode failed'));
      img.setAttribute('src', String(reader.result));
    };
    reader.readAsDataURL(blob);
  });
}

async function loadActivePhoto() {
  const proj = getProject();
  if (!proj || !proj.photoData) {
    activeImageBitmap = null;
    emptyState.hidden = false;
    canvasStage.hidden = true;
    stageToolbar.hidden = true;
    return;
  }
  try {
    const blob = dataUrlToBlob(proj.photoData);
    activeImageBitmap = await decodeBlobToBitmap(blob);
    const w = activeImageBitmap.width || activeImageBitmap.naturalWidth;
    const h = activeImageBitmap.height || activeImageBitmap.naturalHeight;
    photoCanvas.width = w;
    photoCanvas.height = h;
    photoCtx.drawImage(activeImageBitmap, 0, 0, w, h);
    emptyState.hidden = true;
    canvasStage.hidden = false;
    stageToolbar.hidden = false;
    renderMarkers();
  } catch {
    activeImageBitmap = null;
    emptyState.hidden = false;
    canvasStage.hidden = true;
    stageToolbar.hidden = true;
  }
}

async function handleImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast(t('toastPhotoErr'));
    return;
  }
  try {
    const bitmap = await decodeBlobToBitmap(file);
    let dataUrl = encodeBitmapToDataUrl(bitmap, 1440, 0.82);
    if (dataUrl.length > 950000) dataUrl = encodeBitmapToDataUrl(bitmap, 1080, 0.72);
    const proj = getProject();
    if (!proj) return;
    const hadPhoto = Boolean(proj.photoData);
    const hadMarkers = proj.markers.length > 0;
    proj.photoData = dataUrl;
    proj.photoW = bitmap.width || bitmap.naturalWidth;
    proj.photoH = bitmap.height || bitmap.naturalHeight;
    proj.updatedAt = Date.now();
    activeImageBitmap = bitmap;
    saveProjects();
    await loadActivePhoto();
    renderAll();
    if (hadPhoto && hadMarkers) {
      showToast(t('toastPhotoReplaced'), 4500, {
        label: t('clearOldDots'),
        onClick: () => clearAllMarkersWithUndo()
      });
    } else {
      showToast(t('toastPhotoLoaded'));
    }
  } catch {
    showToast(t('toastPhotoErr'));
  }
}

// Built-in minimal MUJI-style flat-lay sample generator (zero external images)
function generateSampleDataUrl() {
  const w = 1080, h = 810;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Subtle linen tabletop background
  ctx.fillStyle = '#e9e4d7';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(130, 120, 100, 0.08)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 18) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  const cards = [
    { x: 96, y: 78, tone: '#c7d3cb', accent: '#3d5e4e', label: 'A' },
    { x: 416, y: 78, tone: '#dfd3c1', accent: '#8e6b43', label: 'B' },
    { x: 736, y: 78, tone: '#ced3dc', accent: '#4a5a73', label: 'C' },
    { x: 96, y: 432, tone: '#dcd0cb', accent: '#82574f', label: 'D' },
    { x: 416, y: 432, tone: '#d4d9c9', accent: '#586949', label: 'E' },
    { x: 736, y: 432, tone: '#d9d5df', accent: '#625673', label: 'F' }
  ];

  const cw = 248, ch = 304, r = 18;
  for (const card of cards) {
    ctx.save();
    // Soft shadow
    ctx.fillStyle = 'rgba(42, 38, 30, 0.14)';
    roundRect(ctx, card.x + 4, card.y + 8, cw, ch, r);
    ctx.fill();

    // Card paper border
    ctx.fillStyle = '#fffef9';
    roundRect(ctx, card.x, card.y, cw, ch, r);
    ctx.fill();

    // Inner photo area
    ctx.fillStyle = card.tone;
    roundRect(ctx, card.x + 14, card.y + 14, cw - 28, ch - 68, 12);
    ctx.fill();

    // Minimalist silhouette inside card
    ctx.fillStyle = card.accent;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(card.x + cw / 2, card.y + 104, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(card.x + cw / 2, card.y + 216, 62, Math.PI, 0);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Tiny series stamp
    ctx.fillStyle = '#6c726c';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SET · ' + card.label, card.x + cw / 2, card.y + ch - 22);
    ctx.restore();
  }

  return c.toDataURL('image/jpeg', 0.86);
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

async function loadSampleProject() {
  const proj = getProject();
  if (!proj) return;
  if (proj.photoData || proj.markers.length) {
    snapshotMarkers();
  } else {
    undoStack = [];
  }
  proj.title = proj.title || t('sampleTitle');
  proj.photoData = generateSampleDataUrl();
  proj.photoW = 1080;
  proj.photoH = 810;
  proj.markers = [
    { id: 's1', num: 1, x: 0.204, y: 0.28, status: 'available', price: '180', note: 'A' },
    { id: 's2', num: 2, x: 0.50, y: 0.28, status: 'reserved', price: '220', note: 'B' },
    { id: 's3', num: 3, x: 0.796, y: 0.28, status: 'sold', price: '150', note: 'C' },
    { id: 's4', num: 4, x: 0.204, y: 0.72, status: 'available', price: '200', note: 'D' },
    { id: 's5', num: 5, x: 0.50, y: 0.72, status: 'available', price: '180', note: 'E' },
    { id: 's6', num: 6, x: 0.796, y: 0.72, status: 'sold', price: '250', note: 'F' }
  ];
  proj.updatedAt = Date.now();
  selectedMarkerId = 's1';
  saveProjects();
  await loadActivePhoto();
  renderAll();
  showToast(t('toastSampleLoaded'));
}

// Marker helpers
function nextMarkerNumber(proj) {
  const max = proj.markers.reduce((acc, m) => Math.max(acc, m.num), 0);
  return max + 1;
}

function addMarkerAt(nx, ny) {
  const proj = getProject();
  if (!proj || !proj.photoData) return;
  snapshotMarkers();
  const num = nextMarkerNumber(proj);
  const marker = {
    id: 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    num,
    x: Math.max(0.04, Math.min(0.96, nx)),
    y: Math.max(0.04, Math.min(0.96, ny)),
    status: 'available',
    price: '',
    note: ''
  };
  proj.markers.push(marker);
  proj.updatedAt = Date.now();
  selectedMarkerId = marker.id;
  saveProjects();
  renderMarkers();
  renderListAndStats();
}

function cycleMarkerStatus(markerId) {
  const proj = getProject();
  const m = proj?.markers.find(item => item.id === markerId);
  if (!m) return;
  snapshotMarkers();
  const idx = STATUS_ORDER.indexOf(m.status);
  m.status = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
  proj.updatedAt = Date.now();
  selectedMarkerId = m.id;
  saveProjects();
  renderMarkers();
  renderListAndStats();
}

function setMarkerStatus(markerId, status) {
  if (!STATUS_ORDER.includes(status)) return;
  const proj = getProject();
  const m = proj?.markers.find(item => item.id === markerId);
  if (!m || m.status === status) return;
  snapshotMarkers();
  m.status = status;
  proj.updatedAt = Date.now();
  selectedMarkerId = m.id;
  saveProjects();
  renderMarkers();
  renderListAndStats();
}

function deleteMarker(markerId) {
  const proj = getProject();
  if (!proj) return;
  if (!proj.markers.some(m => m.id === markerId)) return;
  snapshotMarkers();
  proj.markers = proj.markers.filter(m => m.id !== markerId);
  if (selectedMarkerId === markerId) selectedMarkerId = '';
  proj.updatedAt = Date.now();
  saveProjects();
  renderMarkers();
  renderListAndStats();
}

function formatMoney(raw) {
  if (!raw) return '';
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return '';
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.00$/, '');
  return prefs.currency + formatted;
}

// Rendering
function createCrossSvg() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 36 36');
  svg.setAttribute('class', 'marker-cross');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M10 10L26 26M26 10L10 26');
  p.setAttribute('stroke', '#fffef9');
  p.setAttribute('stroke-width', '2.4');
  p.setAttribute('stroke-linecap', 'round');
  p.setAttribute('stroke-opacity', '0.92');
  svg.append(p);
  return svg;
}

function renderMarkers() {
  const proj = getProject();
  markerLayer.replaceChildren();
  if (!proj || !proj.photoData) return;

  const sorted = [...proj.markers].sort((a, b) => a.num - b.num);
  for (const m of sorted) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'marker-dot size-' + prefs.dotSize + ' status-' + m.status +
      (m.id === selectedMarkerId ? ' selected' : '');
    dot.style.left = (m.x * 100).toFixed(2) + '%';
    dot.style.top = (m.y * 100).toFixed(2) + '%';
    dot.dataset.id = m.id;
    dot.setAttribute('aria-label', '#' + m.num + ' ' + t(statusKey(m.status)));

    const numSpan = document.createElement('span');
    numSpan.className = 'marker-num';
    numSpan.textContent = String(m.num);
    dot.append(numSpan);

    if (m.status === 'sold') {
      dot.append(createCrossSvg());
    } else if (m.status === 'reserved') {
      const badge = document.createElement('span');
      badge.className = 'marker-badge' +
        (m.x > 0.90 ? ' pos-left' : '') +
        (m.y < 0.12 ? ' pos-low' : '');
      badge.textContent = t('reservedBadge');
      dot.append(badge);
    }

    if (prefs.showPricesOnImage && m.price) {
      const priceStr = formatMoney(m.price);
      if (priceStr) {
        const pill = document.createElement('span');
        pill.className = 'marker-price-pill' + (m.y > 0.86 ? ' above' : '');
        pill.textContent = priceStr;
        dot.append(pill);
      }
    }

    bindDotPointer(dot, m);
    markerLayer.append(dot);
  }
}

function bindDotPointer(dot, marker) {
  dot.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    const rect = canvasStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dot.setPointerCapture(event.pointerId);
    dragState = {
      id: marker.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: marker.x,
      startY: marker.y,
      rect,
      moved: false,
      snapshotTaken: false
    };
  });

  dot.addEventListener('pointermove', event => {
    if (!dragState || dragState.id !== marker.id || dragState.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragState.startClientX;
    const dy = event.clientY - dragState.startClientY;
    if (!dragState.moved && Math.hypot(dx, dy) < 6) return;
    if (!dragState.snapshotTaken) {
      snapshotMarkers();
      dragState.snapshotTaken = true;
    }
    dragState.moved = true;
    const nx = Math.max(0.04, Math.min(0.96, dragState.startX + dx / dragState.rect.width));
    const ny = Math.max(0.04, Math.min(0.96, dragState.startY + dy / dragState.rect.height));
    marker.x = nx;
    marker.y = ny;
    dot.style.left = (nx * 100).toFixed(2) + '%';
    dot.style.top = (ny * 100).toFixed(2) + '%';
  });

  const endDrag = event => {
    if (!dragState || dragState.id !== marker.id || dragState.pointerId !== event.pointerId) return;
    const wasMoved = dragState.moved;
    dragState = null;
    if (wasMoved) {
      const proj = getProject();
      if (proj) proj.updatedAt = Date.now();
      selectedMarkerId = marker.id;
      saveProjects();
      renderMarkers();
      renderListAndStats();
    } else {
      cycleMarkerStatus(marker.id);
    }
  };
  dot.addEventListener('pointerup', endDrag);
  dot.addEventListener('pointercancel', endDrag);
}

function statusKey(status) {
  if (status === 'reserved') return 'statusReserved';
  if (status === 'sold') return 'statusSold';
  return 'statusAvailable';
}

function computeStats(proj) {
  let avail = 0, res = 0, sold = 0, totalAvailPrice = 0, hasAnyPrice = false;
  for (const m of proj.markers) {
    if (m.status === 'available') {
      avail++;
      const p = Number(m.price);
      if (Number.isFinite(p) && p > 0) {
        totalAvailPrice += p;
        hasAnyPrice = true;
      }
    } else if (m.status === 'reserved') {
      res++;
      const p = Number(m.price);
      if (Number.isFinite(p) && p > 0) hasAnyPrice = true;
    } else {
      sold++;
      const p = Number(m.price);
      if (Number.isFinite(p) && p > 0) hasAnyPrice = true;
    }
  }
  return { avail, res, sold, totalAvailPrice, hasAnyPrice };
}

function generatePostText() {
  const proj = getProject();
  if (!proj) return '';
  const sorted = [...proj.markers].sort((a, b) => a.num - b.num);
  const availItems = sorted.filter(m => m.status === 'available');
  const resItems = sorted.filter(m => m.status === 'reserved');
  const soldItems = sorted.filter(m => m.status === 'sold');

  const today = new Date();
  const dateStr = today.getFullYear() + '-' +
    String(today.getMonth() + 1).padStart(2, '0') + '-' +
    String(today.getDate()).padStart(2, '0');
  const header = (proj.title.trim() || t('listHeaderDefault')) + ' (' + t('dateUpdatedLabel') + ' ' + dateStr + ')';
  const lines = [header, ''];

  if (!proj.markers.length) {
    lines.push(t('noItemsYet'));
    return lines.join('\n');
  }

  const formatLine = (m, prefix = '') => {
    const parts = [prefix + m.num];
    if (m.note.trim()) parts.push(m.note.trim());
    const money = formatMoney(m.price);
    if (money) parts.push(money);
    return parts.join(' ');
  };

  if (availItems.length) {
    lines.push('[' + t('statusAvailable') + ' ' + availItems.length + ']');
    for (const m of availItems) lines.push(formatLine(m, '#'));
  } else {
    lines.push(t('listEmpty'));
  }

  if (prefs.includeReserved && resItems.length) {
    lines.push('', '[' + t('statusReserved') + ' ' + resItems.length + ']');
    for (const m of resItems) lines.push(formatLine(m, '#'));
  }

  if (prefs.includeSold && soldItems.length) {
    lines.push('', '[' + t('statusSold') + ' ' + soldItems.length + ']');
    lines.push(soldItems.map(m => '#' + m.num).join(' '));
  }

  const stats = computeStats(proj);
  if (stats.hasAnyPrice && stats.totalAvailPrice > 0) {
    const totalStr = Number.isInteger(stats.totalAvailPrice)
      ? String(stats.totalAvailPrice)
      : stats.totalAvailPrice.toFixed(2).replace(/\.00$/, '');
    lines.push('', t('listTotalLabel') + ': ' + prefs.currency + totalStr + ' (' + availItems.length + ' ' + t('listCountSuffix') + ')');
  }

  return lines.join('\n');
}

function syncSelectedClasses() {
  for (const dot of markerLayer.querySelectorAll('.marker-dot')) {
    dot.classList.toggle('selected', dot.dataset.id === selectedMarkerId);
  }
  for (const row of el('itemList').querySelectorAll('.item-row')) {
    row.classList.toggle('selected', row.dataset.id === selectedMarkerId);
  }
}

function normalizePriceInput(raw) {
  let cleaned = String(raw || '').replace(/[^\d.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    const intPart = cleaned.slice(0, dotIdx).slice(0, 9);
    const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
    cleaned = intPart + '.' + decPart;
  } else {
    cleaned = cleaned.slice(0, 9);
  }
  return cleaned;
}

function renderListAndStats() {
  const proj = getProject();
  if (!proj) return;
  const stats = computeStats(proj);
  el('countAvail').textContent = String(stats.avail);
  el('countRes').textContent = String(stats.res);
  el('countSold').textContent = String(stats.sold);
  el('sumWrap').hidden = !stats.hasAnyPrice;
  if (stats.hasAnyPrice) {
    const rounded = Number.isInteger(stats.totalAvailPrice)
      ? String(stats.totalAvailPrice)
      : stats.totalAvailPrice.toFixed(2).replace(/\.00$/, '');
    el('sumAvail').textContent = prefs.currency + rounded;
  }

  const list = el('itemList');
  list.replaceChildren();
  const sorted = [...proj.markers].sort((a, b) => a.num - b.num);
  el('noItemsHint').hidden = sorted.length > 0;
  el('clearMarkersBtn').disabled = sorted.length === 0;

  for (const m of sorted) {
    const li = document.createElement('li');
    li.className = 'item-row' + (m.id === selectedMarkerId ? ' selected' : '');
    li.dataset.id = m.id;

    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'row-badge status-' + m.status;
    badge.textContent = String(m.num);
    badge.setAttribute('aria-label', '#' + m.num + ' ' + t(statusKey(m.status)));
    badge.onclick = () => cycleMarkerStatus(m.id);

    const fields = document.createElement('div');
    fields.className = 'row-fields';

    const noteInput = document.createElement('input');
    noteInput.type = 'text';
    noteInput.className = 'row-note';
    noteInput.maxLength = 60;
    noteInput.value = m.note;
    noteInput.placeholder = t('itemNotePlaceholder');
    noteInput.setAttribute('aria-label', '#' + m.num + ' ' + t('itemNotePlaceholder'));
    noteInput.onfocus = () => { selectedMarkerId = m.id; syncSelectedClasses(); };
    noteInput.oninput = () => {
      m.note = noteInput.value.slice(0, 60);
      proj.updatedAt = Date.now();
      saveProjects();
      el('postPreview').value = generatePostText();
    };

    const priceInput = document.createElement('input');
    priceInput.type = 'text';
    priceInput.className = 'row-price';
    priceInput.inputMode = 'decimal';
    priceInput.autocomplete = 'off';
    priceInput.value = m.price;
    priceInput.placeholder = t('pricePlaceholder');
    priceInput.setAttribute('aria-label', '#' + m.num + ' ' + t('pricePlaceholder'));
    priceInput.onfocus = () => { selectedMarkerId = m.id; syncSelectedClasses(); };
    priceInput.oninput = () => {
      const normalized = normalizePriceInput(priceInput.value);
      if (priceInput.value !== normalized) priceInput.value = normalized;
      m.price = normalized;
      proj.updatedAt = Date.now();
      saveProjects();
      renderMarkers();
      const s = computeStats(proj);
      el('sumWrap').hidden = !s.hasAnyPrice;
      if (s.hasAnyPrice) {
        const rounded = Number.isInteger(s.totalAvailPrice)
          ? String(s.totalAvailPrice)
          : s.totalAvailPrice.toFixed(2).replace(/\.00$/, '');
        el('sumAvail').textContent = prefs.currency + rounded;
      }
      el('postPreview').value = generatePostText();
    };

    fields.append(noteInput, priceInput);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'row-del';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', t('deleteItemAria') + ' #' + m.num);
    delBtn.onclick = () => deleteMarker(m.id);

    const chipGroup = document.createElement('div');
    chipGroup.className = 'row-status-group';
    for (const st of STATUS_ORDER) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'status-chip' + (m.status === st ? ' active-' + st : '');
      chip.textContent = t(statusKey(st));
      chip.onclick = () => setMarkerStatus(m.id, st);
      chipGroup.append(chip);
    }

    li.append(badge, fields, delBtn, chipGroup);
    list.append(li);
  }

  el('postPreview').value = generatePostText();
  syncWorkspaceChrome();
}

function syncWorkspaceChrome() {
  const proj = getProject();
  const hasPhoto = Boolean(proj?.photoData);
  const hasMultiple = projects.length > 1;
  projectBar.hidden = !hasPhoto && !hasMultiple;
  sidePane.hidden = !hasPhoto;
  statsRow.hidden = !hasPhoto;
  stageHint.hidden = !hasPhoto;
  workspaceEl.classList.toggle('empty-only', !hasPhoto);
  el('exportPng').disabled = !hasPhoto;
  el('copyList').disabled = !hasPhoto || !proj?.markers.length;
}

function renderProjectBar() {
  const select = el('projectSelect');
  select.replaceChildren();
  projects.forEach((p, idx) => {
    const label = p.title.trim() || t('defaultProjectTitle', { n: idx + 1 });
    const countLabel = p.markers.length ? ' (' + p.markers.filter(m => m.status === 'available').length + '/' + p.markers.length + ')' : '';
    select.add(new Option(label + countLabel, p.id));
  });
  select.value = currentProjectId;
  const proj = getProject();
  if (document.activeElement !== el('projectTitle')) {
    el('projectTitle').value = proj ? proj.title : '';
  }
  el('deleteProject').disabled = projects.length <= 1 && !proj?.photoData && !proj?.markers.length;
}

function renderPrefs() {
  for (const [id, size] of [['sizeS', 'sm'], ['sizeM', 'md'], ['sizeL', 'lg']]) {
    el(id).classList.toggle('active', prefs.dotSize === size);
  }
  el('showPricesOnImage').checked = prefs.showPricesOnImage;
  el('showHeaderFooter').checked = prefs.showFrameBar;
  el('includeReserved').checked = prefs.includeReserved;
  el('includeSold').checked = prefs.includeSold;
  el('currencySelect').value = prefs.currency;
}

function renderAll() {
  renderProjectBar();
  renderPrefs();
  renderMarkers();
  renderListAndStats();
  el('undoBtn').disabled = undoStack.length === 0;
  syncWorkspaceChrome();
}

// High-resolution 1080px PNG generator
function buildExportCanvas() {
  const proj = getProject();
  if (!proj || !activeImageBitmap) return null;

  const imgW = activeImageBitmap.width || activeImageBitmap.naturalWidth;
  const imgH = activeImageBitmap.height || activeImageBitmap.naturalHeight;
  const outW = EXPORT_WIDTH;
  const imgOutH = Math.max(1, Math.round((outW / imgW) * imgH));
  const showBars = prefs.showFrameBar;
  const headerH = showBars ? 88 : 0;
  const footerH = showBars ? 72 : 0;
  const outH = imgOutH + headerH + footerH;

  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d');

  // Warm paper background
  ctx.fillStyle = '#f5f3ec';
  ctx.fillRect(0, 0, outW, outH);

  // Header bar
  if (showBars) {
    const titleText = proj.title.trim() || t('listHeaderDefault');
    ctx.fillStyle = '#262e28';
    ctx.font = '700 34px system-ui, -apple-system, "PingFang TC", "Noto Sans TC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(titleText, 36, headerH / 2 + 1, outW - 280);

    const today = new Date();
    const dateStr = today.getFullYear() + '-' +
      String(today.getMonth() + 1).padStart(2, '0') + '-' +
      String(today.getDate()).padStart(2, '0');
    ctx.fillStyle = '#59625a';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(t('dateUpdatedLabel') + ' ' + dateStr, outW - 36, headerH / 2 + 1);

    ctx.fillStyle = '#dcdbd0';
    ctx.fillRect(0, headerH - 2, outW, 2);
  }

  // Photo
  ctx.drawImage(activeImageBitmap, 0, headerH, outW, imgOutH);

  // Markers scaled cleanly for 1080px width
  const radius = prefs.dotSize === 'sm' ? 24 : prefs.dotSize === 'lg' ? 38 : 30;
  const fontSize = Math.round(radius * 0.94);
  const sorted = [...proj.markers].sort((a, b) => a.num - b.num);

  for (const m of sorted) {
    const cx = m.x * outW;
    const cy = headerH + m.y * imgOutH;

    ctx.save();
    // Subtle drop shadow
    ctx.shadowColor = 'rgba(20, 26, 22, 0.32)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;

    // Reserved outer warm ring
    if (m.status === 'reserved') {
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 243, 223, 0.92)';
      ctx.fill();
    }

    // Main circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    if (m.status === 'available') ctx.fillStyle = '#2d5f49';
    else if (m.status === 'reserved') ctx.fillStyle = '#9a5f19';
    else ctx.fillStyle = 'rgba(66, 71, 67, 0.88)';
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = m.status === 'sold' ? 'rgba(255, 255, 255, 0.78)' : '#ffffff';
    ctx.stroke();

    // Number inside circle
    ctx.fillStyle = m.status === 'sold' ? 'rgba(245, 243, 236, 0.75)' : '#ffffff';
    ctx.font = '700 ' + fontSize + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(m.num), cx, cy + 1.5);

    // Restrained crisp cross for sold status
    if (m.status === 'sold') {
      const len = radius * 0.62;
      ctx.beginPath();
      ctx.moveTo(cx - len, cy - len);
      ctx.lineTo(cx + len, cy + len);
      ctx.moveTo(cx + len, cy - len);
      ctx.lineTo(cx - len, cy + len);
      ctx.strokeStyle = 'rgba(255, 254, 249, 0.92)';
      ctx.lineWidth = Math.max(3, radius * 0.14);
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Hold pill badge on top-right (clamped inside photo bounds)
    if (m.status === 'reserved') {
      const badgeLabel = t('reservedBadge');
      ctx.font = '700 ' + Math.max(15, Math.round(radius * 0.56)) + 'px system-ui, "PingFang TC", "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(badgeLabel).width;
      const bw = Math.max(tw + 14, radius * 0.82);
      const bh = Math.max(24, radius * 0.78);
      const bx = Math.max(bw / 2 + 4, Math.min(outW - bw / 2 - 4, cx + radius * 0.72));
      const by = Math.max(headerH + bh / 2 + 4, Math.min(headerH + imgOutH - bh / 2 - 4, cy - radius * 0.72));
      ctx.fillStyle = '#fff8ea';
      ctx.strokeStyle = '#9a5f19';
      ctx.lineWidth = 2.5;
      roundRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, bh / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7d4a0e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeLabel, bx, by + 1);
    }

    // Optional price tag under marker (flips above if close to bottom edge)
    if (prefs.showPricesOnImage && m.price) {
      const priceStr = formatMoney(m.price);
      if (priceStr) {
        const pf = Math.max(17, Math.round(radius * 0.6));
        ctx.font = '600 ' + pf + 'px system-ui, sans-serif';
        const tw = ctx.measureText(priceStr).width;
        const pw = tw + 16;
        const ph = pf + 10;
        const px = Math.max(pw / 2 + 6, Math.min(outW - pw / 2 - 6, cx));
        let py = cy + radius + 6;
        if (py + ph > headerH + imgOutH - 4) {
          py = Math.max(headerH + 4, cy - radius - 6 - ph);
        }
        ctx.fillStyle = 'rgba(30, 38, 33, 0.86)';
        roundRect(ctx, px - pw / 2, py, pw, ph, 8);
        ctx.fill();
        ctx.fillStyle = '#fffef9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(priceStr, px, py + ph / 2 + 0.5);
      }
    }
    ctx.restore();
  }

  // Footer status bar
  if (showBars) {
    const fy = headerH + imgOutH;
    ctx.fillStyle = '#dcdbd0';
    ctx.fillRect(0, fy, outW, 2);

    const stats = computeStats(proj);
    ctx.font = '600 24px system-ui, "PingFang TC", "Noto Sans TC", sans-serif';
    ctx.textBaseline = 'middle';
    const midY = fy + footerH / 2 + 1;

    const segments = [
      { color: '#2d5f49', text: t('statusAvailable') + ' ' + stats.avail },
      { color: '#9a5f19', text: t('statusReserved') + ' ' + stats.res },
      { color: '#515652', text: t('statusSold') + ' ' + stats.sold }
    ];
    let x = 36;
    ctx.textAlign = 'left';
    for (const seg of segments) {
      ctx.beginPath();
      ctx.arc(x + 8, midY, 8, 0, Math.PI * 2);
      ctx.fillStyle = seg.color;
      ctx.fill();
      x += 24;
      ctx.fillStyle = '#262e28';
      ctx.fillText(seg.text, x, midY);
      x += ctx.measureText(seg.text).width + 32;
    }

    if (stats.hasAnyPrice && stats.totalAvailPrice > 0) {
      const totalStr = Number.isInteger(stats.totalAvailPrice)
        ? String(stats.totalAvailPrice)
        : stats.totalAvailPrice.toFixed(2).replace(/\.00$/, '');
      ctx.fillStyle = '#345747';
      ctx.textAlign = 'right';
      ctx.fillText(t('remainingTotal') + ' ' + prefs.currency + totalStr, outW - 36, midY);
    }
  }

  return c;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function makeExportFilename() {
  const proj = getProject();
  const safeTitle = (proj?.title || 'still-here')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'still-here';
  const d = new Date();
  const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  return safeTitle + '-' + stamp + '.png';
}

function renderExportPreview() {
  const proj = getProject();
  if (!proj || !activeImageBitmap) return false;
  const outCanvas = buildExportCanvas();
  if (!outCanvas) return false;

  exportPreviewCanvas.width = outCanvas.width;
  exportPreviewCanvas.height = outCanvas.height;
  exportPreviewCanvas.getContext('2d').drawImage(outCanvas, 0, 0);
  const stats = computeStats(proj);
  el('exportMeta').textContent = outCanvas.width + ' × ' + outCanvas.height + ' px · ' +
    t('statusAvailable') + ' ' + stats.avail + ' · ' +
    t('statusReserved') + ' ' + stats.res + ' · ' +
    t('statusSold') + ' ' + stats.sold;

  const filename = makeExportFilename();
  lastExportFilename = filename;
  lastExportBlob = null;

  outCanvas.toBlob(blob => {
    if (!blob) return;
    lastExportBlob = blob;

    // Show share-image button only if browser supports sharing files
    let canShareFiles = false;
    try {
      if (navigator.canShare && typeof File === 'function') {
        const testFile = new File([blob], filename, { type: 'image/png' });
        canShareFiles = navigator.canShare({ files: [testFile] });
      }
    } catch {}
    el('shareImageBtn').hidden = !canShareFiles;
  }, 'image/png');
  return true;
}

function exportPngFlow() {
  const proj = getProject();
  if (!proj || !activeImageBitmap) {
    showToast(t('toastNoPhoto'));
    return;
  }
  if (!renderExportPreview()) return;
  if (!exportDialog.open) exportDialog.showModal();
}

// Clipboard helper with fallback
async function copyText(text, successMsg) {
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {}
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.focus();
      ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch {}
  }
  showToast(ok ? successMsg : t('toastCopyFail'));
}

// Translation
function translate() {
  const code = activeLang();
  const dict = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appTitle;
  languageSelect.options[0].textContent = dict.auto;
  languageSelect.value = langChoice || 'auto';

  el('language').setAttribute('aria-label', dict.language);
  el('help').setAttribute('aria-label', dict.help);
  el('close').setAttribute('aria-label', dict.close);
  el('closeExport').setAttribute('aria-label', dict.close);
  el('shareBtn').setAttribute('aria-label', dict.share);
  el('deleteProject').setAttribute('aria-label', dict.deleteProject);
  el('projectTitle').placeholder = dict.projectTitlePlaceholder;
  document.querySelector('.size-seg')?.setAttribute('aria-label', dict.sizeAriaLabel);

  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (dict[key] !== undefined) node.textContent = dict[key];
  }

  renderAll();
}

// Event bindings
languageSelect.onchange = () => {
  langChoice = matchLanguage(languageSelect.value);
  try {
    if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!langChoice) translate(); });

el('help').onclick = () => helpDialog.showModal();
el('closeExport').onclick = () => exportDialog.close();

el('shareBtn').onclick = async () => {
  const shareUrl = location.protocol === 'file:' ? 'https://peterkuo.github.io/still-here/' : location.href.split('#')[0];
  const shareData = { title: t('appTitle'), text: t('helpIntro'), url: shareUrl };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await copyText(shareUrl, t('toastShareCopied'));
};

el('uploadBtn').onclick = () => photoInput.click();
el('replacePhotoBtn').onclick = () => photoInput.click();
el('sampleBtn').onclick = () => { loadSampleProject(); };

photoInput.onchange = () => {
  const file = photoInput.files?.[0];
  photoInput.value = '';
  if (file) handleImageFile(file);
};

// Drag & drop photo import
dropZone.addEventListener('dragover', event => {
  event.preventDefault();
  dropZone.classList.add('drag-over');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', event => {
  event.preventDefault();
  dropZone.classList.remove('drag-over');
  const file = event.dataTransfer?.files?.[0];
  if (file) handleImageFile(file);
});

// Paste photo from clipboard
document.addEventListener('paste', event => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const items = event.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        handleImageFile(file);
        break;
      }
    }
  }
});

// Click photo canvas to add a new numbered marker
photoCanvas.addEventListener('click', event => {
  const rect = photoCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const nx = (event.clientX - rect.left) / rect.width;
  const ny = (event.clientY - rect.top) / rect.height;
  addMarkerAt(nx, ny);
});

// Project controls
el('projectSelect').onchange = async () => {
  currentProjectId = el('projectSelect').value;
  selectedMarkerId = '';
  undoStack = [];
  saveProjects();
  await loadActivePhoto();
  renderAll();
};

el('newProject').onclick = async () => {
  const p = makeEmptyProject('');
  projects.push(p);
  currentProjectId = p.id;
  selectedMarkerId = '';
  undoStack = [];
  saveProjects();
  await loadActivePhoto();
  renderAll();
  showToast(t('toastProjectCreated'));
};

el('projectTitle').oninput = () => {
  const proj = getProject();
  if (!proj) return;
  proj.title = el('projectTitle').value.slice(0, 40);
  proj.updatedAt = Date.now();
  saveProjects();
  renderProjectBar();
  el('postPreview').value = generatePostText();
  syncWorkspaceChrome();
}

function syncWorkspaceChrome() {
  const proj = getProject();
  const hasPhoto = Boolean(proj?.photoData);
  const hasMultiple = projects.length > 1;
  projectBar.hidden = !hasPhoto && !hasMultiple;
  sidePane.hidden = !hasPhoto;
  statsRow.hidden = !hasPhoto;
  stageHint.hidden = !hasPhoto;
  workspaceEl.classList.toggle('empty-only', !hasPhoto);
  el('exportPng').disabled = !hasPhoto;
  el('copyList').disabled = !hasPhoto || !proj?.markers.length;
};

async function restoreDeletedProject() {
  if (!deletedProjectBackup) return;
  const { project, index } = deletedProjectBackup;
  deletedProjectBackup = null;
  // If only an empty placeholder was created after deleting the last project, replace it
  if (projects.length === 1 && !projects[0].photoData && !projects[0].markers.length && !projects[0].title) {
    projects = [project];
  } else {
    const insertAt = Math.max(0, Math.min(projects.length, index));
    projects.splice(insertAt, 0, project);
  }
  currentProjectId = project.id;
  selectedMarkerId = '';
  undoStack = [];
  saveProjects();
  await loadActivePhoto();
  renderAll();
  showToast(t('toastProjectRestored'));
}

el('deleteProject').onclick = async () => {
  const proj = getProject();
  if (!proj) return;
  const idx = projects.findIndex(p => p.id === proj.id);
  deletedProjectBackup = { project: proj, index: idx < 0 ? 0 : idx };
  projects = projects.filter(p => p.id !== proj.id);
  if (!projects.length) {
    projects.push(makeEmptyProject(''));
  }
  currentProjectId = projects[0].id;
  selectedMarkerId = '';
  undoStack = [];
  saveProjects();
  await loadActivePhoto();
  renderAll();
  showToast(t('toastProjectDeleted'), 5000, {
    label: t('undo'),
    onClick: () => { restoreDeletedProject(); }
  });
};

function clearAllMarkersWithUndo() {
  const proj = getProject();
  if (!proj || !proj.markers.length) return;
  snapshotMarkers();
  proj.markers = [];
  selectedMarkerId = '';
  proj.updatedAt = Date.now();
  saveProjects();
  renderMarkers();
  renderListAndStats();
  showToast(t('toastMarkersCleared'), 4500, {
    label: t('undo'),
    onClick: () => performUndo()
  });
}

// Stage toolbar
el('undoBtn').onclick = () => performUndo();
el('clearMarkersBtn').onclick = () => clearAllMarkersWithUndo();

for (const [id, size] of [['sizeS', 'sm'], ['sizeM', 'md'], ['sizeL', 'lg']]) {
  el(id).onclick = () => {
    prefs.dotSize = size;
    savePrefs();
    renderPrefs();
    renderMarkers();
  };
}

// Primary actions
el('exportPng').onclick = () => exportPngFlow();
el('copyList').onclick = () => {
  const proj = getProject();
  if (!proj || !proj.markers.length) {
    showToast(t('toastNoItems'));
    return;
  }
  copyText(generatePostText(), t('toastCopied'));
};

el('downloadAgainBtn').onclick = () => {
  if (lastExportBlob) {
    triggerBlobDownload(lastExportBlob, lastExportFilename);
    showToast(t('toastExported'));
  }
};
el('shareImageBtn').onclick = async () => {
  if (!lastExportBlob || typeof File !== 'function') return;
  try {
    const file = new File([lastExportBlob], lastExportFilename, { type: 'image/png' });
    await navigator.share({ files: [file], title: getProject()?.title || t('appTitle') });
  } catch (err) {
    if (err && err.name !== 'AbortError') showToast(t('toastCopyFail'));
  }
};

// Tabs
function switchTab(tab) {
  activeTab = tab;
  el('tabItems').classList.toggle('active', tab === 'items');
  el('tabItems').setAttribute('aria-selected', String(tab === 'items'));
  el('tabPost').classList.toggle('active', tab === 'post');
  el('tabPost').setAttribute('aria-selected', String(tab === 'post'));
  el('itemsPanel').hidden = tab !== 'items';
  el('postPanel').hidden = tab !== 'post';
  if (tab === 'post') el('postPreview').value = generatePostText();
}
el('tabItems').onclick = () => switchTab('items');
el('tabPost').onclick = () => switchTab('post');

// Options
el('showPricesOnImage').onchange = () => {
  prefs.showPricesOnImage = el('showPricesOnImage').checked;
  savePrefs();
  renderMarkers();
};
el('showHeaderFooter').onchange = () => {
  prefs.showFrameBar = el('showHeaderFooter').checked;
  savePrefs();
  if (exportDialog.open) renderExportPreview();
};
el('includeReserved').onchange = () => {
  prefs.includeReserved = el('includeReserved').checked;
  savePrefs();
  el('postPreview').value = generatePostText();
  syncWorkspaceChrome();
}

function syncWorkspaceChrome() {
  const proj = getProject();
  const hasPhoto = Boolean(proj?.photoData);
  const hasMultiple = projects.length > 1;
  projectBar.hidden = !hasPhoto && !hasMultiple;
  sidePane.hidden = !hasPhoto;
  statsRow.hidden = !hasPhoto;
  stageHint.hidden = !hasPhoto;
  workspaceEl.classList.toggle('empty-only', !hasPhoto);
  el('exportPng').disabled = !hasPhoto;
  el('copyList').disabled = !hasPhoto || !proj?.markers.length;
};
el('includeSold').onchange = () => {
  prefs.includeSold = el('includeSold').checked;
  savePrefs();
  el('postPreview').value = generatePostText();
  syncWorkspaceChrome();
}

function syncWorkspaceChrome() {
  const proj = getProject();
  const hasPhoto = Boolean(proj?.photoData);
  const hasMultiple = projects.length > 1;
  projectBar.hidden = !hasPhoto && !hasMultiple;
  sidePane.hidden = !hasPhoto;
  statsRow.hidden = !hasPhoto;
  stageHint.hidden = !hasPhoto;
  workspaceEl.classList.toggle('empty-only', !hasPhoto);
  el('exportPng').disabled = !hasPhoto;
  el('copyList').disabled = !hasPhoto || !proj?.markers.length;
};
el('currencySelect').onchange = () => {
  prefs.currency = el('currencySelect').value;
  savePrefs();
  renderMarkers();
  renderListAndStats();
};

// Desktop keyboard shortcuts: Ctrl/Cmd+Z undo, Delete/Backspace remove selected dot
document.addEventListener('keydown', event => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (helpDialog.open || exportDialog.open) return;
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
    if (undoStack.length) {
      event.preventDefault();
      performUndo();
    }
    return;
  }
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedMarkerId) {
    event.preventDefault();
    deleteMarker(selectedMarkerId);
  }
});

// Boot
loadState();
translate();
loadActivePhoto();
