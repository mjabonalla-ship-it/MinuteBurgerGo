package com.minuteburger.go.api.model;

public class CartLine {
    public long productId;
    public String name;
    public String imageUrl;
    public String unitPrice;
    public int quantity;
    /** False when the product was switched off after it was added. */
    public boolean isAvailable;
    public String lineTotal;
}
