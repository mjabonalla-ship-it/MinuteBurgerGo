package com.minuteburger.go.api;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.IOException;

import retrofit2.Response;

/**
 * An error from the API. The backend answers { statusCode, error, message, code? }:
 * `message` is a string or a list of validation messages, and 409s carry a
 * stable `code` (CART_EMPTY, ITEMS_UNAVAILABLE, ORDER_STATUS_CHANGED, ...).
 */
public class ApiError {
    /** HTTP status, or 0 when the server couldn't be reached. */
    public final int status;
    public final String code;
    public final String message;

    public ApiError(int status, String code, String message) {
        this.status = status;
        this.code = code;
        this.message = message;
    }

    public boolean is(String errorCode) { return errorCode.equals(code); }

    public static ApiError network(Throwable t) {
        return new ApiError(0, null, "Can't reach the server. Check your connection and try again.");
    }

    public static ApiError from(Response<?> response) {
        String code = null;
        String message = defaultMessage(response.code());
        try (okhttp3.ResponseBody body = response.errorBody()) {
            if (body != null) {
                JsonElement parsed = JsonParser.parseString(body.string());
                if (parsed.isJsonObject()) {
                    JsonObject json = parsed.getAsJsonObject();
                    if (json.has("code") && json.get("code").isJsonPrimitive()) code = json.get("code").getAsString();
                    JsonElement m = json.get("message");
                    if (m != null && m.isJsonPrimitive()) message = m.getAsString();
                    else if (m != null && m.isJsonArray()) message = joinMessages(m.getAsJsonArray());
                }
            }
        } catch (IOException | RuntimeException ignored) {
            // Not JSON: keep the default message.
        }
        return new ApiError(response.code(), code, message);
    }

    /** Validation messages look like "email: Invalid email address"; show the part after the field. */
    private static String joinMessages(JsonArray messages) {
        StringBuilder out = new StringBuilder();
        for (JsonElement e : messages) {
            String line = e.getAsString();
            int colon = line.indexOf(": ");
            if (colon > 0) line = capitalize(line.substring(0, colon)) + ": " + line.substring(colon + 2);
            if (out.length() > 0) out.append('\n');
            out.append(line);
        }
        return out.toString();
    }

    private static String capitalize(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String defaultMessage(int status) {
        switch (status) {
            case 401: return "Please sign in again.";
            case 403: return "You don't have access to this.";
            case 404: return "Not found.";
            case 429: return "Too many tries. Wait a minute and try again.";
            default: return status >= 500 ? "Something went wrong on our side. Try again." : "Request failed.";
        }
    }
}
