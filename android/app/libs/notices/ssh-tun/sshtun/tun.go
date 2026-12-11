// Package avassh connects Android's already-protected TCP socket and a
// VpnService TUN descriptor using OpenSSH point-to-point forwarding.
package avassh

import (
	"crypto/subtle"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"golang.org/x/crypto/ssh"
	"golang.org/x/sys/unix"
)

const maxIP = 65535 + 40

type Session struct {
	raw     net.Conn
	client  *ssh.Client
	channel ssh.Channel
	tun     *os.File
	mu      sync.Mutex
	closed  atomic.Bool
	started bool
}

type failure struct{ code string }

func (f failure) Error() string { return f.code }
func bad(code string) error     { return failure{code} }

// Open duplicates socketFD; the caller can then discard its descriptor. No
// DNS, dialing, private key persistence, remote commands, or TCP SOCKS occurs
// in this engine. A remote server must support layer-3 tunnel forwarding.
func Open(socketFD int, hostname, username, fingerprint, password, key, passphrase string, remoteUnit int) (*Session, error) {
	if socketFD < 0 || len(hostname) < 1 || len(hostname) > 320 || len(username) < 1 || len(username) > 128 ||
		len(password) > 1024 || len(key) > 24576 || len(passphrase) > 1024 ||
		(password == "") == (key == "") || (passphrase != "" && key == "") ||
		len(fingerprint) != 50 || !strings.HasPrefix(fingerprint, "SHA256:") ||
		(remoteUnit != -1 && (remoteUnit < 0 || remoteUnit > 255)) {
		return nil, bad("E_SSH_PROFILE")
	}
	var method ssh.AuthMethod
	if key != "" {
		var signer ssh.Signer
		var err error
		if passphrase == "" {
			signer, err = ssh.ParsePrivateKey([]byte(key))
		} else {
			signer, err = ssh.ParsePrivateKeyWithPassphrase([]byte(key), []byte(passphrase))
		}
		if err != nil {
			return nil, bad("E_SSH_PRIVATE_KEY")
		}
		method = ssh.PublicKeys(signer)
	} else {
		method = ssh.Password(password)
	}

	fd, err := unix.FcntlInt(uintptr(socketFD), unix.F_DUPFD_CLOEXEC, 0)
	if err != nil {
		return nil, bad("E_SSH_SOCKET")
	}
	file := os.NewFile(uintptr(fd), "ava-ssh-protected")
	if file == nil {
		unix.Close(fd)
		return nil, bad("E_SSH_SOCKET")
	}
	raw, err := net.FileConn(file)
	_ = file.Close()
	if err != nil {
		return nil, bad("E_SSH_SOCKET")
	}
	var ok bool
	defer func() {
		if !ok {
			_ = raw.Close()
		}
	}()
	if err = raw.SetDeadline(time.Now().Add(12 * time.Second)); err != nil {
		return nil, bad("E_SSH_SOCKET")
	}
	hostMismatch := false
	cfg := &ssh.ClientConfig{
		User: username,
		Auth: []ssh.AuthMethod{method},
		HostKeyCallback: func(_ string, _ net.Addr, offered ssh.PublicKey) error {
			actual := ssh.FingerprintSHA256(offered)
			if subtle.ConstantTimeCompare([]byte(actual), []byte(fingerprint)) != 1 {
				hostMismatch = true
				return bad("E_SSH_HOST_KEY")
			}
			return nil
		},
	}
	conn, chans, reqs, err := ssh.NewClientConn(raw, hostname, cfg)
	if err != nil {
		if hostMismatch {
			return nil, bad("E_SSH_HOST_KEY")
		}
		var netErr net.Error
		if errors.As(err, &netErr) && netErr.Timeout() {
			return nil, bad("E_SSH_TIMEOUT")
		}
		return nil, bad("E_SSH_HANDSHAKE")
	}
	client := ssh.NewClient(conn, chans, reqs)
	defer func() {
		if !ok {
			_ = client.Close()
		}
	}()
	unit := uint32(0x7fffffff)
	if remoteUnit >= 0 {
		unit = uint32(remoteUnit)
	}
	payload := ssh.Marshal(struct{ Mode, Unit uint32 }{1, unit})
	channel, requests, err := client.OpenChannel("tun@openssh.com", payload)
	if err != nil {
		var openErr *ssh.OpenChannelError
		if errors.As(err, &openErr) {
			return nil, bad("E_SSH_TUN_REFUSED")
		}
		return nil, bad("E_SSH_TUN_START")
	}
	go ssh.DiscardRequests(requests)
	if err = raw.SetDeadline(time.Time{}); err != nil {
		return nil, bad("E_SSH_SOCKET")
	}
	ok = true
	return &Session{raw: raw, client: client, channel: channel}, nil
}

// Start duplicates tunFD. Read/Write of the descriptor are interruptible by
// Close because it is nonblocking and registered with the Go poller.
func (s *Session) Start(tunFD int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if tunFD < 0 || s.closed.Load() || s.started {
		return bad("E_SSH_TUN_START")
	}
	fd, err := unix.FcntlInt(uintptr(tunFD), unix.F_DUPFD_CLOEXEC, 0)
	if err != nil {
		return bad("E_SSH_TUN_START")
	}
	if err := unix.SetNonblock(fd, true); err != nil {
		unix.Close(fd)
		return bad("E_SSH_TUN_START")
	}
	tun := os.NewFile(uintptr(fd), "ava-ssh-tun")
	if tun == nil {
		unix.Close(fd)
		return bad("E_SSH_TUN_START")
	}
	s.tun = tun
	s.started = true
	go func() { _ = pumpOutbound(tun, s.channel); s.Close() }()
	go func() { _ = pumpInbound(s.channel, tun); s.Close() }()
	return nil
}

func (s *Session) Running() bool { return !s.closed.Load() }

func (s *Session) Close() {
	if !s.closed.CompareAndSwap(false, true) {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	// Close the underlying socket first to wake channel writers/readers even
	// when the server has stopped consuming data or advertising window space.
	_ = s.raw.Close()
	_ = s.client.Close()
	if s.tun != nil {
		_ = s.tun.Close()
		s.tun = nil
	}
}

func addressFamily(packet []byte) (uint32, bool) {
	if len(packet) < 20 {
		return 0, false
	}
	switch packet[0] >> 4 {
	case 4:
		header := int(packet[0]&15) * 4
		return 2, header >= 20 && len(packet) >= header && int(binary.BigEndian.Uint16(packet[2:4])) == len(packet)
	case 6:
		return 24, len(packet) >= 40 && int(binary.BigEndian.Uint16(packet[4:6])) == len(packet)-40
	}
	return 0, false
}

func pumpOutbound(tun io.Reader, channel io.Writer) error {
	buf := make([]byte, maxIP+4)
	for {
		n, err := tun.Read(buf[4:])
		if err != nil {
			return err
		}
		if n == 0 {
			return io.EOF
		}
		af, ok := addressFamily(buf[4 : n+4])
		if !ok {
			continue
		}
		binary.BigEndian.PutUint32(buf[:4], af)
		written, err := channel.Write(buf[:n+4])
		if err != nil {
			return err
		}
		if written != n+4 {
			return io.ErrShortWrite
		}
	}
}

func pumpInbound(channel io.Reader, tun io.Writer) error {
	buf := make([]byte, maxIP+4)
	var prefix [4]byte
	for {
		if _, err := io.ReadFull(channel, prefix[:]); err != nil {
			return err
		}
		n := binary.BigEndian.Uint32(prefix[:])
		if n < 24 || n > uint32(len(buf)) {
			return bad("E_SSH_TUN_FRAME")
		}
		if _, err := io.ReadFull(channel, buf[:n]); err != nil {
			return err
		}
		packet := buf[4:n]
		af, ok := addressFamily(packet)
		if !ok || binary.BigEndian.Uint32(buf[:4]) != af {
			return bad("E_SSH_TUN_FRAME")
		}
		written, err := tun.Write(packet)
		if err != nil {
			return err
		}
		if written != len(packet) {
			return io.ErrShortWrite
		}
	}
}
