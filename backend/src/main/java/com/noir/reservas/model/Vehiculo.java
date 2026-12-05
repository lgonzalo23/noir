package com.noir.reservas.model;

import java.math.BigDecimal;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

@Entity
@Table(name = "vehiculos")
public class Vehiculo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Size(max = 60)
    @Column(nullable = false, length = 60)
    private String marca;

    @NotBlank
    @Size(max = 80)
    @Column(nullable = false, length = 80)
    private String modelo;

    @NotBlank
    @Size(max = 30)
    @Column(nullable = false, length = 30)
    private String categoria;

    @NotBlank
    @Size(max = 15)
    @Column(nullable = false, unique = true, length = 15)
    private String placa;

    @NotNull
    @DecimalMin("0.01")
    @Digits(integer = 10, fraction = 2)
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal precioDiario;

    @NotBlank
    @Size(max = 30)
    @Column(nullable = false, length = 30)
    private String transmision;

    @NotBlank
    @Size(max = 255)
    @Column(nullable = false)
    private String imagen;

    @Column(nullable = false)
    private boolean activo;

    protected Vehiculo() {
    }

    public Vehiculo(String marca, String modelo, String categoria, String placa,
                    BigDecimal precioDiario, String transmision, String imagen, boolean activo) {
        this.marca = marca;
        this.modelo = modelo;
        this.categoria = categoria;
        this.placa = placa;
        this.precioDiario = precioDiario;
        this.transmision = transmision;
        this.imagen = imagen;
        this.activo = activo;
    }

    public Long getId() { return id; }
    public String getMarca() { return marca; }
    public String getModelo() { return modelo; }
    public String getCategoria() { return categoria; }
    public String getPlaca() { return placa; }
    public BigDecimal getPrecioDiario() { return precioDiario; }
    public String getTransmision() { return transmision; }
    public String getImagen() { return imagen; }
    public boolean isActivo() { return activo; }
    public void setActivo(boolean activo) { this.activo = activo; }

    public void actualizarDatos(String marca, String modelo, String categoria, String placa,
                                BigDecimal precioDiario, String transmision, String imagen) {
        this.marca = marca;
        this.modelo = modelo;
        this.categoria = categoria;
        this.placa = placa;
        this.precioDiario = precioDiario;
        this.transmision = transmision;
        this.imagen = imagen;
    }
}
