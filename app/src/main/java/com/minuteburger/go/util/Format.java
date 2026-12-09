package com.minuteburger.go.util;

import androidx.annotation.Nullable;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** Text the screens show: pesos, times, order numbers, status names, initials. */
public final class Format {
    private Format() {}

    private static final DecimalFormat PESOS = new DecimalFormat("#,##0.00");

    /** "99.00" → "₱99.00". Prices stay exact: they arrive and are kept as strings. */
    public static String money(@Nullable String amount) {
        if (amount == null) return "₱0.00";
        try {
            return "₱" + PESOS.format(new BigDecimal(amount));
        } catch (NumberFormatException e) {
            return "₱" + amount;
        }
    }

    public static boolean isZero(@Nullable String amount) {
        try {
            return amount == null || new BigDecimal(amount).signum() == 0;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    /** "1,099.00", "₱ 99" → "99" style input cleanup for the price field. */
    public static String plainAmount(String input) {
        return input.replace("₱", "").replace(",", "").trim();
    }

    public static String orderTitle(@Nullable String orderNumber) {
        return "Order #" + (orderNumber == null ? "" : orderNumber);
    }

    public static String statusLabel(@Nullable String status) {
        if (status == null) return "";
        switch (status) {
            case "pending": return "Pending";
            case "confirmed": return "Confirmed";
            case "preparing": return "Preparing";
            case "ready_for_pickup": return "Ready for Pickup";
            default: return status;
        }
    }

    public static String items(int count) {
        return count == 1 ? "1 item" : count + " items";
    }

    @Nullable
    public static Date parse(@Nullable String iso) {
        if (iso == null) return null;
        String[] patterns = {"yyyy-MM-dd'T'HH:mm:ss.SSSX", "yyyy-MM-dd'T'HH:mm:ssX"};
        for (String pattern : patterns) {
            SimpleDateFormat f = new SimpleDateFormat(pattern, Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            try {
                return f.parse(iso);
            } catch (ParseException ignored) {
                // try the next pattern
            }
        }
        return null;
    }

    /** "Today · 2:41 PM", "Yesterday · 6:05 PM", "Dec 3 · 1:40 PM" in the phone's time zone. */
    public static String when(@Nullable String iso) {
        Date date = parse(iso);
        if (date == null) return "";
        String time = new SimpleDateFormat("h:mm a", Locale.US).format(date);
        Calendar then = Calendar.getInstance();
        then.setTime(date);
        Calendar today = Calendar.getInstance();
        if (sameDay(then, today)) return "Today · " + time;
        today.add(Calendar.DAY_OF_YEAR, -1);
        if (sameDay(then, today)) return "Yesterday · " + time;
        return new SimpleDateFormat("MMM d", Locale.US).format(date) + " · " + time;
    }

    /** "Placed today · 2:41 PM" */
    public static String placed(@Nullable String iso) {
        String w = when(iso);
        return w.isEmpty() ? "" : "Placed " + Character.toLowerCase(w.charAt(0)) + w.substring(1);
    }

    private static boolean sameDay(Calendar a, Calendar b) {
        return a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
    }

    public static String initials(@Nullable String fullName) {
        if (fullName == null || fullName.trim().isEmpty()) return "?";
        String[] parts = fullName.trim().split("\\s+");
        // First two words, as the design does: Sofia Dela Cruz → SD, Alex Reyes → AR.
        String first = parts[0].substring(0, 1);
        String second = parts.length > 1 ? parts[1].substring(0, 1) : "";
        return (first + second).toUpperCase(Locale.ROOT);
    }

    public static String firstName(@Nullable String fullName) {
        if (fullName == null || fullName.trim().isEmpty()) return "there";
        return fullName.trim().split("\\s+")[0];
    }
}
