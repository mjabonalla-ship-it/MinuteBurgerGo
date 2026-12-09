package com.minuteburger.go.api.model;

import java.util.ArrayList;
import java.util.List;

/** GET /orders: newest first; pass nextCursor as `cursor` for the next page. */
public class OrderPage {
    public List<Order> items = new ArrayList<>();
    public Long nextCursor;
}
