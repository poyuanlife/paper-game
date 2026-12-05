package io.github.poyuanlife.papergame;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BillingPlugin.class);   // Google Play 付款（自己寫的外掛，要在 super.onCreate 之前登記）
        super.onCreate(savedInstanceState);
    }
}
