# Métodos chamados pelo JavaScript da WebView (NyxAvplay, NyxShell): o R8 não os vê em uso.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
