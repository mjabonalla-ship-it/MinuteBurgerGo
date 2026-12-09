package com.minuteburger.go.api.model;

public class Category {
    public int id;
    public String name;
    public int sortOrder;

    @Override public String toString() { return name; }
}
