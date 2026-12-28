package com.bheed.app;

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** The largest text the screens are laid out for, in percent of the normal size. */
    private static final int MAX_TEXT_ZOOM = 130;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // No bridge when the phone has no usable WebView.
        if (bridge == null || bridge.getWebView() == null) return;
        // The WebView enlarges text by the phone's font size setting, up to 200%. Follow it as far
        // as the layout holds, so buttons and the tab bar stay whole on every phone.
        WebSettings settings = bridge.getWebView().getSettings();
        settings.setTextZoom(Math.min(settings.getTextZoom(), MAX_TEXT_ZOOM));
    }
}
