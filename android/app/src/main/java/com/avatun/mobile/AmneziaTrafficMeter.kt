package com.avatun.mobile

/** Computes per-tunnel byte rates from the backend's cumulative peer transfer counters. */
internal class AmneziaTrafficMeter {
    data class Rate(val at: Long, val up: Double, val down: Double)
    private data class Counters(val at: Long, val tx: Long, val rx: Long)
    private var last: Counters? = null

    fun reset() { last = null }

    fun sample(at: Long, tx: Long, rx: Long): Rate? {
        if (tx < 0 || rx < 0) {
            reset()
            return null
        }
        val prior = last
        if (prior != null && at <= prior.at) return null
        last = Counters(at, tx, rx)
        if (prior == null || tx < prior.tx || rx < prior.rx) return null
        val elapsed = at - prior.at
        return Rate(at, (tx - prior.tx) * 1000.0 / elapsed, (rx - prior.rx) * 1000.0 / elapsed)
    }
}
