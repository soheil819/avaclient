//go:build android

package main

/*
#include <stdint.h>
*/
import "C"

import (
	"avaclient/mmdssh"
	"sync"
	"sync/atomic"
	"unsafe"
)

var counter atomic.Int64
var sessions sync.Map

//export AvaMmdDiscover
func AvaMmdDiscover(fd C.int, host, out *C.char) C.int {
	pin, e := mmdssh.Discover(int(fd), C.GoString(host))
	if e != nil || len(pin) != 50 {
		return -1
	}
	dst := unsafe.Slice((*byte)(unsafe.Pointer(out)), 51)
	copy(dst, pin)
	dst[50] = 0
	return 0
}

//export AvaMmdOpen
func AvaMmdOpen(fd C.int, host *C.char, user, pass unsafe.Pointer, userlen, passlen C.int, pin, token *C.char) C.int64_t {
	if userlen < 1 || userlen > 255 || passlen < 1 || passlen > 512 {
		return -1
	}
	u := C.GoBytes(user, userlen)
	p := C.GoBytes(pass, passlen)
	defer clear(p)
	s, e := mmdssh.Open(int(fd), C.GoString(host), string(u), string(p), C.GoString(pin), C.GoString(token))
	if e != nil {
		switch e.Error() {
		case "E_MMD_SSH_PROFILE":
			return -1
		case "E_MMD_SSH_NETWORK":
			return -2
		case "E_MMD_SSH_HOST_KEY":
			return -3
		case "E_MMD_SSH_AUTH":
			return -4
		case "E_MMD_SSH_HANDSHAKE":
			return -5
		default:
			return -6
		}
	}
	id := counter.Add(1)
	sessions.Store(id, s)
	return C.int64_t(id)
}
func session(id C.int64_t) (*mmdssh.Session, bool) {
	s, ok := sessions.Load(int64(id))
	if !ok {
		return nil, false
	}
	return s.(*mmdssh.Session), true
}

//export AvaMmdPort
func AvaMmdPort(id C.int64_t) C.int {
	if s, ok := session(id); ok {
		return C.int(s.Port())
	}
	return -1
}

//export AvaMmdRunning
func AvaMmdRunning(id C.int64_t) C.int {
	if s, ok := session(id); ok && s.Running() {
		return 1
	}
	return 0
}

//export AvaMmdClose
func AvaMmdClose(id C.int64_t) {
	if s, ok := sessions.LoadAndDelete(int64(id)); ok {
		s.(*mmdssh.Session).Close()
	}
}
func main() {}
