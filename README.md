# MedFinder: Real-Time Medicine Availability & Store Locator

> Find which **verified** nearby pharmacy has your medicine in stock, compare price and distance, and reserve it before you travel.

**Live demo:** https://medfinder-production.up.railway.app/
**Documentation site:** https://sourabhchhabra11.github.io/Med_Finder/

Course project for **UCS503P: Software Engineering (Project)**, Thapar Institute of Engineering and Technology, Patiala (2026-27).
Supervisor: **Dr. Jeelani Asif**, Department of Computer Science and Engineering.

---

## Table of contents
1. [The problem](#the-problem)
2. [Features](#features)
3. [How it works](#how-it-works)
4. [Tech stack](#tech-stack)
5. [Architecture](#architecture)
6. [Data model](#data-model)
7. [REST API](#rest-api)
8. [Getting started](#getting-started)
9. [Testing](#testing)
10. [Repository structure](#repository-structure)
11. [Project deliverables](#project-deliverables)
12. [Limitations and future work](#limitations-and-future-work)
13. [Team](#team)

---

## The problem
Pharmacies keep their stock records private, so a patient cannot tell which nearby store has a medicine without visiting or phoning around. This wastes time and delays treatment, especially in urgent cases and for elderly or chronically ill patients. MedFinder gives patients one place to see verified, store-level stock with price and distance, and to hold the stock until pickup.

## Features

**For customers**
- Search medicines by name (case-insensitive, partial match).
- See price, stock and last-updated information for each verified pharmacy.
- Sort results by **price** or by **distance** from your detected location (haversine formula).
- View verified pharmacies on an interactive **map** (Leaflet / OpenStreetMap).
- **Reserve** stock with a 50% advance; track reservations; request a refund.

**For pharmacy owners**
- Register a pharmacy with a drug-licence number and certificate upload.
- Manage own inventory: add, update price and stock, delete.
- Accept, reject or cancel reservations; approve or deny refund requests.

**For administrators**
- Verify or reject pharmacies (a rejection requires a reason).
- Maintain the medicine catalogue and create owner accounts for verified pharmacies.

**Trust and security**
- Only **VERIFIED** pharmacies appear in public search, listings and maps.
- Passwords stored as **BCrypt** hashes; server-side sessions.
- Role-based access control (`CUSTOMER`, `OWNER`, `ADMIN`) with ownership checks on every protected endpoint.

## How it works

```
Owner registers pharmacy  ->  Admin verifies (PENDING -> VERIFIED / REJECTED)
        -> Owner adds inventory  ->  Customer searches, sorts, views map
        -> Customer reserves (stock held, 50% advance)
        -> Owner accepts / rejects / cancels  ->  Refund flow restores stock
```

Reservation lifecycle: `PENDING_OWNER` -> `ACCEPTED` | `REJECTED` | `OWNER_CANCELLED` | `CUSTOMER_CANCELLED`.
Rejection and cancellation issue a refund and **restore the held stock**. Invalid status changes return HTTP 409.

## Tech stack

| Layer | Technology |
|---|---|
| Language / build | Java 25, Apache Maven (Maven wrapper included) |
| Backend | Spring Boot: Spring Web MVC, Spring Data JPA (Hibernate), Spring Security |
| Database | MySQL 8 |
| Frontend | HTML, CSS, JavaScript (served by Spring Boot), Leaflet 1.9.4 |
| Hosting | Railway (Spring Boot + MySQL) |
| Docs | MkDocs, published to GitHub Pages with GitHub Actions |
| Version control | Git and GitHub |

## Architecture

```
 Browser (HTML / CSS / JS + Leaflet)
          |  HTTP + JSON
          v
 Spring Boot REST API  (sessions, BCrypt, role checks, reservation rules)
          |  Spring Data JPA / Hibernate
          v
 MySQL  (Account, Pharmacy, Medicine, Inventory, Reservation)
```

The static frontend is served by the same Spring Boot application, so the whole system starts with one command.

## Data model

| Entity | Main attributes |
|---|---|
| `Account` | name, email, hashed password, role, pharmacy id (owners), enabled flag |
| `Pharmacy` | name, address, latitude, longitude, licence number, certificate path, verification status, rejection reason |
| `Medicine` | name, description |
| `Inventory` | medicine, pharmacy, price, stock, last updated (links a medicine to a pharmacy) |
| `Reservation` | customer, owner, inventory item, quantity, total, advance (50%), status, payment status, refund status and reasons |

## REST API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | public | Register a customer or owner (licence upload) |
| POST | `/api/auth/login`, `/api/auth/logout` | public | Start / end a session |
| GET | `/api/auth/me` | logged in | Current account |
| GET | `/api/medicine` | public | Medicine catalogue |
| GET | `/api/pharmacy` | public | Verified pharmacies only |
| GET | `/api/inventory` | public | Inventory of verified pharmacies |
| GET | `/api/search?medicine=` | public | Search by medicine name |
| POST / PUT / DELETE | `/api/inventory` | owner (own) | Manage own inventory |
| POST | `/api/admin/pharmacies/{id}/verification` | admin | Verify or reject a pharmacy |
| POST | `/api/admin/pharmacies/{id}/owner` | admin | Create an owner for a verified pharmacy |
| POST | `/api/reservations` | customer | Reserve stock |
| GET | `/api/reservations` | by role | List reservations |
| POST | `/api/reservations/{id}/decision` | owner | Accept, reject or cancel |
| POST | `/api/reservations/{id}/refund-request` | customer | Request a refund |
| POST | `/api/reservations/{id}/refund-decision` | owner | Approve or deny the refund |

Common error codes: `400` invalid input, `401` login required, `403` not allowed, `409` invalid status transition.

## Getting started

### Prerequisites
- JDK 25
- MySQL 8 (for example through XAMPP)
- Git (Maven is provided through the wrapper)

### Run locally
```bash
# 1. Clone
git clone https://github.com/Sourabhchhabra11/Med_Finder.git
cd Med_Finder/code/medfinder

# 2. Create the database
#    (in MySQL)  CREATE DATABASE medfinder;
#    then check the connection settings in src/main/resources/application.properties

# 3. Set the admin account (recommended)
export MEDFINDER_ADMIN_USERNAME=<your-admin-username>
export MEDFINDER_ADMIN_PASSWORD=<a-strong-password>

# 4. Start the application
./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run
```
Open **http://localhost:8080**. Sample medicines, pharmacies and inventory are seeded on first run.

> Set the admin credentials through environment variables before any public deployment.

## Testing
A formal suite of **20 test cases** was executed on 29 November 2026: **20 passed, 0 failed**.

| Module | Cases |
|---|---|
| Authentication | 3 |
| Pharmacy and admin management | 3 |
| Medicine search and store locator | 4 |
| Inventory management | 3 |
| Reservation | 5 |
| Refund workflow | 1 |
| Access control | 1 |

Positive, negative and security scenarios are covered, for example: reserving more than the available stock is rejected, rejecting a reservation restores stock, and a customer cannot open admin or owner pages. The full test sheet is in `docs/`.

## Repository structure
```
Med_Finder/
|-- code/medfinder/                  Spring Boot application (backend + static frontend)
|-- docs/                            Documentation site, diagrams, Gantt chart, test cases
|   |-- diagrams/                    UML, ER and DFD diagrams
|-- journals/                        Individual weekly journals (Markdown)
|-- project-proposal/                Proposal report (LaTeX + PDF) and presentation
|-- project-report-prototype-stage/  Prototype report (LaTeX + PDF) and presentation
|-- project-report-final/            Final report (LaTeX + PDF) and presentation
|-- mkdocs.yml                       Documentation site configuration
|-- .github/workflows/               GitHub Pages deployment workflow
```

## Project deliverables
- Source code, deployed demo and GitHub Pages site
- Proposal, prototype and final reports (LaTeX + PDF) with matching presentations (PDF)
- All UML diagrams, ER diagram and data-flow diagrams
- Gantt chart and test cases
- Individual journals, one per team member

## Limitations and future work
- Payment and refunds are **simulated** (no payment gateway).
- Search is a case-insensitive substring match; fuzzy and brand/generic matching are planned.
- Reservations have no automatic hold-expiry timer yet.
- Inventory freshness is a text marker rather than a timestamp.
- Sessions are held in server memory; scaling out needs a shared session store.

**Planned:** fuzzy search, timed holds and notifications, a real payment gateway, server-side geospatial queries, automated tests in CI, and containerised deployment.

## Team

| Name | Roll No. |
|---|---|
| Sourabh Chhabra | 1024030435 |
| Arpit Yadav | 1024030446 |
| Madhav Gupta | 1024030436 |

B.E. Third Year, Computer Science and Engineering, Thapar Institute of Engineering and Technology, Patiala.
