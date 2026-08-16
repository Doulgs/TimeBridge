package com.timebridge.auth;

import com.timebridge.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final GoogleLoginService googleLoginService;
    public AuthController(AuthService authService, GoogleLoginService googleLoginService) {
        this.authService = authService;
        this.googleLoginService = googleLoginService;
    }
    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED)
    AuthService.AuthResponse register(@Valid @RequestBody AuthService.RegisterRequest request) { return authService.register(request); }
    @PostMapping("/login")
    AuthService.AuthResponse login(@Valid @RequestBody AuthService.LoginRequest request) { return authService.login(request); }
    @PostMapping("/google/connect")
    GoogleLoginService.StartResponse googleConnect(@RequestParam(defaultValue = "WEB") String clientType) {
        return googleLoginService.start(clientType);
    }
    @PostMapping("/google/exchange")
    AuthService.AuthResponse googleExchange(@RequestBody java.util.Map<String, String> request) {
        String code = request.getOrDefault("code", "");
        if (code.isBlank()) throw new org.springframework.web.server.ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Código de login obrigatório.");
        return googleLoginService.exchange(code);
    }
    @GetMapping("/me")
    AuthService.MeResponse me(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId) { return authService.me(user.id(), workspaceId); }
    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) { String header = request.getHeader("Authorization"); if (header != null && header.startsWith("Bearer ")) authService.logout(header.substring(7)); }
}
