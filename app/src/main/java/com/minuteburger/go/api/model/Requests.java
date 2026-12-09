package com.minuteburger.go.api.model;

/** Request bodies. Gson leaves out null fields, so optional values can stay null. */
public final class Requests {
    private Requests() {}

    public static class Login {
        public final String email, password;
        public Login(String email, String password) { this.email = email; this.password = password; }
    }

    public static class Register {
        public final String fullName, email, phone, password;
        public Register(String fullName, String email, String phone, String password) {
            this.fullName = fullName; this.email = email; this.phone = phone; this.password = password;
        }
    }

    public static class Refresh {
        public final String refreshToken;
        public Refresh(String refreshToken) { this.refreshToken = refreshToken; }
    }

    public static class Quantity {
        public final int quantity;
        public Quantity(int quantity) { this.quantity = quantity; }
    }

    public static class PlaceOrder {
        public final String notes;
        public PlaceOrder(String notes) { this.notes = notes; }
    }

    public static class Status {
        public final String status;
        public Status(String status) { this.status = status; }
    }

    public static class ChangePassword {
        public final String currentPassword, newPassword;
        public ChangePassword(String currentPassword, String newPassword) {
            this.currentPassword = currentPassword; this.newPassword = newPassword;
        }
    }
}
