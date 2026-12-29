plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.baselineprofile)
}

// a release input: the environment, else ~/.gradle/gradle.properties, never the repo (as apps/mobile/android/app/build.gradle)
fun releaseValue(name: String): String? =
    (providers.environmentVariable(name).orNull ?: providers.gradleProperty(name).orNull)?.takeIf { it.isNotBlank() }

// beta: a second app beside the current one. store: the current app's own id, for the day this replaces it
val channel = releaseValue("DUSK_ANDROID_CHANNEL") ?: "beta"
require(channel == "beta" || channel == "store") { "DUSK_ANDROID_CHANNEL must be beta or store, not $channel" }
val appId = if (channel == "beta") "bot.dusk.mobile.beta" else "bot.dusk.mobile"

// google-services.json is kept out of git. Without one that lists this app id the build has push off, and says so
val hasPush = file("google-services.json").let { it.exists() && Regex("\"package_name\"\\s*:\\s*\"${Regex.escape(appId)}\"").containsMatchIn(it.readText()) }
if (hasPush) apply(plugin = "com.google.gms.google-services")

// without all four values the release build is left unsigned
val uploadKeystore = releaseValue("ANDROID_UPLOAD_KEYSTORE_PATH")?.let(::file)?.takeIf { it.exists() }
val uploadAlias = releaseValue("ANDROID_UPLOAD_KEY_ALIAS")
val uploadStorePassword = releaseValue("ANDROID_UPLOAD_STORE_PASSWORD")
val uploadKeyPassword = releaseValue("ANDROID_UPLOAD_KEY_PASSWORD")
val uploadSigning = uploadKeystore != null && uploadAlias != null && uploadStorePassword != null && uploadKeyPassword != null

android {
    namespace = "bot.dusk.mobile"
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }
    defaultConfig {
        applicationId = appId
        minSdk = 29
        targetSdk = 36
        // an update installs over the last one only with a higher code
        versionCode = (releaseValue("DUSK_ANDROID_VERSION_CODE") ?: "2").toInt()
        versionName = releaseValue("DUSK_ANDROID_VERSION_NAME") ?: "0.2.0"
        buildConfigField("boolean", "PUSH", "$hasPush")
        // the APK people download carries phone processors only (DUSK_ANDROID_ABIS=arm64-v8a,armeabi-v7a)
        releaseValue("DUSK_ANDROID_ABIS")?.let { abis -> ndk { abiFilters += abis.split(',').map(String::trim) } }
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    signingConfigs {
        if (uploadSigning) create("upload") {
            storeFile = uploadKeystore
            storePassword = uploadStorePassword
            keyAlias = uploadAlias
            keyPassword = uploadKeyPassword
        }
    }
    // the app's name and its launcher shortcuts, which must name their own package
    sourceSets.getByName("main").res.srcDir("src/$channel/res")
    buildTypes {
        release {
            if (uploadSigning) signingConfig = signingConfigs.getByName("upload")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    testOptions { unitTests.isReturnDefaultValues = true }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

kotlin { jvmToolchain(21) }

baselineProfile {
    // the repo's root .gitignore drops every folder named release, so the profile lives under main where git keeps it
    mergeIntoMain = true
}

dependencies {
    implementation(project(":core"))
    implementation(platform(libs.compose.bom))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.viewmodel.navigation3)
    implementation(libs.androidx.lifecycle.process)
    implementation(libs.androidx.navigation3.runtime)
    implementation(libs.androidx.navigation3.ui)
    implementation(libs.androidx.material3.adaptive.navigation3)
    implementation(libs.compose.ui)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.camerax.camera2)
    implementation(libs.camerax.lifecycle)
    implementation(libs.camerax.view)
    implementation(libs.mlkit.barcode)
    implementation(libs.androidx.browser)
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)
    implementation(libs.markdown.m3)
    implementation(libs.markdown.code)
    implementation(libs.markdown.coil3)
    implementation(libs.telephoto.coil3)
    implementation(libs.telephoto.zoomable)
    implementation(libs.media3.exoplayer)
    implementation(libs.media3.ui.compose.material3)
    implementation(libs.haze)
    implementation(libs.haze.blur)
    implementation(libs.androidx.glance.appwidget)
    implementation(libs.androidx.work.runtime.ktx)
    debugImplementation(libs.compose.ui.tooling)
    // perf: baseline profile install, debug jank logging, compose ui tests
    implementation(libs.androidx.profileinstaller)
    "baselineProfile"(project(":baselineprofile"))
    debugImplementation(libs.androidx.metrics.performance)
    testImplementation(libs.junit)
    androidTestImplementation(platform(libs.compose.bom))
    androidTestImplementation(libs.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.test.ext.junit)
    debugImplementation(libs.compose.ui.test.manifest)
}
