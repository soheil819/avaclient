package xray

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

func TestAvaTunPingModes(t *testing.T) {
	for _, tc := range []struct {
		method, mode string
		count, peers int
	}{
		{http.MethodGet, "keepalive", 2, 1}, {http.MethodHead, "double", 2, 2}, {http.MethodGet, "single", 1, 1},
	} {
		t.Run(tc.method+"/"+tc.mode, func(t *testing.T) {
			var mu sync.Mutex
			var requests int
			peers := map[string]bool{}
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Method != tc.method {
					t.Error("wrong method")
				}
				mu.Lock()
				requests++
				peers[r.RemoteAddr] = true
				mu.Unlock()
				fmt.Fprintln(w, "pong")
			}))
			defer server.Close()
			results, err := PingBatchCustom([]PingBatchItem{{XrayJSON: `{"outbounds":[{"protocol":"freedom","tag":"direct"}]}`, OutboundTag: "direct"}}, 5, server.URL, tc.method, tc.mode)
			if err != nil || len(results) != 1 || !results[0].Success {
				t.Fatalf("probe failed: %v %v", results, err)
			}
			mu.Lock()
			defer mu.Unlock()
			if requests != tc.count || len(peers) != tc.peers {
				t.Fatalf("requests %d peers %d", requests, len(peers))
			}
		})
	}
}
