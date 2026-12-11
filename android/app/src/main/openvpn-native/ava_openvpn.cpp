#include <jni.h>
#include <openssl/crypto.h>
#include <atomic>
#include <chrono>
#include <memory>
#include <mutex>
#include <string>
#include <string_view>
#include <utility>
#include <openvpn/io/io.hpp>
#include <client/ovpncli.hpp>

namespace {
namespace api = openvpn::ClientAPI;
enum Result { DISCONNECTED, CONFIG, AUTH, TIMEOUT, CERT, TUN, NETWORK, CANCELLED, UNSUPPORTED, CREDENTIAL_INPUT, CHALLENGE };
enum Phase { CONNECTED = 1, RECONNECTING = 2 };
// These values are consumed by OpenVpnVpnService and must stay stable.
static_assert(AUTH == 2 && CREDENTIAL_INPUT == 9 && CHALLENGE == 10);
constexpr int authEventResult(std::string_view event, int current) {
    if (event == "DYNAMIC_CHALLENGE") return CHALLENGE;
    if (event == "AUTH_FAILED" && current != CHALLENGE) return AUTH;
    return current;
}
static_assert(authEventResult("DYNAMIC_CHALLENGE", NETWORK) == CHALLENGE);
static_assert(authEventResult("AUTH_FAILED", NETWORK) == AUTH);
static_assert(authEventResult("AUTH_FAILED", CHALLENGE) == CHALLENGE);


struct Secret : std::string {
    using std::string::string;
    ~Secret() { if (!empty()) OPENSSL_cleanse(data(), size()); }
};
void readArray(JNIEnv *env, jbyteArray arr, Secret &out) {
    if (!arr) return;
    const auto len = env->GetArrayLength(arr);
    out.resize(static_cast<size_t>(len));
    if (len > 0) env->GetByteArrayRegion(arr, 0, len, reinterpret_cast<jbyte *>(out.data()));
}
void wipe(std::string &value) { if (!value.empty()) OPENSSL_cleanse(value.data(), value.size()); value.clear(); }

class Client final : public api::OpenVPNClient {
public:
    Client(JNIEnv *e, jobject callback) : env(e), cb(callback) {
        const auto cls = env->GetObjectClass(cb);
        begin = env->GetMethodID(cls,"beginTun","()Z");
        protect = env->GetMethodID(cls,"protectSocket","(I)Z");
        address = env->GetMethodID(cls,"addAddress","(Ljava/lang/String;I)Z");
        route = env->GetMethodID(cls,"addRoute","(Ljava/lang/String;I)Z");
        exclude = env->GetMethodID(cls,"excludeRoute","(Ljava/lang/String;I)Z");
        DNS = env->GetMethodID(cls,"addDns","(Ljava/lang/String;)Z");
        search = env->GetMethodID(cls,"addSearch","(Ljava/lang/String;)Z");
        mtu = env->GetMethodID(cls,"setMtu","(I)Z");
        establish = env->GetMethodID(cls,"establishTun","()I");
        phase = env->GetMethodID(cls,"phase","(I)V");
        traffic = env->GetMethodID(cls,"trafficSample","(JJ)V");
        env->DeleteLocalRef(cls);
    }
    void cancel() {
        cancelled.store(true, std::memory_order_release);
        stop();
    }
    bool stopping() const { return cancelled.load(std::memory_order_acquire); }
    int result = NETWORK;
    bool valid() { return !exception() && begin && protect && address && route && exclude && DNS && search && mtu && establish && phase && traffic; }
    bool pause_on_connection_timeout() override { return false; }
    void clock_tick() override {
        if (stopping()) { stop(); return; }
        if (!measuringTraffic) return;
        const auto now = std::chrono::steady_clock::now();
        if (now < nextTraffic) return;
        nextTraffic = now + std::chrono::seconds(1);
        // Tun interface perspective: bytes sent out of the phone's network
        // stack are upload; bytes delivered into it are download.
        const auto counters = tun_stats();
        if (counters.bytesOut < 0 || counters.bytesIn < 0) return;
        env->CallVoidMethod(cb, traffic, static_cast<jlong>(counters.bytesOut),
                            static_cast<jlong>(counters.bytesIn));
        exception();
    }
    void event(const api::Event &ev) override {
        if (stopping()) return;
        if (ev.name == "CONNECTED" && tunUsable) {
            measuringTraffic = true;
            nextTraffic = std::chrono::steady_clock::now();
            notify(CONNECTED);
        } else if (ev.name == "RECONNECTING") {
            measuringTraffic = false;
            tunUsable = false;
            notify(RECONNECTING);
        }
        // A server challenge isn't a bad password. Do not retain or log
        // ev.info: a challenge can contain session-specific authentication data.
        else if (ev.name == "DYNAMIC_CHALLENGE" || ev.name == "AUTH_FAILED") result = authEventResult(ev.name, result);
        else if (ev.name == "CONNECTION_TIMEOUT") result = TIMEOUT;
        else if (ev.name == "CERT_VERIFY_FAIL" || ev.name == "CERT_EXPIRED") result = CERT;
        else if (ev.name.find("TUN_") == 0 && ev.error) result = TUN;
    }
    void acc_event(const api::AppCustomControlMessageEvent &) override {}
    void log(const api::LogInfo &) override {}
    void external_pki_cert_request(api::ExternalPKICertRequest &r) override { r.error = true; }
    void external_pki_sign_request(api::ExternalPKISignRequest &r) override { r.error = true; }
    bool socket_protect(openvpn_io::detail::socket_type fd, std::string, bool) override {
        return !stopping() && call(protect, static_cast<jint>(fd));
    }
    bool tun_builder_new() override {
        measuringTraffic = false;
        tunUsable = false;
        defaultRoute = false;
        hasDns = false;
        return call(begin);
    }
    bool tun_builder_set_layer(int layer) override { return layer == 0 || layer == 3; }
    bool tun_builder_set_remote_address(const std::string &, bool) override { return true; }
    bool tun_builder_add_address(const std::string &ip, int prefix, const std::string &, bool, bool) override {
        return callString(address, ip, prefix);
    }
    bool tun_builder_add_route(const std::string &ip, int prefix, int, bool) override {
        defaultRoute |= prefix == 0 || (prefix == 1 && (ip == "0.0.0.0" || ip == "128.0.0.0" || ip == "::" || ip == "8000::"));
        return callString(route, ip, prefix);
    }
    bool tun_builder_exclude_route(const std::string &ip, int prefix, int, bool) override {
        return callString(exclude, ip, prefix);
    }
    bool tun_builder_reroute_gw(bool ipv4, bool ipv6, unsigned int) override {
        defaultRoute |= ipv4 || ipv6;
        return (!ipv4 || callString(route, "0.0.0.0", 0)) && (!ipv6 || callString(route, "::", 0));
    }
    bool tun_builder_set_mtu(int size) override { return call(mtu, static_cast<jint>(size)); }
    bool tun_builder_set_session_name(const std::string &) override { return true; }
    bool tun_builder_persist() override { return false; }
    bool tun_builder_set_dns_options(const openvpn::DnsOptions &dns) override {
        for (const auto &[priority, server] : dns.servers) {
            (void)priority;
            using Transport = openvpn::DnsServer::Transport;
            if (!server.domains.empty() || (server.transport != Transport::Unset && server.transport != Transport::Plain)) return false;
            for (const auto &ip : server.addresses) {
                if ((ip.port != 0 && ip.port != 53) || !callString(DNS, ip.address)) return false;
                hasDns = true;
            }
        }
        for (const auto &domain : dns.search_domains) if (!callString(search, domain.domain)) return false;
        return true;
    }
    int tun_builder_establish() override {
        if (stopping() || (defaultRoute && !hasDns)) {
            if (!stopping()) result = TUN;
            return -1;
        }
        const int fd = env->CallIntMethod(cb, establish);
        if (exception() || fd < 0) { result = TUN; return -1; }
        tunUsable = true;
        return fd;
    }

private:
    JNIEnv *env;
    jobject cb;
    jmethodID begin{}, protect{}, address{}, route{}, exclude{}, DNS{}, search{}, mtu{}, establish{}, phase{}, traffic{};
    std::atomic<bool> cancelled{false};
    bool measuringTraffic = false;
    std::chrono::steady_clock::time_point nextTraffic;
    bool tunUsable = false, defaultRoute = false, hasDns = false;
    bool exception() {
        if (!env->ExceptionCheck()) return false;
        env->ExceptionClear();
        return true;
    }
    template<typename... Args> bool call(jmethodID method, Args... args) {
        if (stopping()) return false;
        const auto r = env->CallBooleanMethod(cb, method, args...);
        return !exception() && r == JNI_TRUE;
    }
    template<typename... Args> bool callString(jmethodID method, const std::string &arg, Args... args) {
        jstring str = env->NewStringUTF(arg.c_str());
        if (!str) { exception(); return false; }
        const bool ok = call(method, str, args...);
        env->DeleteLocalRef(str);
        return ok;
    }
    void notify(jint val) {
        env->CallVoidMethod(cb, phase, val);
        exception();
    }
};
std::mutex activeMutex;
std::shared_ptr<Client> active;
}

extern "C" JNIEXPORT jint JNICALL Java_com_avatun_mobile_OpenVpnNative_nativeProbe(JNIEnv *, jobject) {
    return 1;
}

extern "C" JNIEXPORT void JNICALL Java_com_avatun_mobile_OpenVpnNative_nativeStop(JNIEnv *, jobject) {
    std::lock_guard<std::mutex> lock(activeMutex);
    if (active) active->cancel();
}

extern "C" JNIEXPORT jint JNICALL Java_com_avatun_mobile_OpenVpnNative_nativeRun(
    JNIEnv *env, jobject, jobject callbacks, jbyteArray profile, jbyteArray user, jbyteArray pass) {
    try {
        auto client = std::make_shared<Client>(env, callbacks);
        if (!client->valid()) return UNSUPPORTED;
        {
            std::lock_guard<std::mutex> lock(activeMutex);
            if (active) return UNSUPPORTED;
            active = client;
        }
        struct Registration {
            ~Registration() { std::lock_guard<std::mutex> lock(activeMutex); active.reset(); }
        } registration;
        api::Config config;
        api::ProvideCreds creds;
        {
            Secret value;
            readArray(env, profile, value); config.content.assign(value);
            wipe(value); readArray(env, user, value); creds.username.assign(value);
            wipe(value); readArray(env, pass, value); creds.password.assign(value);
        }
        if (env->ExceptionCheck()) { env->ExceptionClear(); wipe(config.content); wipe(creds.username); wipe(creds.password); return CONFIG; }
        config.guiVersion = "avaTUN";
        config.connTimeout = 30;
        config.forceNobind = true;
        config.tunPersist = false;
        config.enableRouteEmulation = true;
        config.allowUnusedAddrFamilies = "no";
        config.googleDnsFallback = false;
        config.dhcpSearchDomainsAsSplitDomains = false;
        config.compressionMode = "no";
        config.tlsVersionMinOverride = "tls_1_2";
        config.clockTickMS = 500;
        const auto profileInfo = client->eval_config(config);
        wipe(config.content);
        if (profileInfo.error) { wipe(creds.username); wipe(creds.password); return CONFIG; }
        if ((!profileInfo.autologin && (creds.username.empty() || creds.password.empty())) ||
            (creds.username.empty() != creds.password.empty())) { wipe(creds.username); wipe(creds.password); return CREDENTIAL_INPUT; }
        if (!creds.username.empty()) {
            const auto response = client->provide_creds(creds);
            wipe(creds.username); wipe(creds.password);
            if (response.error) return CREDENTIAL_INPUT;
        }
        if (client->stopping()) return CANCELLED;
        const auto result = client->connect();
        if (client->stopping()) return CANCELLED;
        return result.error && client->result == NETWORK ? NETWORK : client->result;
    } catch (...) {
        // Never propagate parser diagnostics, material, hostnames or credentials.
        if (env->ExceptionCheck()) env->ExceptionClear();
        return NETWORK;
    }
}
