/* ============================================================
   PILAHIN JAKARTA - Shared UI v2
   Sidebar terang, topbar blur, logo SVG kustom
   ============================================================ */

// SVG Logo - Location pin mark (gradient indigo, no letters)
const LOGO_SVG = `
<svg class="brand-mark" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-label="PILAHIN JAKARTA">
  <defs>
    <linearGradient id="pjLogoBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7551FF"/>
      <stop offset="100%" stop-color="#422AFB"/>
    </linearGradient>
    <linearGradient id="pjLeaf" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E9E3FF"/>
    </linearGradient>
  </defs>
  <rect width="40" height="40" rx="12" fill="url(#pjLogoBg)"/>
  <path d="M20 9.5 C 14.7 9.5 10.5 13.7 10.5 19 c 0 5.9 8.4 12.6 9.5 13.5 c 1.1 -0.9 9.5 -7.6 9.5 -13.5 c 0 -5.3 -4.2 -9.5 -9.5 -9.5 z" fill="rgba(255,255,255,0.18)"/>
  <path d="M20 11.5 C 15.6 11.5 12 15.1 12 19.5 c 0 4.6 7 10.5 8 11.3 c 1 -0.8 8 -6.7 8 -11.3 c 0 -4.4 -3.6 -8 -8 -8 z" fill="#FFFFFF"/>
  <path d="M20 27 c -3 -2.2 -4.7 -4.4 -4.7 -7 a 4.7 4.7 0 0 1 9.4 0 c 0 2.6 -1.7 4.8 -4.7 7 z" fill="url(#pjLogoBg)"/>
  <path d="M20 16 L20 24.5" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" opacity="0.95"/>
  <path d="M17.5 19.5 Q 20 18 22.5 19.5" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.7"/>
</svg>
`;

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { href: 'index.html', key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
      { href: 'deteksi.html', key: 'deteksi', label: 'Deteksi Sampah', icon: 'detect' },
      { href: 'pemilahan.html', key: 'pemilahan', label: 'Rekomendasi Pemilahan', icon: 'sort' },
      { href: 'estimasi.html', key: 'estimasi', label: 'Estimasi Nilai Ekonomi', icon: 'calc' },
    ],
  },
  {
    label: 'Fasilitas & Peta',
    items: [
      { href: 'peta.html', key: 'peta', label: 'Peta Fasilitas', icon: 'map' },
      { href: 'rekomendasi.html', key: 'rekomendasi', label: 'Rekomendasi Fasilitas', icon: 'route' },
    ],
  },
  {
    label: 'Sistem',
    items: [
      { href: 'admin.html', key: 'admin', label: 'Administrator', icon: 'admin' },
    ],
  },
];

const ICONS = {
  dashboard: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>',
  detect: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="4"/></svg>',
  sort: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/></svg>',
  calc: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="10" x2="8" y2="10"/><line x1="12" y1="10" x2="12" y2="10"/><line x1="16" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="8" y2="14"/><line x1="12" y1="14" x2="12" y2="14"/><line x1="16" y1="14" x2="16" y2="14"/><line x1="8" y1="18" x2="8" y2="18"/><line x1="12" y1="18" x2="12" y2="18"/><line x1="16" y1="18" x2="16" y2="18"/></svg>',
  map: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
  route: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M6 16v-4a4 4 0 0 1 4-4h4"/></svg>',
  admin: '<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
};

function renderSidebar(activeKey) {
  const groups = NAV_GROUPS.map(g => `
    <div class="nav-group">
      <div class="nav-label">${g.label}</div>
      ${g.items.map(it => `
        <a href="${it.href}" class="nav-item ${it.key === activeKey ? 'active' : ''}">
          ${ICONS[it.icon] || ''}
          <span>${it.label}</span>
        </a>
      `).join('')}
    </div>
  `).join('');

  return `
    <aside class="sidebar" id="sidebar">
      <div class="brand">
        ${LOGO_SVG}
        <div class="brand-text">
          <div class="brand-name">PILAHIN JAKARTA</div>
          <div class="brand-tag">Sistem Pemilahan Sampah</div>
        </div>
      </div>
      ${groups}
      <div class="sidebar-foot">
        <span class="pulse"></span>
        <span>Sistem aktif &middot; Jakarta Barat</span>
      </div>
    </aside>
  `;
}

function renderTopbar(breadcrumb) {
  const crumbs = breadcrumb.map((c, i) => `
    ${i > 0 ? '<span class="sep">/</span>' : ''}
    <span class="${i === breadcrumb.length - 1 ? 'current' : ''}">${c}</span>
  `).join('');

  return `
    <header class="topbar">
      <button class="menu-toggle" onclick="toggleSidebar()" aria-label="Menu">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
      <nav class="breadcrumb">${crumbs}</nav>
      <div class="topbar-spacer"></div>
      <div class="topbar-search">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="text" placeholder="Cari material atau fasilitas..." />
      </div>
      <div class="dropdown" id="userDropdown">
        <button class="user-chip" onclick="toggleDropdown('userDropdown')">
          <div class="user-avatar">AP</div>
          <div style="display:flex; flex-direction:column;">
            <div class="user-name">Andi Pratama</div>
            <div class="user-role">Masyarakat</div>
          </div>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="dropdown-menu">
          <div class="dropdown-item">Profil Saya</div>
          <div class="dropdown-item">Riwayat Deteksi</div>
          <div class="dropdown-item">Pengaturan</div>
          <div class="dropdown-item" style="color: var(--color-danger);">Keluar</div>
        </div>
      </div>
    </header>
  `;
}

function renderShell(activeKey, breadcrumb, content) {
  return `
    <div class="app-shell" id="appShell">
      ${renderSidebar(activeKey)}
      <div class="backdrop" id="backdrop" onclick="toggleSidebar()"></div>
      <div class="main">
        ${renderTopbar(breadcrumb)}
        <main class="content">
          ${content}
        </main>
      </div>
    </div>
  `;
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('show');
  document.getElementById('backdrop').classList.toggle('show');
}

function toggleDropdown(id) {
  document.getElementById(id).classList.toggle('open');
}

document.addEventListener('click', (e) => {
  document.querySelectorAll('.dropdown.open').forEach(d => {
    if (!d.contains(e.target)) d.classList.remove('open');
  });
});
