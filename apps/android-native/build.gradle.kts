plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.android.test) apply false
    alias(libs.plugins.baselineprofile) apply false
    id("com.google.gms.google-services") version "4.4.4" apply false
}

// push needs the shipped Firebase project's google-services.json beside the app module; it is never committed
project(":app") {
    pluginManager.withPlugin("com.android.application") {
        if (file("google-services.json").exists()) pluginManager.apply("com.google.gms.google-services")
    }
}
