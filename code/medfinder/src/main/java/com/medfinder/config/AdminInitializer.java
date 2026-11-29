package com.medfinder.config;
import org.springframework.boot.CommandLineRunner; import org.springframework.context.annotation.*; import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder; import com.medfinder.model.Account; import com.medfinder.repository.AccountRepository;
@Configuration public class AdminInitializer { @Bean CommandLineRunner seedAdmin(AccountRepository r){return args->{if(!r.existsByEmailIgnoreCase("admin@medfinder.com"))r.save(new Account("MedFinder Admin","admin@medfinder.com",new BCryptPasswordEncoder().encode("AdminDemo123"),"ADMIN"));};} }
