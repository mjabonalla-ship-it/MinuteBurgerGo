package com.minuteburger.go.api.model;

import java.util.ArrayList;
import java.util.List;

/** An order. `items`, `history` and `allowedNextStatuses` come with GET /orders/:id only. */
public class Order {
    public long id;
    public String orderNumber;
    /** pending, confirmed, preparing or ready_for_pickup */
    public String status;
    public long customerId;
    public String contactName;
    public String contactPhone;
    public String notes;
    public String pickupMethod;
    public String paymentMethod;
    public String subtotal;
    public String pickupFee;
    public String total;
    public int itemCount;
    public Long handledBy;
    public String handledByName;
    public String placedAt;
    public String updatedAt;
    public List<OrderItem> items = new ArrayList<>();
    public List<StatusChange> history = new ArrayList<>();
    public List<String> allowedNextStatuses = new ArrayList<>();
}
