
package com.medfinder.controller;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.medfinder.model.Account;
import com.medfinder.model.Inventory;
import com.medfinder.model.Medicine;
import com.medfinder.model.Pharmacy;
import com.medfinder.repository.AccountRepository;
import com.medfinder.repository.InventoryRepository;
import com.medfinder.repository.MedicineRepository;
import com.medfinder.repository.PharmacyRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api")
public class MedFinderController {

    private final MedicineRepository meds;
    private final PharmacyRepository pharmacies;
    private final InventoryRepository invs;
    private final AccountRepository accounts;

    public MedFinderController(
            MedicineRepository m,
            PharmacyRepository p,
            InventoryRepository i,
            AccountRepository a) {
        meds = m;
        pharmacies = p;
        invs = i;
        accounts = a;
    }

    private Account who(HttpSession s) {
        Object id = s.getAttribute("accountId");

        if (id == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Login required");
        }

        Account a = accounts.findById((Long) id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Account not found"));

        if (!a.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Account disabled");
        }

        return a;
    }

    private void admin(HttpSession s) {
        if (!"ADMIN".equals(who(s).getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin only");
        }
    }

    @GetMapping("/medicine")
    public List<Medicine> medicines() {
        return meds.findAll();
    }

    @PostMapping("/medicine")
    public Medicine addMedicine(@RequestBody Medicine m, HttpSession s) {
        admin(s);

        if (m.getName() == null || m.getName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Medicine name required");
        }

        return meds.save(m);
    }

    // Only verified pharmacies are publicly visible.
    @GetMapping("/pharmacy")
    public List<Pharmacy> pharmacy() {
        return pharmacies.findAll().stream()
                .filter(p -> "VERIFIED".equals(p.getVerificationStatus()))
                .toList();
    }

    @PostMapping("/pharmacy")
    public Pharmacy addPharmacy(@RequestBody Pharmacy p, HttpSession s) {
        admin(s);

        p.setVerificationStatus("PENDING");
        p.setRejectionReason(null);

        return pharmacies.save(p);
    }

    // Only inventory belonging to verified pharmacies is publicly visible.
    @GetMapping("/inventory")
    public List<Inventory> inventory() {
        return invs.findAll().stream()
                .filter(i -> i.getPharmacy() != null
                        && "VERIFIED".equals(
                                i.getPharmacy().getVerificationStatus()))
                .toList();
    }

    @PostMapping("/inventory")
    public Inventory addInventory(
            @RequestBody InventoryRequest r,
            HttpSession s) {

        Account a = who(s);

        if (!"OWNER".equals(a.getRole())
                || r.pharmacyId == null
                || !Objects.equals(a.getPharmacyId(), r.pharmacyId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only manage your own pharmacy");
        }

        if (r.price < 0 || r.stock < 0 || r.medicineId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid inventory details");
        }

        Medicine m = meds.findById(r.medicineId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Medicine not found"));

        Pharmacy p = pharmacies.findById(r.pharmacyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Pharmacy not found"));

        return invs.save(
                new Inventory(m, p, r.price, r.stock, "Just now"));
    }

    @PutMapping("/inventory/{id}")
    public Inventory update(
            @PathVariable Long id,
            @RequestBody UpdateRequest r,
            HttpSession s) {

        Account a = who(s);

        Inventory i = invs.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Inventory not found"));

        if (!"OWNER".equals(a.getRole())
                || i.getPharmacy() == null
                || !Objects.equals(
                        a.getPharmacyId(), i.getPharmacy().getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only update your own inventory");
        }

        if (r.stock < 0 || r.price < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Price and stock cannot be negative");
        }

        i.setStock(r.stock);
        i.setPrice(r.price);
        i.setLastUpdated("Just now");

        return invs.save(i);
    }

    @DeleteMapping("/inventory/{id}")
    public void delete(@PathVariable Long id, HttpSession s) {
        Account a = who(s);

        Inventory i = invs.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Inventory not found"));

        if (!"OWNER".equals(a.getRole())
                || i.getPharmacy() == null
                || !Objects.equals(
                        a.getPharmacyId(), i.getPharmacy().getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only delete your own inventory");
        }

        invs.delete(i);
    }

    @GetMapping("/search")
    public List<Inventory> search(@RequestParam String medicine) {
        return invs.findByMedicineNameContainingIgnoreCase(medicine).stream()
                .filter(i -> i.getPharmacy() != null
                        && "VERIFIED".equals(
                                i.getPharmacy().getVerificationStatus()))
                .sorted((x, y) -> {
                    if (x.getStock() > 0 && y.getStock() == 0) {
                        return -1;
                    }
                    if (x.getStock() == 0 && y.getStock() > 0) {
                        return 1;
                    }
                    return Double.compare(x.getPrice(), y.getPrice());
                })
                .toList();
    }

    // Admin: view pharmacies awaiting approval and previously rejected ones.
    @GetMapping("/admin/pharmacies/pending")
    public List<Map<String, Object>> pendingPharmacies(HttpSession s) {
        admin(s);

        return pharmacies.findAll().stream()
                .filter(p -> "PENDING".equals(p.getVerificationStatus())
                        || "REJECTED".equals(p.getVerificationStatus()))
                .map(p -> Map.<String, Object>of(
                        "id", p.getId(),
                        "name", p.getName(),
                        "address", p.getAddress(),
                        "licenseNumber",
                        p.getDrugLicenseNumber() == null
                                ? "" : p.getDrugLicenseNumber(),
                        "verificationStatus",
                        p.getVerificationStatus() == null
                                ? "PENDING" : p.getVerificationStatus(),
                        "rejectionReason",
                        p.getRejectionReason() == null
                                ? "" : p.getRejectionReason(),
                        "certificateAvailable",
                        p.getCertificatePath() != null
                ))
                .toList();
    }

    @PostMapping("/admin/pharmacies/{id}/verification")
    public Map<String, String> verifyPharmacy(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpSession s) {

        admin(s);

        Pharmacy p = pharmacies.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Pharmacy not found"));

        String status = body.getOrDefault("status", "").toUpperCase();

        if (!List.of("VERIFIED", "REJECTED").contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid verification status");
        }

        String reason = body.getOrDefault("reason", "").trim();

        if ("REJECTED".equals(status) && reason.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide a rejection reason");
        }

        p.setVerificationStatus(status);
        p.setRejectionReason(
                "REJECTED".equals(status) ? reason : null);

        pharmacies.save(p);

        return Map.of(
                "message",
                "Pharmacy " + status.toLowerCase() + " successfully");
    }

    // Only admins can view uploaded pharmacy certificates.
    @GetMapping("/admin/pharmacies/{id}/certificate")
    public ResponseEntity<Resource> certificate(
            @PathVariable Long id,
            HttpSession s) {

        admin(s);

        Pharmacy p = pharmacies.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Pharmacy not found"));

        try {
            if (p.getCertificatePath() == null
                    || p.getCertificatePath().isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Certificate not available");
            }

            Path uploadFolder = Path.of("uploads", "licenses")
                    .toAbsolutePath().normalize();

            Path path = Path.of(p.getCertificatePath())
                    .toAbsolutePath().normalize();

            if (!path.startsWith(uploadFolder)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Invalid certificate path");
            }

            Resource resource = new UrlResource(path.toUri());

            if (!resource.exists() || !resource.isReadable()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Certificate file not found");
            }

            String filename = path.getFileName().toString().toLowerCase();

            MediaType type;

            if (filename.endsWith(".pdf")) {
                type = MediaType.APPLICATION_PDF;
            } else if (filename.endsWith(".png")) {
                type = MediaType.IMAGE_PNG;
            } else if (filename.endsWith(".webp")) {
                type = MediaType.parseMediaType("image/webp");
            } else {
                type = MediaType.IMAGE_JPEG;
            }

            return ResponseEntity.ok()
                    .contentType(type)
                    .header(
                            HttpHeaders.CONTENT_DISPOSITION,
                            "inline; filename=\"" + path.getFileName() + "\"")
                    .body(resource);

        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to open certificate");
        }
    }

    public static class InventoryRequest {
        public Long medicineId;
        public Long pharmacyId;
        public double price;
        public int stock;
    }

    public static class UpdateRequest {
        public double price;
        public int stock;
    }
}
