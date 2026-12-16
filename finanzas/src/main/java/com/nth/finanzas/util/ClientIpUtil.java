package com.nth.finanzas.util;

import jakarta.servlet.http.HttpServletRequest;

/** IP real del cliente detrás de Cloudflare / Nginx (para el limitador de intentos). */
public final class ClientIpUtil {

    private ClientIpUtil() {}

    public static String clientIp(HttpServletRequest request) {
        // 1. Si pasa por Cloudflare Tunnel, CF-Connecting-IP contiene la IP real del usuario
        String cfIp = request.getHeader("CF-Connecting-IP");
        if (cfIp != null && !cfIp.isBlank()) {
            return cfIp.trim();
        }
        // 2. X-Real-IP establecido por el proxy inverso Nginx
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        // 3. Último salto de X-Forwarded-For
        String xfHeader = request.getHeader("X-Forwarded-For");
        if (xfHeader != null && !xfHeader.isBlank()) {
            String[] ips = xfHeader.split(",");
            return ips[ips.length - 1].trim();
        }
        return request.getRemoteAddr();
    }
}
