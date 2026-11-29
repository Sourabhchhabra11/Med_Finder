
package com.medfinder.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.medfinder.model.Account;
import com.medfinder.model.Medicine;
import com.medfinder.repository.AccountRepository;
import com.medfinder.repository.MedicineRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/medicine")
public class OwnerMedicineController {

    private final MedicineRepository medicines;
    private final AccountRepository accounts;

    public OwnerMedicineController(
            MedicineRepository medicines,
            AccountRepository accounts) {
        this.medicines = medicines;
        this.accounts = accounts;
    }

    @PostMapping("/owner")
    public Medicine addMedicine(
            @RequestBody Medicine medicine,
            HttpSession session) {

        Object accountId = session.getAttribute("accountId");

        if (accountId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Login required");
        }

        Account account = accounts.findById((Long) accountId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Account not found"));

        if (!account.isEnabled()
                || !"OWNER".equals(account.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only pharmacy owners can add medicines");
        }

        if (medicine.getName() == null
                || medicine.getName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Medicine name is required");
        }

        String name = medicine.getName().trim();

        return medicines.findByNameIgnoreCase(name)
                .orElseGet(() -> medicines.save(
                        new Medicine(
                                name,
                                medicine.getDescription() == null
                                        ? ""
                                        : medicine.getDescription().trim()
                        )
                ));
    }
}
