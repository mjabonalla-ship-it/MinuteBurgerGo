package com.minuteburger.go.api.model;

/** The signed-in account (GET /me). Never carries a password hash. */
public class User {
    public long id;
    /** customer, employee or admin */
    public String role;
    public String fullName;
    public String email;
    public String phone;
    public String avatarUrl;
    public String employeeCode;
    public String shiftLabel;
    public boolean isActive;

    public boolean isCustomer() { return "customer".equals(role); }
    public boolean isEmployee() { return "employee".equals(role); }
    public boolean isAdmin() { return "admin".equals(role); }
}
