
const API = "http://localhost:8080/api";

let map;
let markers = [];
let currentResults = [];

async function api(url, options = {}) {
    const response = await fetch(API + url, {
        headers: {
            "Content-Type": "application/json"
        },
        ...options
    });

    if (!response.ok) {
        let message = "Something went wrong";

        try {
            const error = await response.json();
            message = error.message || message;
        } catch {}

        throw new Error(message);
    }

    if (response.status === 204) return null;

    return response.json();
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[character]));
}

function initMap() {
    if (map) return;

    const mapElement = document.getElementById("map");

    if (!mapElement || typeof L === "undefined") return;

    map = L.map("map").setView([30.9009, 75.8573], 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);
}

function updateMap(results) {
    initMap();

    if (!map) return;

    markers.forEach(marker => map.removeLayer(marker));
    markers = [];

    const validResults = results.filter(item =>
        item.pharmacy &&
        Number.isFinite(Number(item.pharmacy.latitude)) &&
        Number.isFinite(Number(item.pharmacy.longitude))
    );

    validResults.forEach(item => {
        const pharmacy = item.pharmacy;

        const marker = L.marker([
            pharmacy.latitude,
            pharmacy.longitude
        ]).addTo(map);

        marker.bindPopup(
            `<b>${escapeHTML(pharmacy.name)}</b><br>
             ${escapeHTML(pharmacy.address)}<br>
             ${escapeHTML(item.medicine.name)}`
        );

        markers.push(marker);
    });

    if (markers.length) {
        const group = L.featureGroup(markers);
        map.fitBounds(group.getBounds(), { padding: [30, 30] });
    }
}

function getFilteredResults() {
    let results = [...currentResults];

    const availableOnly = document.getElementById("available-only");
    const sortElement = document.getElementById("sort");

    if (availableOnly && availableOnly.checked) {
        results = results.filter(item => item.stock > 0);
    }

    if (sortElement) {
        const sortValue = sortElement.value;

        if (sortValue === "price-low") {
            results.sort((a, b) => a.price - b.price);
        } else if (sortValue === "price-high") {
            results.sort((a, b) => b.price - a.price);
        } else if (sortValue === "availability") {
            results.sort((a, b) => b.stock - a.stock);
        }
    }

    return results;
}

function renderResults() {
    const resultsContainer = document.getElementById("results");
    const status = document.getElementById("status");
    const count = document.getElementById("result-count");

    if (!resultsContainer) return;

    const results = getFilteredResults();

    if (count) {
        count.textContent = `${results.length} results`;
    }

    if (!results.length) {
        resultsContainer.innerHTML = `
            <div class="empty-state">
                <h3>No pharmacies found</h3>
                <p>Try another medicine or change your filters.</p>
            </div>
        `;

        if (status) status.textContent = "No results found";

        updateMap([]);
        return;
    }

    if (status) status.textContent = "Search results";

    resultsContainer.innerHTML = results.map(item => {
        const pharmacy = item.pharmacy;
        const medicine = item.medicine;
        const available = item.stock > 0;

        const directionsURL =
            `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(pharmacy.latitude)},${encodeURIComponent(pharmacy.longitude)}`;

        return `
            <div class="card result-card">
                <div class="result-info">
                    <h3>${escapeHTML(pharmacy.name)}</h3>
                    <p>${escapeHTML(pharmacy.address)}</p>
                    <p>
                        <strong>${escapeHTML(medicine.name)}</strong>
                    </p>
                </div>

                <div class="result-details">
                    <p class="price">
                        ₹${Number(item.price).toFixed(2)}
                    </p>

                    <p class="stock ${
                        available ? "available" : "unavailable"
                    }">
                        ${
                            available
                            ? `${item.stock} available`
                            : "Out of stock"
                        }
                    </p>

                    <p class="updated">
                        ${escapeHTML(item.lastUpdated || "Recently updated")}
                    </p>
                </div>

                <div class="result-actions">
                    ${
                        available
                        ? `<button class="reserve-button"
                            onclick="openReservation(${item.id}, '${escapeHTML(medicine.name).replace(/'/g, "\\'")}', '${escapeHTML(pharmacy.name).replace(/'/g, "\\'")}', ${item.stock})">
                            Reserve
                          </button>`
                        : `<button disabled>
                            Out of Stock
                          </button>`
                    }

                    <a class="directions-button"
                       href="${directionsURL}"
                       target="_blank"
                       rel="noopener noreferrer">
                       Get Directions
                    </a>
                </div>
            </div>
        `;
    }).join("");

    updateMap(results);
}

async function searchMedicine(name) {
    const status = document.getElementById("status");
    const resultsContainer = document.getElementById("results");

    if (!name.trim()) return;

    if (status) status.textContent = "Searching...";

    if (resultsContainer) {
        resultsContainer.innerHTML = `
            <p>Searching pharmacies...</p>
        `;
    }

    try {
        currentResults = await api(
            `/search?medicine=${encodeURIComponent(name)}`
        );

        renderResults();
    } catch (error) {
        if (status) status.textContent = error.message;

        if (resultsContainer) {
            resultsContainer.innerHTML = `
                <div class="empty-state">
                    <h3>Unable to search</h3>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;
        }
    }
}

function createReservationModal() {
    if (document.getElementById("reservation-modal")) return;

    const modal = document.createElement("div");

    modal.id = "reservation-modal";

    modal.style.cssText = `
        display:none;
        position:fixed;
        inset:0;
        background:rgba(0,0,0,0.65);
        z-index:99999;
        justify-content:center;
        align-items:center;
        padding:20px;
    `;

    modal.innerHTML = `
        <div id="reservation-box"
             style="
                width:100%;
                max-width:440px;
                background:white;
                color:#222;
                border-radius:16px;
                padding:26px;
                box-sizing:border-box;
                box-shadow:0 15px 50px rgba(0,0,0,0.25);
             ">

            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:12px;
            ">
                <h2 style="margin:0;">Reserve Medicine</h2>

                <button id="close-reservation"
                    style="
                        border:none;
                        background:transparent;
                        font-size:25px;
                        cursor:pointer;
                    ">
                    &times;
                </button>
            </div>

            <p id="reservation-medicine"
               style="margin-top:16px;"></p>

            <p id="reservation-pharmacy"></p>

            <p id="reservation-stock"
               style="color:#15803d;font-weight:600;"></p>

            <form id="reservation-form">

                <label style="display:block;margin:16px 0 6px;">
                    Your name
                </label>

                <input id="reservation-name"
                    type="text"
                    required
                    maxlength="100"
                    placeholder="Enter your name"
                    style="
                        width:100%;
                        box-sizing:border-box;
                        padding:12px;
                        border:1px solid #ddd;
                        border-radius:8px;
                    ">

                <label style="display:block;margin:16px 0 6px;">
                    Quantity
                </label>

                <input id="reservation-quantity"
                    type="number"
                    min="1"
                    required
                    style="
                        width:100%;
                        box-sizing:border-box;
                        padding:12px;
                        border:1px solid #ddd;
                        border-radius:8px;
                    ">

                <p id="reservation-message"
                   style="margin-top:14px;"></p>

                <button id="confirm-reservation"
                    type="submit"
                    style="
                        width:100%;
                        padding:13px;
                        margin-top:16px;
                        border:none;
                        border-radius:9px;
                        background:#16a34a;
                        color:white;
                        font-weight:bold;
                        cursor:pointer;
                    ">
                    Confirm Reservation
                </button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    document.getElementById("close-reservation").onclick =
        closeReservation;

    modal.addEventListener("click", event => {
        if (event.target === modal) closeReservation();
    });

    document.getElementById("reservation-form").addEventListener(
        "submit",
        submitReservation
    );
}

let reservationInventoryId = null;
let reservationMaxStock = 0;

function openReservation(inventoryId, medicineName, pharmacyName, stock) {
    createReservationModal();

    reservationInventoryId = inventoryId;
    reservationMaxStock = stock;

    document.getElementById("reservation-medicine").textContent =
        `Medicine: ${medicineName}`;

    document.getElementById("reservation-pharmacy").textContent =
        `Pharmacy: ${pharmacyName}`;

    document.getElementById("reservation-stock").textContent =
        `Available stock: ${stock}`;

    const quantityInput = document.getElementById("reservation-quantity");

    quantityInput.max = stock;
    quantityInput.value = 1;

    document.getElementById("reservation-name").value = "";
    document.getElementById("reservation-message").textContent = "";

    document.getElementById("confirm-reservation").disabled = false;

    document.getElementById("reservation-modal").style.display = "flex";
}

function closeReservation() {
    const modal = document.getElementById("reservation-modal");

    if (modal) modal.style.display = "none";
}

async function submitReservation(event) {
    event.preventDefault();

    const name = document.getElementById("reservation-name").value.trim();
    const quantity = Number(
        document.getElementById("reservation-quantity").value
    );

    const message = document.getElementById("reservation-message");
    const button = document.getElementById("confirm-reservation");

    if (!name) {
        message.style.color = "#dc2626";
        message.textContent = "Please enter your name.";
        return;
    }

    if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > reservationMaxStock
    ) {
        message.style.color = "#dc2626";
        message.textContent = "Please enter a valid quantity.";
        return;
    }

    button.disabled = true;
    button.textContent = "Processing...";

    try {
        const reservation = await api("/reservations", {
            method: "POST",
            body: JSON.stringify({
                inventoryId: reservationInventoryId,
                customerName: name,
                quantity: quantity
            })
        });

        message.style.color = "#15803d";
        message.textContent =
            `Reservation confirmed! Reservation ID: ${reservation.id}`;

        button.textContent = "Confirmed";

        await searchMedicine(
            document.getElementById("medicine-query").value
        );

        setTimeout(closeReservation, 1800);

    } catch (error) {
        message.style.color = "#dc2626";
        message.textContent = error.message;

        button.disabled = false;
        button.textContent = "Confirm Reservation";
    }
}

async function loadMedicineDropdown() {
    const select = document.getElementById("medicine-select");

    if (!select) return;

    try {
        const medicines = await api("/medicine");

        select.innerHTML = `
            <option value="">Select medicine</option>
        ` + medicines.map(medicine => `
            <option value="${medicine.id}">
                ${escapeHTML(medicine.name)}
            </option>
        `).join("");

    } catch (error) {
        console.error(error);
    }
}

async function loadPharmacyDropdown() {
    const select = document.getElementById("pharmacy-select");

    if (!select) return;

    try {
        const pharmacies = await api("/pharmacy");

        select.innerHTML = `
            <option value="">Select pharmacy</option>
        ` + pharmacies.map(pharmacy => `
            <option value="${pharmacy.id}">
                ${escapeHTML(pharmacy.name)}
            </option>
        `).join("");

    } catch (error) {
        console.error(error);
    }
}

async function updateStats() {
    try {
        const medicines = await api("/medicine");
        const pharmacies = await api("/pharmacy");
        const inventory = await api("/inventory");

        const medicineCount = document.getElementById("medicineCount");
        const pharmacyCount = document.getElementById("pharmacyCount");
        const inventoryCount = document.getElementById("inventoryCount");

        if (medicineCount) medicineCount.textContent = medicines.length;
        if (pharmacyCount) pharmacyCount.textContent = pharmacies.length;
        if (inventoryCount) inventoryCount.textContent = inventory.length;

    } catch (error) {
        console.error(error);
    }
}

async function loadInventoryTable() {
    const tableBody = document.getElementById("inventoryTableBody");

    if (!tableBody) return;

    try {
        const inventory = await api("/inventory");

        tableBody.innerHTML = inventory.map(item => `
            <tr>
                <td>${escapeHTML(item.medicine.name)}</td>
                <td>${escapeHTML(item.pharmacy.name)}</td>
                <td>₹${Number(item.price).toFixed(2)}</td>
                <td>${item.stock}</td>
                <td>
                    <button onclick="editInventory(${item.id}, ${item.price}, ${item.stock})">
                        Edit
                    </button>

                    <button onclick="deleteInventory(${item.id})">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("");

    } catch (error) {
        tableBody.innerHTML = `
            <tr><td colspan="5">${escapeHTML(error.message)}</td></tr>
        `;
    }
}

async function editInventory(id, price, stock) {
    const newPrice = prompt("Enter new price:", price);

    if (newPrice === null) return;

    const newStock = prompt("Enter new stock:", stock);

    if (newStock === null) return;

    const p = Number(newPrice);
    const s = Number(newStock);

    if (!Number.isFinite(p) || p < 0 || !Number.isInteger(s) || s < 0) {
        alert("Enter a valid price and whole-number stock.");
        return;
    }

    try {
        await api(`/inventory/${id}`, {
            method: "PUT",
            body: JSON.stringify({
                price: p,
                stock: s
            })
        });

        alert("Inventory updated!");

        await loadInventoryTable();
        await updateStats();

        const query = document.getElementById("medicine-query");

        if (query && query.value.trim()) {
            await searchMedicine(query.value);
        }

    } catch (error) {
        alert(error.message);
    }
}

async function deleteInventory(id) {
    if (!confirm("Are you sure you want to delete this inventory entry?")) {
        return;
    }

    try {
        await api(`/inventory/${id}`, {
            method: "DELETE"
        });

        alert("Inventory deleted!");

        await loadInventoryTable();
        await updateStats();

        const query = document.getElementById("medicine-query");

        if (query && query.value.trim()) {
            await searchMedicine(query.value);
        }

    } catch (error) {
        alert(error.message);
    }
}

async function addMedicine(event) {
    event.preventDefault();

    const form = event.target;
    const data = new FormData(form);

    try {
        await api("/medicine", {
            method: "POST",
            body: JSON.stringify({
                name: data.get("name"),
                description: data.get("description")
            })
        });

        form.reset();

        showAdminMessage("Medicine added successfully!");

        await loadMedicineDropdown();
        await loadInventoryTable();
        await updateStats();

    } catch (error) {
        showAdminMessage(error.message, true);
    }
}

async function addPharmacy(event) {
    event.preventDefault();

    const form = event.target;
    const data = new FormData(form);

    try {
        await api("/pharmacy", {
            method: "POST",
            body: JSON.stringify({
                name: data.get("name"),
                address: data.get("address"),
                latitude: Number(data.get("latitude")),
                longitude: Number(data.get("longitude"))
            })
        });

        form.reset();

        showAdminMessage("Pharmacy added successfully!");

        await loadPharmacyDropdown();
        await loadInventoryTable();
        await updateStats();

    } catch (error) {
        showAdminMessage(error.message, true);
    }
}

async function addInventory(event) {
    event.preventDefault();

    const form = event.target;
    const data = new FormData(form);

    try {
        await api("/inventory", {
            method: "POST",
            body: JSON.stringify({
                medicineId: Number(data.get("medicineId")),
                pharmacyId: Number(data.get("pharmacyId")),
                price: Number(data.get("price")),
                stock: Number(data.get("stock"))
            })
        });

        form.reset();

        showAdminMessage("Inventory added successfully!");

        await loadInventoryTable();
        await updateStats();

    } catch (error) {
        showAdminMessage(error.message, true);
    }
}

function showAdminMessage(message, isError = false) {
    const status = document.getElementById("admin-status");

    if (!status) return;

    status.textContent = message;
    status.style.color = isError ? "#dc2626" : "#15803d";
}

async function loadAdminData() {
    await loadMedicineDropdown();
    await loadPharmacyDropdown();
    await loadInventoryTable();
    await updateStats();
}

function setupAdmin() {
    const toggle = document.getElementById("admin-toggle");
    const admin = document.getElementById("admin");

    if (!toggle || !admin) return;

    admin.classList.add("hidden");

    toggle.addEventListener("click", async () => {
        admin.classList.toggle("hidden");

        if (!admin.classList.contains("hidden")) {
            await loadAdminData();
        }
    });
}

function setupSearch() {
    const form = document.getElementById("search-form");

    if (!form) return;

    form.addEventListener("submit", event => {
        event.preventDefault();

        const query = document.getElementById("medicine-query");

        if (query) searchMedicine(query.value);
    });
}

function setupFilters() {
    const availableOnly = document.getElementById("available-only");
    const sort = document.getElementById("sort");

    if (availableOnly) {
        availableOnly.addEventListener("change", renderResults);
    }

    if (sort) {
        sort.addEventListener("change", renderResults);
    }
}

function setupAdminForms() {
    const medicineForm = document.getElementById("medicine-form");
    const pharmacyForm = document.getElementById("pharmacy-form");
    const inventoryForm = document.getElementById("inventory-form");
    const refreshButton = document.getElementById("refreshInventory");

    if (medicineForm) medicineForm.addEventListener("submit", addMedicine);
    if (pharmacyForm) pharmacyForm.addEventListener("submit", addPharmacy);
    if (inventoryForm) inventoryForm.addEventListener("submit", addInventory);

    if (refreshButton) {
        refreshButton.addEventListener("click", loadInventoryTable);
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    initMap();
    setupSearch();
    setupFilters();
    setupAdmin();
    setupAdminForms();
    createReservationModal();
    await updateStats();
});
