@file:JvmName("ShikiCodeblocks")

package me.palmdevs.huecord.shikicodeblocks

import app.huecord.bridge.asDelegate
import app.huecord.plugins.plugin
import app.huecord.xposed.api.registerNativeMethod
import de.robv.android.xposed.XC_MethodHook

private const val CACHE_CAPACITY = 512

@Suppress("UNUSED")
val shikiCodeblocks = plugin {
    val cache = HighlightCache(CACHE_CAPACITY)
    var unhooks = emptyList<XC_MethodHook.Unhook>()
    var taps: CodeBlockTaps? = null

    start {
        val codeFont = codeFontOf(dexFinder)
        taps = runCatching {
            CodeBlockTaps(dexFinder) { block ->
                withAppActivity { activity -> activity.runOnUiThread { showCodeViewer(activity, block, codeFont) } }
            }
        }.onFailure { errors.tryEmit(it) }.getOrNull()

        unhooks = hookCodeStyle(dexFinder, cache, taps) + listOfNotNull(taps?.unhook)

        registerNativeMethod("palmdevs.shiki.put") { args ->
            val json by args.asDelegate().string()
            cache.putAll(json)
            null
        }

        registerNativeMethod("palmdevs.shiki.setOpenOnTap") { args ->
            val enabled by args.asDelegate().boolean()
            taps?.enabled = enabled
            null
        }

        registerNativeMethod("palmdevs.shiki.clear") {
            cache.clear()
            null
        }
    }

    stop {
        for (unhook in unhooks) unhook.unhook()
        unhooks = emptyList()
        taps?.enabled = false
        taps = null
        cache.clear()
    }
}
