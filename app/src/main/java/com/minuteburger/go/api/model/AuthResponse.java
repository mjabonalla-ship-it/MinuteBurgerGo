package com.minuteburger.go.api.model;

/** POST /auth/register and POST /auth/token. */
public class AuthResponse {
    public User user;
    public Tokens tokens;
}
