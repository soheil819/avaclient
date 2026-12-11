package com.avatun.mobile

internal object MmdSshNative {
    init { System.loadLibrary("avammdssh") }

    private external fun nativeVersion(): String
    private external fun nativeDiscover(fd: Int, host: String): String?
    private external fun nativeOpen(fd: Int, host: String, username: ByteArray, password: ByteArray, pin: String, token: String): Long
    private external fun nativePort(id: Long): Int
    private external fun nativeRunning(id: Long): Boolean
    private external fun nativeClose(id: Long)

    fun version(): String = nativeVersion()
    fun discover(fd: Int, host: String): String =
        nativeDiscover(fd, host) ?: error("E_MMD_SSH_HANDSHAKE")
    fun open(fd: Int, host: String, username: String, password: String, pin: String, token: String): Session {
        val secret = password.toByteArray(Charsets.UTF_8)
        val id = try { nativeOpen(fd, host, username.toByteArray(Charsets.UTF_8), secret, pin, token) }
            finally { secret.fill(0) }
        if (id <= 0) error(when(id) {
            -1L -> "E_MMD_SSH_PROFILE"
            -2L -> "E_MMD_SSH_NETWORK"
            -3L -> "E_MMD_SSH_HOST_KEY"
            -4L -> "E_MMD_SSH_AUTH"
            -5L -> "E_MMD_SSH_HANDSHAKE"
            else -> "E_MMD_SSH_RUNTIME"
        })
        return Session(id)
    }

    class Session internal constructor(private val id: Long) {
        fun port(): Int = nativePort(id)
        fun running(): Boolean = nativeRunning(id)
        fun close() = nativeClose(id)
    }
}
