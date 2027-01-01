#include "routes/SkribbleRoutes.hpp"
#include "backend/SkribbleManager.hpp"
#include "backend/UserAuthService.hpp"
#include "backend/WorldRoomManager.hpp"
#include "novacpp/fetch.hpp"

#include <chrono>
#include <cstdlib>
#include <string>
#include <thread>

namespace {

std::string skJsonStr(const std::string& body, const std::string& key) {
    np::FetchResponse tmp;
    tmp.body = body;
    return tmp.jsonField(key);
}

int skJsonInt(const std::string& body, const std::string& key, int fallback = 0) {
    std::string needle = "\"" + key + "\"";
    size_t pos = body.find(needle);
    if (pos == std::string::npos) return fallback;
    pos = body.find(':', pos + needle.size());
    if (pos == std::string::npos) return fallback;
    ++pos;
    while (pos < body.size() && (body[pos] == ' ' || body[pos] == '\t')) ++pos;
    if (pos >= body.size()) return fallback;
    char* endPtr = nullptr;
    long v = std::strtol(body.c_str() + pos, &endPtr, 10);
    return (endPtr && endPtr != body.c_str() + pos) ? static_cast<int>(v) : fallback;
}

std::string skRoomId(int64_t uid, const std::string& role) {
    auto info = imagica::WorldRoomManager::getUserRoomInfo(uid, role);
    return info.ok ? info.roomId : "";
}

np::JsonResponse skRes(const imagica::SkribbleResult& r) {
    if (!r.ok) {
        return np::JsonResponse(std::string(R"({"ok":false,"error":")") + np::escapeJsonString(r.error) + "\"}", 400);
    }
    return np::JsonResponse::ok(
        std::string(R"({"ok":true,"close":)") + (r.closeGuess ? "true" : "false")
        + R"(,"correct":)" + (r.correctGuess ? "true" : "false") + "}"
    );
}

} // namespace

void registerSkribbleRoutes(np::NovaBuilder& app) {
    app.json("/api/skribble/join", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto user = imagica::UserAuthService::getSessionUser(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!user.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::join(skRoomId(user->id, user->role), user->id, user->displayName));
    });

    app.json("/api/skribble/leave", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (ident.has_value()) imagica::SkribbleManager::leave(skRoomId(ident->id, ident->role), ident->id);
        return np::JsonResponse::ok(R"({"ok":true})");
    });

    app.json("/api/skribble/start", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::start(skRoomId(ident->id, ident->role), ident->id));
    });

    app.json("/api/skribble/pick", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::pickWord(skRoomId(ident->id, ident->role), ident->id, skJsonInt(req.body, "idx", 0)));
    });

    app.json("/api/skribble/stroke", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::pushStroke(skRoomId(ident->id, ident->role), ident->id, req.body));
    });

    app.json("/api/skribble/undo", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::undoStroke(skRoomId(ident->id, ident->role), ident->id));
    });

    app.json("/api/skribble/clear", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::clearBoard(skRoomId(ident->id, ident->role), ident->id));
    });

    app.json("/api/skribble/guess", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        auto user = imagica::UserAuthService::getSessionUser(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!user.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        return skRes(imagica::SkribbleManager::submitGuess(skRoomId(user->id, user->role), user->id, user->displayName, skJsonStr(req.body, "text")));
    });

    // Real-time instant-wake SSE stream for Skribble strokes, leaderboard & timer (for players & 3D board spectators!)
    app.get("/api/skribble/stream", [](const httplib::Request& req, httplib::Response& res) {
        auto ident = imagica::UserAuthService::getSessionIdentityFast(imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie")));
        if (!ident.has_value()) {
            res.status = 401;
            res.set_content(R"({"ok":false,"error":"Not signed in."})", "application/json");
            return;
        }
        const int64_t uid = ident->id;
        const std::string role = ident->role;

        res.set_header("Cache-Control", "no-cache");
        res.set_header("Connection", "keep-alive");
        res.set_header("X-Accel-Buffering", "no");

        res.set_chunked_content_provider(
            "text/event-stream",
            [uid, role](size_t, httplib::DataSink& sink) {
                uint64_t lastVer = 0;
                std::string lastRoom;
                while (sink.is_writable()) {
                    std::string rid = skRoomId(uid, role);
                    if (rid.empty()) {
                        std::this_thread::sleep_for(std::chrono::milliseconds(400));
                        continue;
                    }
                    if (rid != lastRoom) { lastRoom = rid; lastVer = 0; }
                    uint64_t ver = 0;
                    std::string payload = imagica::SkribbleManager::serializeState(rid, uid, ver);
                    std::string frame = "event: skribble\ndata: " + payload + "\n\n";
                    if (!sink.write(frame.data(), frame.size())) break;
                    lastVer = ver;
                    // Wake immediately on any new stroke/guess, or every 1000ms for smooth countdown timer!
                    imagica::SkribbleManager::waitForChange(rid, lastVer, 1000);
                }
                sink.done();
                return false;
            }
        );
    });
}
