import groovy.json.JsonSlurper
plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
// Lo propio de cada app esta en ficha.json: nombre, identificador y version. El resto es comun a todas.
val ficha = JsonSlurper().parse(rootProject.file("ficha.json")) as Map<*, *>
android {
    namespace = "app.ayudante"
    compileSdk = 36
    defaultConfig {
        applicationId = ficha["id"] as String
        minSdk = 26
        targetSdk = 36
        versionCode = ficha["version"] as Int
        versionName = ficha["version"].toString()
        manifestPlaceholders["nombre"] = ficha["nombre"] as String
        ndk { abiFilters += (System.getenv("ABIS") ?: "arm64-v8a").split(",") }
    }
    buildTypes { release { isMinifyEnabled = false } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    lint { abortOnError = false; checkReleaseBuilds = false }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    implementation("com.google.ai.edge.litertlm:litertlm-android:0.21.0")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
}
