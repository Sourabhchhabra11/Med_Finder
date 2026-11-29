package com.medfinder.model;
import java.time.LocalDateTime; import jakarta.persistence.*;
@Entity public class Reservation {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String customerName; private int quantity; private String status; private LocalDateTime reservedAt;
 @ManyToOne @JoinColumn(name="inventory_id") private Inventory inventory;
 private Long customerAccountId; private Long ownerAccountId; private double totalAmount; private double advanceAmount;
 private String paymentStatus="DEMO_PAID"; private String refundStatus="NONE"; private String refundReason; private String ownerDecisionReason;
 public Reservation(){}
 public Reservation(String name,int qty,Inventory inv,Long customerId,Long ownerId){customerName=name;quantity=qty;inventory=inv;customerAccountId=customerId;ownerAccountId=ownerId;totalAmount=inv.getPrice()*qty;advanceAmount=totalAmount*.5;status="PENDING_OWNER";reservedAt=LocalDateTime.now();}
 public Long getId(){return id;} public String getCustomerName(){return customerName;} public int getQuantity(){return quantity;} public String getStatus(){return status;} public LocalDateTime getReservedAt(){return reservedAt;} public Inventory getInventory(){return inventory;} public Long getCustomerAccountId(){return customerAccountId;} public Long getOwnerAccountId(){return ownerAccountId;} public double getTotalAmount(){return totalAmount;} public double getAdvanceAmount(){return advanceAmount;} public String getPaymentStatus(){return paymentStatus;} public String getRefundStatus(){return refundStatus;} public String getRefundReason(){return refundReason;} public String getOwnerDecisionReason(){return ownerDecisionReason;}
 public void setStatus(String s){status=s;} public void setRefundStatus(String s){refundStatus=s;} public void setRefundReason(String s){refundReason=s;} public void setOwnerDecisionReason(String s){ownerDecisionReason=s;}
}
