
package com.medfinder.controller;

import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.medfinder.model.Account;
import com.medfinder.model.Inventory;
import com.medfinder.model.Pharmacy;
import com.medfinder.model.Reservation;
import com.medfinder.repository.AccountRepository;
import com.medfinder.repository.InventoryRepository;
import com.medfinder.repository.ReservationRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    private final InventoryRepository inventories;
    private final ReservationRepository reservations;
    private final AccountRepository accounts;

    public ReservationController(
            InventoryRepository i,
            ReservationRepository r,
            AccountRepository a) {
        inventories = i;
        reservations = r;
        accounts = a;
    }

    private Account who(HttpSession s) {
        Object id = s.getAttribute("accountId");

        if (id == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Login required");
        }

        Account account = accounts.findById((Long) id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Account not found"));

        if (!account.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Account disabled");
        }

        return account;
    }

    @PostMapping
    @Transactional
    public Reservation reserve(
            @RequestBody Map<String, Object> m,
            HttpSession s) {

        Account customer = who(s);

        if (!"CUSTOMER".equals(customer.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Customers only");
        }

        try {
            Long id = Long.valueOf(m.get("inventoryId").toString());
            int qty = Integer.parseInt(m.get("quantity").toString());

            if (qty < 1) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Quantity must be at least 1");
            }

            Inventory inv = inventories.findById(id)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Inventory not found"));

            Pharmacy pharmacy = inv.getPharmacy();

            if (pharmacy == null
                    || !"VERIFIED".equals(pharmacy.getVerificationStatus())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "This pharmacy is not verified and cannot accept reservations");
            }

            if (inv.getStock() < qty) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Insufficient stock");
            }

            Account owner = accounts.findAll().stream()
                    .filter(x -> "OWNER".equals(x.getRole()))
                    .filter(x -> x.isEnabled())
                    .filter(x -> Objects.equals(
                            x.getPharmacyId(), pharmacy.getId()))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Pharmacy owner not registered or disabled"));

            inv.setStock(inv.getStock() - qty);
            inv.setLastUpdated("Just now");
            inventories.save(inv);

            Reservation reservation = new Reservation(
                    customer.getName(),
                    qty,
                    inv,
                    customer.getId(),
                    owner.getId());

            return reservations.save(reservation);

        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please provide a valid inventory ID and quantity");
        }
    }

    @GetMapping("/mine")
    public List<Reservation> mine(HttpSession s) {
        Account a = who(s);

        if ("CUSTOMER".equals(a.getRole())) {
            return reservations.findByCustomerAccountId(a.getId());
        }

        if ("OWNER".equals(a.getRole())) {
            return reservations.findByOwnerAccountId(a.getId());
        }

        if ("ADMIN".equals(a.getRole())) {
            return reservations.findAll();
        }

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Access denied");
    }

    @GetMapping
    public List<Reservation> adminAll(HttpSession s) {
        if (!"ADMIN".equals(who(s).getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin only");
        }

        return reservations.findAll();
    }

    @PostMapping("/{id}/decision")
    @Transactional
    public Reservation decision(
            @PathVariable Long id,
            @RequestBody Map<String, String> m,
            HttpSession s) {

        Account a = who(s);

        Reservation r = reservations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Reservation not found"));

        if (!"OWNER".equals(a.getRole())
                || !Objects.equals(a.getId(), r.getOwnerAccountId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        if (r.getInventory().getPharmacy() == null
                || !"VERIFIED".equals(
                        r.getInventory().getPharmacy().getVerificationStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your pharmacy is not currently verified");
        }

        String d = m.getOrDefault("decision", "").toUpperCase();

        if (!List.of("ACCEPT", "REJECT", "CANCEL").contains(d)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid decision");
        }

        if ("ACCEPT".equals(d)
                && "PENDING_OWNER".equals(r.getStatus())) {

            r.setStatus("ACCEPTED");

        } else if ("REJECT".equals(d)
                && "PENDING_OWNER".equals(r.getStatus())) {

            r.setStatus("REJECTED");
            r.setRefundStatus("REFUND_ISSUED");
            restore(r);

        } else if ("CANCEL".equals(d)
                && List.of("ACCEPTED", "PENDING_OWNER")
                        .contains(r.getStatus())) {

            r.setStatus("OWNER_CANCELLED");
            r.setRefundStatus("REFUND_ISSUED");
            r.setOwnerDecisionReason(
                    m.getOrDefault("reason", "Store unable to fulfil"));
            restore(r);

        } else {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Invalid status transition");
        }

        return reservations.save(r);
    }

    @PostMapping("/{id}/refund-request")
    @Transactional
    public Reservation refundRequest(
            @PathVariable Long id,
            @RequestBody Map<String, String> m,
            HttpSession s) {

        Account a = who(s);

        Reservation r = reservations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Reservation not found"));

        if (!"CUSTOMER".equals(a.getRole())
                || !Objects.equals(a.getId(), r.getCustomerAccountId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        if (!List.of("ACCEPTED", "PENDING_OWNER")
                .contains(r.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cancellation cannot be requested for this reservation");
        }

        if ("REQUESTED".equals(r.getRefundStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A cancellation request is already pending");
        }

        r.setRefundReason(
                m.getOrDefault("reason", "Customer requested cancellation"));
        r.setRefundStatus("REQUESTED");

        return reservations.save(r);
    }

    @PostMapping("/{id}/refund-decision")
    @Transactional
    public Reservation refundDecision(
            @PathVariable Long id,
            @RequestBody Map<String, String> m,
            HttpSession s) {

        Account a = who(s);

        Reservation r = reservations.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Reservation not found"));

        if (!"OWNER".equals(a.getRole())
                || !Objects.equals(a.getId(), r.getOwnerAccountId())
                || !"REQUESTED".equals(r.getRefundStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        if (r.getInventory().getPharmacy() == null
                || !Objects.equals(
                        a.getPharmacyId(),
                        r.getInventory().getPharmacy().getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");
        }

        if ("approve".equalsIgnoreCase(
                m.getOrDefault("decision", ""))) {

            r.setStatus("CUSTOMER_CANCELLED");
            r.setRefundStatus("REFUND_ISSUED");
            restore(r);

        } else if ("deny".equalsIgnoreCase(
                m.getOrDefault("decision", ""))) {

            r.setRefundStatus("DENIED");

        } else {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Decision must be approve or deny");
        }

        return reservations.save(r);
    }

    private void restore(Reservation r) {
        Inventory i = r.getInventory();

        i.setStock(i.getStock() + r.getQuantity());
        i.setLastUpdated("Just now");

        inventories.save(i);
    }
}
