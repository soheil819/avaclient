package com.avatun.mobile

internal data class OcTrafficSample(val atMs: Long, val up: Long, val down: Long) {
    fun rateSince(previous: OcTrafficSample): OcTrafficRate? {
        if (atMs <= previous.atMs || previous.up < 0L || previous.down < 0L ||
            up < previous.up || down < previous.down) return null
        val seconds = (atMs - previous.atMs) / 1000.0
        return OcTrafficRate((up - previous.up) / seconds, (down - previous.down) / seconds)
    }
}

internal data class OcTrafficRate(val up: Double, val down: Double)
