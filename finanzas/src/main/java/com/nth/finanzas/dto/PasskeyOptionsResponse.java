package com.nth.finanzas.dto;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * Opciones para navigator.credentials.create/get en formato JSON (base64url),
 * más el identificador de la ceremonia que hay que devolver al verificar.
 */
public record PasskeyOptionsResponse(String requestId, JsonNode publicKey) {}
