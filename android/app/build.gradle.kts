plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

/** Lê uma configuração do gradle.properties (ou -P) e devolve como literal Java para o BuildConfig */
fun prop(name: String, default: String = "") = "\"${(findProperty(name) as String?) ?: default}\""

android {
    namespace = "com.kliq.manager"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.kliq.manager"
        minSdk = 26
        targetSdk = 36
        versionCode = 5
        versionName = "0.2.3"

        buildConfigField("String", "API_URL", prop("kliq.apiUrl", "http://10.0.2.2:3000/api"))
        buildConfigField("String", "WEB_URL", prop("kliq.webUrl", "http://localhost:5173"))
        buildConfigField("String", "STRIPE_KEY", prop("kliq.stripeKey"))
        buildConfigField("String", "FIREBASE_PROJECT_ID", prop("kliq.firebaseProjectId"))
        buildConfigField("String", "FIREBASE_SENDER_ID", prop("kliq.firebaseSenderId"))
        buildConfigField("String", "FIREBASE_APP_ID", prop("kliq.firebaseAppId"))
        buildConfigField("String", "FIREBASE_API_KEY", prop("kliq.firebaseApiKey"))
        buildConfigField("boolean", "BILLING_ENFORCED", (findProperty("kliq.billingEnforced") as String? ?: "false"))
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)

    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.graphics)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    implementation(libs.compose.material.icons)
    debugImplementation(libs.compose.ui.tooling)

    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.okhttp)
    implementation(libs.zxing.core)
    implementation(libs.stripe.android)
    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)
    implementation(libs.kotlinx.coroutines.play.services)

    testImplementation(libs.junit)
}
