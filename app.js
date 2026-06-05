/**
 * AppMunicipal - Lógica Principal
 * Simulación de base de datos usando LocalStorage
 */

const DB_KEYS = {
    USUARIOS: 'appmuni_usuarios',
    EMERGENCIAS: 'appmuni_emergencias',
    INCIDENCIAS: 'appmuni_incidencias',
    PREDIAL: 'appmuni_predial',
    CURRENT_USER: 'appmuni_current_user'
};

// Inicialización de la "Base de Datos"
function initDB() {
    try {
        if (!localStorage.getItem(DB_KEYS.USUARIOS)) {
            localStorage.setItem(DB_KEYS.USUARIOS, JSON.stringify([
                { id: 1, nombre: 'Juan Ciudadano', telefono: '987654321', dni: '12345678', rol: 'Ciudadano', puntos: 0 },
                { id: 2, nombre: 'Admin Serenazgo', telefono: '999888777', dni: '87654321', rol: 'Administrador', puntos: 0 }
            ]));
        }
        if (!localStorage.getItem(DB_KEYS.EMERGENCIAS)) {
            localStorage.setItem(DB_KEYS.EMERGENCIAS, JSON.stringify([]));
        }
        if (!localStorage.getItem(DB_KEYS.INCIDENCIAS)) {
            localStorage.setItem(DB_KEYS.INCIDENCIAS, JSON.stringify([]));
        }
        if (!localStorage.getItem(DB_KEYS.PREDIAL) || JSON.parse(localStorage.getItem(DB_KEYS.PREDIAL)).length < 2) {
            localStorage.setItem(DB_KEYS.PREDIAL, JSON.stringify([
                { id: '101', usuarioId: 1, concepto: 'Predial 2026 - 1er Semestre', deudaAnual: 150.00, estado: 'Vencido', fecha: null },
                { id: '102', usuarioId: 1, concepto: 'Arbitrios 2025', deudaAnual: 120.00, estado: 'Pagado', fecha: '2025-12-15T10:00:00Z' },
                { id: '103', usuarioId: 1, concepto: 'Predial 2025', deudaAnual: 200.00, estado: 'Pagado', fecha: '2025-06-10T14:30:00Z' }
            ]));
        }
    } catch (e) {
        alert("El navegador está bloqueando LocalStorage. Por favor abre el archivo a través de un servidor local (ej. Live Server o python -m http.server) para que funcione correctamente.");
    }
}

// Helpers de BD
const DB = {
    get: (key) => JSON.parse(localStorage.getItem(key) || '[]'),
    set: (key, data) => localStorage.setItem(key, JSON.stringify(data)),
    add: (key, item) => {
        const data = DB.get(key);
        item.id = Date.now().toString(); // ID único
        item.fechaHora = new Date().toISOString();
        data.push(item);
        DB.set(key, data);
        return item;
    },
    update: (key, id, updates) => {
        const data = DB.get(key);
        const index = data.findIndex(i => i.id === id);
        if (index > -1) {
            data[index] = { ...data[index], ...updates };
            DB.set(key, data);
        }
    }
};

// Utilidades
const showToast = (message, type = 'success') => {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'bx-check-circle' : 'bx-error-circle';
    toast.innerHTML = `<i class='bx ${icon}'></i> <span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

const formatDate = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
};

// Estado Global
const app = {
    currentUser: null,
    map: null,
    markers: [],

    // Autenticación
    login: function(rol) {
        const users = DB.get(DB_KEYS.USUARIOS);
        this.currentUser = users.find(u => u.rol === rol);
        
        if (!this.currentUser) {
            showToast('Error al cargar datos del usuario', 'error');
            return;
        }

        localStorage.setItem(DB_KEYS.CURRENT_USER, JSON.stringify(this.currentUser));
        
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        
        if (rol === 'Ciudadano') {
            document.getElementById('citizen-view').classList.add('active');
            this.updatePointsUI();
            this.renderCitizenReports();
        } else {
            document.getElementById('admin-view').classList.add('active');
            this.initAdminDashboard();
        }
        showToast(`Bienvenido, ${this.currentUser.nombre}`);
    },

    logout: function() {
        this.currentUser = null;
        localStorage.removeItem(DB_KEYS.CURRENT_USER);
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById('login-screen').classList.add('active');
    },

    checkSession: function() {
        const userStr = localStorage.getItem(DB_KEYS.CURRENT_USER);
        if (userStr) {
            this.currentUser = JSON.parse(userStr);
            this.login(this.currentUser.rol);
        }
    },

    /* ==============================
       LÓGICA GAMIFICACIÓN
    ============================== */
    updatePointsUI: function() {
        if (!this.currentUser) return;
        const pts = this.currentUser.puntos || 0;
        document.querySelector('#citizen-points span').innerText = `${pts} pts`;
    },

    addPoints: function(amount) {
        if (!this.currentUser) return;
        this.currentUser.puntos = (this.currentUser.puntos || 0) + amount;
        
        // Actualizar UI y LocalStorage
        this.updatePointsUI();
        localStorage.setItem(DB_KEYS.CURRENT_USER, JSON.stringify(this.currentUser));
        DB.update(DB_KEYS.USUARIOS, this.currentUser.id, { puntos: this.currentUser.puntos });

        // Animación visual del badge
        const badge = document.getElementById('citizen-points');
        badge.style.transform = 'scale(1.2)';
        badge.style.background = 'rgba(82, 196, 26, 0.4)';
        setTimeout(() => {
            badge.style.transform = 'scale(1)';
            badge.style.background = 'rgba(82, 196, 26, 0.15)';
        }, 300);

        showToast(`¡+${amount} Puntos Verdes ganados!`, 'success');
    },

    /* ==============================
       LÓGICA CIUDADANO
    ============================== */
    switchTab: function(tabId, btn) {
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
        
        document.querySelectorAll('.bottom-nav .nav-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (tabId === 'tab-reports') {
            this.renderCitizenReports();
        } else if (tabId === 'tab-taxes') {
            this.renderCitizenTaxes();
        }
    },

    createSOS: function() {
        if (navigator.geolocation) {
            showToast('Obteniendo ubicación...', 'success');
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const sos = {
                        usuarioId: this.currentUser.id,
                        latitud: pos.coords.latitude,
                        longitud: pos.coords.longitude,
                        estado: 'Pendiente'
                    };
                    DB.add(DB_KEYS.EMERGENCIAS, sos);
                    showToast('¡S.O.S Enviado! Serenazgo en camino.', 'success');
                    
                    // Si el admin está logueado en otra ventana, debería actualizarse (simulado con eventos storage si quisieramos, aquí solo lo guardamos)
                },
                (err) => {
                    showToast('Error obteniendo ubicación. Active el GPS.', 'error');
                }
            );
        } else {
            showToast('Geolocalización no soportada en este navegador.', 'error');
        }
    },

    openIncidentForm: function() {
        document.getElementById('incident-modal').classList.add('active');
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    document.getElementById('inc-location-text').innerText = 'Ubicación obtenida con éxito';
                    document.getElementById('incident-form').dataset.lat = pos.coords.latitude;
                    document.getElementById('incident-form').dataset.lng = pos.coords.longitude;
                },
                () => document.getElementById('inc-location-text').innerText = 'No se pudo obtener ubicación'
            );
        }
    },

    closeIncidentForm: function() {
        document.getElementById('incident-modal').classList.remove('active');
        document.getElementById('incident-form').reset();
    },

    submitIncident: function(e) {
        e.preventDefault();
        const lat = e.target.dataset.lat || -12.0464; // Default Lima
        const lng = e.target.dataset.lng || -77.0428;

        // Simulamos subida de foto usando un placeholder si suben algo
        const fileInput = document.getElementById('inc-foto');
        let fotoUrl = null;
        if (fileInput.files && fileInput.files[0]) {
            fotoUrl = URL.createObjectURL(fileInput.files[0]);
        }

        const incidencia = {
            usuarioId: this.currentUser.id,
            categoria: document.getElementById('inc-categoria').value,
            descripcion: document.getElementById('inc-descripcion').value,
            fotoUrl: fotoUrl,
            latitud: lat,
            longitud: lng,
            estado: 'Reportado'
        };

        DB.add(DB_KEYS.INCIDENCIAS, incidencia);
        this.closeIncidentForm();
        showToast('Incidencia reportada correctamente.', 'success');
        
        // Gamificación: Sumar puntos
        setTimeout(() => this.addPoints(10), 500);

        // Refrescar lista si estamos en esa pestaña
        this.renderCitizenReports();
    },

    renderCitizenReports: function() {
        const list = document.getElementById('citizen-reports-list');
        const incidencias = DB.get(DB_KEYS.INCIDENCIAS).filter(i => i.usuarioId === this.currentUser.id);
        
        if (incidencias.length === 0) {
            list.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No has reportado incidencias aún.</p>';
            return;
        }

        // Ordenar por fecha (más reciente primero)
        incidencias.sort((a,b) => new Date(b.fechaHora) - new Date(a.fechaHora));

        list.innerHTML = incidencias.map(i => `
            <div class="report-item">
                <div class="report-info">
                    <h4>${i.categoria}</h4>
                    <p>${i.descripcion}</p>
                    <span class="report-date">${formatDate(i.fechaHora)}</span>
                </div>
                <div class="status-badge status-${i.estado.replace(' ', '-')}">${i.estado}</div>
            </div>
        `).join('');
    },

    /* ==============================
       LÓGICA IMPUESTOS (PREDIAL)
    ============================== */
    renderCitizenTaxes: function() {
        const list = document.getElementById('citizen-taxes-list');
        const prediales = DB.get(DB_KEYS.PREDIAL).filter(p => p.usuarioId === this.currentUser.id);
        
        const pendientes = prediales.filter(p => p.estado === 'Pendiente' || p.estado === 'Vencido');
        const pagados = prediales.filter(p => p.estado === 'Pagado');
        
        // Ordenar pagados por fecha descendente
        pagados.sort((a,b) => new Date(b.fecha) - new Date(a.fecha));

        let html = '';

        if (pendientes.length > 0) {
            html += `<h4 style="margin-bottom: 12px; color: var(--primary-color);">Deuda Pendiente</h4>`;
            html += pendientes.map(p => `
                <div class="card tax-card" style="border-left-color: ${p.estado === 'Vencido' ? 'var(--accent-color)' : '#8e44ad'}; margin-bottom: 15px;">
                    <div class="tax-header">
                        <h4><i class='bx bx-building-house'></i> ${p.concepto}</h4>
                        <span class="status-badge status-${p.estado}">${p.estado}</span>
                    </div>
                    <div class="tax-body">
                        <h2>S/ ${p.deudaAnual.toFixed(2)}</h2>
                        <button class="btn-yape w-100" onclick="app.payTax('${p.id}')">
                            <i class='bx bx-qr-scan'></i> Pagar con Yape/Plin
                        </button>
                    </div>
                </div>
            `).join('');
        } else {
            html += `
                <div class="card" style="text-align: center; padding: 30px; margin-bottom: 25px;">
                    <i class='bx bx-check-shield' style="font-size: 3.5rem; color: var(--status-green); margin-bottom: 15px;"></i>
                    <h3 style="color: var(--primary-color);">¡Estás al día!</h3>
                    <p class="text-muted">No tienes deudas pendientes de pago.</p>
                </div>
            `;
        }

        if (pagados.length > 0) {
            html += `<h4 style="margin-top: 30px; margin-bottom: 15px; color: var(--text-muted); font-size: 0.95rem; text-transform: uppercase; letter-spacing: 0.5px;">Historial de Pagos</h4>`;
            html += pagados.map(p => `
                <div class="report-item" style="align-items: center;">
                    <div class="report-info">
                        <h4>${p.concepto}</h4>
                        <p style="font-weight: 500; color: var(--text-main);">S/ ${p.deudaAnual.toFixed(2)}</p>
                        <span class="report-date"><i class='bx bx-calendar-check'></i> Pagado el ${formatDate(p.fecha || new Date().toISOString())}</span>
                    </div>
                    <i class='bx bxs-check-circle' style="color: var(--status-green); font-size: 2rem; opacity: 0.8;"></i>
                </div>
            `).join('');
        }

        list.innerHTML = html;
    },

    payTax: function(id) {
        showToast('Procesando pago seguro...', 'success');
        
        // Simulación de delay de pago
        setTimeout(() => {
            DB.update(DB_KEYS.PREDIAL, id, { estado: 'Pagado', fecha: new Date().toISOString() });
            this.renderCitizenTaxes();
            showToast('¡Pago realizado con éxito! Comprobante enviado al correo.', 'success');
            
            // Gamificación: Sumar puntos
            setTimeout(() => this.addPoints(10), 500);
        }, 1500);
    },

    /* ==============================
       LÓGICA ADMINISTRADOR
    ============================== */
    switchAdminTab: function(tabId, btn) {
        document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
        
        document.querySelectorAll('.side-nav a').forEach(a => a.classList.remove('active'));
        btn.classList.add('active');

        if (tabId === 'admin-dashboard') {
            this.updateDashboardStats();
            setTimeout(() => { if(this.map) this.map.invalidateSize(); }, 100);
        } else if (tabId === 'admin-sos') {
            this.renderAdminSOS();
        } else if (tabId === 'admin-incidents') {
            this.renderAdminIncidents();
        }
    },

    initAdminDashboard: function() {
        this.updateDashboardStats();
        this.initMap();
        this.renderAdminRecentSOS();
        
        // Simular actualizaciones en tiempo real
        setInterval(() => {
            if (this.currentUser && this.currentUser.rol === 'Administrador') {
                this.updateDashboardStats();
            }
        }, 5000);
    },

    updateDashboardStats: function() {
        const sos = DB.get(DB_KEYS.EMERGENCIAS);
        const inc = DB.get(DB_KEYS.INCIDENCIAS);
        
        const pendientes = sos.filter(s => s.estado === 'Pendiente').length;
        document.getElementById('sos-badge').innerText = pendientes;
        document.getElementById('kpi-sos').innerText = sos.filter(s => new Date(s.fechaHora).toDateString() === new Date().toDateString()).length;
        
        document.getElementById('kpi-pendientes').innerText = inc.filter(i => i.estado === 'Reportado' || i.estado === 'En Proceso').length;
        document.getElementById('kpi-resueltas').innerText = inc.filter(i => i.estado === 'Resuelto').length;

        this.renderAdminRecentSOS();
        this.updateMapMarkers();
    },

    initMap: function() {
        if (!this.map) {
            // Centro de Lima por defecto
            this.map = L.map('admin-map').setView([-12.0464, -77.0428], 13);
            L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
                attribution: '&copy; OpenStreetMap &copy; CARTO'
            }).addTo(this.map);
        }
        this.updateMapMarkers();
    },

    updateMapMarkers: function() {
        if (!this.map) return;
        
        // Limpiar markers
        this.markers.forEach(m => this.map.removeLayer(m));
        this.markers = [];

        const sos = DB.get(DB_KEYS.EMERGENCIAS).filter(s => s.estado === 'Pendiente');
        const inc = DB.get(DB_KEYS.INCIDENCIAS).filter(i => i.estado !== 'Resuelto');

        const sosIcon = L.divIcon({ className: 'custom-icon', html: "<div style='background:var(--accent-color);width:20px;height:20px;border-radius:50%;border:2px solid white;box-shadow:0 0 10px red;animation:flash 1s infinite alternate;'></div>" });
        const incIcon = L.divIcon({ className: 'custom-icon', html: "<div style='background:var(--status-yellow);width:15px;height:15px;border-radius:50%;border:2px solid white;'></div>" });

        sos.forEach(s => {
            const m = L.marker([s.latitud, s.longitud], {icon: sosIcon}).addTo(this.map)
                .bindPopup(`<b>¡Emergencia S.O.S!</b><br>${formatDate(s.fechaHora)}`);
            this.markers.push(m);
        });

        inc.forEach(i => {
            const m = L.marker([i.latitud, i.longitud], {icon: incIcon}).addTo(this.map)
                .bindPopup(`<b>${i.categoria}</b><br>${i.descripcion}`);
            this.markers.push(m);
        });
    },

    renderAdminRecentSOS: function() {
        const list = document.getElementById('admin-recent-sos');
        const sos = DB.get(DB_KEYS.EMERGENCIAS).filter(s => s.estado === 'Pendiente');
        
        if (sos.length === 0) {
            list.innerHTML = '<p class="text-muted">No hay emergencias recientes.</p>';
            return;
        }

        sos.sort((a,b) => new Date(b.fechaHora) - new Date(a.fechaHora));
        list.innerHTML = sos.slice(0, 5).map(s => `
            <div class="sos-alert-item">
                <strong><i class='bx bxs-bell-ring'></i> S.O.S Detectado</strong>
                <p style="font-size:0.85rem; margin-top:5px;">${formatDate(s.fechaHora)} - Lat: ${s.latitud.toFixed(4)}, Lng: ${s.longitud.toFixed(4)}</p>
            </div>
        `).join('');
    },

    renderAdminSOS: function() {
        const tbody = document.getElementById('table-sos-body');
        const sos = DB.get(DB_KEYS.EMERGENCIAS);
        sos.sort((a,b) => new Date(b.fechaHora) - new Date(a.fechaHora));

        tbody.innerHTML = sos.map(s => `
            <tr>
                <td>#${s.id.slice(-6)}</td>
                <td>${formatDate(s.fechaHora)}</td>
                <td>${s.latitud.toFixed(4)}, ${s.longitud.toFixed(4)}</td>
                <td><span class="status-badge status-${s.estado}">${s.estado}</span></td>
                <td>
                    ${s.estado === 'Pendiente' ? 
                        `<button class="btn-action attend" onclick="app.attendSOS('${s.id}')">Atender</button>` 
                        : '<span class="text-muted"><i class="bx bx-check"></i> Atendido</span>'}
                </td>
            </tr>
        `).join('');
    },

    attendSOS: function(id) {
        DB.update(DB_KEYS.EMERGENCIAS, id, { estado: 'Atendido' });
        showToast('Emergencia marcada como atendida', 'success');
        this.renderAdminSOS();
        this.updateDashboardStats();
    },

    renderAdminIncidents: function() {
        const tbody = document.getElementById('table-incidents-body');
        let inc = DB.get(DB_KEYS.INCIDENCIAS);
        
        const filterStatus = document.getElementById('filter-status').value;
        const filterCat = document.getElementById('filter-category').value;

        if (filterStatus !== 'ALL') inc = inc.filter(i => i.estado === filterStatus);
        if (filterCat !== 'ALL') inc = inc.filter(i => i.categoria === filterCat);

        inc.sort((a,b) => new Date(b.fechaHora) - new Date(a.fechaHora));

        tbody.innerHTML = inc.map(i => `
            <tr>
                <td>
                    #${i.id.slice(-6)}
                    ${i.fotoUrl ? `<br><a href="#" onclick="app.showImage('${i.fotoUrl}')" style="font-size:0.8rem;color:var(--primary-color)">Ver Foto</a>` : ''}
                </td>
                <td><strong>${i.categoria}</strong></td>
                <td><div style="max-width:200px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${i.descripcion}">${i.descripcion}</div></td>
                <td>${formatDate(i.fechaHora)}</td>
                <td>
                    <select onchange="app.changeIncidentStatus('${i.id}', this.value)" style="width:auto; padding:4px; font-size:0.85rem;" class="status-badge status-${i.estado.replace(' ','-')}">
                        <option value="Reportado" ${i.estado==='Reportado'?'selected':''}>Reportado</option>
                        <option value="En Proceso" ${i.estado==='En Proceso'?'selected':''}>En Proceso</option>
                        <option value="Resuelto" ${i.estado==='Resuelto'?'selected':''}>Resuelto</option>
                    </select>
                </td>
                <td>
                    <button class="btn-action" style="background:#86868b" onclick="alert('Funcionalidad de chat/detalles en construcción')"><i class='bx bx-message-detail'></i></button>
                </td>
            </tr>
        `).join('');
    },

    changeIncidentStatus: function(id, newStatus) {
        DB.update(DB_KEYS.INCIDENCIAS, id, { estado: newStatus });
        showToast('Estado actualizado', 'success');
        this.renderAdminIncidents();
        this.updateDashboardStats();
    },

    showImage: function(url) {
        const modal = document.getElementById('image-modal');
        document.getElementById('modal-img').src = url;
        modal.classList.add('active');
    },

    exportToCSV: function() {
        const inc = DB.get(DB_KEYS.INCIDENCIAS);
        const sos = DB.get(DB_KEYS.EMERGENCIAS);
        
        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "ID,Tipo,Categoría,Estado,Latitud,Longitud,Fecha_Hora\n";
        
        sos.forEach(s => {
            csvContent += `"${s.id}","SOS","Emergencia","${s.estado}",${s.latitud},${s.longitud},"${s.fechaHora}"\n`;
        });
        
        inc.forEach(i => {
            csvContent += `"${i.id}","Incidencia","${i.categoria}","${i.estado}",${i.latitud},${i.longitud},"${i.fechaHora}"\n`;
        });
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "reporte_municipal_app.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast('Descargando reporte CSV...', 'success');
    }
};

// Bootstrap
document.addEventListener('DOMContentLoaded', () => {
    initDB();
    app.checkSession();
});
