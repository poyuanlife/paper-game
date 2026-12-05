package io.github.poyuanlife.papergame;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Google Play 付款（一次買斷、解鎖全部遊戲）。
 * 只有一個商品：PRODUCT（一次性、不可消耗）。付款資料由 Google Play 處理，App 拿不到。
 * JS 端：Capacitor.Plugins.Billing.product() / buy() / owned()
 */
@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin {
    static final String PRODUCT = "unlock_all";

    private BillingClient client;
    private ProductDetails details;
    private PluginCall buyCall;   // 等付款結果的那一次 buy()

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
            .setListener(this::onPurchases)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    /** 連上 Google Play 之後才執行 run；連不上就回報錯誤 */
    private void ready(PluginCall call, Runnable run) {
        if (client.isReady()) { run.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) run.run();
                else call.reject("setup:" + r.getResponseCode() + " " + r.getDebugMessage());
            }
            @Override public void onBillingServiceDisconnected() { }
        });
    }

    private void loadDetails(PluginCall call, Runnable then) {
        if (details != null) { then.run(); return; }
        QueryProductDetailsParams p = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build()))
            .build();
        client.queryProductDetailsAsync(p, (r, res) -> {
            List<ProductDetails> list = res.getProductDetailsList();
            if (r.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null && !list.isEmpty()) {
                details = list.get(0); then.run();
            } else call.reject("product:" + r.getResponseCode() + " " + r.getDebugMessage());
        });
    }

    /** 商品價格（依玩家所在國家，Google Play 已經排好格式，例如 NT$170） */
    @PluginMethod
    public void product(PluginCall call) {
        ready(call, () -> loadDetails(call, () -> {
            JSObject o = new JSObject();
            ProductDetails.OneTimePurchaseOfferDetails d = details.getOneTimePurchaseOfferDetails();
            o.put("price", d != null ? d.getFormattedPrice() : "");
            o.put("title", details.getName());
            call.resolve(o);
        }));
    }

    /** 這個 Google 帳號有沒有買過（換手機、重裝 App 也找得回來） */
    @PluginMethod
    public void owned(PluginCall call) {
        ready(call, () -> client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
            (r, purchases) -> {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject("owned:" + r.getResponseCode()); return; }
                JSObject o = new JSObject();
                o.put("owned", handle(purchases));
                o.put("pending", hasPending(purchases));
                call.resolve(o);
            }));
    }

    /** 叫出 Google Play 的付款畫面；結果在 onPurchases 回傳 */
    @PluginMethod
    public void buy(PluginCall call) {
        ready(call, () -> loadDetails(call, () -> getActivity().runOnUiThread(() -> {
            if (buyCall != null) buyCall.reject("replaced");
            buyCall = call;
            List<BillingFlowParams.ProductDetailsParams> list = new ArrayList<>();
            list.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).build());
            BillingResult r = client.launchBillingFlow(getActivity(), BillingFlowParams.newBuilder().setProductDetailsParamsList(list).build());
            if (r.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) { buyCall = null; JSObject o = new JSObject(); o.put("result", "owned"); call.resolve(o); }
            else if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { buyCall = null; call.reject("launch:" + r.getResponseCode() + " " + r.getDebugMessage()); }
        })));
    }

    private void onPurchases(BillingResult r, List<Purchase> purchases) {
        int code = r.getResponseCode();
        String result;
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) result = handle(purchases) ? "owned" : (hasPending(purchases) ? "pending" : "none");
        else if (code == BillingClient.BillingResponseCode.USER_CANCELED) result = "cancel";
        else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) result = "owned";
        else result = "error:" + code;
        JSObject o = new JSObject(); o.put("result", result);
        if (buyCall != null) { buyCall.resolve(o); buyCall = null; }
        else notifyListeners("purchase", o);   // 例如之前「待付款」的購買後來完成了
    }

    /** 買到了就確認（3 天內沒確認 Google 會自動退款）；回傳是否已經擁有 */
    private boolean handle(List<Purchase> purchases) {
        boolean owned = false;
        if (purchases == null) return false;
        for (Purchase p : purchases) {
            if (!p.getProducts().contains(PRODUCT) || p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
            owned = true;
            if (!p.isAcknowledged()) client.acknowledgePurchase(
                AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), x -> { });
        }
        return owned;
    }

    private boolean hasPending(List<Purchase> purchases) {
        if (purchases == null) return false;
        for (Purchase p : purchases) if (p.getProducts().contains(PRODUCT) && p.getPurchaseState() == Purchase.PurchaseState.PENDING) return true;
        return false;
    }
}
