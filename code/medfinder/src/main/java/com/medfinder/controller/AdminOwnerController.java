
package com.medfinder.controller;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.medfinder.model.Account;
import com.medfinder.repository.AccountRepository;
import com.medfinder.repository.PharmacyRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/admin/pharmacies")
public class AdminOwnerController {

    private final AccountRepository accounts;
    private final PharmacyRepository pharmacies;
    private final PasswordEncoder passwordEncoder;

    public AdminOwnerController(
            AccountRepository accounts,
            PharmacyRepository pharmacies,
            PasswordEncoder passwordEncoder) {
        this.accounts = accounts;
        this.pharmacies = pharmacies;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/{pharmacyId}/owner")
    public Map<String, Object> assignOwner(
            @PathVariable Long pharmacyId,
            @RequestBody Map<String, String> data,
            HttpSession session) {

        Object accountId = session.getAttribute("accountId");

        if (accountId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Login required");
        }

        Account admin = accounts.findById((Long) accountId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Account not found"));

        if (!"ADMIN".equals(admin.getRole()) || !admin.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin access required");
        }

        var pharmacy = pharmacies.findById(pharmacyId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Pharmacy not found"));

        if (!"VERIFIED".equals(pharmacy.getVerificationStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only verified pharmacies can receive owner accounts");
        }

        boolean alreadyAssigned = accounts.findAll().stream()
                .anyMatch(a -> "OWNER".equals(a.getRole())
                        && a.isEnabled()
                        && Objects.equals(a.getPharmacyId(), pharmacyId));

        if (alreadyAssigned) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This pharmacy already has an active owner");
        }

        String name = data.getOrDefault("name", "").trim();
        String email = data.getOrDefault("email", "")
                .trim().toLowerCase();
        String password = data.getOrDefault("password", "");

        if (name.isBlank() || email.isBlank() || password.length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Name, email and password of at least 6 characters are required");
        }

        if (accounts.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Email already registered");
        }

        Account owner = new Account(
                name,
                email,
                passwordEncoder.encode(password),
                "OWNER");

        owner.setPharmacyId(pharmacyId);

        accounts.save(owner);

        Map<String, Object> result = new HashMap<>();
        result.put("message", "Owner assigned successfully");
        result.put("ownerName", name);
        result.put("pharmacyName", pharmacy.getName());
        result.put("pharmacyId", pharmacyId);

        return result;
    }
}
