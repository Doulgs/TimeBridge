package com.timebridge.integration;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class TokenEncryptionService {
    private final byte[] key;
    private final SecureRandom secureRandom = new SecureRandom();
    public TokenEncryptionService(@Value("${timebridge.integration-encryption-key:}") String base64Key) {
        byte[] decoded;
        try { decoded = base64Key.isBlank() ? new byte[0] : Base64.getDecoder().decode(base64Key); }
        catch (IllegalArgumentException ex) { decoded = new byte[0]; }
        this.key = decoded;
    }
    public boolean isConfigured() { return key.length == 16 || key.length == 24 || key.length == 32; }
    public String encrypt(String plainText) {
        if (!isConfigured()) throw new IllegalStateException("A chave de criptografia da integração não está configurada.");
        try {
            byte[] iv = new byte[12]; secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(iv) + "." + Base64.getEncoder().encodeToString(encrypted);
        } catch (Exception exception) { throw new IllegalStateException("Não foi possível proteger o token da integração.", exception); }
    }

    public String decrypt(String encryptedText) {
        if (!isConfigured()) throw new IllegalStateException("A chave de criptografia da integração não está configurada.");
        try {
            String[] parts = encryptedText.split("\\.", 2);
            if (parts.length != 2) throw new IllegalArgumentException("Formato de token inválido.");
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, Base64.getDecoder().decode(parts[0])));
            return new String(cipher.doFinal(Base64.getDecoder().decode(parts[1])), StandardCharsets.UTF_8);
        } catch (Exception exception) {
            throw new IllegalStateException("Não foi possível ler o token da integração.", exception);
        }
    }
}
