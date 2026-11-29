package com.medfinder.repository;
import java.util.List; import org.springframework.data.jpa.repository.JpaRepository; import com.medfinder.model.Reservation;
public interface ReservationRepository extends JpaRepository<Reservation,Long>{ List<Reservation> findByCustomerAccountId(Long id); List<Reservation> findByOwnerAccountId(Long id); }
