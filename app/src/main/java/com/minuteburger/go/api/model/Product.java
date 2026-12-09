package com.minuteburger.go.api.model;

/** A menu item. Prices are strings with two decimals ("99.00"). */
public class Product {
    public long id;
    public int categoryId;
    public String category;
    public String name;
    public String description;
    public String price;
    public String imageUrl;
    public boolean isAvailable;
}
