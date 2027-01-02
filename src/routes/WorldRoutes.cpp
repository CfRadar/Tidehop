#include "routes/WorldRoutes.hpp"
#include "backend/SkribbleManager.hpp"
#include "backend/TableGameManager.hpp"
#include "backend/UserAuthService.hpp"
#include "backend/WorldRoomManager.hpp"
#include "novacpp/fetch.hpp"

#include <chrono>
#include <cstdlib>
#include <sstream>
#include <string>
#include <thread>

namespace {

std::string jsonStr(const std::string& body, const std::string& key) {
    np::FetchResponse tmp;
    tmp.body = body;
    return tmp.jsonField(key);
}

double jsonNum(const std::string& body, const std::string& key, double fallback = 0.0) {
    std::string needle = "\"" + key + "\"";
    size_t pos = body.find(needle);
    if (pos == std::string::npos) return fallback;
    pos = body.find(':', pos + needle.size());
    if (pos == std::string::npos) return fallback;
    ++pos;
    while (pos < body.size() && (body[pos] == ' ' || body[pos] == '\t')) ++pos;
    if (pos >= body.size()) return fallback;
    char* endPtr = nullptr;
    double v = std::strtod(body.c_str() + pos, &endPtr);
    return (endPtr && endPtr != body.c_str() + pos) ? v : fallback;
}

bool jsonBool(const std::string& body, const std::string& key, bool fallback = false) {
    std::string needle = "\"" + key + "\"";
    size_t pos = body.find(needle);
    if (pos == std::string::npos) return fallback;
    pos = body.find(':', pos + needle.size());
    if (pos == std::string::npos) return fallback;
    ++pos;
    while (pos < body.size() && (body[pos] == ' ' || body[pos] == '\t')) ++pos;
    if (body.compare(pos, 4, "true") == 0) return true;
    if (body.compare(pos, 5, "false") == 0) return false;
    return fallback;
}

std::string serializeRoomInfoJson(const imagica::RoomInfo& info) {
    if (!info.ok) {
        return std::string(R"({"ok":false,"error":")") + np::escapeJsonString(info.error) + "\"}";
    }
    std::ostringstream oss;
    oss << "{"
        << "\"ok\":true,"
        << "\"room\":{"
            << "\"roomId\":\"" << np::escapeJsonString(info.roomId) << "\","
            << "\"name\":\"" << np::escapeJsonString(info.name) << "\","
            << "\"code\":\"" << np::escapeJsonString(info.code) << "\","
            << "\"isPrivate\":" << (info.isPrivate ? "true" : "false") << ","
            << "\"playerCount\":" << info.playerCount << ","
            << "\"maxPlayers\":" << info.maxPlayers << ","
            << "\"publicServerCount\":" << info.publicServerCount << ","
            << "\"role\":\"" << np::escapeJsonString(info.effectiveRole) << "\","
            << "\"timeMode\":\"" << np::escapeJsonString(info.timeMode) << "\""
        << "}"
        << "}";
    return oss.str();
}

} // namespace

void registerWorldRoutes(np::NovaBuilder& app) {
    // Join Public (auto-scales ONLY when all public servers reach 20/20), Create Private, or Join by Code
    app.json("/api/world/join", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (!user.has_value()) {
            return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        }

        std::string mode = jsonStr(req.body, "mode");
        imagica::RoomInfo info;
        if (mode == "create_private") {
            info = imagica::WorldRoomManager::createPrivateServer(*user);
        } else if (mode == "join_code") {
            std::string code = jsonStr(req.body, "code");
            info = imagica::WorldRoomManager::joinPrivateByCode(*user, code);
        } else {
            info = imagica::WorldRoomManager::joinPublicServer(*user);
        }

        if (!info.ok) {
            return np::JsonResponse(serializeRoomInfoJson(info), 400);
        }
        return np::JsonResponse::ok(serializeRoomInfoJson(info));
    });

    // Admin-only (Radiance): change daylight time for everyone in the current server!
    app.json("/api/world/time", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (!user.has_value()) {
            return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        }
        if (user->role != "admin") {
            return np::JsonResponse(R"({"ok":false,"error":"Only Admin (Radiance) can change server time."})", 403);
        }
        std::string mode = jsonStr(req.body, "mode");
        if (!imagica::WorldRoomManager::setRoomTimeMode(user->id, user->role, mode)) {
            return np::JsonResponse(R"({"ok":false,"error":"Invalid time mode or not in a server."})", 400);
        }
        return np::JsonResponse::ok(
            std::string(R"({"ok":true,"timeMode":")") + np::escapeJsonString(mode) + "\"}"
        );
    });

    // Cleanly leave current server (called on logout or page unload)
    app.json("/api/world/leave", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (user.has_value()) {
            imagica::TableGameManager::leaveAllForUser(user->id);
            imagica::SkribbleManager::leaveAllForUser(user->id);
            imagica::WorldRoomManager::leaveCurrentRoom(user->id);
        }
        return np::JsonResponse::ok(R"({"ok":true})");
    });

    // Lightweight 33Hz pipelined movement & head-look sync (0 DB queries, tiny 11-byte ACK!)
    app.json("/api/world/state", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) {
            return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        }

        imagica::PlayerMotionState m;
        double seqVal = jsonNum(req.body, "seq", 0.0);
        m.seq       = (seqVal > 0.0) ? static_cast<uint64_t>(seqVal) : 0;
        m.x         = jsonNum(req.body, "x", 0.0);
        m.y         = jsonNum(req.body, "y", 0.2);
        m.z         = jsonNum(req.body, "z", 8.5);
        m.vx        = jsonNum(req.body, "vx", 0.0);
        m.vz        = jsonNum(req.body, "vz", 0.0);
        m.yaw       = jsonNum(req.body, "yaw", 0.0);
        m.velY      = jsonNum(req.body, "velY", 0.0);
        m.lookYaw   = jsonNum(req.body, "lookYaw", 0.0);
        m.lookPitch = jsonNum(req.body, "lookPitch", 0.0);
        m.isMoving  = jsonBool(req.body, "mv", false);
        m.isJogging = jsonBool(req.body, "jg", false);
        m.onGround  = jsonBool(req.body, "gd", true);
        m.inWater   = jsonBool(req.body, "wt", false);
        m.seated    = jsonBool(req.body, "st", false);
        m.flying    = jsonBool(req.body, "fl", false) && (ident->role == "admin");
        m.seatKind  = jsonStr(req.body, "sk");
        m.seatId    = jsonStr(req.body, "sid");
        m.emote     = jsonStr(req.body, "em");

        if (!imagica::WorldRoomManager::updatePlayerState(ident->id, m)) {
            auto fullUser = imagica::UserAuthService::getSessionUser(token);
            if (fullUser.has_value()) {
                imagica::WorldRoomManager::joinPublicServer(*fullUser);
                imagica::WorldRoomManager::updatePlayerState(fullUser->id, m);
            }
        }

        // Tiny 11-byte ACK (the 60Hz instant-wake SSE stream pushes room snapshots!)
        return np::JsonResponse::ok(R"({"ok":true})");
    });

    // Roblox-style head-bubble chat broadcast to current room
    app.json("/api/world/chat", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) {
            return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        }
        std::string msg = jsonStr(req.body, "text");
        if (!imagica::WorldRoomManager::sendRoomChat(ident->id, msg)) {
            return np::JsonResponse(R"({"ok":false,"error":"Empty message or not in a room."})", 400);
        }
        return np::JsonResponse::ok(R"({"ok":true})");
    });

    // Real-time Server-Sent Events (SSE) stream with instant condition_variable wake-up (up to 60Hz!)
    app.get("/api/world/stream", [](const httplib::Request& req, httplib::Response& res) {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) {
            res.status = 401;
            res.set_content(R"({"ok":false,"error":"Not signed in."})", "application/json");
            return;
        }
        const int64_t uid = ident->id;

        res.set_header("Cache-Control", "no-cache");
        res.set_header("Connection", "keep-alive");
        res.set_header("X-Accel-Buffering", "no");

        res.set_chunked_content_provider(
            "text/event-stream",
            [uid](size_t /*offset*/, httplib::DataSink& sink) {
                uint64_t lastVer = 0;
                auto lastPush = std::chrono::steady_clock::now() - std::chrono::milliseconds(100);
                while (sink.is_writable()) {
                    // Instant wake-up the microsecond any player moves (or 1500ms heartbeat)
                    imagica::WorldRoomManager::waitForRoomChange(uid, lastVer, 1500);
                    if (!sink.is_writable()) break;

                    // Cap burst rate to ~60Hz (16ms) so bandwidth stays super lean while feeling Valorant-instant!
                    auto now = std::chrono::steady_clock::now();
                    auto elapsedMs = std::chrono::duration_cast<std::chrono::milliseconds>(now - lastPush).count();
                    if (elapsedMs < 16) {
                        std::this_thread::sleep_for(std::chrono::milliseconds(16 - elapsedMs));
                    }

                    uint64_t ver = 0;
                    std::string snap = imagica::WorldRoomManager::serializeRoomSnapshot(uid, ver);
                    lastVer = ver;
                    lastPush = std::chrono::steady_clock::now();
                    std::string frame = "event: snapshot\ndata: " + snap + "\n\n";
                    if (!sink.write(frame.data(), frame.size())) {
                        break;
                    }
                }
                sink.done();
                return false;
            }
        );
    });
}
