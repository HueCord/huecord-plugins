@file:JvmName("MentionAvatars")

package me.palmdevs.huecord.mentionavatars

import app.huecord.plugins.plugin

/** Rounds mention icons and makes them load. */
@Suppress("UNUSED")
val mentionAvatars = plugin {
    var hooks: IconHooks? = null

    start {
        hooks = IconHooks(dexFinder)
    }

    stop {
        hooks?.dispose()
        hooks = null
    }
}
