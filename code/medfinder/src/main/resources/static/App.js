
let me = null;
let currentResults = [];
let userLocation = null;
let pharmacyMap = null;
let mapMarkers = [];

const $ = s => document.querySelector(s);

function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;',
        '"': '&quot;', "'": '&#39;'
    }[c]));
}

async function api(url, opt = {}) {
    const headers = { ...(opt.headers || {}) };

    if (!(opt.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    const r = await fetch(url, {
        credentials: 'same-origin',
        ...opt,
        headers
    });

    const type = r.headers.get('content-type') || '';
    const d = type.includes('json') ? await r.json() : await r.text();

    if (!r.ok) {
        throw Error(typeof d === 'string' ? d : d.message || d.error || 'Request failed');
    }

    return d;
}

function show(id) {
    document.querySelectorAll('main .page-section').forEach(x => x.classList.add('hidden'));
    $('#' + id)?.classList.remove('hidden');

    document.querySelectorAll('.nav-link').forEach(x => x.classList.remove('active'));

    if (id === 'search') document.querySelectorAll('.nav-link')[0]?.classList.add('active');
    if (id === 'account') document.querySelectorAll('.nav-link')[1]?.classList.add('active');
    if (id === 'dash') document.querySelectorAll('.nav-link')[2]?.classList.add('active');
}

function displayError(e) {
    alert(e?.message || 'Something went wrong. Please try again.');
}

function authTab(tab) {
    $('#login')?.classList.toggle('hidden', tab !== 'login');
    $('#register')?.classList.toggle('hidden', tab !== 'register');

    document.querySelectorAll('.auth-tab').forEach((b, i) => {
        b.classList.toggle('active', (i === 0 && tab === 'login') || (i === 1 && tab === 'register'));
    });
}

function updateOwnerFields() {
    const owner = $('#register [name="role"]')?.value === 'OWNER';
    $('#ownerFields')?.classList.toggle('hidden', !owner);

    const fields = ['pharmacyName', 'address', 'licenseNumber', 'certificate'];

    fields.forEach(name => {
        const el = $(`#register [name="${name}"]`);
        if (el) el.required = owner;
    });
}

async function afterLogin() {
    $('#auth')?.classList.add('hidden');
    $('#profile')?.classList.remove('hidden');
    $('#dash')?.classList.remove('hidden');

    $('#navUser').textContent = me.name || 'Account';

    $('#profile').innerHTML = `
        <div class="card">
            <div class="eyebrow">SIGNED IN SUCCESSFULLY</div>
            <h2>Welcome, ${esc(me.name)}</h2>
            <p>${esc(me.email)}</p>
            <p><span class="status-pill">${esc(me.role)}</span></p>
            <button class="btn btn-outline" onclick="logout()">Sign out</button>
        </div>
    `;

    show('dash');
    await dashboard();
}

async function logout() {
    try {
        await api('/api/auth/logout', { method: 'POST' });
    } catch (e) {}

    me = null;
    $('#navUser').textContent = 'Guest';
    $('#auth')?.classList.remove('hidden');
    $('#profile')?.classList.add('hidden');
    $('#dash')?.classList.add('hidden');

    show('search');
}

function statusPill(status) {
    const s = String(status || 'UNKNOWN');

    const cls = s === 'VERIFIED' || s === 'ACCEPTED' || s === 'REFUND_ISSUED'
        ? 'verified'
        : s === 'REJECTED' || s === 'CANCELLED' ? 'rejected' : 'pending';

    return `<span class="status-pill ${cls}">${esc(s.replaceAll('_', ' '))}</span>`;
}

// ---------------- CUSTOMER SEARCH AND MAP ----------------

function distanceKm(a, b) {
    const rad = n => n * Math.PI / 180;
    const dLat = rad(b.latitude - a.latitude);
    const dLon = rad(b.longitude - a.longitude);

    const x = Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) *
        Math.sin(dLon / 2) ** 2;

    return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function sortedResults() {
    const list = [...currentResults];
    const sort = $('#sortSelect')?.value || 'recommended';

    if (sort === 'price') {
        list.sort((a, b) => a.price - b.price);
    } else if (sort === 'distance' && userLocation) {
        list.sort((a, b) =>
            distanceKm(userLocation, a.pharmacy) - distanceKm(userLocation, b.pharmacy));
    } else {
        list.sort((a, b) => {
            if (a.stock > 0 && b.stock === 0) return -1;
            if (a.stock === 0 && b.stock > 0) return 1;
            return a.price - b.price;
        });
    }

    return list;
}

function renderResults() {
    const results = $('#results');
    const list = sortedResults();

    if (!list.length) {
        results.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⌕</div>
                <h3>No matching pharmacies found</h3>
                <p>Try another medicine name or check back later.</p>
            </div>`;

        $('#resultsSummary').classList.add('hidden');
        $('#mapSection').classList.add('hidden');
        return;
    }

    $('#resultsSummary').classList.remove('hidden');
    $('#resultsSummary').textContent =
        `${list.length} pharmacy listing${list.length === 1 ? '' : 's'} found`;

    results.innerHTML = list.map(i => {
        const p = i.pharmacy || {};

        const distance = userLocation &&
            Number.isFinite(p.latitude) &&
            Number.isFinite(p.longitude)
            ? `${distanceKm(userLocation, p).toFixed(1)} km away`
            : 'Distance unavailable';

        return `
            <article class="card pharmacy-card">
                <div class="card-top">
                    <div class="medicine-symbol">✚</div>
                    <span class="stock-pill ${i.stock <= 0 ? 'out' : ''}">
                        ${i.stock > 0 ? `${i.stock} in stock` : 'Out of stock'}
                    </span>
                </div>

                <div>
                    <h3>${esc(i.medicine?.name)}</h3>
                    <p>${esc(i.medicine?.description || 'Medicine availability')}</p>
                </div>

                <div>
                    <p class="pharmacy-name">${esc(p.name)}</p>
                    <p>⌖ ${esc(p.address)}</p>
                    <span class="distance-label">${esc(distance)}</span>
                </div>

                <div class="price-line">
                    <span class="price">₹${Number(i.price).toFixed(2)}</span>
                    <span class="distance-label">Per unit</span>
                </div>

                <div class="card-actions">
                    <button class="btn btn-outline directions-button"
                        data-lat="${Number(p.latitude)}"
                        data-lon="${Number(p.longitude)}">Directions ↗</button>

                    <button class="btn btn-primary reserve-button"
                        data-id="${i.id}"
                        data-price="${i.price}"
                        data-stock="${i.stock}"
                        data-medicine="${esc(i.medicine?.name)}"
                        data-pharmacy="${esc(p.name)}"
                        ${i.stock <= 0 ? 'disabled' : ''}>Reserve</button>
                </div>
            </article>`;
    }).join('');

    results.querySelectorAll('.reserve-button').forEach(btn => {
        btn.addEventListener('click', () => reserve(
            Number(btn.dataset.id),
            Number(btn.dataset.price),
            Number(btn.dataset.stock),
            btn.dataset.medicine,
            btn.dataset.pharmacy
        ));
    });

    results.querySelectorAll('.directions-button').forEach(btn => {
        btn.addEventListener('click', () => {
            const lat = Number(btn.dataset.lat);
            const lon = Number(btn.dataset.lon);

            if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
                alert('Location is not available for this pharmacy.');
                return;
            }

            window.open(
                `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
                '_blank',
                'noopener'
            );
        });
    });

    renderMap(list);
}

function renderMap(list) {
    const section = $('#mapSection');
    section.classList.remove('hidden');

    if (!window.L) {
        section.classList.add('hidden');
        return;
    }

    if (!pharmacyMap) {
        pharmacyMap = L.map('pharmacyMap').setView([30.9, 75.85], 12);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(pharmacyMap);
    }

    mapMarkers.forEach(m => pharmacyMap.removeLayer(m));
    mapMarkers = [];

    const bounds = [];

    list.forEach(i => {
        const p = i.pharmacy || {};
        const lat = Number(p.latitude);
        const lon = Number(p.longitude);

        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return;

        const marker = L.marker([lat, lon]).addTo(pharmacyMap)
            .bindPopup(`
                <b>${esc(p.name)}</b><br>
                ${esc(p.address)}<br>
                ${esc(i.medicine?.name)}<br>
                Price: ₹${Number(i.price).toFixed(2)}<br>
                Stock: ${Number(i.stock)}
            `);

        mapMarkers.push(marker);
        bounds.push([lat, lon]);
    });

    if (userLocation) {
        const marker = L.circleMarker(
            [userLocation.latitude, userLocation.longitude],
            { radius: 9, color: '#1769e0', fillColor: '#1769e0', fillOpacity: .8 }
        ).addTo(pharmacyMap).bindPopup('Your current location');

        mapMarkers.push(marker);
        bounds.push([userLocation.latitude, userLocation.longitude]);
    }

    if (bounds.length) {
        pharmacyMap.fitBounds(bounds, { padding: [35, 35], maxZoom: 14 });
    }

    requestAnimationFrame(() => pharmacyMap.invalidateSize());
}

async function searchMedicine() {
    const query = $('#query').value.trim();
    if (!query) return;

    $('#searchMessage').classList.add('hidden');
    $('#results').innerHTML =
        '<div class="empty-state"><h3>Searching pharmacies...</h3><p>Please wait.</p></div>';

    try {
        currentResults = await api('/api/search?medicine=' + encodeURIComponent(query));
        renderResults();
    } catch (e) {
        $('#results').innerHTML = '';
        $('#searchMessage').textContent = e.message;
        $('#searchMessage').classList.remove('hidden');
    }
}

function useLocation() {
    if (!navigator.geolocation) {
        alert('Location services are not supported by this browser.');
        return;
    }

    $('#locationBtn').textContent = 'Getting location...';

    navigator.geolocation.getCurrentPosition(
        position => {
            userLocation = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            $('#locationBtn').textContent = '✓ Location enabled';

            if (currentResults.length) renderResults();
        },
        error => {
            $('#locationBtn').textContent = '◎ Use my location';
            alert('Unable to get your location. Please allow location access in your browser.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

// ---------------- RESERVATION AND DEMO PAYMENT ----------------

async function reserve(id, price, stock, medicine, pharmacy) {
    if (!me || me.role !== 'CUSTOMER') {
        alert('Please sign in with a customer account to reserve medicine.');
        show('account');
        authTab('login');
        return;
    }

    const q = Number(prompt(`Quantity available: ${stock}`, '1'));

    if (!Number.isInteger(q) || q < 1 || q > stock) return;

    const total = price * q;
    const advance = total * .5;

    $('#paybody').innerHTML = `
        <div class="eyebrow">SECURE YOUR MEDICINE</div>
        <h2>Reservation summary</h2>
        <p><b>${esc(medicine)}</b></p>
        <p>${esc(pharmacy)}</p>
        <p>Quantity: ${q}</p>
        <p>Total amount: ₹${total.toFixed(2)}</p>
        <h3>Demo advance: ₹${advance.toFixed(2)}</h3>
        <p>This is a simulated payment for your semester demonstration. No real money is charged.</p>
        <button class="btn btn-primary btn-full" onclick="payDemo(${id},${q})">
            Confirm demo payment
        </button>
    `;

    $('#pay').showModal();
}

function closePay() {
    if ($('#pay').open) $('#pay').close();
}

async function payDemo(id, quantity) {
    try {
        await api('/api/reservations', {
            method: 'POST',
            body: JSON.stringify({ inventoryId: id, quantity })
        });

        closePay();
        alert('Reservation submitted successfully. The pharmacy owner will review it.');
        show('dash');
        await dashboard();
    } catch (e) {
        displayError(e);
    }
}

// ---------------- CUSTOMER DASHBOARD ----------------

async function customerDashboard(box) {
    const rs = await api('/api/reservations/mine');

    box.innerHTML = `
        <div class="card">
            <div class="eyebrow">CUSTOMER ACCOUNT</div>
            <h2>My reservations</h2>
            <p>Track your medicine reservations and cancellation requests.</p>
        </div>

        ${rs.map(r => `
            <article class="card">
                <div class="card-top">
                    <div>
                        <h3>${esc(r.inventory?.medicine?.name)}</h3>
                        <p>${esc(r.inventory?.pharmacy?.name)}</p>
                    </div>
                    ${statusPill(r.status)}
                </div>

                <p>Quantity: ${r.quantity}</p>
                <p>Total: ₹${Number(r.totalAmount).toFixed(2)} · Advance: ₹${Number(r.advanceAmount).toFixed(2)}</p>
                <p>Refund status: ${statusPill(r.refundStatus)}</p>

                ${(r.status === 'ACCEPTED' || r.status === 'PENDING_OWNER') && r.refundStatus !== 'REQUESTED'
                    ? `<button class="btn btn-outline" onclick="refundReq(${r.id})">Request cancellation / refund</button>`
                    : ''}
            </article>
        `).join('') || `
            <div class="empty-state">
                <div class="empty-icon">✚</div>
                <h3>No reservations yet</h3>
                <p>Search for a medicine to make your first reservation.</p>
                <button class="btn btn-primary" onclick="show('search')">Find medicine</button>
            </div>
        `}
    `;
}

// ---------------- OWNER DASHBOARD ----------------

async function ownerDashboard(box) {
    const status = me.verificationStatus || 'PENDING';

    box.innerHTML = `
        <div class="card">
            <div class="eyebrow">PHARMACY OWNER</div>
            <h2>${esc(me.pharmacyName || 'My pharmacy')}</h2>
            <p>Application status: ${statusPill(status)}</p>

            ${status === 'PENDING'
                ? '<p>Your documents are waiting for administrator review. Your pharmacy will not appear in public search until approved.</p>'
                : ''}

            ${status === 'REJECTED'
                ? `<p class="message">Application rejected: ${esc(me.rejectionReason || 'Please contact the administrator.')}</p>`
                : ''}

            ${status === 'VERIFIED'
                ? '<p>Your pharmacy is verified and can appear in customer search.</p>'
                : ''}
        </div>

        <div id="ownerReservations">
            <div class="card">Loading reservations...</div>
        </div>

        <div id="ownerInventory">
            <div class="card">Loading inventory tools...</div>
        </div>
    `;

    // Load owner reservations
    try {
        const rs = await api('/api/reservations/mine');

        $('#ownerReservations').innerHTML = `
            <div class="card">
                <h2>Reservation requests</h2>

                ${rs.map(r => `
                    <article class="card" style="margin-top:12px">
                        <div class="card-top">
                            <h3>${esc(r.inventory?.medicine?.name)}</h3>
                            ${statusPill(r.status)}
                        </div>

                        <p>Customer: ${esc(r.customerName)}</p>
                        <p>Quantity: ${r.quantity} · Total: ₹${Number(r.totalAmount).toFixed(2)}</p>
                        <p>Advance: ₹${Number(r.advanceAmount).toFixed(2)} · Refund: ${esc(r.refundStatus)}</p>

                        ${r.status === 'PENDING_OWNER' ? `
                            <button class="btn btn-success" onclick="ownerDecision(${r.id},'ACCEPT')">Accept</button>
                            <button class="btn btn-danger" onclick="ownerDecision(${r.id},'REJECT')">Reject</button>
                        ` : ''}

                        ${r.refundStatus === 'REQUESTED' ? `
                            <button class="btn btn-success" onclick="refundDecision(${r.id},'approve')">Approve refund</button>
                            <button class="btn btn-danger" onclick="refundDecision(${r.id},'deny')">Deny refund</button>
                        ` : ''}

                        ${r.status === 'ACCEPTED' ? `
                            <button class="btn btn-danger" onclick="ownerCancel(${r.id})">Cancel fulfilment / full refund</button>
                        ` : ''}
                    </article>
                `).join('') || '<p>No reservation requests yet.</p>'}
            </div>`;
    } catch (e) {
        $('#ownerReservations').innerHTML =
            `<div class="card message">${esc(e.message)}</div>`;
    }

    // Load medicine catalogue and inventory form
    try {
        const medicines = await api('/api/medicine');

        $('#ownerInventory').innerHTML = `
            <div class="card">
                <h2>Manage inventory</h2>
                <p>Add an existing medicine or register a new medicine for your pharmacy.</p>

                <form id="stockform">

                    <label>Medicine option</label>
                    <select name="medicineMode" id="medicineMode" required>
                        <option value="existing">Select Existing Medicine</option>
                        <option value="new">Add New Medicine</option>
                    </select>

                    <div id="existingMedicineFields">
                        <label>Select medicine</label>
                        <select name="medicineId" id="existingMedicine">
                            ${medicines.map(m =>
                                `<option value="${m.id}">${esc(m.name)}</option>`
                            ).join('')}
                        </select>

                        ${medicines.length === 0
                            ? '<p class="field-hint">No medicines are currently available. Select Add New Medicine.</p>'
                            : ''}
                    </div>

                    <div id="newMedicineFields" class="hidden">
                        <label>Medicine name</label>
                        <input
                            name="medicineName"
                            id="medicineName"
                            type="text"
                            placeholder="Enter medicine name"
                        >

                        <label>Medicine description</label>
                        <textarea
                            name="medicineDescription"
                            id="medicineDescription"
                            placeholder="Enter medicine description"
                            rows="3"
                        ></textarea>
                    </div>

                    <label>Price (₹)</label>
                    <input
                        name="price"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Enter price"
                        required
                    >

                    <label>Stock quantity</label>
                    <input
                        name="stock"
                        type="number"
                        min="0"
                        step="1"
                        placeholder="Enter available stock"
                        required
                    >

                    <button class="btn btn-primary" id="stockSubmit" type="submit">
                        Add inventory record
                    </button>
                </form>

                <p class="field-hint">
                    Pending pharmacies can prepare inventory, but customers cannot see or reserve it until verification.
                </p>
            </div>`;

        const form = $('#stockform');
        const mode = $('#medicineMode');
        const existingFields = $('#existingMedicineFields');
        const newFields = $('#newMedicineFields');
        const existingSelect = $('#existingMedicine');
        const newName = $('#medicineName');

        function updateMedicineMode() {
            const isNew = mode.value === 'new';

            existingFields.classList.toggle('hidden', isNew);
            newFields.classList.toggle('hidden', !isNew);

            existingSelect.required = !isNew && medicines.length > 0;
            newName.required = isNew;
        }

        mode.addEventListener('change', updateMedicineMode);
        updateMedicineMode();

        form.onsubmit = async e => {
            e.preventDefault();

            const submitButton = $('#stockSubmit');
            const formData = new FormData(form);

            const price = Number(formData.get('price'));
            const stock = Number(formData.get('stock'));

            if (!Number.isFinite(price) || price < 0 ||
                !Number.isInteger(stock) || stock < 0) {
                alert('Please enter a valid price and stock quantity.');
                return;
            }

            submitButton.disabled = true;
            submitButton.textContent = 'Saving...';

            try {
                let medicineId;

                if (mode.value === 'new') {
                    const name = newName.value.trim();
                    const description = $('#medicineDescription').value.trim();

                    if (!name) {
                        alert('Please enter the medicine name.');
                        return;
                    }

                    const medicine = await api('/api/medicine/owner', {
                        method: 'POST',
                        body: JSON.stringify({
                            name,
                            description
                        })
                    });

                    medicineId = Number(medicine.id);

                    if (!medicineId) {
                        throw Error('Medicine could not be saved.');
                    }
                } else {
                    medicineId = Number(existingSelect.value);

                    if (!medicineId) {
                        alert('Please select a medicine or add a new one.');
                        return;
                    }
                }

                const inventoryData = {
                    medicineId,
                    pharmacyId: Number(me.pharmacyId),
                    price,
                    stock
                };

                await api('/api/inventory', {
                    method: 'POST',
                    body: JSON.stringify(inventoryData)
                });

                alert('Medicine successfully added to your pharmacy inventory.');

                await dashboard();

            } catch (err) {
                displayError(err);
            } finally {
                submitButton.disabled = false;
                submitButton.textContent = 'Add inventory record';
            }
        };

    } catch (e) {
        $('#ownerInventory').innerHTML =
            `<div class="card message">${esc(e.message)}</div>`;
    }
}

// ---------------- ADMIN DASHBOARD ----------------

async function adminDashboard(box) {
    box.innerHTML = '<div class="card">Loading administrator data...</div>';

    let pharmacies = [];
    let reservations = [];

    try {
        pharmacies = await api('/api/admin/pharmacies/pending');
    } catch (e) {
        box.innerHTML =
            `<div class="card message">Could not load pharmacy applications: ${esc(e.message)}</div>`;
        return;
    }

    try {
        reservations = await api('/api/reservations');
    } catch (e) {}

    const existingPharmacies = [
        { id: 1, name: 'Apollo Pharmacy' },
        { id: 2, name: 'MedPlus' },
        { id: 3, name: 'City Care Pharmacy' }
    ];

    box.innerHTML = `
        <div class="card">
            <div class="eyebrow">SYSTEM ADMINISTRATION</div>
            <h2>Pharmacy verification</h2>
            <p>Review pharmacy details and uploaded drug licence documents.</p>
            <div class="results-summary">
                ${pharmacies.length} application(s) requiring review or follow-up
            </div>
        </div>

        ${pharmacies.map(p => `
            <article class="card">
                <div class="card-top">
                    <h3>${esc(p.name)}</h3>
                    ${statusPill(p.verificationStatus)}
                </div>

                <p>Address: ${esc(p.address)}</p>
                <p>Drug licence: <b>${esc(p.licenseNumber)}</b></p>

                ${p.rejectionReason
                    ? `<p>Previous rejection reason: ${esc(p.rejectionReason)}</p>`
                    : ''}

                <div class="admin-actions">
                    <button class="btn btn-outline" onclick="viewCertificate(${p.id})">View certificate ↗</button>
                    <button class="btn btn-success" onclick="verifyPharmacy(${p.id},'VERIFIED')">Approve pharmacy</button>
                    <button class="btn btn-danger" onclick="verifyPharmacy(${p.id},'REJECTED')">Reject application</button>
                </div>
            </article>
        `).join('') || `
            <div class="empty-state">
                <h3>No applications to review</h3>
                <p>New owner applications will appear here.</p>
            </div>
        `}

        <div class="card">
            <div class="eyebrow">OWNER MANAGEMENT</div>
            <h2>Assign pharmacy owners</h2>
            <p>Create an owner account for an existing verified pharmacy. The owner can then sign in and manage that pharmacy.</p>

            ${existingPharmacies.map(p => `
                <article class="card" style="margin-top:14px">
                    <h3>${esc(p.name)}</h3>

                    <form class="assign-owner-form" data-pharmacy-id="${p.id}">
                        <label>Owner name</label>
                        <input name="name" type="text" placeholder="Enter owner name" required>

                        <label>Owner email</label>
                        <input name="email" type="email" placeholder="Enter owner email" required>

                        <label>Temporary password</label>
                        <input name="password" type="password" minlength="6"
                            placeholder="At least 6 characters" required>

                        <button class="btn btn-primary" type="submit">Assign owner</button>
                    </form>
                </article>
            `).join('')}
        </div>

        <div class="card">
            <h2>All reservations</h2>

            ${reservations.map(r => `
                <article class="card" style="margin-top:10px">
                    <b>#${r.id} · ${esc(r.customerName)}</b>
                    <p>${esc(r.inventory?.medicine?.name)} · ${esc(r.inventory?.pharmacy?.name)}</p>
                    <p>${statusPill(r.status)} &nbsp; Refund: ${statusPill(r.refundStatus)}</p>
                </article>
            `).join('') || '<p>No reservation records available.</p>'}
        </div>
    `;

    box.querySelectorAll('.assign-owner-form').forEach(form => {
        form.addEventListener('submit', async e => {
            e.preventDefault();

            const pharmacyId = Number(form.dataset.pharmacyId);
            const data = Object.fromEntries(new FormData(form));

            if (!confirm(`Assign ${data.name} as the owner of this pharmacy?`)) {
                return;
            }

            const submitButton = form.querySelector('button[type="submit"]');
            submitButton.disabled = true;
            submitButton.textContent = 'Assigning...';

            try {
                const result = await api(`/api/admin/pharmacies/${pharmacyId}/owner`, {
                    method: 'POST',
                    body: JSON.stringify(data)
                });

                alert(result.message || 'Owner assigned successfully.');
                form.reset();

            } catch (err) {
                displayError(err);
            } finally {
                submitButton.disabled = false;
                submitButton.textContent = 'Assign owner';
            }
        });
    });
}

function viewCertificate(id) {
    window.open(`/api/admin/pharmacies/${id}/certificate`, '_blank', 'noopener');
}

async function verifyPharmacy(id, status) {
    let reason = '';

    if (status === 'REJECTED') {
        reason = prompt('Enter the reason for rejecting this application:');

        if (reason === null) return;

        if (!reason.trim()) {
            alert('A rejection reason is required.');
            return;
        }

    } else if (!confirm('Approve this pharmacy application?')) {
        return;
    }

    try {
        await api(`/api/admin/pharmacies/${id}/verification`, {
            method: 'POST',
            body: JSON.stringify({ status, reason })
        });

        alert(`Pharmacy ${status.toLowerCase()} successfully.`);
        await dashboard();

    } catch (e) {
        displayError(e);
    }
}

// ---------------- DASHBOARD ROUTER ----------------

async function dashboard() {
    if (!me) {
        $('#dashboard').innerHTML = `
            <div class="empty-state">
                <h3>Please sign in</h3>
                <button class="btn btn-primary" onclick="show('account')">Sign in</button>
            </div>`;
        return;
    }

    const box = $('#dashboard');
    box.innerHTML = '<div class="card">Loading your dashboard...</div>';

    try {
        if (me.role === 'CUSTOMER') {
            await customerDashboard(box);
        } else if (me.role === 'OWNER') {
            await ownerDashboard(box);
        } else if (me.role === 'ADMIN') {
            await adminDashboard(box);
        } else {
            box.innerHTML = '<div class="card">Unknown account role.</div>';
        }
    } catch (e) {
        box.innerHTML = `<div class="card message">${esc(e.message)}</div>`;
    }
}

// ---------------- RESERVATION ACTIONS ----------------

async function refundReq(id) {
    const reason = prompt('Reason for cancellation / refund request?');

    if (reason === null) return;

    try {
        await api(`/api/reservations/${id}/refund-request`, {
            method: 'POST',
            body: JSON.stringify({ reason })
        });

        alert('Refund request sent to the pharmacy owner.');
        await dashboard();

    } catch (e) {
        displayError(e);
    }
}

async function ownerDecision(id, decision) {
    let reason = '';

    if (decision === 'REJECT') {
        reason = prompt('Reason for rejection (optional):');

        if (reason === null) return;
    }

    try {
        await api(`/api/reservations/${id}/decision`, {
            method: 'POST',
            body: JSON.stringify({ decision, reason })
        });

        alert('Reservation decision submitted.');
        await dashboard();

    } catch (e) {
        displayError(e);
    }
}

async function refundDecision(id, decision) {
    try {
        await api(`/api/reservations/${id}/refund-decision`, {
            method: 'POST',
            body: JSON.stringify({ decision })
        });

        alert('Refund decision submitted.');
        await dashboard();

    } catch (e) {
        displayError(e);
    }
}

async function ownerCancel(id) {
    const reason = prompt('Enter cancellation reason. A full demo refund will be issued.');

    if (!reason || !reason.trim()) return;

    try {
        await api(`/api/reservations/${id}/decision`, {
            method: 'POST',
            body: JSON.stringify({ decision: 'CANCEL', reason })
        });

        alert('Reservation cancelled.');
        await dashboard();

    } catch (e) {
        displayError(e);
    }
}

// ---------------- INITIALIZATION ----------------

async function init() {
    $('#register [name="role"]')?.addEventListener('change', updateOwnerFields);
    updateOwnerFields();

    $('#login').onsubmit = async e => {
        e.preventDefault();

        const f = Object.fromEntries(new FormData(e.target));

        try {
            me = await api('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify(f)
            });

            await afterLogin();

        } catch (err) {
            displayError(err);
        }
    };

    $('#register').onsubmit = async e => {
        e.preventDefault();

        const formData = new FormData(e.target);

        try {
            await api('/api/auth/register', {
                method: 'POST',
                body: formData
            });

            alert('Account created. Pharmacy owner applications remain pending until admin approval.');

            e.target.reset();
            updateOwnerFields();
            authTab('login');

        } catch (err) {
            displayError(err);
        }
    };

    $('#searchForm').onsubmit = async e => {
        e.preventDefault();
        show('search');
        await searchMedicine();
    };

    $('#sortSelect').addEventListener('change', () => {
        if ($('#sortSelect').value === 'distance' && !userLocation) {
            useLocation();
        }

        if (currentResults.length) renderResults();
    });

    $('#locationBtn').addEventListener('click', useLocation);

    show('search');

    try {
        me = await api('/api/auth/me');
        await afterLogin();
    } catch (e) {
        me = null;
    }
}

window.show = show;
window.logout = logout;
window.dashboard = dashboard;
window.authTab = authTab;
window.reserve = reserve;
window.payDemo = payDemo;
window.closePay = closePay;
window.refundReq = refundReq;
window.ownerDecision = ownerDecision;
window.refundDecision = refundDecision;
window.ownerCancel = ownerCancel;
window.verifyPharmacy = verifyPharmacy;
window.viewCertificate = viewCertificate;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
