package com.minuteburger.go.api.model;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Dashboard {
    public int totalOrders;
    public Map<String, Integer> ordersByStatus = new HashMap<>();
    public int totalProducts;
    public int unavailableItems;
    public List<Order> latestOrders = new ArrayList<>();
}
