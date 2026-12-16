@file:JvmName("WhoReacted")

package me.palmdevs.huecord.whoreacted

import app.huecord.bridge.asDelegate
import app.huecord.plugins.plugin
import app.huecord.xposed.api.registerNativeMethod

@Suppress("UNUSED")
val whoReacted = plugin {
    var hooks: ReactionHooks? = null

    start {
        hooks = ReactionHooks(dexFinder)

        registerNativeMethod("palmdevs.who-reacted.put") { args ->
            val json by args.asDelegate().string()
            hooks?.put(json)
            null
        }

        registerNativeMethod("palmdevs.who-reacted.shown") {
            hooks?.shownKeys() ?: "[]"
        }

        registerNativeMethod("palmdevs.who-reacted.clear") {
            hooks?.clear()
            null
        }
    }

    stop {
        hooks?.dispose()
        hooks = null
    }
}
