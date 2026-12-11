# SSTP engine

SSTP/PPP protocol, auth and packet units adapted from [Open SSTP Client v1.10.3](https://github.com/kittoku/Open-SSTP-Client/tree/5f97511c3afff7dcf76b763882e0e29207ad1a36), MIT, by KOBAYASHI Ittoku and contributors. See OPEN-SSTP-LICENSE.txt.

avaTUN replaces the upstream UI, preferences, proxy modes, certificate/debug flows and service lifecycle. Transport uses the Android TLS trust configuration with mandatory endpoint verification, TLS 1.2/1.3, protected sockets, no redirects and bounded HTTP parsing. Only SHA-256 SSTP binding and MS-CHAPv2 are enabled. This preview routes IPv4 and requires a negotiated DNS address; no IPv6, PAP, EAP, insecure TLS, or unattended authentication.
