package libXray

import "github.com/xtls/libxray/sshtun"

// SshTunSession is intentionally exposed only via direct gomobile calls; no
// stringly-typed traffic or SSH credentials are added to the generic Invoke API.
type SshTunSession struct {
	session *avassh.Session
}

// OpenSshTun takes an already connected, protected outbound Android socket fd
// and verifies the server's SHA256 SSH fingerprint before authentication.
func OpenSshTun(socketFD int, hostname, username, fingerprint, password, key, passphrase string, remoteUnit int) (*SshTunSession, error) {
	session, err := avassh.Open(socketFD, hostname, username, fingerprint, password, key, passphrase, remoteUnit)
	if err != nil {
		return nil, err
	}
	return &SshTunSession{session: session}, nil
}

func (s *SshTunSession) Start(tunFD int) error { return s.session.Start(tunFD) }
func (s *SshTunSession) Running() bool         { return s.session.Running() }
func (s *SshTunSession) Close()                { s.session.Close() }
