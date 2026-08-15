package com.timebridge.security;

import java.security.Principal;

public record AuthenticatedUser(String id, String email, String name) implements Principal {
    @Override
    public String getName() {
        return id;
    }
}
