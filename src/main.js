import { MANIFIESTO, COORDENADAS } from './data/dossier.js';

// ─── DATA MAPPING ────────────────────────────────────────────────────────────
const CARDS_DATA = [
  {
    index: 0,
    num: MANIFIESTO.label || '00',
    title: MANIFIESTO.title,
    excerpt: MANIFIESTO.excerpt,
    colorName: 'senal', // maps to palette accent
    img: '/cards/hero.jpg'
  },
  {
    index: 1,
    num: COORDENADAS[0].num,
    title: COORDENADAS[0].title,
    excerpt: COORDENADAS[0].excerpt,
    colorName: 'senal',
    img: '/cards/cabecera1.jpg'
  },
  {
    index: 2,
    num: COORDENADAS[1].num,
    title: COORDENADAS[1].title,
    excerpt: COORDENADAS[1].excerpt,
    colorName: 'luz',
    img: '/cards/cabecera2.jpg'
  },
  {
    index: 3,
    num: COORDENADAS[2].num,
    title: COORDENADAS[2].title,
    excerpt: COORDENADAS[2].excerpt,
    colorName: 'cielo',
    img: '/cards/cabecera3.jpg'
  },
  {
    index: 4,
    num: COORDENADAS[3].num,
    title: COORDENADAS[3].title,
    excerpt: COORDENADAS[3].excerpt,
    colorName: 'senal',
    img: '/cards/cabecera4.jpg'
  },
  {
    index: 5,
    num: COORDENADAS[4].num,
    title: COORDENADAS[4].title,
    excerpt: COORDENADAS[4].excerpt,
    colorName: 'cielo',
    img: '/cards/cabecera5.jpg'
  }
];

// Palette Colors Mapping
const COLORS = {
  arena: {
    senal: '#F26430',
    luz: '#E6B34A',
    cielo: '#00A676',
    ink: '#0A2540',
    inkSoft: '#1E3652'
  },
  noche: {
    senal: '#FF8906',
    luz: '#E6B34A',
    cielo: '#7BDFF2',
    ink: '#FFFFFE',
    inkSoft: '#D3D0C5'
  }
};

// ─── STATE MANAGEMENT ────────────────────────────────────────────────────────
const state = {
  palette: 'arena',       // 'arena' | 'noche'
  mode: 'simulator',      // 'simulator' | 'camera'
  activeCards: [true, true, false, false, false, false], // Default: Manifiesto & Coordenada I active
  
  // Card positions inside 2D simulator table grid (percentages: 0 - 100)
  simPositions: [
    { x: 15, y: 30 }, // 00. Manifiesto
    { x: 35, y: 70 }, // I. Proceso
    { x: 50, y: 20 }, // II. Co-crear
    { x: 65, y: 65 }, // III. Fricciones
    { x: 80, y: 35 }, // IV. Converger
    { x: 45, y: 48 }  // V. Continuo
  ],
  
  // Drag state
  draggingIndex: null,
  dragOffset: { x: 0, y: 0 },
  
  // Last inspected coordinate (for detail panel)
  lastInspected: 0
};

// ─── DOM ELEMENTS ────────────────────────────────────────────────────────────
const rootEl = document.documentElement;
const cardListEl = document.getElementById('card-list');
const detailPanelEl = document.getElementById('detail-panel');
const detailNumEl = document.getElementById('detail-num');
const detailTitleEl = document.getElementById('detail-title');
const detailExcerptEl = document.getElementById('detail-excerpt');
const statActiveCountEl = document.getElementById('stat-active-count');
const statConnectionsCountEl = document.getElementById('stat-connections-count');
const statVisorModeEl = document.getElementById('stat-visor-mode');

const btnPalette = document.getElementById('btn-palette');
const btnModeToggle = document.getElementById('btn-mode-toggle');
const btnHowTo = document.getElementById('btn-how-to');
const btnSimReset = document.getElementById('btn-sim-reset');

const simContainerEl = document.getElementById('simulator-container');
const simTableEl = document.getElementById('sim-table');
const simSvgEl = document.getElementById('sim-svg');

const modalHowTo = document.getElementById('how-to-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalOkBtn = document.getElementById('modal-ok-btn');

const rightPanelThumbs = document.querySelectorAll('.target-thumb');
const btnDownloadAll = document.getElementById('btn-download-all');

// A-Frame components
const sceneEl = document.getElementById('ar-scene');
const connections3dEl = document.getElementById('connections-3d');

// ─── INITIALIZATION ──────────────────────────────────────────────────────────
function init() {
  setupPalettes();
  setupUIHandlers();
  renderCardList();
  updateDetails(state.lastInspected);
  setupSimulator();
  setupARTracking();
  
  // Start the render loop for 3D connections
  requestAnimationFrame(renderLoop);
  
  // Show instructions modal on first load
  setTimeout(() => {
    modalHowTo.classList.add('open');
  }, 400);
}

// ─── PALETTE CONTROLLER ──────────────────────────────────────────────────────
function setupPalettes() {
  const savedPalette = localStorage.getItem('cc-visor-palette') || 'arena';
  setPalette(savedPalette);
  
  btnPalette.addEventListener('click', () => {
    const nextPalette = state.palette === 'arena' ? 'noche' : 'arena';
    setPalette(nextPalette);
  });
}

function setPalette(name) {
  state.palette = name;
  rootEl.setAttribute('data-palette', name);
  localStorage.setItem('cc-visor-palette', name);
  btnPalette.textContent = name === 'arena' ? '◐' : '◑';
  btnPalette.title = name === 'arena' ? 'Cambiar a modo noche' : 'Cambiar a modo arena';
  
  // Update 2D SVG connections styles
  updateSvgConnections();
  // Update 3D card nodes colors
  update3DNodesColors();
}

function getActiveColor(colorName) {
  return COLORS[state.palette][colorName] || '#F26430';
}

// ─── UI EVENT HANDLERS ───────────────────────────────────────────────────────
function setupUIHandlers() {
  // Mode Toggle (Simulator <-> Camera)
  btnModeToggle.addEventListener('click', () => {
    if (state.mode === 'simulator') {
      startCameraMode();
    } else {
      stopCameraMode();
    }
  });

  // Modal How-To
  btnHowTo.addEventListener('click', () => modalHowTo.classList.add('open'));
  modalCloseBtn.addEventListener('click', () => modalHowTo.classList.remove('open'));
  modalOkBtn.addEventListener('click', () => modalHowTo.classList.remove('open'));
  
  // Close modal when clicking backdrop
  modalHowTo.addEventListener('click', (e) => {
    if (e.target === modalHowTo) modalHowTo.classList.remove('open');
  });

  // Simulator Reset
  btnSimReset.addEventListener('click', () => {
    state.activeCards = [true, true, false, false, false, false];
    state.simPositions = [
      { x: 15, y: 30 },
      { x: 35, y: 70 },
      { x: 50, y: 20 },
      { x: 65, y: 65 },
      { x: 80, y: 35 },
      { x: 45, y: 48 }
    ];
    renderCardList();
    updateSimulatorCards();
    updateSvgConnections();
    updateDetails(0);
  });

  // Right Drawer cards previews & download link selector
  rightPanelThumbs.forEach(thumb => {
    thumb.addEventListener('click', () => {
      // Remove selected border from others
      rightPanelThumbs.forEach(t => t.style.borderColor = 'var(--line)');
      thumb.style.borderColor = 'var(--senal)';
      
      const index = parseInt(thumb.getAttribute('data-index'));
      const card = CARDS_DATA[index];
      btnDownloadAll.href = card.img;
      btnDownloadAll.textContent = `📥 Ver ${card.num}. ${card.title.split(' ')[0]}`;
      
      // Update details side bar
      updateDetails(index);
    });
  });
}

// ─── DETAIL VIEW UPDATE ──────────────────────────────────────────────────────
function updateDetails(index) {
  state.lastInspected = index;
  const card = CARDS_DATA[index];
  
  detailNumEl.textContent = `COORDENADA ${card.num}`;
  detailNumEl.style.color = getActiveColor(card.colorName);
  detailTitleEl.textContent = card.title;
  detailExcerptEl.textContent = card.excerpt;
  
  detailPanelEl.style.borderLeftColor = getActiveColor(card.colorName);
  detailPanelEl.classList.add('visible');
}

// ─── NODE LIST RENDERING ─────────────────────────────────────────────────────
function renderCardList() {
  cardListEl.innerHTML = '';
  
  CARDS_DATA.forEach(card => {
    const isActive = state.activeCards[card.index];
    const item = document.createElement('div');
    item.className = `card-item ${isActive ? 'active' : ''}`;
    item.setAttribute('data-index', card.index);
    
    // Dot indicator color based on theme
    const dotColor = isActive ? getActiveColor(card.colorName) : 'var(--muted)';
    
    item.innerHTML = `
      <div class="card-info">
        <div class="card-num" style="color: ${isActive ? getActiveColor(card.colorName) : 'inherit'}">${card.num}</div>
        <div class="card-title">${card.title}</div>
      </div>
      <div class="status-dot" style="background: ${dotColor}; box-shadow: ${isActive ? `0 0 8px ${dotColor}` : 'none'}"></div>
    `;
    
    // Clicking on item selects it for detail preview
    item.addEventListener('click', () => {
      updateDetails(card.index);
    });
    
    cardListEl.appendChild(item);
  });
  
  // Update numbers
  const activeCount = state.activeCards.filter(Boolean).length;
  statActiveCountEl.textContent = `${activeCount} / 6`;
  
  // Calculate total connection lines: n * (n - 1) / 2
  const connectionsCount = activeCount > 1 ? (activeCount * (activeCount - 1)) / 2 : 0;
  statConnectionsCountEl.textContent = connectionsCount;
}

// ─── INTERACTIVE TABLE SIMULATOR ─────────────────────────────────────────────
function setupSimulator() {
  // Generate HTML for draggable cards
  updateSimulatorCards();
  
  // Setup mouse/touch movement listeners on the table
  simTableEl.addEventListener('mousemove', handleDragMove);
  simTableEl.addEventListener('touchmove', handleDragMove, { passive: false });
  
  window.addEventListener('mouseup', handleDragEnd);
  window.addEventListener('touchend', handleDragEnd);
  
  // Update connections visually in 2D SVG
  setTimeout(updateSvgConnections, 100);
}

function updateSimulatorCards() {
  simTableEl.innerHTML = '';
  
  CARDS_DATA.forEach(card => {
    const isActive = state.activeCards[card.index];
    const pos = state.simPositions[card.index];
    
    const cardEl = document.createElement('div');
    cardEl.className = `sim-card ${isActive ? 'active' : ''}`;
    cardEl.id = `sim-card-${card.index}`;
    cardEl.style.left = `${pos.x}%`;
    cardEl.style.top = `${pos.y}%`;
    cardEl.style.borderColor = isActive ? getActiveColor(card.colorName) : 'var(--line-strong)';
    
    cardEl.innerHTML = `
      <div class="sim-card-header">
        <span class="sim-card-num" style="color: ${isActive ? getActiveColor(card.colorName) : 'inherit'}">${card.num}</span>
        <span class="sim-card-dot" style="background: ${isActive ? getActiveColor(card.colorName) : 'var(--muted)'}"></span>
      </div>
      <div class="sim-card-title">${card.title}</div>
    `;
    
    // Drag handlers
    cardEl.addEventListener('mousedown', (e) => handleDragStart(e, card.index));
    cardEl.addEventListener('touchstart', (e) => handleDragStart(e, card.index), { passive: true });
    
    // Double click to toggle active detection status
    cardEl.addEventListener('dblclick', () => {
      toggleCardActive(card.index);
    });
    
    simTableEl.appendChild(cardEl);
  });
}

function toggleCardActive(index) {
  state.activeCards[index] = !state.activeCards[index];
  renderCardList();
  
  const cardEl = document.getElementById(`sim-card-${index}`);
  const card = CARDS_DATA[index];
  const isActive = state.activeCards[index];
  
  if (isActive) {
    cardEl.classList.add('active');
    cardEl.style.borderColor = getActiveColor(card.colorName);
    const dot = cardEl.querySelector('.sim-card-dot');
    dot.style.background = getActiveColor(card.colorName);
    const num = cardEl.querySelector('.sim-card-num');
    num.style.color = getActiveColor(card.colorName);
    updateDetails(index);
  } else {
    cardEl.classList.remove('active');
    cardEl.style.borderColor = 'var(--line-strong)';
    const dot = cardEl.querySelector('.sim-card-dot');
    dot.style.background = 'var(--muted)';
    const num = cardEl.querySelector('.sim-card-num');
    num.style.color = 'inherit';
  }
  
  updateSvgConnections();
  update3DSceneEntities();
}

function handleDragStart(e, index) {
  // If we are in camera mode, simulation drags are locked
  if (state.mode === 'camera') return;
  
  state.draggingIndex = index;
  
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  
  const cardEl = document.getElementById(`sim-card-${index}`);
  const rect = cardEl.getBoundingClientRect();
  
  // Save offset inside the card to keep grab point steady
  state.dragOffset = {
    x: clientX - rect.left,
    y: clientY - rect.top
  };
  
  // Bring dragged card to front
  cardEl.style.zIndex = 100;
  
  // Display detail panel of dragged card
  updateDetails(index);
}

function handleDragMove(e) {
  if (state.draggingIndex === null) return;
  if (e.cancelable) e.preventDefault(); // Stop mobile scroll
  
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  
  const tableRect = simTableEl.getBoundingClientRect();
  
  // Calculate relative coordinates in percentage
  let posX = ((clientX - tableRect.left - state.dragOffset.x) / tableRect.width) * 100;
  let posY = ((clientY - tableRect.top - state.dragOffset.y) / tableRect.height) * 100;
  
  // Clamp boundaries (cards are 80px x 50px, representing roughly 10% x 15% space)
  posX = Math.max(0, Math.min(posX, 90));
  posY = Math.max(0, Math.min(posY, 78));
  
  state.simPositions[state.draggingIndex] = { x: posX, y: posY };
  
  // Update card styles
  const cardEl = document.getElementById(`sim-card-${state.draggingIndex}`);
  cardEl.style.left = `${posX}%`;
  cardEl.style.top = `${posY}%`;
  
  // Update 2D SVG path overlays
  updateSvgConnections();
  // Update 3D entity positions
  update3DSceneEntities();
}

function handleDragEnd() {
  if (state.draggingIndex === null) return;
  
  const cardEl = document.getElementById(`sim-card-${state.draggingIndex}`);
  if (cardEl) {
    cardEl.style.zIndex = '';
  }
  
  state.draggingIndex = null;
}

// ─── 2D SVG CONNECTIONS ──────────────────────────────────────────────────────
function updateSvgConnections() {
  simSvgEl.innerHTML = '';
  
  // Collect positions of active cards
  const activeIndices = [];
  state.activeCards.forEach((active, index) => {
    if (active) activeIndices.push(index);
  });
  
  if (activeIndices.length < 2) return;
  
  const tableRect = simTableEl.getBoundingClientRect();
  if (tableRect.width === 0) return; // Not visible yet
  
  // Draw connection lines in SVG
  // Map center of card percentage coordinates to actual SVG space
  const cardWidthOffset = 40; // Half of card width (80px)
  const cardHeightOffset = 25; // Half of card height (50px)
  
  for (let i = 0; i < activeIndices.length; i++) {
    for (let j = i + 1; j < activeIndices.length; j++) {
      const idxA = activeIndices[i];
      const idxB = activeIndices[j];
      
      const posA = state.simPositions[idxA];
      const posB = state.simPositions[idxB];
      
      const ax = (posA.x / 100) * tableRect.width + cardWidthOffset;
      const ay = (posA.y / 100) * tableRect.height + cardHeightOffset;
      const bx = (posB.x / 100) * tableRect.width + cardWidthOffset;
      const by = (posB.y / 100) * tableRect.height + cardHeightOffset;
      
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      
      // Draw smooth curve or direct line
      // For network aesthetics, draw a straight line or slight arc
      const d = `M ${ax} ${ay} L ${bx} ${by}`;
      path.setAttribute('d', d);
      
      // Set line color to dominant element gradient
      const color = getActiveColor(CARDS_DATA[idxA].colorName);
      path.setAttribute('stroke', color);
      
      simSvgEl.appendChild(path);
    }
  }
}

// ─── 3D AR & SCENE CONTROLS ──────────────────────────────────────────────────
function setupARTracking() {
  // Render initial static entities in 3D (rings, nodes, and labels inside target tags)
  CARDS_DATA.forEach(card => {
    const targetEl = document.getElementById(`target-${card.index}`);
    if (!targetEl) return;
    
    // Clear initial content
    targetEl.innerHTML = '';
    
    const color = getActiveColor(card.colorName);
    const inkColor = COLORS[state.palette].ink;
    
    // Create elements:
    // 1. Interactive 3D Nodes
    const nodeContainer = document.createElement('a-entity');
    nodeContainer.className = 'node-visual-container';
    
    // Inner Sphere Node
    const sphere = document.createElement('a-sphere');
    sphere.setAttribute('radius', '0.035');
    sphere.setAttribute('color', color);
    sphere.setAttribute('material', `emissive: ${color}; emissiveIntensity: 1; metalness: 0.1; roughness: 0.2`);
    nodeContainer.appendChild(sphere);
    
    // Outer rotating network ring
    const ring = document.createElement('a-ring');
    ring.setAttribute('radius-inner', '0.14');
    ring.setAttribute('radius-outer', '0.16');
    ring.setAttribute('color', color);
    ring.setAttribute('rotation', '-90 0 0');
    ring.setAttribute('material', `emissive: ${color}; emissiveIntensity: 0.4; opacity: 0.75`);
    // Add micro-animation
    ring.setAttribute('animation', {
      property: 'rotation',
      to: '-90 0 360',
      loop: true,
      dur: 6000 + card.index * 1500, // staggered speeds
      easing: 'linear'
    });
    nodeContainer.appendChild(ring);
    
    // Subtle second thin ring for depth
    const ring2 = document.createElement('a-ring');
    ring2.setAttribute('radius-inner', '0.18');
    ring2.setAttribute('radius-outer', '0.19');
    ring2.setAttribute('color', color);
    ring2.setAttribute('rotation', '-90 45 0');
    ring2.setAttribute('material', `opacity: 0.35; transparent: true`);
    ring2.setAttribute('animation', {
      property: 'rotation',
      to: '-90 -315 0',
      loop: true,
      dur: 9000,
      easing: 'linear'
    });
    nodeContainer.appendChild(ring2);
    
    // Small vertical connector
    const line = document.createElement('a-entity');
    line.setAttribute('line', {
      start: '0 0 0',
      end: '0 0.18 0',
      color: color,
      opacity: 0.5
    });
    nodeContainer.appendChild(line);
    
    // Floating label displaying label coordinates
    const label = document.createElement('a-text');
    label.setAttribute('value', card.num);
    label.setAttribute('align', 'center');
    label.setAttribute('position', '0 0.22 0');
    label.setAttribute('color', inkColor);
    label.setAttribute('scale', '0.38 0.38 0.38');
    label.setAttribute('font', 'https://cdn.aframe.io/fonts/SpaceGrotesk.fnt');
    label.setAttribute('material', 'shader: flat');
    nodeContainer.appendChild(label);
    
    targetEl.appendChild(nodeContainer);
  });
  
  // Set initial simulated positioning in 3D
  update3DSceneEntities();
}

function update3DNodesColors() {
  CARDS_DATA.forEach(card => {
    const targetEl = document.getElementById(`target-${card.index}`);
    if (!targetEl) return;
    
    const color = getActiveColor(card.colorName);
    const inkColor = COLORS[state.palette].ink;
    
    // Update sphere
    const sphere = targetEl.querySelector('a-sphere');
    if (sphere) {
      sphere.setAttribute('color', color);
      sphere.setAttribute('material', `emissive: ${color}; emissiveIntensity: 1; metalness: 0.1; roughness: 0.2`);
    }
    
    // Update rings
    const rings = targetEl.querySelectorAll('a-ring');
    rings.forEach((ring, idx) => {
      ring.setAttribute('color', color);
      if (idx === 0) {
        ring.setAttribute('material', `emissive: ${color}; emissiveIntensity: 0.4; opacity: 0.75`);
      }
    });
    
    // Update lines
    const line = targetEl.querySelector('[line]');
    if (line) {
      line.setAttribute('line', {
        start: '0 0 0',
        end: '0 0.18 0',
        color: color,
        opacity: 0.5
      });
    }
    
    // Update text
    const label = targetEl.querySelector('a-text');
    if (label) {
      label.setAttribute('color', inkColor);
    }
  });
}

function update3DSceneEntities() {
  // In simulator mode, we manually position the target entities in front of the camera
  if (state.mode === 'simulator') {
    CARDS_DATA.forEach(card => {
      const targetEl = document.getElementById(`target-${card.index}`);
      if (!targetEl) return;
      
      const isActive = state.activeCards[card.index];
      targetEl.setAttribute('visible', isActive);
      
      if (isActive) {
        // Map 2D simulator percentages to 3D spaces
        // simPositions limits: x (0 to 90), y (0 to 78)
        const pos = state.simPositions[card.index];
        
        // Map percentages (x: 10 to 90, y: 10 to 80) to 3D world (X: -1.3 to 1.3, Y: 0.8 to -0.6, Z: -2.0)
        const x3d = ((pos.x - 45) / 45) * 1.5;
        const y3d = -((pos.y - 39) / 39) * 0.9 + 0.1; // adjust height offset
        const z3d = -2.2; // Fixed depth plane in front of camera
        
        targetEl.setAttribute('position', `${x3d} ${y3d} ${z3d}`);
        targetEl.setAttribute('rotation', '0 0 0'); // Face directly to camera
      }
    });
  }
}

// ─── MODE SWITCHING: CAMERA VS SIMULATOR ─────────────────────────────────────
function startCameraMode() {
  state.mode = 'camera';
  
  // UI updates
  btnModeToggle.innerHTML = '<span>❌</span> Desactivar Cámara AR';
  btnModeToggle.classList.remove('btn-primary');
  btnModeToggle.classList.add('btn-toggle-active');
  statVisorModeEl.textContent = 'Cámara Activa (Real)';
  statVisorModeEl.style.color = 'var(--cielo)';
  
  // Hide simulator table interactions visually or shade it
  simContainerEl.style.opacity = '0.5';
  simContainerEl.style.pointerEvents = 'none';
  
  // Force reset all tracked states to false initially
  state.activeCards = [false, false, false, false, false, false];
  renderCardList();
  
  // Start MindAR
  try {
    const arSystem = sceneEl.systems['mindar-image-system'];
    if (arSystem) {
      arSystem.start();
    }
  } catch (err) {
    console.error('Failed to start MindAR camera engine:', err);
    alert('No se pudo inicializar la cámara. Por favor verifica los permisos.');
    stopCameraMode();
  }
}

function stopCameraMode() {
  state.mode = 'simulator';
  
  // UI updates
  btnModeToggle.innerHTML = '<span>📹</span> Activar Cámara AR';
  btnModeToggle.classList.add('btn-primary');
  btnModeToggle.classList.remove('btn-toggle-active');
  statVisorModeEl.textContent = 'Simulador (Local)';
  statVisorModeEl.style.color = 'var(--senal)';
  
  // Re-enable simulator table
  simContainerEl.style.opacity = '1';
  simContainerEl.style.pointerEvents = 'auto';
  
  // Stop MindAR engine
  try {
    const arSystem = sceneEl.systems['mindar-image-system'];
    if (arSystem) {
      arSystem.stop();
    }
  } catch (err) {
    console.warn('MindAR stop trigger:', err);
  }
  
  // Re-activate default cards in simulator
  state.activeCards = [true, true, false, false, false, false];
  renderCardList();
  update3DSceneEntities();
  updateSvgConnections();
}

// Hook MindAR target triggers
function setupARTrackingListeners() {
  CARDS_DATA.forEach(card => {
    const el = document.getElementById(`target-${card.index}`);
    if (!el) return;
    
    el.addEventListener('targetFound', () => {
      if (state.mode !== 'camera') return;
      state.activeCards[card.index] = true;
      renderCardList();
      updateDetails(card.index);
    });
    
    el.addEventListener('targetLost', () => {
      if (state.mode !== 'camera') return;
      state.activeCards[card.index] = false;
      renderCardList();
    });
  });
}

// ─── 3D CONNECTIONS RENDER LOOP ──────────────────────────────────────────────
function renderLoop() {
  requestAnimationFrame(renderLoop);
  
  // Redraw 3D line connectors on every frame
  connections3dEl.innerHTML = '';
  
  // Find which cards are active
  const activeIndices = [];
  state.activeCards.forEach((active, idx) => {
    if (active) activeIndices.push(idx);
  });
  
  if (activeIndices.length < 2) return;
  
  // Iterate through active targets and build connectors
  for (let i = 0; i < activeIndices.length; i++) {
    for (let j = i + 1; j < activeIndices.length; j++) {
      const idxA = activeIndices[i];
      const idxB = activeIndices[j];
      
      const elA = document.getElementById(`target-${idxA}`);
      const elB = document.getElementById(`target-${idxB}`);
      
      if (!elA || !elB) continue;
      
      // Get positions
      const pA = new THREE.Vector3();
      const pB = new THREE.Vector3();
      
      elA.object3D.getWorldPosition(pA);
      elB.object3D.getWorldPosition(pB);
      
      // Draw connecting line
      const lineEl = document.createElement('a-entity');
      const color = getActiveColor(CARDS_DATA[idxA].colorName);
      
      lineEl.setAttribute('line', {
        start: `${pA.x} ${pA.y} ${pA.z}`,
        end: `${pB.x} ${pB.y} ${pB.z}`,
        color: color,
        opacity: 0.85
      });
      
      // Add dynamic nodes on the line or pulse effect
      connections3dEl.appendChild(lineEl);
    }
  }
}

// ─── BOOTSTRAP ───────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  init();
  setupARTrackingListeners();
});
