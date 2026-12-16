import com.android.build.api.dsl.LibraryExtension
import com.android.build.api.variant.LibraryAndroidComponentsExtension
import groovy.json.JsonSlurper
import org.gradle.process.ExecOperations
import org.jetbrains.kotlin.gradle.dsl.KotlinAndroidProjectExtension
import java.io.File
import java.nio.file.FileSystems
import java.nio.file.Files
import java.util.concurrent.Callable
import javax.inject.Inject

plugins {
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.android) apply false
}

val compileSdkVer = libs.versions.compileSdk.get()
val minSdkVer = libs.versions.minSdk.get()
val javaVer = libs.versions.javaVersion.get()
val huecordApiDep = libs.huecord.api.get().toString()
val xposedApiDep = libs.xposed.api.get().toString()
val coroutinesDep = libs.kotlinx.coroutines.android.get().toString()
val androidLibraryPluginId = libs.plugins.android.library.get().pluginId

interface ExecOpsProvider {
    @get:Inject val execOps: ExecOperations
}

val rootExecOps = objects.newInstance<ExecOpsProvider>().execOps

val isWindows = System.getProperty("os.name").orEmpty().startsWith("Windows")

fun executableNames(name: String): List<String> =
    if (isWindows) listOf("$name.exe", "$name.cmd", "$name.bat") else listOf(name)

tasks.register<Delete>("clean") {
    group = "build"
    description = "Deletes the root build directory."
    delete(layout.buildDirectory)
}

val cleanTasks = Callable { rootProject.allprojects.mapNotNull { it.tasks.findByName("clean") } }

@Suppress("UNCHECKED_CAST")
fun parseJson(file: File) = JsonSlurper().parse(file) as Map<String, Any?>

@Suppress("UNCHECKED_CAST")
fun Map<String, Any?>.obj(key: String) = this[key] as? Map<String, Any?>

fun Map<String, Any?>.str(key: String) = this[key] as? String

data class PluginDef(val dir: File, val id: String, val version: String, val jarName: String?, val scriptName: String?)

val pluginRoots = listOf("plugins", "themes")

val pluginDefs = pluginRoots.flatMap { file(it).listFiles().orEmpty().sortedBy(File::getName) }
    .filter(File::isDirectory)
    .mapNotNull { dir ->
        val manifest = File(dir, "manifest.json").takeIf(File::isFile)?.let(::parseJson)
            ?: return@mapNotNull null
        val id = manifest.str("id") ?: return@mapNotNull null
        val version = manifest.str("version") ?: return@mapNotNull null
        val dist = manifest.obj("dist").orEmpty()
        PluginDef(dir, id, version, dist.obj("android")?.str("path"), dist.str("script"))
    }

data class JsTool(val kind: String, val exe: File) {
    val installCommand: List<String>
        get() = when (kind) {
            "bun" -> listOf(exe.absolutePath, "install", "--silent")
            "npm" -> listOf(exe.absolutePath, "install", "--no-audit", "--no-fund", "--silent")
            "deno" -> listOf(exe.absolutePath, "install", "--quiet")
            else -> error("Unknown JS tool: $kind")
        }

    fun buildCommand(args: List<String>): List<String> = when (kind) {
        "npm" -> listOf(exe.absolutePath, "run", "build", "--") + args

        "bun" -> listOf(exe.absolutePath, "--bun", "run", "build") + args

        "deno" -> listOf(
            exe.absolutePath,
            "run",
            "-A",
            "node_modules/@huecord/plugin-cli/bin/huecord-plugin.js",
            "build",
        ) + args

        else -> error("Unknown JS tool: $kind")
    }

    val path: String
        get() = exe.parentFile.absolutePath + File.pathSeparator + System.getenv("PATH").orEmpty()
}

fun requireJsTool(): JsTool = findJsTool() ?: throw GradleException(
    "No JS toolchain found (bun, npm, deno). Install Node >= 22.18, Bun or Deno 2, " +
        "or pass -PjsTool=/-PjsToolPath=. If a sandboxed IDE (Flatpak) or container started the " +
        "Gradle daemon, it may not see the tools in your home directory: run `./gradlew --stop` " +
        "and build again, or build with --no-daemon.",
)

fun findJsTool(): JsTool? {
    val kindOverride = findProperty("jsTool") as String?
    val pathOverride = (findProperty("jsToolPath") as String?) ?: System.getenv("BUN")
    if (!pathOverride.isNullOrBlank()) {
        val exe = File(pathOverride).takeIf(File::isFile) ?: return null
        return JsTool(kindOverride ?: exe.name.substringBefore('.'), exe)
    }

    val homes = buildSet {
        System.getProperty("user.home")?.let(::add)
        System.getenv("HOME")?.let(::add)
        System.getProperty("user.name")?.let { user ->
            add("/home/$user")
            add("/var/home/$user")
        }
    }
    val pathDirs = System.getenv("PATH").orEmpty().split(File.pathSeparator).filter(String::isNotEmpty)

    fun candidatesFor(kind: String): List<File> = buildList {
        val names = executableNames(kind)
        pathDirs.forEach { dir -> names.forEach { add(File(dir, it)) } }
        when (kind) {
            "bun" -> homes.forEach { home -> names.forEach { add(File(home, ".bun/bin/$it")) } }

            "npm" -> homes.forEach { home ->
                File(home, ".nvm/versions/node").listFiles()
                    ?.sortedDescending()
                    ?.forEach { add(File(it, "bin/npm")) }
            }

            "deno" -> homes.forEach { home -> names.forEach { add(File(home, ".deno/bin/$it")) } }
        }
        add(File("/usr/local/bin/$kind"))
        add(File("/opt/homebrew/bin/$kind"))
    }

    val kinds = kindOverride?.let(::listOf) ?: listOf("bun", "npm", "deno")
    return kinds.firstNotNullOfOrNull { kind ->
        candidatesFor(kind).firstOrNull(File::isFile)?.let { JsTool(kind, it) }
    }
}

configure(subprojects.filter { project -> pluginRoots.any { project.path.startsWith(":$it:") } }) {
    pluginManager.apply(androidLibraryPluginId)

    extensions.configure<LibraryExtension> {
        namespace = "huecord.plugin." + name.replace(Regex("[^A-Za-z0-9]"), "_")
        compileSdk = compileSdkVer.toInt()
        defaultConfig { minSdk = minSdkVer.toInt() }
        compileOptions {
            sourceCompatibility = JavaVersion.toVersion(javaVer)
            targetCompatibility = JavaVersion.toVersion(javaVer)
        }
        sourceSets {
            named("main") { kotlin.directories += "src/main/kotlin" }
        }
    }

    extensions.configure<KotlinAndroidProjectExtension> {
        jvmToolchain(javaVer.toInt())
    }

    tasks.configureEach {
        if (name.contains("Lint") || name.startsWith("lint")) enabled = false
    }

    dependencies {
        add("compileOnly", huecordApiDep)
        add("compileOnly", xposedApiDep)
        add("compileOnly", coroutinesDep)
    }

    val androidExt = extensions.getByType<LibraryExtension>()
    val sdkDirProvider = extensions.getByType<LibraryAndroidComponentsExtension>().sdkComponents.sdkDirectory
    val execOps = objects.newInstance<ExecOpsProvider>().execOps

    tasks.register("dexJar") {
        group = "huecord"
        description = "Compiles this plugin into a DEX-containing JAR loadable by DexClassLoader."
        dependsOn("compileReleaseKotlin", "compileReleaseJavaWithJavac")
        mustRunAfter(cleanTasks)

        val classDirs = files(
            layout.buildDirectory.dir("intermediates/built_in_kotlinc/release/compileReleaseKotlin/classes"),
            layout.buildDirectory.dir("tmp/kotlin-classes/release"),
            layout.buildDirectory.dir("intermediates/javac/release/classes"),
        )
        inputs.files(classDirs).withPropertyName("classDirs").optional()

        val resources = fileTree("src/main/resources")
        inputs.files(resources).withPropertyName("resources").optional()

        val outJar = layout.buildDirectory.file("outputs/plugin/plugin.jar")
        val argFile = layout.buildDirectory.file("tmp/dexJar/inputs.txt")
        outputs.file(outJar).withPropertyName("dexJar")

        val buildToolsVersion = androidExt.buildToolsVersion
        val d8Name = if (isWindows) "d8.bat" else "d8"

        doLast {
            val classFiles = classDirs.asFileTree.matching { include("**/*.class") }.files
            if (classFiles.isEmpty()) error("No compiled classes found to dex in $path.")

            val sdkDir = sdkDirProvider.get().asFile
            val d8 = File(sdkDir, "build-tools").listFiles()
                ?.sortedByDescending(File::getName)
                ?.map { File(it, d8Name) }
                ?.firstOrNull(File::isFile)
                ?: file("$sdkDir/build-tools/$buildToolsVersion/$d8Name")
            val androidJar = file("$sdkDir/platforms/android-$compileSdkVer/android.jar")
            require(d8.exists()) { "d8 not found at $d8" }
            require(androidJar.exists()) { "android.jar not found at $androidJar" }

            val out = outJar.get().asFile
            out.parentFile.mkdirs()
            val inputs = argFile.get().asFile
            inputs.parentFile.mkdirs()
            inputs.writeText(classFiles.joinToString("\n", postfix = "\n") { it.absolutePath })
            execOps.exec {
                commandLine(
                    d8.absolutePath,
                    "--min-api",
                    minSdkVer,
                    "--lib",
                    androidJar.absolutePath,
                    "--output",
                    out.absolutePath,
                    "@${inputs.absolutePath}",
                )
            }

            if (!resources.isEmpty) {
                FileSystems.newFileSystem(out.toPath()).use { jar ->
                    resources.visit {
                        val target = jar.getPath(relativePath.pathString)
                        if (isDirectory) {
                            Files.createDirectories(target)
                        } else {
                            Files.copy(file.toPath(), target)
                        }
                    }
                }
            }

            logger.lifecycle("Dexed $path -> ${out.relativeTo(rootProject.projectDir)}")
        }
    }
}

val jsConfigFiles = files(
    "package.json",
    "tsconfig.base.json",
    "biome.json",
    "bun.lock",
    "bun.lockb",
    "package-lock.json",
    "deno.lock",
)

val installJs = tasks.register("installJs") {
    group = "huecord"
    description = "Installs the JS dependencies needed to build plugin bundles."
    mustRunAfter(cleanTasks)

    inputs.files(jsConfigFiles).withPropertyName("config")
    val stamp = layout.buildDirectory.file("tmp/installJs.stamp")
    outputs.file(stamp).withPropertyName("stamp")
    outputs.upToDateWhen { File(rootDir, "node_modules").isDirectory }

    doLast {
        val tool = requireJsTool()
        logger.lifecycle("Installing JS dependencies with ${tool.kind} (${tool.exe})")
        rootExecOps.exec {
            workingDir = rootDir
            environment("PATH", tool.path)
            commandLine(tool.installCommand)
        }
        stamp.get().asFile.apply { parentFile.mkdirs() }.writeText(tool.kind)
    }
}

val buildJs = tasks.register("buildJs") {
    group = "huecord"
    description = "Builds every plugin's JS bundle via the huecord-plugin CLI."
}

val jsDev = providers.gradleProperty("dev").map { it != "false" }.orElse(false)

fun taskSuffix(dirName: String): String = dirName.split(Regex("[^A-Za-z0-9]")).filter(String::isNotEmpty)
    .joinToString("") { it.replaceFirstChar(Char::uppercase) }

val buildJsTasks = pluginDefs.filter { it.scriptName != null }.associate { def ->
    val name = def.dir.name
    val task = tasks.register("buildJs${taskSuffix(name)}") {
        group = "huecord"
        description = "Builds the JS bundle of '${def.id}' via the huecord-plugin CLI."
        dependsOn(installJs)
        mustRunAfter(cleanTasks)

        inputs.files(jsConfigFiles).withPropertyName("config")
        inputs.property("dev", jsDev)
        inputs.files(fileTree(def.dir) { exclude("build/**", "src/**") }).withPropertyName("sources")
        val bundle = File(def.dir, "build/js")
        outputs.dir(bundle).withPropertyName("bundle")

        doLast {
            val tool = requireJsTool()
            val dev = jsDev.get()
            logger.lifecycle("Building $name's ${if (dev) "dev " else ""}JS bundle with ${tool.kind} (${tool.exe})")
            rootExecOps.exec {
                workingDir = rootDir
                environment("PATH", tool.path)
                val args = listOf("--plugins-dir", def.dir.parentFile.name, name)
                commandLine(tool.buildCommand(args + listOfNotNull("--dev".takeIf { dev })))
            }
            if (!File(bundle, "index.js").isFile) {
                throw GradleException("JS build produced no bundle for ${def.id}")
            }
        }
    }
    buildJs.configure { dependsOn(task) }
    def.dir to task
}

val cleanDist = tasks.register<Delete>("cleanDist") {
    group = "huecord"
    description = "Deletes packaged plugin archives so their digests are regenerated."
    delete(layout.buildDirectory.dir("dist"))
    outputs.upToDateWhen { false }
}

val packageAllPlugins = tasks.register("packageAllPlugins") {
    group = "huecord"
    description = "Builds and packages every plugin into build/dist/<id>@<version>.zip."
}

pluginDefs.forEach { (dir, id, version, jarName, scriptName) ->
    val pkg = tasks.register<Zip>("package${taskSuffix(dir.name)}") {
        group = "huecord"
        description = "Packages '$id' into a distributable ZIP."
        dependsOn(cleanDist)
        buildJsTasks[dir]?.let { dependsOn(it) }
        mustRunAfter(cleanTasks)

        from(File(dir, "manifest.json"))

        if (jarName != null && File(dir, "src/main").isDirectory) {
            val nativePath = ":${dir.parentFile.name}:${dir.name}"
            dependsOn("$nativePath:dexJar")
            from(provider { project(nativePath).tasks.named("dexJar").get().outputs.files.singleFile }) {
                rename { jarName }
            }
        }

        if (scriptName != null) {
            from(File(dir, "build/js")) {
                include("index.js")
                rename { scriptName }
            }
        }

        val assets = File(dir, "assets")
        if (assets.isDirectory) from(assets) { into("assets") }

        archiveFileName.set("$id@$version.zip")
        destinationDirectory.set(layout.buildDirectory.dir("dist"))
        doLast { logger.lifecycle("Packaged $id -> ${archiveFile.get().asFile.relativeTo(rootDir)}") }
    }

    packageAllPlugins.configure { dependsOn(pkg) }
}
