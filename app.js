const SVG_NS = "http://www.w3.org/2000/svg";

const library = [
  {
    name: "Build",
    items: [
      { type: "wall", name: "Wall", w: 180, h: 16, layer: "structure", role: "wall", thickness: 16 },
      { type: "floor", name: "Room Area", w: 180, h: 120, layer: "structure", role: "room" },
      { type: "stairs", name: "Stairs", w: 70, h: 150, layer: "structure", role: "stairs" },
      { type: "column", name: "Post", w: 34, h: 34, layer: "structure", role: "support" }
    ]
  },
  {
    name: "Doors & Windows",
    items: [
      { type: "door", name: "Door", w: 42, h: 12, layer: "openings", role: "door", attachTo: "wall" },
      { type: "door", name: "Wide Door", w: 78, h: 14, layer: "openings", role: "door", attachTo: "wall" },
      { type: "window", name: "Window", w: 72, h: 10, layer: "openings", role: "window", attachTo: "wall" },
      { type: "window", name: "Small Window", w: 44, h: 10, layer: "openings", role: "window", attachTo: "wall" }
    ]
  },
  {
    name: "Furniture",
    items: [
      { type: "furniture", name: "Table", w: 92, h: 46, layer: "furniture", role: "furniture" },
      { type: "furniture", name: "Sofa", w: 96, h: 38, layer: "furniture", role: "furniture" },
      { type: "furniture", name: "Cabinet", w: 58, h: 32, layer: "furniture", role: "furniture" },
      { type: "rug", name: "Rug", w: 104, h: 62, layer: "decor", role: "decor" }
    ]
  },
  {
    name: "Kitchen & Bath",
    items: [
      { type: "sink", name: "Sink", w: 52, h: 34, layer: "systems", role: "water" },
      { type: "toilet", name: "Toilet", w: 36, h: 46, layer: "systems", role: "water" },
      { type: "tub", name: "Tub", w: 84, h: 44, layer: "systems", role: "water" },
      { type: "furniture", name: "Counter", w: 96, h: 30, layer: "furniture", role: "furniture" }
    ]
  },
  {
    name: "Lights & Power",
    items: [
      { type: "light", name: "Light", w: 30, h: 30, layer: "systems", role: "electric" },
      { type: "outlet", name: "Outlet", w: 18, h: 18, layer: "systems", role: "electric" },
      { type: "switch", name: "Switch", w: 18, h: 18, layer: "systems", role: "electric" }
    ]
  },
  {
    name: "Surfaces",
    items: [
      { type: "material", name: "Tile", w: 130, h: 90, layer: "decor", role: "surface", pattern: "tile" },
      { type: "material", name: "Wood Floor", w: 130, h: 90, layer: "decor", role: "surface", pattern: "wood" },
      { type: "material", name: "Concrete", w: 100, h: 70, layer: "decor", role: "surface", pattern: "concrete" },
      { type: "material", name: "Grass", w: 130, h: 90, layer: "decor", role: "surface", pattern: "grass" },
      { type: "material", name: "Glass", w: 100, h: 70, layer: "decor", role: "surface", pattern: "glass" }
    ]
  },
  {
    name: "Details",
    items: [
      { type: "plant", name: "Plant", w: 34, h: 34, layer: "decor", role: "decor" },
      { type: "note", name: "Blueprint Note", w: 110, h: 44, layer: "decor", role: "annotation" }
    ]
  }
];

const state = {
  print: {
    id: crypto.randomUUID(),
    name: "My Home Plan",
    settings: {
      grid: 24,
      segment: 48,
      uprightLabels: true,
      snap: true,
      snapStrength: 18,
      zoom: 1,
      mode: "build",
      theme: "classic",
      layers: { structure: true, openings: true, furniture: true, systems: true, decor: true }
    },
    objects: [],
    rooms: []
  },
  tool: "select",
  autoFit: true,
  unsavedChanges: 0,
  autosaveTimer: null,
  pendingAutosave: false,
  inspectorEditActive: false,
  inspectorEditChanged: false,
  selected: new Set(),
  clipboard: [],
  history: [],
  future: [],
  previewFrame: null,
  drag: null,
  dragTemplate: null,
  placementPreview: null,
  libraryDrag: null,
  columnResize: null,
  tempWall: null,
  measure: null,
  pan: { x: 0, y: 0 },
  pointer: { x: 0, y: 0 },
  activeSnap: null
};

const $ = (id) => document.getElementById(id);
const dom = {
  svg: $("blueprint"),
  viewport: $("viewport"),
  rooms: $("roomsLayer"),
  objects: $("objectsLayer"),
  overlay: $("overlayLayer"),
  gridBack: $("gridBack"),
  libraryList: $("libraryList"),
  inspector: $("inspector"),
  printName: $("printName"),
  gridSize: $("gridSize"),
  segmentSize: $("segmentSize"),
  uprightLabelsToggle: $("uprightLabelsToggle"),
  snapToggle: $("snapToggle"),
  snapStrength: $("snapStrength"),
  zoomRange: $("zoomRange"),
  coordReadout: $("coordReadout"),
  snapReadout: $("snapReadout"),
  loadFile: $("loadFile"),
  loadPanel: $("loadPanel"),
  recentPrints: $("recentPrints"),
  settingsMenu: $("settingsMenu"),
  themeSelect: $("themeSelect")
};

function createSvg(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined && value !== null) node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function createHtml(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("data")) node.dataset[key.slice(4).toLowerCase()] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function saveHistory(countChange = true) {
  state.history.push(JSON.stringify(state.print));
  if (state.history.length > 80) state.history.shift();
  state.future = [];
  if (countChange) markChanged();
}

function restoreSnapshot(serialized) {
  state.print = JSON.parse(serialized);
  state.print.id ||= crypto.randomUUID();
  state.print.settings = {
    grid: 24,
    segment: 48,
    uprightLabels: true,
    snap: true,
    snapStrength: 18,
    zoom: 1,
    mode: "build",
    theme: "classic",
    layers: { structure: true, openings: true, furniture: true, systems: true, decor: true },
    ...(state.print.settings || {})
  };
  state.print.settings.layers = {
    structure: true,
    openings: true,
    furniture: true,
    systems: true,
    decor: true,
    ...(state.print.settings.layers || {})
  };
  state.print.objects ||= [];
  state.print.rooms ||= [];
  state.selected.clear();
  state.unsavedChanges = 0;
  syncControls();
  detectRooms();
  if (state.autoFit) fitBlueprintToCanvas();
  render();
}

function markChanged() {
  state.unsavedChanges += 1;
  if (state.unsavedChanges >= 15 && !state.pendingAutosave) {
    state.pendingAutosave = true;
    window.setTimeout(() => {
      state.pendingAutosave = false;
      if (state.unsavedChanges >= 15) {
        savePrint("autosave");
        dom.snapReadout.textContent = "Autosaved";
      }
    }, 0);
  }
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function round(value, places = 2) {
  return Number(value.toFixed(places));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleBetween(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function pointOnLine(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function updateUiScale() {
  const widthScale = window.innerWidth / 1180;
  const heightScale = window.innerHeight / 760;
  const scale = clamp(Math.min(widthScale, heightScale), 0.72, 1.12);
  document.documentElement.style.setProperty("--ui-scale", round(scale, 3));
}

function setWorkspaceColumn(type, width) {
  const limits = {
    blueprint: [260, Math.max(320, window.innerWidth - 520)],
    items: [210, 520],
    properties: [210, 480]
  };
  const [min, max] = limits[type] || [200, 500];
  const value = `${Math.round(clamp(width, min, max))}px`;
  if (type === "blueprint") document.documentElement.style.setProperty("--blueprint-col", value);
  if (type === "items") document.documentElement.style.setProperty("--items-col", value);
  if (type === "properties") document.documentElement.style.setProperty("--properties-col", value);
  if (state.autoFit) fitBlueprintToCanvas();
}

function rotatePoint(point, center, radians) {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  const x = point.x - center.x;
  const y = point.y - center.y;
  return { x: center.x + x * c - y * s, y: center.y + x * s + y * c };
}

function snapGrid(point) {
  if (!state.print.settings.snap) return point;
  const g = state.print.settings.grid;
  return { x: Math.round(point.x / g) * g, y: Math.round(point.y / g) * g };
}

function getSvgPoint(evt) {
  const pt = dom.svg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  const world = pt.matrixTransform(dom.viewport.getScreenCTM().inverse());
  return { x: world.x, y: world.y };
}

function applyViewport() {
  const z = state.print.settings.zoom;
  dom.viewport.setAttribute("transform", `translate(${state.pan.x} ${state.pan.y}) scale(${z})`);
  const grid = state.print.settings.grid;
  dom.svg.querySelector("#smallGrid").setAttribute("width", grid);
  dom.svg.querySelector("#smallGrid").setAttribute("height", grid);
  dom.svg.querySelector("#smallGrid path").setAttribute("d", `M ${grid} 0 L 0 0 0 ${grid}`);
  dom.svg.querySelector("#bigGrid").setAttribute("width", grid * 5);
  dom.svg.querySelector("#bigGrid").setAttribute("height", grid * 5);
  dom.svg.querySelector("#bigGrid rect").setAttribute("width", grid * 5);
  dom.svg.querySelector("#bigGrid rect").setAttribute("height", grid * 5);
  dom.svg.querySelector("#bigGrid path").setAttribute("d", `M ${grid * 5} 0 L 0 0 0 ${grid * 5}`);
}

function getPrintBounds() {
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const add = (p, pad = 0) => {
    bounds.minX = Math.min(bounds.minX, p.x - pad);
    bounds.minY = Math.min(bounds.minY, p.y - pad);
    bounds.maxX = Math.max(bounds.maxX, p.x + pad);
    bounds.maxY = Math.max(bounds.maxY, p.y + pad);
  };
  for (const obj of state.print.objects) {
    if (obj.kind === "wall") {
      add(obj.a, obj.thickness || 16);
      add(obj.b, obj.thickness || 16);
    } else {
      objectCorners(obj).forEach((point) => add(point, 8));
    }
  }
  if (!Number.isFinite(bounds.minX)) {
    return { minX: 0, minY: 0, maxX: 480, maxY: 320 };
  }
  return bounds;
}

function fitBlueprintToCanvas() {
  const rect = dom.svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const bounds = getPrintBounds();
  const width = Math.max(120, bounds.maxX - bounds.minX);
  const height = Math.max(120, bounds.maxY - bounds.minY);
  const padding = Math.max(36, Math.min(rect.width, rect.height) * 0.12);
  const fitZoom = clamp(Math.min((rect.width - padding * 2) / width, (rect.height - padding * 2) / height), 0.38, 1.18);
  state.print.settings.zoom = round(fitZoom, 3);
  state.pan.x = round(padding - bounds.minX * fitZoom);
  state.pan.y = round(padding - bounds.minY * fitZoom);
  dom.zoomRange.value = Math.round(fitZoom * 100);
  applyViewport();
}

function objectCenter(obj) {
  if (obj.kind === "wall") return pointOnLine(obj.a, obj.b, 0.5);
  return { x: obj.x, y: obj.y };
}

function wallLength(wall) {
  return distance(wall.a, wall.b);
}

function wallAngle(wall) {
  return angleBetween(wall.a, wall.b);
}

function nearestPointOnWall(point, wall) {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((point.x - wall.a.x) * dx + (point.y - wall.a.y) * dy) / len2;
  t = clamp(t, 0, 1);
  const seg = state.print.settings.segment;
  const segments = Math.max(1, Math.round(wallLength(wall) / seg));
  const snappedT = clamp(Math.round(t * segments) / segments, 0, 1);
  return { ...pointOnLine(wall.a, wall.b, snappedT), t: snappedT, wallId: wall.id, angle: wallAngle(wall) };
}

function findWallSnap(point) {
  let best = null;
  for (const wall of state.print.objects.filter((obj) => obj.kind === "wall")) {
    const candidate = nearestPointOnWall(point, wall);
    const d = distance(point, candidate);
    if (d <= state.print.settings.snapStrength + wall.thickness && (!best || d < best.distance)) {
      best = { ...candidate, wall, distance: d };
    }
  }
  return best;
}

function findEndpointSnap(point, ignoreId) {
  let best = null;
  for (const wall of state.print.objects.filter((obj) => obj.kind === "wall" && obj.id !== ignoreId)) {
    for (const endpoint of [wall.a, wall.b]) {
      const d = distance(point, endpoint);
      if (d <= state.print.settings.snapStrength && (!best || d < best.distance)) {
        best = { x: endpoint.x, y: endpoint.y, distance: d, wallId: wall.id };
      }
    }
  }
  return best;
}

function getSnapPoint(point, options = {}) {
  if (!state.print.settings.snap) return { point, snap: null };
  let snapped = snapGrid(point);
  let snap = { type: "grid", x: snapped.x, y: snapped.y };
  if (options.endpoint) {
    const endpoint = findEndpointSnap(point, options.ignoreId);
    if (endpoint) {
      snapped = { x: endpoint.x, y: endpoint.y };
      snap = { type: "wall endpoint", x: endpoint.x, y: endpoint.y };
    }
  }
  if (options.wall) {
    const wallSnap = findWallSnap(point);
    if (wallSnap) {
      snapped = { x: wallSnap.x, y: wallSnap.y };
      snap = { type: "wall segment", x: wallSnap.x, y: wallSnap.y, wall: wallSnap.wall, t: wallSnap.t, angle: wallSnap.angle };
    }
  }
  return { point: snapped, snap };
}

function attachObjectToWall(obj, point = { x: obj.x, y: obj.y }) {
  const snap = findWallSnap(point);
  if (!snap) return false;
  obj.x = round(snap.x);
  obj.y = round(snap.y);
  obj.rotation = round((snap.angle * 180) / Math.PI);
  obj.attachedTo = snap.wall.id;
  obj.attachT = round(snap.t, 4);
  return true;
}

function updateWallAttachments(wallId) {
  const wall = state.print.objects.find((obj) => obj.id === wallId);
  if (!wall) return;
  for (const obj of state.print.objects) {
    if (obj.attachedTo === wallId) {
      const point = pointOnLine(wall.a, wall.b, obj.attachT ?? 0.5);
      obj.x = round(point.x);
      obj.y = round(point.y);
      obj.rotation = round((wallAngle(wall) * 180) / Math.PI);
    }
  }
}

function newObjectFromTemplate(template, point) {
  if (template.type === "wall") {
    const length = template.w || 160;
    const a = snapGrid({ x: point.x - length / 2, y: point.y });
    const b = snapGrid({ x: point.x + length / 2, y: point.y });
    return {
      id: uid("wall"),
      kind: "wall",
      type: template.type,
      name: template.name,
      layer: template.layer,
      role: template.role,
      a,
      b,
      thickness: template.thickness || 14,
      locked: false,
      notes: "",
      structural: true
    };
  }
  const obj = {
    id: uid(template.type),
    kind: "object",
    type: template.type,
    name: template.name,
    category: template.category,
    layer: template.layer,
    role: template.role,
    x: round(point.x),
    y: round(point.y),
    w: template.w || 60,
    h: template.h || 40,
    rotation: template.rotation || 0,
    locked: false,
    notes: "",
    pattern: template.pattern,
    attachedTo: null,
    attachT: null
  };
  if (template.attachTo === "wall" && state.print.settings.snap) attachObjectToWall(obj, point);
  return obj;
}

function renderLibrary() {
  dom.libraryList.textContent = "";
  library.forEach((category, index) => {
    const details = createHtml("details", { class: "category", open: index < 4 ? "" : null });
    const summary = createHtml("summary", {}, [
      createHtml("span", { text: category.name }),
      createHtml("span", { text: `${category.items.length}` })
    ]);
    const items = createHtml("div", { class: "library-items" });
    category.items.forEach((template) => {
      const item = createHtml("div", { class: "library-item", draggable: "true" });
      item.dataset.template = JSON.stringify({ ...template, category: category.name });
      item.innerHTML = `
        <div class="preview ${previewClass(template.type, template.layer)} ${template.pattern ? `pattern-${template.pattern}` : ""}"></div>
        <div class="item-name">${template.name}</div>
        <div class="item-meta">${friendlyItemMeta(template)}</div>
      `;
      items.append(item);
    });
    details.append(summary, items);
    dom.libraryList.append(details);
  });
}

function friendlyItemMeta(template) {
  if (template.attachTo === "wall") return "goes on a wall";
  if (template.type === "wall") return "draw or drag";
  if (template.layer === "systems") return "utility";
  if (template.type === "material") return "surface";
  return "drag onto plan";
}

function previewClass(type, layer) {
  if (type === "wall" || type === "beam") return "wall";
  if (type === "door") return "door";
  if (type === "window") return "window";
  if (type === "floor" || type === "roof" || type === "ceiling") return "floor";
  if (layer === "systems") return "system";
  if (type === "material") return "material";
  return "furniture";
}

function render(options = {}) {
  applyViewport();
  dom.rooms.textContent = "";
  dom.objects.textContent = "";
  dom.overlay.textContent = "";
  renderRooms();
  for (const obj of state.print.objects) {
    if (!state.print.settings.layers[obj.layer]) continue;
    dom.objects.append(renderObject(obj));
  }
  renderSelection();
  renderTempOverlays();
  if (!options.skipInspector) renderInspector();
  dom.printName.value = state.print.name;
  dom.snapReadout.textContent = state.activeSnap ? `Lining up with ${state.activeSnap.type}` : (state.print.settings.snap ? "Items line up automatically" : "Free placement");
}

function renderObject(obj) {
  if (obj.kind === "wall") return renderWall(obj);
  const g = createSvg("g", {
    class: `canvas-object ${state.selected.has(obj.id) ? "selected" : ""} ${obj.locked ? "locked" : ""}`,
    "data-id": obj.id,
    transform: `translate(${obj.x} ${obj.y}) rotate(${obj.rotation || 0})`
  });
  if (obj.type === "door") renderDoor(g, obj);
  else if (obj.type === "window") renderWindow(g, obj);
  else if (obj.type === "stairs") renderStairs(g, obj);
  else if (obj.type === "outlet" || obj.type === "switch" || obj.type === "light") renderSystemSymbol(g, obj);
  else if (obj.type === "note") renderNote(g, obj);
  else if (obj.type === "brace") renderBrace(g, obj);
  else if (obj.type === "datum") renderDatum(g, obj);
  else if (obj.type === "section") renderSection(g, obj);
  else renderRectObject(g, obj);
  return g;
}

function renderWall(wall) {
  const g = createSvg("g", {
    class: `canvas-object ${state.selected.has(wall.id) ? "selected" : ""} ${wall.locked ? "locked" : ""}`,
    "data-id": wall.id
  });
  g.append(
    createSvg("line", {
      class: "wall-line",
      x1: wall.a.x,
      y1: wall.a.y,
      x2: wall.b.x,
      y2: wall.b.y,
      "stroke-width": wall.thickness
    }),
    createSvg("line", {
      class: "wall-core",
      x1: wall.a.x,
      y1: wall.a.y,
      x2: wall.b.x,
      y2: wall.b.y,
      "stroke-width": Math.max(2, wall.thickness - 8)
    })
  );
  const len = wallLength(wall);
  const angle = wallAngle(wall);
  const mid = pointOnLine(wall.a, wall.b, 0.5);
  const labelAttrs = {
    class: "measurement",
    x: mid.x,
    y: mid.y - 12
  };
  if (!state.print.settings.uprightLabels) {
    labelAttrs.transform = `rotate(${(angle * 180) / Math.PI} ${mid.x} ${mid.y - 12})`;
  }
  g.append(createSvg("text", labelAttrs, [document.createTextNode(`${Math.round(len)} in`)]));
  const segCount = Math.max(1, Math.round(len / state.print.settings.segment));
  for (let i = 1; i < segCount; i++) {
    const p = pointOnLine(wall.a, wall.b, i / segCount);
    const normal = angle + Math.PI / 2;
    g.append(createSvg("line", {
      class: "object-line",
      x1: p.x + Math.cos(normal) * (wall.thickness / 2 + 3),
      y1: p.y + Math.sin(normal) * (wall.thickness / 2 + 3),
      x2: p.x - Math.cos(normal) * (wall.thickness / 2 + 3),
      y2: p.y - Math.sin(normal) * (wall.thickness / 2 + 3),
      "stroke-width": 1,
      opacity: 0.45
    }));
  }
  return g;
}

function renderRectObject(g, obj) {
  const x = -obj.w / 2;
  const y = -obj.h / 2;
  const rect = createSvg("rect", { class: `object-fill ${obj.pattern ? `material-${obj.pattern}` : ""}`, x, y, width: obj.w, height: obj.h, rx: 2 });
  g.append(rect);
  if (obj.pattern === "tile" || obj.type === "ceiling") {
    for (let ix = x + 18; ix < obj.w / 2; ix += 18) g.append(createSvg("line", { class: "object-line", x1: ix, y1: y, x2: ix, y2: -y, opacity: 0.5 }));
    for (let iy = y + 18; iy < obj.h / 2; iy += 18) g.append(createSvg("line", { class: "object-line", x1: x, y1: iy, x2: -x, y2: iy, opacity: 0.5 }));
  }
  if (obj.pattern === "wood") {
    for (let iy = y + 12; iy < obj.h / 2; iy += 18) g.append(createSvg("path", { class: "object-line", d: `M ${x + 5} ${iy} C ${-obj.w / 5} ${iy - 8}, ${obj.w / 5} ${iy + 8}, ${-x - 5} ${iy}`, opacity: 0.45 }));
  }
  if (obj.pattern === "concrete") {
    for (let ix = x + 12; ix < obj.w / 2; ix += 22) {
      for (let iy = y + 10; iy < obj.h / 2; iy += 18) {
        g.append(createSvg("circle", { class: "object-line", cx: ix + ((iy / 18) % 2) * 7, cy: iy, r: 1.5, opacity: 0.45 }));
      }
    }
  }
  if (obj.pattern === "grass") {
    for (let ix = x + 8; ix < obj.w / 2; ix += 14) {
      for (let iy = y + 10; iy < obj.h / 2; iy += 18) {
        g.append(createSvg("path", { class: "object-line", d: `M ${ix} ${iy + 6} q 2 -8 6 -12 M ${ix + 8} ${iy + 6} q -1 -7 4 -11`, opacity: 0.52 }));
      }
    }
  }
  if (obj.pattern === "glass") {
    for (let ix = x - obj.h; ix < obj.w / 2; ix += 22) {
      g.append(createSvg("line", { class: "object-line", x1: ix, y1: -y, x2: ix + obj.h, y2: y, opacity: 0.42 }));
    }
  }
  if (obj.type === "roof") {
    g.append(createSvg("path", { class: "object-line", d: `M ${x} ${-y} L 0 ${y} L ${-x} ${-y}`, "stroke-width": 1.5 }));
  }
  if (obj.type === "ruler") {
    for (let i = x; i <= -x; i += 10) g.append(createSvg("line", { class: "object-line", x1: i, y1: y, x2: i, y2: i % 20 === 0 ? 3 : -3 }));
  }
  if (obj.name) g.append(createSvg("text", { class: "measurement", x: 0, y: 4 }, [document.createTextNode(obj.name)]));
}

function renderDoor(g, obj) {
  const x = -obj.w / 2;
  const y = -obj.h / 2;
  g.append(createSvg("line", { class: "object-line", x1: x, y1: 0, x2: -x, y2: 0, "stroke-width": 3 }));
  g.append(createSvg("path", { class: "object-line", d: `M ${x} 0 A ${obj.w} ${obj.w} 0 0 1 ${-x} ${obj.w}`, "stroke-width": 1.5 }));
  g.append(createSvg("rect", { class: "object-fill opening-door", x, y, width: obj.w, height: obj.h, rx: 1 }));
}

function renderWindow(g, obj) {
  const x = -obj.w / 2;
  const y = -obj.h / 2;
  g.append(createSvg("rect", { class: "object-fill opening-window", x, y, width: obj.w, height: obj.h, rx: 1 }));
  g.append(createSvg("line", { class: "object-line", x1: x + 5, y1: 0, x2: -x - 5, y2: 0, "stroke-width": 2 }));
  g.append(createSvg("line", { class: "object-line", x1: -8, y1: y, x2: -8, y2: -y }));
  g.append(createSvg("line", { class: "object-line", x1: 8, y1: y, x2: 8, y2: -y }));
}

function renderStairs(g, obj) {
  renderRectObject(g, obj);
  const x = -obj.w / 2;
  const y = -obj.h / 2;
  for (let iy = y + 14; iy < obj.h / 2; iy += 14) g.append(createSvg("line", { class: "object-line", x1: x, y1: iy, x2: -x, y2: iy }));
  g.append(createSvg("path", { class: "object-line", d: `M ${x + 10} ${-y - 10} L 0 ${y + 10} L ${-x - 10} ${-y - 10}`, "marker-end": "" }));
}

function renderSystemSymbol(g, obj) {
  if (obj.type === "light") {
    g.append(createSvg("circle", { class: "object-fill", cx: 0, cy: 0, r: obj.w / 2 }));
    g.append(createSvg("line", { class: "object-line", x1: -obj.w / 3, y1: -obj.w / 3, x2: obj.w / 3, y2: obj.w / 3 }));
    g.append(createSvg("line", { class: "object-line", x1: obj.w / 3, y1: -obj.w / 3, x2: -obj.w / 3, y2: obj.w / 3 }));
  } else {
    g.append(createSvg("circle", { class: "object-fill", cx: 0, cy: 0, r: obj.w / 2 }));
    g.append(createSvg("text", { class: "measurement", x: 0, y: 4 }, [document.createTextNode(obj.type === "outlet" ? "O" : "S")]));
  }
}

function renderNote(g, obj) {
  renderRectObject(g, obj);
  g.append(createSvg("path", { class: "object-line", d: `M ${obj.w / 2 - 16} ${-obj.h / 2} L ${obj.w / 2} ${-obj.h / 2 + 16} L ${obj.w / 2 - 16} ${-obj.h / 2 + 16} Z` }));
}

function renderBrace(g, obj) {
  g.append(createSvg("rect", { class: "object-fill", x: -obj.w / 2, y: -obj.h / 2, width: obj.w, height: obj.h }));
  g.append(createSvg("line", { class: "object-line", x1: -obj.w / 2, y1: -obj.h / 2, x2: obj.w / 2, y2: obj.h / 2, "stroke-width": 3 }));
  g.append(createSvg("line", { class: "object-line", x1: obj.w / 2, y1: -obj.h / 2, x2: -obj.w / 2, y2: obj.h / 2, "stroke-width": 3 }));
}

function renderDatum(g, obj) {
  g.append(createSvg("circle", { class: "object-fill", cx: 0, cy: 0, r: obj.w / 2 }));
  g.append(createSvg("line", { class: "object-line", x1: -obj.w / 2, y1: 0, x2: obj.w / 2, y2: 0 }));
  g.append(createSvg("line", { class: "object-line", x1: 0, y1: -obj.w / 2, x2: 0, y2: obj.w / 2 }));
}

function renderSection(g, obj) {
  g.append(createSvg("line", { class: "object-line", x1: -obj.w / 2, y1: 0, x2: obj.w / 2, y2: 0, "stroke-width": 3 }));
  g.append(createSvg("path", { class: "object-line", d: `M ${-obj.w / 2} 0 l 18 -10 v20 Z M ${obj.w / 2} 0 l -18 -10 v20 Z`, fill: "rgba(174,239,255,.12)" }));
}

function renderRooms() {
  for (const room of state.print.rooms) {
    const polygon = createSvg("polygon", { class: "room-fill", points: room.points.map((p) => `${p.x},${p.y}`).join(" ") });
    dom.rooms.append(polygon);
    const fo = createSvg("foreignObject", { x: room.center.x - 60, y: room.center.y - 13, width: 120, height: 30 });
    const input = createHtml("input", { class: "room-label-input", value: room.name || "Room" });
    input.dataset.roomId = room.id;
    input.addEventListener("pointerdown", (evt) => evt.stopPropagation());
    input.addEventListener("click", (evt) => evt.stopPropagation());
    input.addEventListener("input", () => {
      const target = state.print.rooms.find((r) => r.id === room.id);
      if (target) target.name = input.value;
    });
    input.addEventListener("change", markChanged);
    fo.append(input);
    dom.rooms.append(fo);
  }
}

function renderSelection() {
  for (const id of state.selected) {
    const obj = state.print.objects.find((item) => item.id === id);
    if (!obj) continue;
    if (obj.kind === "wall") {
      for (const [key, p] of Object.entries({ a: obj.a, b: obj.b })) {
        const h = createSvg("rect", { class: "handle", "data-handle": key, "data-id": id, x: p.x - 5, y: p.y - 5, width: 10, height: 10 });
        dom.overlay.append(h);
      }
    } else {
      const points = objectCorners(obj);
      const d = points.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ") + " Z";
      dom.overlay.append(createSvg("path", { class: "selection-box", d }));
      points.forEach((p, i) => {
        dom.overlay.append(createSvg("rect", { class: "handle", "data-handle": `resize-${i}`, "data-id": id, x: p.x - 5, y: p.y - 5, width: 10, height: 10 }));
      });
      const top = rotatePoint({ x: obj.x, y: obj.y - obj.h / 2 - 26 }, { x: obj.x, y: obj.y }, (obj.rotation || 0) * Math.PI / 180);
      dom.overlay.append(createSvg("circle", { class: "rotate-handle", "data-handle": "rotate", "data-id": id, cx: top.x, cy: top.y, r: 6 }));
    }
  }
  if (state.activeSnap) dom.overlay.append(createSvg("circle", { class: "snap-dot", cx: state.activeSnap.x, cy: state.activeSnap.y, r: 5 }));
}

function objectCorners(obj) {
  const rad = (obj.rotation || 0) * Math.PI / 180;
  return [
    { x: obj.x - obj.w / 2, y: obj.y - obj.h / 2 },
    { x: obj.x + obj.w / 2, y: obj.y - obj.h / 2 },
    { x: obj.x + obj.w / 2, y: obj.y + obj.h / 2 },
    { x: obj.x - obj.w / 2, y: obj.y + obj.h / 2 }
  ].map((p) => rotatePoint(p, { x: obj.x, y: obj.y }, rad));
}

function renderTempOverlays() {
  if (state.placementPreview) {
    dom.overlay.append(renderPlacementPreview(state.placementPreview));
  }
  if (state.tempWall) {
    dom.overlay.append(createSvg("line", {
      class: "wall-line ghost",
      x1: state.tempWall.a.x,
      y1: state.tempWall.a.y,
      x2: state.tempWall.b.x,
      y2: state.tempWall.b.y,
      "stroke-width": 14
    }));
  }
  if (state.measure) {
    const mid = pointOnLine(state.measure.a, state.measure.b, 0.5);
    dom.overlay.append(createSvg("line", { class: "object-line ghost", x1: state.measure.a.x, y1: state.measure.a.y, x2: state.measure.b.x, y2: state.measure.b.y, "stroke-width": 2 }));
    dom.overlay.append(createSvg("text", { class: "measurement", x: mid.x, y: mid.y - 8 }, [document.createTextNode(`${Math.round(distance(state.measure.a, state.measure.b))} in`)]));
  }
}

function renderPlacementPreview(preview) {
  const { template, point, valid, snap } = preview;
  const g = createSvg("g", {
    class: `placement-preview ${valid ? "valid" : "invalid"}`,
    transform: template.type === "wall" ? "" : `translate(${point.x} ${point.y}) rotate(${snap?.angle ? round(snap.angle * 180 / Math.PI) : 0})`
  });
  if (template.type === "wall") {
    const length = template.w || 150;
    const a = { x: point.x - length / 2, y: point.y };
    const b = { x: point.x + length / 2, y: point.y };
    g.append(createSvg("line", { class: "placement-shape", x1: a.x, y1: a.y, x2: b.x, y2: b.y, "stroke-width": template.thickness || 14 }));
  } else {
    g.append(createSvg("rect", {
      class: `placement-shape ${template.pattern ? `material-${template.pattern}` : ""}`,
      x: -(template.w || 60) / 2,
      y: -(template.h || 40) / 2,
      width: template.w || 60,
      height: template.h || 40,
      rx: 3
    }));
    if (template.attachTo === "wall") {
      g.append(createSvg("line", {
        class: "placement-center",
        x1: -(template.w || 60) / 2,
        y1: 0,
        x2: (template.w || 60) / 2,
        y2: 0
      }));
    }
  }
  const label = valid ? (template.attachTo === "wall" ? "Place on wall" : "Place here") : "Needs a wall";
  g.append(createSvg("text", { class: "placement-label", x: template.type === "wall" ? point.x : 0, y: template.type === "wall" ? point.y - 22 : -((template.h || 40) / 2 + 10) }, [document.createTextNode(label)]));
  return g;
}

function updatePlacementPreview(evt) {
  if (!state.dragTemplate) return;
  const template = state.dragTemplate;
  const p = getSvgPoint(evt);
  const needsWall = template.attachTo === "wall";
  const result = getSnapPoint(p, { wall: needsWall, endpoint: template.type === "wall" });
  const valid = !(needsWall && state.print.settings.snap && !result.snap?.wall);
  state.placementPreview = {
    template,
    point: result.point,
    valid,
    snap: result.snap
  };
  state.activeSnap = result.snap?.type === "grid" ? null : result.snap;
  dom.svg.classList.toggle("can-drop", valid);
  dom.svg.classList.toggle("cant-drop", !valid);
  dom.snapReadout.textContent = valid ? (needsWall ? "Release on a wall" : "Release to place") : "Move to a wall first";
  if (!state.previewFrame) {
    state.previewFrame = requestAnimationFrame(() => {
      state.previewFrame = null;
      render();
    });
  }
}

function clearPlacementPreview() {
  state.placementPreview = null;
  state.activeSnap = null;
  if (state.previewFrame) cancelAnimationFrame(state.previewFrame);
  state.previewFrame = null;
  dom.svg.classList.remove("can-drop", "cant-drop");
}

function isPointOverCanvas(evt) {
  const element = document.elementFromPoint(evt.clientX, evt.clientY);
  return Boolean(element && (element === dom.svg || dom.svg.contains(element)));
}

function placeTemplate(template, point) {
  const needsWall = template.attachTo === "wall";
  const obj = newObjectFromTemplate(template, point);
  if (needsWall && !obj.attachedTo && state.print.settings.snap) {
    dom.snapReadout.textContent = "Needs a wall";
    return false;
  }
  saveHistory();
  state.print.objects.push(obj);
  state.selected.clear();
  state.selected.add(obj.id);
  detectRooms();
  return true;
}

function detectRooms() {
  const walls = state.print.objects.filter((obj) => obj.kind === "wall");
  const oldNames = new Map(state.print.rooms.map((room) => [room.signature, room.name]));
  const graph = new Map();
  const key = (p) => `${Math.round(p.x)},${Math.round(p.y)}`;
  const pointFromKey = (k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  };
  for (const wall of walls) {
    const ak = key(wall.a);
    const bk = key(wall.b);
    if (!graph.has(ak)) graph.set(ak, new Set());
    if (!graph.has(bk)) graph.set(bk, new Set());
    graph.get(ak).add(bk);
    graph.get(bk).add(ak);
  }
  const cycles = [];
  const nodes = [...graph.keys()];
  const canonical = (cycle) => {
    const trimmed = cycle.slice(0, -1);
    const variants = [];
    for (let i = 0; i < trimmed.length; i++) {
      variants.push([...trimmed.slice(i), ...trimmed.slice(0, i)].join("|"));
    }
    const rev = [...trimmed].reverse();
    for (let i = 0; i < rev.length; i++) {
      variants.push([...rev.slice(i), ...rev.slice(0, i)].join("|"));
    }
    return variants.sort()[0];
  };
  const seen = new Set();
  for (const start of nodes) {
    const stack = [[start, [start]]];
    while (stack.length) {
      const [node, path] = stack.pop();
      for (const next of graph.get(node) || []) {
        if (next === start && path.length >= 4) {
          const sig = canonical([...path, start]);
          if (!seen.has(sig)) {
            seen.add(sig);
            cycles.push(path.map(pointFromKey));
          }
        } else if (!path.includes(next) && path.length < 8) {
          stack.push([next, [...path, next]]);
        }
      }
    }
  }
  const rooms = cycles
    .map((points) => ({ points: sortPolygon(points), area: Math.abs(polygonArea(sortPolygon(points))) }))
    .filter((room) => room.area > 1200)
    .sort((a, b) => a.area - b.area);
  const unique = [];
  for (const room of rooms) {
    const sig = room.points.map((p) => `${p.x},${p.y}`).sort().join("|");
    if (unique.some((r) => sig.includes(r.signature) || r.signature.includes(sig))) continue;
    const center = polygonCentroid(room.points);
    unique.push({
      id: uid("room"),
      signature: sig,
      name: oldNames.get(sig) || "Room",
      points: room.points,
      center
    });
  }
  state.print.rooms = unique.slice(0, 12);
}

function sortPolygon(points) {
  const center = points.reduce((acc, p) => ({ x: acc.x + p.x / points.length, y: acc.y + p.y / points.length }), { x: 0, y: 0 });
  return [...points].sort((a, b) => Math.atan2(a.y - center.y, a.x - center.x) - Math.atan2(b.y - center.y, b.x - center.x));
}

function polygonArea(points) {
  return points.reduce((sum, p, i) => {
    const n = points[(i + 1) % points.length];
    return sum + p.x * n.y - n.x * p.y;
  }, 0) / 2;
}

function polygonCentroid(points) {
  const area = polygonArea(points) || 1;
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const n = points[(i + 1) % points.length];
    const f = p.x * n.y - n.x * p.y;
    x += (p.x + n.x) * f;
    y += (p.y + n.y) * f;
  }
  return { x: round(x / (6 * area)), y: round(y / (6 * area)) };
}

function renderInspector() {
  const selected = [...state.selected].map((id) => state.print.objects.find((obj) => obj.id === id)).filter(Boolean);
  if (!selected.length) {
    dom.inspector.innerHTML = `<h2>Selected Item</h2><p class="muted">Click something on the plan to change its name, size, notes, or lock it in place.</p>`;
    return;
  }
  const obj = selected[0];
  dom.inspector.innerHTML = `
    <h2>${selected.length > 1 ? `${selected.length} items` : obj.name}</h2>
    <div class="inspector-grid">
      <label>Name <input data-prop="name" value="${escapeAttr(obj.name || "")}"></label>
      <label>Kind
        <select data-prop="role">
          ${["wall", "room", "door", "window", "furniture", "electric", "water", "surface", "decor", "note"].map((role) => `<option ${obj.role === role ? "selected" : ""}>${role}</option>`).join("")}
        </select>
      </label>
      <label>Show With
        <select data-prop="layer">
          ${[
            ["structure", "Walls & Rooms"],
            ["openings", "Doors & Windows"],
            ["furniture", "Furniture"],
            ["systems", "Lights & Water"],
            ["decor", "Details"]
          ].map(([layer, label]) => `<option value="${layer}" ${obj.layer === layer ? "selected" : ""}>${label}</option>`).join("")}
        </select>
      </label>
      <label>Lock in place <input data-prop="locked" type="checkbox" ${obj.locked ? "checked" : ""}></label>
      ${obj.kind === "wall" ? `
        <label>Thickness <input data-prop="thickness" type="number" value="${obj.thickness}"></label>
        <label>Length <input data-readonly readonly value="${Math.round(wallLength(obj))} in"></label>
      ` : `
        <label>Width <input data-prop="w" type="number" value="${Math.round(obj.w)}"></label>
        <label>Height <input data-prop="h" type="number" value="${Math.round(obj.h)}"></label>
        <label>Turn <input data-prop="rotation" type="number" value="${Math.round(obj.rotation || 0)}"></label>
        <label>Placement <input readonly value="${obj.attachedTo ? "on wall" : "free"}"></label>
      `}
      <textarea data-prop="notes" placeholder="Notes">${obj.notes || ""}</textarea>
    </div>
  `;
}

function escapeAttr(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function selectObject(id, append = false) {
  if (!append) state.selected.clear();
  if (id) {
    if (append && state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
  }
  render();
}

function objectAtTarget(target) {
  return target.closest?.("[data-id]")?.dataset.id;
}

function beginDrag(evt, obj, handle) {
  if (obj.locked) return;
  saveHistory();
  state.drag = {
    kind: handle || "move",
    id: obj.id,
    start: getSvgPoint(evt),
    original: JSON.parse(JSON.stringify(obj)),
    originals: [...state.selected].map((id) => JSON.parse(JSON.stringify(state.print.objects.find((item) => item.id === id)))).filter(Boolean)
  };
  dom.svg.classList.add("dragging");
}

function moveSelected(delta, snap = true) {
  for (const original of state.drag.originals) {
    const obj = state.print.objects.find((item) => item.id === original.id);
    if (!obj || obj.locked) continue;
    if (obj.kind === "wall") {
      obj.a = { x: original.a.x + delta.x, y: original.a.y + delta.y };
      obj.b = { x: original.b.x + delta.x, y: original.b.y + delta.y };
      if (snap) {
        const snappedA = snapGrid(obj.a);
        const adjust = { x: snappedA.x - obj.a.x, y: snappedA.y - obj.a.y };
        obj.a.x += adjust.x; obj.a.y += adjust.y; obj.b.x += adjust.x; obj.b.y += adjust.y;
      }
      updateWallAttachments(obj.id);
    } else {
      obj.x = original.x + delta.x;
      obj.y = original.y + delta.y;
      if (snap) {
        const options = { wall: obj.type === "door" || obj.type === "window" };
        const result = getSnapPoint({ x: obj.x, y: obj.y }, options);
        state.activeSnap = result.snap;
        if (options.wall && result.snap?.wall) {
          obj.x = round(result.point.x);
          obj.y = round(result.point.y);
          obj.rotation = round(result.snap.angle * 180 / Math.PI);
          obj.attachedTo = result.snap.wall.id;
          obj.attachT = round(result.snap.t, 4);
        } else if (options.wall) {
          obj.x = original.x;
          obj.y = original.y;
          obj.rotation = original.rotation;
          obj.attachedTo = original.attachedTo;
          obj.attachT = original.attachT;
        } else if (!options.wall) {
          obj.x = round(result.point.x);
          obj.y = round(result.point.y);
          obj.attachedTo = null;
          obj.attachT = null;
        }
      }
    }
  }
}

function onPointerDown(evt) {
  const p = getSvgPoint(evt);
  state.pointer = p;
  dom.svg.focus();
  const handle = evt.target.dataset?.handle;
  const id = objectAtTarget(evt.target);
  if (handle && id) {
    const obj = state.print.objects.find((item) => item.id === id);
    if (obj) beginDrag(evt, obj, handle);
    return;
  }
  if (state.tool === "wall") {
    saveHistory();
    const snapped = getSnapPoint(p, { endpoint: true }).point;
    state.tempWall = { a: snapped, b: snapped };
    render();
    return;
  }
  if (state.tool === "measure") {
    const snapped = getSnapPoint(p, { endpoint: true, wall: true }).point;
    state.measure = { a: snapped, b: snapped };
    render();
    return;
  }
  if (id) {
    const obj = state.print.objects.find((item) => item.id === id);
    if (state.tool === "erase") {
      saveHistory();
      deleteObjects([id]);
      return;
    }
    if (obj) {
      if (!state.selected.has(id)) selectObject(id, evt.shiftKey);
      beginDrag(evt, obj);
      return;
    }
  }
  if (state.tool === "room") {
    const template = library.find((c) => c.name === "Build").items.find((item) => item.type === "floor");
    saveHistory();
    const result = getSnapPoint(p);
    state.print.objects.push(newObjectFromTemplate(template, result.point));
    detectRooms();
    render();
    return;
  }
  state.selected.clear();
  state.autoFit = false;
  state.drag = { kind: "pan", startScreen: { x: evt.clientX, y: evt.clientY }, pan: { ...state.pan } };
  render();
}

function onPointerMove(evt) {
  const p = getSvgPoint(evt);
  state.pointer = p;
  dom.coordReadout.textContent = `x ${Math.round(p.x)} / y ${Math.round(p.y)}`;
  if (state.tempWall) {
    const endpoint = getSnapPoint(p, { endpoint: true }).point;
    state.tempWall.b = endpoint;
    state.activeSnap = getSnapPoint(p, { endpoint: true }).snap;
    render();
    return;
  }
  if (state.measure) {
    state.measure.b = getSnapPoint(p, { endpoint: true, wall: true }).point;
    render();
    return;
  }
  if (!state.drag) {
    const snap = getSnapPoint(p, { endpoint: true, wall: true }).snap;
    state.activeSnap = snap?.type === "grid" ? null : snap;
    render();
    return;
  }
  if (state.drag.kind === "pan") {
    state.pan.x = state.drag.pan.x + (evt.clientX - state.drag.startScreen.x);
    state.pan.y = state.drag.pan.y + (evt.clientY - state.drag.startScreen.y);
    applyViewport();
    return;
  }
  const obj = state.print.objects.find((item) => item.id === state.drag.id);
  if (!obj) return;
  const delta = { x: p.x - state.drag.start.x, y: p.y - state.drag.start.y };
  if (state.drag.kind === "move") {
    moveSelected(delta, state.print.settings.snap);
  } else if (obj.kind === "wall" && (state.drag.kind === "a" || state.drag.kind === "b")) {
    const endpoint = getSnapPoint(p, { endpoint: true, ignoreId: obj.id }).point;
    obj[state.drag.kind] = endpoint;
    updateWallAttachments(obj.id);
  } else if (state.drag.kind === "rotate" && obj.kind === "object") {
    obj.rotation = round(angleBetween({ x: obj.x, y: obj.y }, p) * 180 / Math.PI + 90);
    obj.attachedTo = null;
    obj.attachT = null;
  } else if (state.drag.kind.startsWith("resize") && obj.kind === "object") {
    const original = state.drag.original;
    obj.w = Math.max(12, round(original.w + delta.x * 2 * (state.drag.kind.endsWith("1") || state.drag.kind.endsWith("2") ? 1 : -1)));
    obj.h = Math.max(12, round(original.h + delta.y * 2 * (state.drag.kind.endsWith("2") || state.drag.kind.endsWith("3") ? 1 : -1)));
    obj.attachedTo = null;
    obj.attachT = null;
  }
  detectRooms();
  render();
}

function onPointerUp() {
  if (!state.tempWall && !state.measure && !state.drag) return;
  if (state.tempWall) {
    if (distance(state.tempWall.a, state.tempWall.b) > 12) {
      state.print.objects.push({
        id: uid("wall"),
        kind: "wall",
        type: "wall",
        name: "Wall",
        layer: "structure",
        role: "wall",
        a: state.tempWall.a,
        b: state.tempWall.b,
        thickness: 14,
        locked: false,
        notes: "",
        structural: true
      });
      detectRooms();
    }
    state.tempWall = null;
  }
  if (state.measure) state.measure = null;
  state.drag = null;
  state.activeSnap = null;
  dom.svg.classList.remove("dragging");
  render({ skipInspector: state.inspectorEditActive });
}

function deleteObjects(ids) {
  state.print.objects = state.print.objects.filter((obj) => !ids.includes(obj.id));
  state.selected.clear();
  for (const obj of state.print.objects) {
    if (ids.includes(obj.attachedTo)) {
      obj.attachedTo = null;
      obj.attachT = null;
    }
  }
  detectRooms();
  render();
}

function duplicateSelected() {
  if (!state.selected.size) return;
  saveHistory();
  const clones = [...state.selected].map((id) => JSON.parse(JSON.stringify(state.print.objects.find((obj) => obj.id === id)))).filter(Boolean);
  state.selected.clear();
  for (const clone of clones) {
    clone.id = uid(clone.type || "object");
    if (clone.kind === "wall") {
      clone.a.x += 24; clone.a.y += 24; clone.b.x += 24; clone.b.y += 24;
    } else {
      clone.x += 24; clone.y += 24; clone.attachedTo = null; clone.attachT = null;
    }
    state.print.objects.push(clone);
    state.selected.add(clone.id);
  }
  detectRooms();
  render();
}

function duplicatePrint() {
  saveHistory();
  const copy = JSON.parse(JSON.stringify(state.print));
  copy.id = crypto.randomUUID();
  copy.name = `${copy.name || "My Home Plan"} Copy`;
  copy.objects.forEach((obj) => {
    const oldId = obj.id;
    obj.id = uid(obj.type || obj.kind || "object");
    for (const attached of copy.objects) {
      if (attached.attachedTo === oldId) attached.attachedTo = obj.id;
    }
  });
  state.print = copy;
  state.selected.clear();
  detectRooms();
  syncControls();
  render();
}

function deleteCurrentPrint() {
  const savedIndex = JSON.parse(localStorage.getItem("blueprinter:index") || "[]");
  localStorage.removeItem(`blueprinter:${state.print.id}`);
  localStorage.setItem("blueprinter:index", JSON.stringify(savedIndex.filter((item) => item.id !== state.print.id)));
  state.print = {
    id: crypto.randomUUID(),
    name: "My Home Plan",
    settings: { ...state.print.settings, layers: { ...state.print.settings.layers } },
    objects: [],
    rooms: []
  };
  state.selected.clear();
  syncControls();
  render();
}

function syncControls() {
  dom.printName.value = state.print.name;
  dom.gridSize.value = state.print.settings.grid;
  dom.segmentSize.value = state.print.settings.segment;
  dom.uprightLabelsToggle.checked = state.print.settings.uprightLabels !== false;
  dom.snapToggle.checked = state.print.settings.snap;
  dom.snapStrength.value = state.print.settings.snapStrength;
  dom.zoomRange.value = Math.round(state.print.settings.zoom * 100);
  dom.themeSelect.value = state.print.settings.theme || "classic";
  document.body.className = state.print.settings.theme === "classic" ? "" : `theme-${state.print.settings.theme}`;
  document.querySelectorAll(".layer-toggle").forEach((toggle) => {
    toggle.checked = state.print.settings.layers[toggle.dataset.layer] !== false;
  });
}

function serializePrint() {
  return JSON.stringify(state.print, null, 2);
}

function savePrint(reason = "manual") {
  state.print.savedAt = new Date().toISOString();
  state.print.saveReason = reason;
  localStorage.setItem(`blueprinter:${state.print.id}`, serializePrint());
  const index = JSON.parse(localStorage.getItem("blueprinter:index") || "[]").filter((item) => item.id !== state.print.id);
  index.unshift({ id: state.print.id, name: state.print.name, updated: state.print.savedAt, reason });
  localStorage.setItem("blueprinter:index", JSON.stringify(index.slice(0, 30)));
  state.unsavedChanges = 0;
  state.pendingAutosave = false;
  renderLoadPanel();
}

function loadLatestPrint() {
  const index = JSON.parse(localStorage.getItem("blueprinter:index") || "[]");
  if (!index.length) return false;
  const saved = localStorage.getItem(`blueprinter:${index[0].id}`);
  if (!saved) return false;
  restoreSnapshot(saved);
  return true;
}

function getRecentPrints() {
  return JSON.parse(localStorage.getItem("blueprinter:index") || "[]")
    .map((item) => ({ ...item, data: localStorage.getItem(`blueprinter:${item.id}`) }))
    .filter((item) => item.data);
}

function formatDate(value) {
  if (!value) return "unknown time";
  return new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function renderLoadPanel() {
  if (!dom.recentPrints) return;
  const recent = getRecentPrints();
  dom.recentPrints.textContent = "";
  if (!recent.length) {
    dom.recentPrints.append(createHtml("p", { class: "muted", text: "No recent prints yet. Import a JSON file to get started." }));
    return;
  }
  recent.forEach((item) => {
    const row = createHtml("div", { class: "recent-print" });
    const details = createHtml("div", {}, [
      createHtml("strong", { text: item.name || "Untitled Print" }),
      createHtml("span", { text: `${item.reason === "autosave" ? "Autosaved" : "Saved"} ${formatDate(item.updated)}` })
    ]);
    const button = createHtml("button", { text: "Open" });
    button.addEventListener("click", () => {
      restoreSnapshot(item.data);
      closeLoadPanel();
      dom.snapReadout.textContent = "Loaded recent print";
    });
    row.append(details, button);
    dom.recentPrints.append(row);
  });
}

function openLoadPanel() {
  renderLoadPanel();
  dom.loadPanel.hidden = false;
}

function closeLoadPanel() {
  dom.loadPanel.hidden = true;
}

function exportPrint() {
  const blob = new Blob([serializePrint()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.print.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "blueprint"}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function newPrint() {
  saveHistory();
  state.print = {
    id: crypto.randomUUID(),
    name: "My Home Plan",
    settings: { ...state.print.settings, layers: { ...state.print.settings.layers } },
    objects: sampleObjects(),
    rooms: []
  };
  state.autoFit = true;
  state.selected.clear();
  detectRooms();
  syncControls();
  fitBlueprintToCanvas();
  render();
}

function sampleObjects() {
  return [
    { id: uid("wall"), kind: "wall", type: "wall", name: "Wall", layer: "structure", role: "wall", a: { x: 96, y: 96 }, b: { x: 456, y: 96 }, thickness: 16, locked: false, notes: "" },
    { id: uid("wall"), kind: "wall", type: "wall", name: "Wall", layer: "structure", role: "wall", a: { x: 456, y: 96 }, b: { x: 456, y: 336 }, thickness: 16, locked: false, notes: "" },
    { id: uid("wall"), kind: "wall", type: "wall", name: "Wall", layer: "structure", role: "wall", a: { x: 456, y: 336 }, b: { x: 96, y: 336 }, thickness: 16, locked: false, notes: "" },
    { id: uid("wall"), kind: "wall", type: "wall", name: "Wall", layer: "structure", role: "wall", a: { x: 96, y: 336 }, b: { x: 96, y: 96 }, thickness: 16, locked: false, notes: "" },
    { id: uid("window"), kind: "object", type: "window", name: "Window", layer: "openings", role: "window", x: 276, y: 96, w: 78, h: 10, rotation: 0, locked: false, notes: "", attachedTo: null, attachT: 0.5 },
    { id: uid("door"), kind: "object", type: "door", name: "Door", layer: "openings", role: "door", x: 456, y: 216, w: 48, h: 12, rotation: 90, locked: false, notes: "", attachedTo: null, attachT: 0.5 },
    { id: uid("table"), kind: "object", type: "furniture", name: "Table", layer: "furniture", role: "furniture", x: 276, y: 276, w: 92, h: 46, rotation: 0, locked: false, notes: "", attachedTo: null, attachT: null }
  ];
}

function attachSampleObjects() {
  const walls = state.print.objects.filter((obj) => obj.kind === "wall");
  for (const obj of state.print.objects) {
    if (obj.type === "window") obj.attachedTo = walls[0]?.id;
    if (obj.type === "door") obj.attachedTo = walls[1]?.id;
  }
}

function bindEvents() {
  updateUiScale();
  renderLibrary();
  document.querySelectorAll(".tool").forEach((button) => {
    button.addEventListener("click", () => {
      state.tool = button.dataset.tool;
      document.querySelectorAll(".tool").forEach((b) => b.classList.toggle("active", b === button));
    });
  });
  document.querySelectorAll(".mode").forEach((button) => {
    button.addEventListener("click", () => {
      state.print.settings.mode = button.dataset.mode;
      document.querySelectorAll(".mode").forEach((b) => b.classList.toggle("active", b === button));
    });
  });
  document.querySelectorAll(".column-resizer").forEach((handle) => {
    handle.addEventListener("pointerdown", (evt) => {
      evt.preventDefault();
      const workspaceRect = document.querySelector(".workspace").getBoundingClientRect();
      const canvasRect = $("canvasWrap").getBoundingClientRect();
      const libraryRect = document.querySelector(".library").getBoundingClientRect();
      const propertiesRect = document.querySelector(".properties-panel").getBoundingClientRect();
      state.columnResize = {
        type: handle.dataset.resize,
        startX: evt.clientX,
        workspaceLeft: workspaceRect.left,
        canvasWidth: canvasRect.width,
        itemsWidth: libraryRect.width,
        propertiesWidth: propertiesRect.width
      };
      handle.classList.add("active");
      handle.setPointerCapture?.(evt.pointerId);
    });
  });
  dom.libraryList.addEventListener("dragstart", (evt) => {
    const item = evt.target.closest(".library-item");
    if (!item) return;
    state.dragTemplate = JSON.parse(item.dataset.template);
    state.placementPreview = null;
    evt.dataTransfer.setData("application/json", item.dataset.template);
    evt.dataTransfer.effectAllowed = "copy";
  });
  dom.libraryList.addEventListener("pointerdown", (evt) => {
    const item = evt.target.closest(".library-item");
    if (!item || evt.button !== 0) return;
    evt.preventDefault();
    state.dragTemplate = JSON.parse(item.dataset.template);
    state.libraryDrag = { pointerId: evt.pointerId };
    item.setPointerCapture?.(evt.pointerId);
    dom.snapReadout.textContent = "Drag onto the blueprint";
  });
  window.addEventListener("pointermove", (evt) => {
    if (state.columnResize) {
      const dx = evt.clientX - state.columnResize.startX;
      if (state.columnResize.type === "blueprint") setWorkspaceColumn("blueprint", state.columnResize.canvasWidth + dx);
      if (state.columnResize.type === "items") {
        setWorkspaceColumn("items", state.columnResize.itemsWidth + dx);
        setWorkspaceColumn("properties", state.columnResize.propertiesWidth - dx);
      }
      return;
    }
    if (!state.libraryDrag) return;
    if (isPointOverCanvas(evt)) {
      updatePlacementPreview(evt);
    } else {
      clearPlacementPreview();
      dom.snapReadout.textContent = "Drag onto the blueprint";
    }
  });
  window.addEventListener("pointerup", (evt) => {
    if (state.columnResize) {
      document.querySelectorAll(".column-resizer").forEach((handle) => handle.classList.remove("active"));
      state.columnResize = null;
      if (state.autoFit) fitBlueprintToCanvas();
      return;
    }
    if (!state.libraryDrag) return;
    const template = state.dragTemplate;
    const preview = state.placementPreview;
    if (template && preview && preview.valid && isPointOverCanvas(evt)) {
      placeTemplate(template, preview.point);
    }
    state.libraryDrag = null;
    state.dragTemplate = null;
    clearPlacementPreview();
    render();
  });
  dom.libraryList.addEventListener("dragend", () => {
    state.dragTemplate = null;
    state.placementPreview = null;
    state.activeSnap = null;
    if (state.previewFrame) cancelAnimationFrame(state.previewFrame);
    state.previewFrame = null;
    dom.svg.classList.remove("can-drop", "cant-drop");
    render();
  });
  dom.svg.addEventListener("dragenter", (evt) => {
    evt.preventDefault();
    updatePlacementPreview(evt);
  });
  dom.svg.addEventListener("dragover", (evt) => {
    evt.preventDefault();
    updatePlacementPreview(evt);
  });
  dom.svg.addEventListener("dragleave", (evt) => {
    if (evt.relatedTarget && dom.svg.contains(evt.relatedTarget)) return;
    state.placementPreview = null;
    state.activeSnap = null;
    if (state.previewFrame) cancelAnimationFrame(state.previewFrame);
    state.previewFrame = null;
    dom.svg.classList.remove("can-drop", "cant-drop");
    render();
  });
  dom.svg.addEventListener("drop", (evt) => {
    evt.preventDefault();
    const raw = evt.dataTransfer.getData("application/json");
    const template = state.dragTemplate || (raw ? JSON.parse(raw) : null);
    if (!template) return;
    const needsWall = template.attachTo === "wall";
    const fallbackPoint = getSvgPoint(evt);
    const preview = state.placementPreview && state.placementPreview.template?.name === template.name ? state.placementPreview : null;
    const point = preview?.point || getSnapPoint(fallbackPoint, { wall: needsWall, endpoint: template.type === "wall" }).point;
    placeTemplate(template, point);
    state.dragTemplate = null;
    clearPlacementPreview();
    render();
  });
  dom.svg.addEventListener("pointerdown", onPointerDown);
  dom.svg.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  dom.printName.addEventListener("input", () => {
    state.print.name = dom.printName.value;
  });
  dom.printName.addEventListener("change", markChanged);
  dom.gridSize.addEventListener("change", () => {
    saveHistory();
    state.print.settings.grid = Number(dom.gridSize.value);
    render();
  });
  dom.segmentSize.addEventListener("change", () => {
    saveHistory();
    state.print.settings.segment = Number(dom.segmentSize.value);
    render();
  });
  dom.uprightLabelsToggle.addEventListener("change", () => {
    saveHistory();
    state.print.settings.uprightLabels = dom.uprightLabelsToggle.checked;
    render();
  });
  dom.snapToggle.addEventListener("change", () => {
    state.print.settings.snap = dom.snapToggle.checked;
    render();
  });
  dom.snapStrength.addEventListener("input", () => {
    state.print.settings.snapStrength = Number(dom.snapStrength.value);
  });
  dom.zoomRange.addEventListener("input", () => {
    state.autoFit = false;
    state.print.settings.zoom = Number(dom.zoomRange.value) / 100;
    applyViewport();
  });
  dom.themeSelect.addEventListener("change", () => {
    state.print.settings.theme = dom.themeSelect.value;
    syncControls();
  });
  document.querySelectorAll(".layer-toggle").forEach((toggle) => {
    toggle.addEventListener("change", () => {
      state.print.settings.layers[toggle.dataset.layer] = toggle.checked;
      render();
    });
  });
  dom.inspector.addEventListener("focusin", (evt) => {
    const prop = evt.target.dataset.prop;
    if (!prop) return;
    if (!state.inspectorEditActive) {
      saveHistory(false);
      state.inspectorEditActive = true;
      state.inspectorEditChanged = false;
    }
  });
  dom.inspector.addEventListener("focusout", () => {
    window.setTimeout(() => {
      if (!dom.inspector.contains(document.activeElement)) {
        state.inspectorEditActive = false;
        state.inspectorEditChanged = false;
        render();
      }
    }, 0);
  });
  dom.inspector.addEventListener("input", (evt) => {
    const prop = evt.target.dataset.prop;
    if (!prop) return;
    for (const id of state.selected) {
      const obj = state.print.objects.find((item) => item.id === id);
      if (!obj) continue;
      if (evt.target.type === "checkbox") obj[prop] = evt.target.checked;
      else if (["w", "h", "rotation", "thickness"].includes(prop)) {
        if (evt.target.value === "") continue;
        obj[prop] = Number(evt.target.value);
      }
      else obj[prop] = evt.target.value;
    }
    if (!state.inspectorEditChanged) {
      markChanged();
      state.inspectorEditChanged = true;
    }
    detectRooms();
    render({ skipInspector: true });
  });
  $("newPrintBtn").addEventListener("click", newPrint);
  $("savePrintBtn").addEventListener("click", () => {
    savePrint();
    dom.snapReadout.textContent = "Saved";
  });
  $("moreSettingsBtn").addEventListener("click", (evt) => {
    evt.stopPropagation();
    dom.settingsMenu.hidden = !dom.settingsMenu.hidden;
  });
  document.addEventListener("click", (evt) => {
    if (!evt.target.closest(".advanced-settings")) dom.settingsMenu.hidden = true;
  });
  $("loadPrintBtn").addEventListener("click", openLoadPanel);
  $("closeLoadPanelBtn").addEventListener("click", closeLoadPanel);
  $("importJsonBtn").addEventListener("click", () => dom.loadFile.click());
  dom.loadPanel.addEventListener("click", (evt) => {
    if (evt.target === dom.loadPanel) closeLoadPanel();
  });
  $("duplicatePrintBtn").addEventListener("click", () => {
    if (state.selected.size) duplicateSelected();
    else duplicatePrint();
  });
  $("deletePrintBtn").addEventListener("click", () => {
    if (state.selected.size) {
      saveHistory();
      deleteObjects([...state.selected]);
    } else if (confirm(`Delete print "${state.print.name}"?`)) {
      deleteCurrentPrint();
    }
  });
  $("exportPrintBtn").addEventListener("click", exportPrint);
  $("undoBtn").addEventListener("click", undo);
  $("redoBtn").addEventListener("click", redo);
  $("addMaterialBtn").addEventListener("click", addCustomMaterial);
  dom.loadFile.addEventListener("change", async () => {
    const file = dom.loadFile.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      restoreSnapshot(text);
      state.print.sourceFileName = file.name;
      savePrint("import");
      closeLoadPanel();
      dom.snapReadout.textContent = `Loaded ${file.name}`;
    } catch {
      dom.snapReadout.textContent = "Could not load that JSON file";
    } finally {
      dom.loadFile.value = "";
    }
  });
  window.addEventListener("keydown", onKeyDown);
  dom.svg.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("resize", () => {
    updateUiScale();
    if (state.autoFit) fitBlueprintToCanvas();
    else applyViewport();
  });
  state.autosaveTimer = window.setInterval(() => {
    if (state.unsavedChanges > 0) {
      savePrint("autosave");
      dom.snapReadout.textContent = "Autosaved";
    }
  }, 5 * 60 * 1000);
}

function undo() {
  if (!state.history.length) return;
  state.future.push(JSON.stringify(state.print));
  restoreSnapshot(state.history.pop());
}

function redo() {
  if (!state.future.length) return;
  state.history.push(JSON.stringify(state.print));
  restoreSnapshot(state.future.pop());
}

function addCustomMaterial() {
  const name = prompt("Custom material name", "New Material");
  if (!name) return;
  const custom = library.find((category) => category.name === "Surfaces");
  custom.items.push({ type: "material", name, w: 110, h: 74, layer: "decor", role: "surface", pattern: "custom" });
  renderLibrary();
}

function onKeyDown(evt) {
  if (evt.target.matches("input, textarea, select")) return;
  if (evt.key === "Delete" || evt.key === "Backspace") {
    if (state.selected.size) {
      saveHistory();
      deleteObjects([...state.selected]);
    }
  }
  if ((evt.metaKey || evt.ctrlKey) && evt.key.toLowerCase() === "z") {
    evt.shiftKey ? redo() : undo();
  }
  if ((evt.metaKey || evt.ctrlKey) && evt.key.toLowerCase() === "y") redo();
  if ((evt.metaKey || evt.ctrlKey) && evt.key.toLowerCase() === "c") {
    state.clipboard = [...state.selected].map((id) => JSON.parse(JSON.stringify(state.print.objects.find((obj) => obj.id === id)))).filter(Boolean);
  }
  if ((evt.metaKey || evt.ctrlKey) && evt.key.toLowerCase() === "v") {
    if (!state.clipboard.length) return;
    saveHistory();
    state.selected.clear();
    for (const item of state.clipboard) {
      const clone = JSON.parse(JSON.stringify(item));
      clone.id = uid(clone.type || "object");
      if (clone.kind === "wall") {
        clone.a.x += 32; clone.a.y += 32; clone.b.x += 32; clone.b.y += 32;
      } else {
        clone.x += 32; clone.y += 32; clone.attachedTo = null; clone.attachT = null;
      }
      state.print.objects.push(clone);
      state.selected.add(clone.id);
    }
    detectRooms();
    render();
  }
  if ((evt.metaKey || evt.ctrlKey) && evt.key.toLowerCase() === "d") {
    evt.preventDefault();
    duplicateSelected();
  }
  if (evt.key === "Escape") {
    state.selected.clear();
    state.tempWall = null;
    state.measure = null;
    render();
  }
}

function onWheel(evt) {
  evt.preventDefault();
  if (evt.metaKey || evt.ctrlKey) {
    state.autoFit = false;
    const next = clamp(state.print.settings.zoom - Math.sign(evt.deltaY) * 0.08, 0.4, 1.8);
    state.print.settings.zoom = round(next, 2);
    dom.zoomRange.value = Math.round(next * 100);
    applyViewport();
  } else {
    state.autoFit = false;
    state.pan.x -= evt.deltaX;
    state.pan.y -= evt.deltaY;
    applyViewport();
  }
}

function init() {
  state.print.objects = sampleObjects();
  attachSampleObjects();
  saveHistory();
  bindEvents();
  detectRooms();
  syncControls();
  fitBlueprintToCanvas();
  render();
}

init();
