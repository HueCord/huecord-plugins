package me.palmdevs.huecord.shikicodeblocks

import android.text.style.ForegroundColorSpan
import app.huecord.xposed.api.DexFinder
import java.lang.reflect.Method
import java.lang.reflect.Modifier

private val Providers = listOf(
    "default",
    "keyword",
    "literal",
    "comment",
    "generics",
    "types",
    "identifier",
    "params",
    "addition",
    "deletion",
)

internal const val BACKGROUND_CODE = 0
internal const val TEXT_CODE = 1

internal class DiscordPalette(dexFinder: DexFinder, codeStyle: Class<*>) {
    private val providers: List<Any>
    private val provide: Method

    init {
        val providersClass = dexFinder.findClass {
            matcher { addUsingString(TO_STRING_PREFIX) }
        } ?: error("CodeStyleProviders not found")
        val instance = codeStyle.declaredFields
            .single { Modifier.isStatic(it.modifiers) && it.type == providersClass }
            .apply { isAccessible = true }
            .get(null)!!

        val text = instance.toString()
        val byName = providersClass.declaredFields
            .filter { !Modifier.isStatic(it.modifiers) }
            .onEach { it.isAccessible = true }
            .map { it.get(instance)!! }
            .associateBy { provider ->
                Regex("""(\w+)StyleProvider=${Regex.escape(provider.toString())}""").find(text)!!.groupValues[1]
            }

        providers = Providers.map { byName[it] ?: error("No $it style provider in$text") }
        provide = providers.first().javaClass.declaredMethods
            .single { it.parameterCount == 1 && List::class.java.isAssignableFrom(it.returnType) }
            .apply { isAccessible = true }
    }

    fun of(rc: Any, background: Int): IntArray {
        val colors = IntArray(providers.size + 1)
        colors[BACKGROUND_CODE] = background
        for ((i, provider) in providers.withIndex()) colors[i + 1] = colorOf(provider, rc) ?: colors[TEXT_CODE]
        return colors
    }

    private fun colorOf(provider: Any, rc: Any) = (provide.invoke(provider, rc) as List<*>)
        .firstNotNullOfOrNull { (it as? ForegroundColorSpan)?.foregroundColor }

    private companion object {
        const val TO_STRING_PREFIX = "CodeStyleProviders(defaultStyleProvider="
    }
}

internal fun IntArray.resolve(color: Int): Int =
    if (color ushr 24 == 0x01 && color and 0x00FFFF00 == 0) getOrElse(color and 0xFF) { color } else color
