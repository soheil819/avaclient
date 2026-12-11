package com.avatun.mobile

/** Xray's per-TUN cumulative counters; accessed from the MMD SSH VPN worker only. */
internal class MmdSshTrafficMeter {
    data class Rate(val at: Long, val up: Double, val down: Double)
    private data class Counters(val at: Long, val up: Long, val down: Long)
    private var previous: Counters? = null

    fun reset() { previous = null }

    fun sample(at: Long, up: Long, down: Long): Rate? {
        if (at < 0L || up < 0L || down < 0L) {
            reset()
            return null
        }
        val before = previous
        previous = Counters(at, up, down)
        if (before == null || at <= before.at || up < before.up || down < before.down) return null
        val elapsed = (at - before.at) / 1000.0
        return Rate(at, (up - before.up) / elapsed, (down - before.down) / elapsed)
    }
}
