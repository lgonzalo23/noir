package com.noir.reservas.controller;

import com.noir.reservas.dto.DashboardResponse;
import com.noir.reservas.service.AdminDashboardService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/dashboard")
public class AdminDashboardController {
    private final AdminDashboardService service;
    public AdminDashboardController(AdminDashboardService service) { this.service = service; }
    @GetMapping public DashboardResponse obtener() { return service.obtener(); }
}
