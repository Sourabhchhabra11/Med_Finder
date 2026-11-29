package com.medfinder.model;
import jakarta.persistence.*;
@Entity public class Account {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String name,email,password,role; private Long pharmacyId; private boolean enabled=true;
 public Account(){} public Account(String n,String e,String p,String r){name=n;email=e;password=p;role=r;}
 public Long getId(){return id;} public String getName(){return name;} public String getEmail(){return email;} public String getPassword(){return password;} public String getRole(){return role;} public Long getPharmacyId(){return pharmacyId;} public boolean isEnabled(){return enabled;}
 public void setPharmacyId(Long x){pharmacyId=x;} public void setEnabled(boolean x){enabled=x;}
}
