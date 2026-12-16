package com.nth.finanzas.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nth.finanzas.dto.PasskeyOptionsResponse;
import com.nth.finanzas.dto.PasskeyResponse;
import com.nth.finanzas.model.PasskeyCredential;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.PasskeyCredentialRepository;
import com.nth.finanzas.repository.UserRepository;
import com.upokecenter.cbor.CBORObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * Ceremonias WebAuthn completas contra PasskeyService con un autenticador de software (P-256),
 * enviando el JSON con la misma forma que produce @simplewebauthn/browser en el frontend.
 */
class PasskeyServiceTest {

    private static final String ORIGIN = "http://localhost:5173";
    private static final String RP_ID = "localhost";
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64D = Base64.getUrlDecoder();

    private final ObjectMapper mapper = new ObjectMapper();
    private PasskeyCredentialRepository passkeyRepo;
    private UserRepository userRepo;
    private PasskeyService service;
    private User user;
    private final List<PasskeyCredential> stored = new ArrayList<>();

    @BeforeEach
    void setUp() {
        passkeyRepo = mock(PasskeyCredentialRepository.class);
        userRepo = mock(UserRepository.class);
        service = new PasskeyService(passkeyRepo, userRepo, new WebAuthnChallengeStore(), mapper);
        ReflectionTestUtils.setField(service, "allowedOriginsProperty",
                "https://finanzas.example.com,http://localhost:5173,http://localhost:8888");
        ReflectionTestUtils.setField(service, "rpName", "MoneyVault");

        user = new User();
        user.setId(7L);
        user.setUsername("ana");
        user.setEmail("ana@example.com");
        user.setEnabled(true);

        when(userRepo.findById(7L)).thenReturn(Optional.of(user));
        when(userRepo.findByUsername("ana")).thenReturn(Optional.of(user));
        when(userRepo.save(any(User.class))).thenAnswer(i -> i.getArgument(0));
        when(userRepo.findByWebauthnUserHandle(anyString())).thenAnswer(i ->
                i.getArgument(0).equals(user.getWebauthnUserHandle()) ? Optional.of(user) : Optional.empty());
        when(passkeyRepo.countByUserId(anyLong())).thenAnswer(i -> (long) stored.size());
        when(passkeyRepo.findByUserIdOrderByCreatedAtAsc(anyLong())).thenAnswer(i -> List.copyOf(stored));
        when(passkeyRepo.findByCredentialId(anyString())).thenAnswer(i -> stored.stream()
                .filter(p -> p.getCredentialId().equals(i.getArgument(0))).findFirst());
        when(passkeyRepo.save(any(PasskeyCredential.class))).thenAnswer(i -> {
            PasskeyCredential p = i.getArgument(0);
            if (p.getId() == null) {
                p.setId((long) stored.size() + 1);
                stored.add(p);
            }
            return p;
        });
    }

    @Test
    void registersPasskeyAndLogsInWithIt() throws Exception {
        SoftAuthenticator authenticator = new SoftAuthenticator();

        // Registro
        PasskeyOptionsResponse creation = service.startRegistration(7L, ORIGIN);
        assertThat(creation.publicKey().path("rp").path("id").asText()).isEqualTo(RP_ID);
        assertThat(creation.publicKey().path("authenticatorSelection").path("residentKey").asText()).isEqualTo("required");
        assertThat(user.getWebauthnUserHandle()).isNotBlank();

        JsonNode registration = authenticator.create(creation.publicKey(), ORIGIN);
        PasskeyResponse saved = service.finishRegistration(7L, ORIGIN, creation.requestId(), "Mi laptop", registration);
        assertThat(saved.getName()).isEqualTo("Mi laptop");
        assertThat(stored).hasSize(1);
        assertThat(stored.get(0).getCredentialId()).isEqualTo(authenticator.credentialIdB64());

        // Inicio de sesión sin usuario (credencial descubrible)
        PasskeyOptionsResponse request = service.startAuthentication(ORIGIN);
        assertThat(request.publicKey().path("rpId").asText()).isEqualTo(RP_ID);
        JsonNode assertion = authenticator.get(request.publicKey(), ORIGIN, user.getWebauthnUserHandle());
        User loggedIn = service.finishAuthentication(ORIGIN, request.requestId(), assertion);
        assertThat(loggedIn.getId()).isEqualTo(7L);
        assertThat(stored.get(0).getLastUsedAt()).isNotNull();
        assertThat(stored.get(0).getSignatureCount()).isEqualTo(2L);

        // El mismo reto no se puede reutilizar
        assertThatThrownBy(() -> service.finishAuthentication(ORIGIN, request.requestId(), assertion))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void rejectsAssertionFromOtherOriginOrWrongKey() throws Exception {
        SoftAuthenticator authenticator = new SoftAuthenticator();
        PasskeyOptionsResponse creation = service.startRegistration(7L, ORIGIN);
        service.finishRegistration(7L, ORIGIN, creation.requestId(), "Llave", authenticator.create(creation.publicKey(), ORIGIN));

        // Firmado para un origen distinto del de la petición
        PasskeyOptionsResponse r1 = service.startAuthentication(ORIGIN);
        JsonNode phishing = authenticator.get(r1.publicKey(), "https://evil.example.com", user.getWebauthnUserHandle());
        assertThatThrownBy(() -> service.finishAuthentication(ORIGIN, r1.requestId(), phishing))
                .isInstanceOf(BadCredentialsException.class);

        // Otra clave privada con el mismo id de credencial
        SoftAuthenticator impostor = new SoftAuthenticator(authenticator.credentialId);
        PasskeyOptionsResponse r2 = service.startAuthentication(ORIGIN);
        JsonNode forged = impostor.get(r2.publicKey(), ORIGIN, user.getWebauthnUserHandle());
        assertThatThrownBy(() -> service.finishAuthentication(ORIGIN, r2.requestId(), forged))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void blockedUserCannotLogInWithPasskey() throws Exception {
        SoftAuthenticator authenticator = new SoftAuthenticator();
        PasskeyOptionsResponse creation = service.startRegistration(7L, ORIGIN);
        service.finishRegistration(7L, ORIGIN, creation.requestId(), "Llave", authenticator.create(creation.publicKey(), ORIGIN));
        user.setEnabled(false);

        PasskeyOptionsResponse request = service.startAuthentication(ORIGIN);
        JsonNode assertion = authenticator.get(request.publicKey(), ORIGIN, user.getWebauthnUserHandle());
        assertThatThrownBy(() -> service.finishAuthentication(ORIGIN, request.requestId(), assertion))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void relyingPartyIdComesFromAllowedOriginsOnly() {
        assertThat(service.relyingPartyFor("https://finanzas.example.com").getIdentity().getId())
                .isEqualTo("finanzas.example.com");
        assertThat(service.relyingPartyFor("http://localhost:8888").getIdentity().getId()).isEqualTo("localhost");
        assertThatThrownBy(() -> service.relyingPartyFor("https://evil.example.com")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.relyingPartyFor(null)).isInstanceOf(IllegalArgumentException.class);
        verify(passkeyRepo, never()).delete(any());
    }

    /** Autenticador de plataforma simulado: clave P-256, attestation "none", UV verificado. */
    private static final class SoftAuthenticator {
        final byte[] credentialId;
        final KeyPair keyPair;
        int counter = 0;

        SoftAuthenticator() throws Exception {
            this(randomBytes(32));
        }

        SoftAuthenticator(byte[] credentialId) throws Exception {
            this.credentialId = credentialId;
            KeyPairGenerator gen = KeyPairGenerator.getInstance("EC");
            gen.initialize(new ECGenParameterSpec("secp256r1"));
            this.keyPair = gen.generateKeyPair();
        }

        String credentialIdB64() {
            return B64.encodeToString(credentialId);
        }

        JsonNode create(JsonNode options, String origin) throws Exception {
            byte[] clientData = clientData("webauthn.create", options.path("challenge").asText(), origin);
            ByteArrayOutputStream authData = new ByteArrayOutputStream();
            authData.write(sha256(options.path("rp").path("id").asText().getBytes(StandardCharsets.UTF_8)));
            authData.write(0x01 | 0x04 | 0x40); // UP | UV | AT
            authData.write(ByteBuffer.allocate(4).putInt(++counter).array());
            authData.write(new byte[16]); // AAGUID
            authData.write(ByteBuffer.allocate(2).putShort((short) credentialId.length).array());
            authData.write(credentialId);
            authData.write(coseKey());

            CBORObject attestation = CBORObject.NewMap()
                    .Add("fmt", "none")
                    .Add("attStmt", CBORObject.NewMap())
                    .Add("authData", authData.toByteArray());

            ObjectNode response = MAPPER.createObjectNode()
                    .put("clientDataJSON", B64.encodeToString(clientData))
                    .put("attestationObject", B64.encodeToString(attestation.EncodeToBytes()));
            response.putArray("transports").add("internal").add("hybrid");
            return credential(response);
        }

        JsonNode get(JsonNode options, String origin, String userHandle) throws Exception {
            byte[] clientData = clientData("webauthn.get", options.path("challenge").asText(), origin);
            ByteArrayOutputStream authData = new ByteArrayOutputStream();
            authData.write(sha256(options.path("rpId").asText().getBytes(StandardCharsets.UTF_8)));
            authData.write(0x01 | 0x04); // UP | UV
            authData.write(ByteBuffer.allocate(4).putInt(++counter).array());
            byte[] authBytes = authData.toByteArray();

            Signature signer = Signature.getInstance("SHA256withECDSA");
            signer.initSign(keyPair.getPrivate());
            signer.update(authBytes);
            signer.update(sha256(clientData));

            ObjectNode response = MAPPER.createObjectNode()
                    .put("clientDataJSON", B64.encodeToString(clientData))
                    .put("authenticatorData", B64.encodeToString(authBytes))
                    .put("signature", B64.encodeToString(signer.sign()))
                    .put("userHandle", userHandle);
            return credential(response);
        }

        private JsonNode credential(ObjectNode response) {
            ObjectNode cred = MAPPER.createObjectNode()
                    .put("id", credentialIdB64())
                    .put("rawId", credentialIdB64())
                    .put("type", "public-key")
                    .put("authenticatorAttachment", "platform");
            cred.set("response", response);
            cred.putObject("clientExtensionResults");
            return cred;
        }

        private byte[] coseKey() {
            ECPublicKey pub = (ECPublicKey) keyPair.getPublic();
            return CBORObject.NewMap()
                    .Add(1, 2)   // kty: EC2
                    .Add(3, -7)  // alg: ES256
                    .Add(-1, 1)  // crv: P-256
                    .Add(-2, unsigned32(pub.getW().getAffineX()))
                    .Add(-3, unsigned32(pub.getW().getAffineY()))
                    .EncodeToBytes();
        }

        private static byte[] clientData(String type, String challenge, String origin) throws Exception {
            return MAPPER.writeValueAsBytes(Map.of("type", type, "challenge", challenge, "origin", origin, "crossOrigin", false));
        }
    }

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private static byte[] unsigned32(BigInteger value) {
        byte[] raw = value.toByteArray();
        byte[] out = new byte[32];
        int copy = Math.min(raw.length, 32);
        System.arraycopy(raw, raw.length - copy, out, 32 - copy, copy);
        return out;
    }

    private static byte[] sha256(byte[] data) throws NoSuchAlgorithmException {
        return MessageDigest.getInstance("SHA-256").digest(data);
    }

    private static byte[] randomBytes(int n) {
        byte[] b = new byte[n];
        new SecureRandom().nextBytes(b);
        return b;
    }

    @SuppressWarnings("unused")
    private static byte[] b64d(String s) {
        return B64D.decode(s);
    }
}
