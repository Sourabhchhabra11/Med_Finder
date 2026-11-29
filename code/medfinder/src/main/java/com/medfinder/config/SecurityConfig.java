package com.medfinder.config;
import org.springframework.context.annotation.*; import org.springframework.security.config.annotation.web.builders.HttpSecurity; import org.springframework.security.web.SecurityFilterChain;
@Configuration public class SecurityConfig { @Bean SecurityFilterChain chain(HttpSecurity h)throws Exception{h.csrf(c->c.disable()).httpBasic(b->b.disable()).formLogin(f->f.disable()).logout(l->l.disable()).authorizeHttpRequests(a->a.anyRequest().permitAll());return h.build();} }
