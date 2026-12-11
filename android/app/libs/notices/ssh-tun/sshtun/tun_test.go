package avassh

import (
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/binary"
	"io"
	"net"
	"os"
	"sync/atomic"
	"testing"
	"time"

	"golang.org/x/crypto/ssh"
	"golang.org/x/sys/unix"
)

func ipv4UDP() []byte {
	packet := make([]byte, 32)
	packet[0], packet[8], packet[9] = 0x45, 64, 17
	binary.BigEndian.PutUint16(packet[2:4], uint16(len(packet)))
	copy(packet[12:20], []byte{192, 0, 2, 1, 198, 51, 100, 2})
	binary.BigEndian.PutUint16(packet[20:22], 33434)
	binary.BigEndian.PutUint16(packet[22:24], 53)
	binary.BigEndian.PutUint16(packet[24:26], 12)
	copy(packet[28:], []byte{1, 2, 3, 4})
	return packet
}

func socketPair(t *testing.T) (*os.File, *os.File) {
	t.Helper()
	pair, err := unix.Socketpair(unix.AF_UNIX, unix.SOCK_DGRAM, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, fd := range pair {
		if err := unix.SetNonblock(fd, true); err != nil {
			t.Fatal(err)
		}
	}
	a, b := os.NewFile(uintptr(pair[0]), "local-tun-test"), os.NewFile(uintptr(pair[1]), "remote-tun-test")
	t.Cleanup(func() { a.Close(); b.Close() })
	if err := b.SetDeadline(time.Now().Add(4 * time.Second)); err != nil {
		t.Fatal(err)
	}
	return a, b
}

func startFixture(t *testing.T, password string, authentications *atomic.Int32, service func(ssh.NewChannel)) (net.Listener, string) {
	t.Helper()
	_, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	signer, err := ssh.NewSignerFromKey(key)
	if err != nil {
		t.Fatal(err)
	}
	cfg := &ssh.ServerConfig{PasswordCallback: func(_ ssh.ConnMetadata, candidate []byte) (*ssh.Permissions, error) {
		authentications.Add(1)
		if string(candidate) != password {
			return nil, bad("unexpected auth")
		}
		return nil, nil
	}}
	cfg.AddHostKey(signer)
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { listener.Close() })
	go func() {
		raw, err := listener.Accept()
		if err != nil {
			return
		}
		defer raw.Close()
		_ = raw.SetDeadline(time.Now().Add(5 * time.Second))
		server, channels, reqs, err := ssh.NewServerConn(raw, cfg)
		if err != nil {
			return
		}
		defer server.Close()
		go ssh.DiscardRequests(reqs)
		if c, ok := <-channels; ok {
			service(c)
		}
	}()
	return listener, ssh.FingerprintSHA256(signer.PublicKey())
}

func dialFixture(t *testing.T, l net.Listener) *os.File {
	t.Helper()
	s, err := net.DialTimeout("tcp4", l.Addr().String(), time.Second)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	fd, err := s.(*net.TCPConn).File()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { fd.Close() })
	return fd
}

func TestOpenSshTunnelCarriesRawDatagrams(t *testing.T) {
	const dummyTestOnlyPassword = "this-is-a-local-regression-fixture"
	var auth atomic.Int32
	packet := ipv4UDP()
	serverErr := make(chan error, 1)
	done := make(chan struct{})
	listener, fp := startFixture(t, dummyTestOnlyPassword, &auth, func(req ssh.NewChannel) {
		defer func() { close(serverErr) }()
		if req.ChannelType() != "tun@openssh.com" || !bytes.Equal(req.ExtraData(), []byte{0, 0, 0, 1, 0, 0, 0, 7}) {
			serverErr <- bad("unexpected channel or payload")
			return
		}
		ch, messages, err := req.Accept()
		if err != nil {
			serverErr <- err
			return
		}
		go ssh.DiscardRequests(messages)
		data := make([]byte, 8+len(packet))
		_, err = io.ReadFull(ch, data)
		if err != nil {
			serverErr <- err
			return
		}
		if binary.BigEndian.Uint32(data[0:4]) != uint32(len(packet)+4) ||
			binary.BigEndian.Uint32(data[4:8]) != 2 || !bytes.Equal(packet, data[8:]) {
			serverErr <- bad("unexpected frame")
			return
		}
		if _, err = ch.Write(data[4:]); err != nil {
			serverErr <- err
			return
		}
		<-done
	})
	defer close(done)
	socket := dialFixture(t, listener)
	session, err := Open(int(socket.Fd()), "127.0.0.1", "fixture", fp, dummyTestOnlyPassword, "", "", 7)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(session.Close)
	tun, clientDevice := socketPair(t)
	if err := session.Start(int(tun.Fd())); err != nil {
		t.Fatal(err)
	}
	if _, err := clientDevice.Write(packet); err != nil {
		t.Fatal(err)
	}
	result := make([]byte, len(packet)+15)
	n, err := clientDevice.Read(result)
	if err != nil || !bytes.Equal(packet, result[:n]) {
		t.Fatalf("raw IPv4/UDP round trip: n=%v err=%v", n, err)
	}
	if auth.Load() != 1 {
		t.Fatalf("authentication count %v", auth.Load())
	}
	select {
	case e := <-serverErr:
		if e != nil {
			t.Fatal(e)
		}
	default:
	}
	session.Close()
	if session.Running() {
		t.Fatal("session still running after close")
	}
}

func TestRejectMismatchedHostBeforeAuth(t *testing.T) {
	const dummy = "localhost-regression"
	var auth atomic.Int32
	listener, _ := startFixture(t, dummy, &auth, func(c ssh.NewChannel) { _ = c.Reject(ssh.Prohibited, "fixture") })
	socket := dialFixture(t, listener)
	got, err := Open(int(socket.Fd()), "127.0.0.1", "fixture", "SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", dummy, "", "", -1)
	if got != nil || err == nil || err.Error() != "E_SSH_HOST_KEY" {
		t.Fatalf("host key mismatch: %v", err)
	}
	if auth.Load() != 0 {
		t.Fatal("offered credentials before authenticating server")
	}
}

func TestRejectTunnelRefusalWithoutSocksFallback(t *testing.T) {
	const dummy = "localhost-regression"
	var auth atomic.Int32
	listener, fp := startFixture(t, dummy, &auth, func(c ssh.NewChannel) { _ = c.Reject(ssh.Prohibited, "fixture") })
	socket := dialFixture(t, listener)
	got, err := Open(int(socket.Fd()), "127.0.0.1", "fixture", fp, dummy, "", "", -1)
	if got != nil || err == nil || err.Error() != "E_SSH_TUN_REFUSED" {
		t.Fatalf("channel refusal: %v", err)
	}
}
