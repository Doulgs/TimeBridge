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
    public AuthController(AuthService authService) { this.authService = authService; }
    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED)
    AuthService.AuthResponse register(@Valid @RequestBody AuthService.RegisterRequest request) { return authService.register(request); }
    @PostMapping("/login")
    AuthService.AuthResponse login(@Valid @RequestBody AuthService.LoginRequest request) { return authService.login(request); }
    @GetMapping("/me")
    AuthService.MeResponse me(@AuthenticationPrincipal AuthenticatedUser user, @RequestParam(required = false) String workspaceId) { return authService.me(user.id(), workspaceId); }
    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) { String header = request.getHeader("Authorization"); if (header != null && header.startsWith("Bearer ")) authService.logout(header.substring(7)); }
}
