package com.minuteburger.go.api.model;

import java.util.ArrayList;
import java.util.List;

/** GET /cart. Unavailable lines are listed but not charged. */
public class Cart {
    public List<CartLine> items = new ArrayList<>();
    public int itemCount;
    public boolean hasUnavailableItems;
    public String subtotal;
    public String pickupFee;
    public String total;

    public int quantityOf(long productId) {
        for (CartLine line : items) if (line.productId == productId) return line.quantity;
        return 0;
    }
}
