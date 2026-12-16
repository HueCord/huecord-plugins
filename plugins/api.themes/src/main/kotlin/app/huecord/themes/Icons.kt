package app.huecord.themes

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import app.huecord.Logger
import app.huecord.xposed.api.DexFinder
import de.robv.android.xposed.XC_MethodHook
import org.luckypray.dexkit.wrap.DexMethod
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

internal fun normalizeDrawableName(name: String): String = name.lowercase(Locale.ROOT).replace('-', '_')

internal fun drawableNameOfSource(source: String): String? {
    if (source.isEmpty()) return null

    val scheme = source.substringBefore("://", "")
    if (scheme.isEmpty()) {
        if (':' in source) return null
        return normalizeDrawableName(source)
    }

    if (scheme != "file") return null

    val segments = source.substringAfter("://").split('/')
    if (segments.size < 2) return null
    if (!segments[segments.size - 2].startsWith("drawable")) return null

    return normalizeDrawableName(segments.last().substringBeforeLast('.'))
}

internal class IconOverrides(drawables: Map<String, String>) {
    private val files = drawables.mapKeys { normalizeDrawableName(it.key) }

    private val resolved = ConcurrentHashMap<String, String>()

    fun fileFor(source: String): File? {
        val path = resolved.getOrPut(source) {
            val file = drawableNameOfSource(source)?.let(files::get)?.let(::File)
            if (file?.isFile == true) file.absolutePath else ""
        }
        return if (path.isEmpty()) null else File(path)
    }

    fun isEmpty() = files.isEmpty()
}

internal fun hookImageSources(
    dexFinder: DexFinder,
    overrides: () -> IconOverrides?,
    log: Logger,
): List<XC_MethodHook.Unhook> {
    val unhooks = mutableListOf<XC_MethodHook.Unhook>()

    val getResourceDrawable = runCatching {
        dexFinder.findMethod {
            matcher {
                paramTypes(Context::class.java.name, String::class.java.name)
                returnType(Drawable::class.java.name)
                addInvoke(
                    $$"Landroid/content/res/Resources;->getDrawable(ILandroid/content/res/Resources$Theme;)Landroid/graphics/drawable/Drawable;",
                )
            }
        } ?: error("not found")
    }.onFailure {
        log.w(
            "ResourceDrawableIdHelper.getResourceDrawable not found, native icon overrides won't apply: ${it.message}",
        )
    }
        .getOrNull() ?: return unhooks

    unhooks += getResourceDrawable.hookBefore {
        val icons = overrides() ?: return@hookBefore
        val context = args[0] as? Context ?: return@hookBefore
        val name = args[1] as? String ?: return@hookBefore
        val file = icons.fileFor(name) ?: return@hookBefore
        BitmapFactory.decodeFile(file.absolutePath)?.let { result = BitmapDrawable(context.resources, it) }
    }

    runCatching {
        val getResourceDrawableUri = dexFinder.findMethod {
            matcher {
                declaredClass(getResourceDrawable.declaringClass.name)
                paramTypes(Context::class.java.name, String::class.java.name)
                returnType(Uri::class.java.name)
            }
        } ?: error("ResourceDrawableIdHelper.getResourceDrawableUri not found")

        val imageSource = dexFinder.findClass {
            matcher {
                addField { type(Uri::class.java.name) }
                addMethod {
                    name("<init>")
                    addInvoke(DexMethod(getResourceDrawableUri).serialize())
                }
            }
        } ?: error("ImageSource not found")

        val source = imageSource.declaredFields.single { it.type == String::class.java }.apply { isAccessible = true }
        val uri = imageSource.declaredFields.single { it.type == Uri::class.java }.apply { isAccessible = true }

        unhooks += imageSource.declaredConstructors.maxBy { it.parameterCount }.hookAfter {
            val icons = overrides() ?: return@hookAfter
            val name = source.get(thisObject) as? String ?: return@hookAfter
            icons.fileFor(name)?.let { uri.set(thisObject, Uri.fromFile(it)) }
        }
    }.onFailure { log.w("ImageSource not hooked: ${it.message}") }

    return unhooks
}
