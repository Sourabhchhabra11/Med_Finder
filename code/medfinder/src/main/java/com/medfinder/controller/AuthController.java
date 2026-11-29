
package com.medfinder.controller;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.medfinder.model.Account;
import com.medfinder.model.Pharmacy;
import com.medfinder.repository.AccountRepository;
import com.medfinder.repository.PharmacyRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AccountRepository accounts;
    private final PharmacyRepository pharmacies;
    private final PasswordEncoder passwordEncoder;

    public AuthController(
            AccountRepository accounts,
            PharmacyRepository pharmacies,
            PasswordEncoder passwordEncoder) {
        this.accounts = accounts;
        this.pharmacies = pharmacies;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping(value = "/register", consumes = "multipart/form-data")
    @Transactional
    public Map<String, Object> register(
            @RequestParam String name,
            @RequestParam String email,
            @RequestParam String password,
            @RequestParam(defaultValue = "CUSTOMER") String role,
            @RequestParam(required = false) String pharmacyName,
            @RequestParam(required = false) String address,
            @RequestParam(required = false) String latitude,
            @RequestParam(required = false) String longitude,
            @RequestParam(required = false) String licenseNumber,
            @RequestParam(required = false) MultipartFile certificate) {

        role = role.toUpperCase().trim();
        email = email.trim().toLowerCase();

        if (!List.of("CUSTOMER", "OWNER").contains(role)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid account role");
        }

        if (name.isBlank() || email.isBlank() || password.length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Name, email and password of at least 6 characters are required");
        }

        if (accounts.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Email already registered");
        }

        if ("OWNER".equals(role)) {
            if (pharmacyName == null || pharmacyName.isBlank()
                    || address == null || address.isBlank()
                    || licenseNumber == null || licenseNumber.isBlank()
                    || certificate == null || certificate.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Pharmacy name, address, drug licence number and certificate are required");
            }

            if (certificate.getSize() > 5 * 1024 * 1024) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Certificate must be smaller than 5 MB");
            }
        }

        Account account = new Account(
                name.trim(),
                email,
                passwordEncoder.encode(password),
                role);

        account = accounts.save(account);

        if ("OWNER".equals(role)) {
            String contentType = certificate.getContentType();
            String original = certificate.getOriginalFilename() == null
                    ? ""
                    : certificate.getOriginalFilename().toLowerCase();

            String extension;

            if (original.endsWith(".pdf")
                    && "application/pdf".equalsIgnoreCase(contentType)) {
                extension = ".pdf";

            } else if ((original.endsWith(".jpg")
                    || original.endsWith(".jpeg"))
                    && contentType != null
                    && contentType.equalsIgnoreCase("image/jpeg")) {
                extension = ".jpg";

            } else if (original.endsWith(".png")
                    && "image/png".equalsIgnoreCase(contentType)) {
                extension = ".png";

            } else if (original.endsWith(".webp")
                    && "image/webp".equalsIgnoreCase(contentType)) {
                extension = ".webp";

            } else {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Upload a PDF, JPG, PNG or WEBP certificate");
            }

            Path destination = null;

            try {
                Path folder = Path.of("uploads", "licenses")
                        .toAbsolutePath().normalize();

                Files.createDirectories(folder);

                String filename = UUID.randomUUID() + extension;

                destination = folder.resolve(filename).normalize();

                if (!destination.startsWith(folder)) {
                    throw new IllegalStateException("Invalid upload path");
                }

                certificate.transferTo(destination);

                Pharmacy pharmacy = new Pharmacy(
                        pharmacyName.trim(),
                        address.trim(),
                        parseCoordinate(latitude, 30.9),
                        parseCoordinate(longitude, 75.85));

                pharmacy.setDrugLicenseNumber(licenseNumber.trim());
                pharmacy.setCertificatePath(destination.toString());
                pharmacy.setVerificationStatus("PENDING");
                pharmacy.setRejectionReason(null);

                pharmacy = pharmacies.save(pharmacy);

                account.setPharmacyId(pharmacy.getId());
                accounts.save(account);

            } catch (Exception e) {

                if (destination != null) {
                    try {
                        Files.deleteIfExists(destination);
                    } catch (Exception ignored) {
                    }
                }

                if (e instanceof ResponseStatusException responseException) {
                    throw responseException;
                }

                throw new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "Unable to save certificate. Please try again.");
            }
        }

        return Map.of(
                "message",
                "Account created successfully",
                "verificationStatus",
                "OWNER".equals(role) ? "PENDING" : "NOT_REQUIRED");
    }

@PostMapping("/login")
public Map<String, Object> login(
        @RequestBody Map<String, String> m,
        HttpServletRequest request) {

    String email = m.getOrDefault("email", "").trim().toLowerCase();
    String password = m.getOrDefault("password", "");

    Account account = accounts.findByEmailIgnoreCase(email)
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid credentials"));

    if (!account.isEnabled()
            || !passwordEncoder.matches(password, account.getPassword())) {
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Invalid credentials");
    }

    HttpSession old = request.getSession(false);

    if (old != null) {
        old.invalidate();
    }

    HttpSession session = request.getSession(true);
    session.setAttribute("accountId", account.getId());

    return profile(account);
}

    @GetMapping("/me")
    public Map<String, Object> me(HttpSession session) {
        return profile(current(session));
    }

    @PostMapping("/logout")
    public Map<String, String> logout(HttpSession session) {
        session.invalidate();
        return Map.of("message", "Logged out successfully");
    }

    public Account current(HttpSession session) {
        Object id = session.getAttribute("accountId");

        if (id == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Please log in");
        }

        Account account = accounts.findById((Long) id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Account not found"));

        if (!account.isEnabled()) {
            session.invalidate();

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Account disabled");
        }

        return account;
    }

    private Map<String, Object> profile(Account account) {
        Map<String, Object> result = new HashMap<>();

        result.put("id", account.getId());
        result.put("name", account.getName());
        result.put("email", account.getEmail());
        result.put("role", account.getRole());
        result.put("pharmacyId", account.getPharmacyId());

        if (account.getPharmacyId() != null) {
            pharmacies.findById(account.getPharmacyId()).ifPresent(p -> {
                result.put("verificationStatus", p.getVerificationStatus());
                result.put("rejectionReason", p.getRejectionReason());
                result.put("pharmacyName", p.getName());
            });
        }

        return result;
    }

    private double parseCoordinate(String value, double fallback) {
        try {
            double number = Double.parseDouble(value);

            if (Double.isFinite(number)) {
                return number;
            }
        } catch (Exception ignored) {
        }

        return fallback;
    }
}
