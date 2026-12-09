package com.minuteburger.go.api;

import com.google.gson.JsonObject;
import com.minuteburger.go.api.model.AuthResponse;
import com.minuteburger.go.api.model.Cart;
import com.minuteburger.go.api.model.Category;
import com.minuteburger.go.api.model.Dashboard;
import com.minuteburger.go.api.model.Order;
import com.minuteburger.go.api.model.OrderPage;
import com.minuteburger.go.api.model.Product;
import com.minuteburger.go.api.model.Requests;
import com.minuteburger.go.api.model.StoreSettings;
import com.minuteburger.go.api.model.Tokens;
import com.minuteburger.go.api.model.UploadResult;
import com.minuteburger.go.api.model.User;

import java.util.List;
import java.util.Map;

import okhttp3.MultipartBody;

import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.DELETE;
import retrofit2.http.GET;
import retrofit2.http.Multipart;
import retrofit2.http.PATCH;
import retrofit2.http.POST;
import retrofit2.http.PUT;
import retrofit2.http.Part;
import retrofit2.http.Path;
import retrofit2.http.Query;

/** The Minute Burger Go backend, /api/v1. */
public interface ApiService {

    // Auth
    @POST("auth/register") Call<AuthResponse> register(@Body Requests.Register body);
    @POST("auth/token") Call<AuthResponse> signIn(@Body Requests.Login body);
    @POST("auth/token/refresh") Call<Tokens> refresh(@Body Requests.Refresh body);
    @POST("auth/token/revoke") Call<Void> revoke(@Body Requests.Refresh body);

    // Profile
    @GET("me") Call<User> me();
    /** Partial update: only the fields present are changed; JSON null clears phone or avatarUrl. */
    @PATCH("me") Call<User> updateMe(@Body JsonObject changes);
    @PUT("me/password") Call<Void> changePassword(@Body Requests.ChangePassword body);

    // Photos from the phone: profile pictures and product photos.
    @Multipart @POST("uploads/images") Call<UploadResult> uploadImage(@Part MultipartBody.Part file);

    // Menu and store
    @GET("categories") Call<List<Category>> categories();
    @GET("products") Call<List<Product>> products(@Query("categoryId") Integer categoryId,
                                                  @Query("available") Boolean available,
                                                  @Query("search") String search);
    @GET("products/{id}") Call<Product> product(@Path("id") long id);
    @GET("store") Call<StoreSettings> store();

    // Cart (customers)
    @GET("cart") Call<Cart> cart();
    @PUT("cart/items/{productId}") Call<Cart> setCartQuantity(@Path("productId") long productId, @Body Requests.Quantity body);
    @DELETE("cart/items/{productId}") Call<Void> removeFromCart(@Path("productId") long productId);

    // Orders
    @POST("orders") Call<Order> placeOrder(@Body Requests.PlaceOrder body);
    @GET("orders") Call<OrderPage> orders(@Query("status") String status, @Query("limit") Integer limit, @Query("cursor") Long cursor);
    @GET("orders/summary") Call<Map<String, Integer>> orderSummary();
    @GET("orders/{id}") Call<Order> order(@Path("id") long id);
    @PATCH("orders/{id}/status") Call<Order> changeStatus(@Path("id") long id, @Body Requests.Status body);

    // Admin
    @GET("dashboard") Call<Dashboard> dashboard();
    @POST("products") Call<Product> createProduct(@Body JsonObject product);
    @PATCH("products/{id}") Call<Product> updateProduct(@Path("id") long id, @Body JsonObject changes);
    @DELETE("products/{id}") Call<Void> deleteProduct(@Path("id") long id);
}
