package com.nth.finanzas.dto;

/** Contraseña temporal generada por el administrador; se muestra una sola vez. */
public record PasswordResetResponse(String username, String temporaryPassword) {}
