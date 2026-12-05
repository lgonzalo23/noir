package com.noir.reservas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class NoirReservasApplication {

    public static void main(String[] args) {
        SpringApplication.run(NoirReservasApplication.class, args);
    }
}
