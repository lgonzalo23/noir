package com.noir.reservas.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class TiempoConfig {
    @Bean
    Clock relojReservas() {
        return Clock.system(ZoneId.of("America/Lima"));
    }
}
