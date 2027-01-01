#include "routes/GameRoutes.hpp"
#include "backend/TableGameManager.hpp"
#include "backend/UserAuthService.hpp"
#include "backend/WorldRoomManager.hpp"
#include "novacpp/fetch.hpp"

#include <cstdlib>
#include <string>

namespace {

std::string gJsonStr(const std::string& body, const std::string& key) {
    np::FetchResponse tmp;
    tmp.body = body;
    return tmp.jsonField(key);
}

int gJsonInt(const std::string& body, const std::string& key, int fallback = -1) {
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

double gJsonNum(const std::string& body, const std::string& key, double fallback = 0.0) {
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

std::string resolveRoomId(int64_t userId, const std::string& role) {
    auto info = imagica::WorldRoomManager::getUserRoomInfo(userId, role);
    return info.ok ? info.roomId : "";
}

np::JsonResponse actionJson(const imagica::GameActionResult& r) {
    if (!r.ok) {
        return np::JsonResponse(
            std::string(R"({"ok":false,"error":")") + np::escapeJsonString(r.error) + "\"}",
            400
        );
    }
    return np::JsonResponse::ok(
        std::string(R"({"ok":true,"gameId":")") + np::escapeJsonString(r.gameId) + "\"}"
    );
}

} // namespace

void registerGameRoutes(np::NovaBuilder& app) {
    app.json("/api/games/create", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (!user.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        std::string roomId = resolveRoomId(user->id, user->role);
        if (roomId.empty()) return np::JsonResponse(R"({"ok":false,"error":"Not connected to a server."})", 400);

        std::string tableId  = gJsonStr(req.body, "tableId");
        std::string gameType = gJsonStr(req.body, "gameType");
        return actionJson(imagica::TableGameManager::createGame(roomId, tableId, gameType, user->id, user->displayName));
    });

    app.json("/api/games/join", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (!user.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        std::string roomId = resolveRoomId(user->id, user->role);
        if (roomId.empty()) return np::JsonResponse(R"({"ok":false,"error":"Not connected to a server."})", 400);

        std::string gameId = gJsonStr(req.body, "gameId");
        return actionJson(imagica::TableGameManager::joinGame(roomId, gameId, user->id, user->displayName));
    });

    app.json("/api/games/start", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        std::string roomId = resolveRoomId(ident->id, ident->role);
        if (roomId.empty()) return np::JsonResponse(R"({"ok":false,"error":"Not connected to a server."})", 400);

        std::string gameId = gJsonStr(req.body, "gameId");
        return actionJson(imagica::TableGameManager::startGame(roomId, gameId, ident->id));
    });

    app.json("/api/games/move", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        std::string roomId = resolveRoomId(ident->id, ident->role);
        if (roomId.empty()) return np::JsonResponse(R"({"ok":false,"error":"Not connected to a server."})", 400);

        std::string gameId = gJsonStr(req.body, "gameId");
        imagica::GameMoveInput m;
        m.action   = gJsonStr(req.body, "action");
        m.cell     = gJsonInt(req.body, "cell", -1);
        m.col      = gJsonInt(req.body, "col", -1);
        m.from     = gJsonInt(req.body, "from", -1);
        m.to       = gJsonInt(req.body, "to", -1);
        m.cardIdx  = gJsonInt(req.body, "cardIdx", -1);
        m.color    = gJsonStr(req.body, "color");
        m.tokenIdx = gJsonInt(req.body, "tokenIdx", -1);
        m.targetId = static_cast<int64_t>(gJsonNum(req.body, "targetId", 0.0));
        m.sx       = gJsonNum(req.body, "sx", 0.0);
        m.vx       = gJsonNum(req.body, "vx", 0.0);
        m.vy       = gJsonNum(req.body, "vy", 0.0);
        return actionJson(imagica::TableGameManager::makeMove(roomId, gameId, ident->id, m));
    });

    app.json("/api/games/rematch", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        std::string roomId = resolveRoomId(ident->id, ident->role);
        if (roomId.empty()) return np::JsonResponse(R"({"ok":false,"error":"Not connected to a server."})", 400);

        std::string gameId = gJsonStr(req.body, "gameId");
        return actionJson(imagica::TableGameManager::rematch(roomId, gameId, ident->id));
    });

    app.json("/api/games/leave", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
        if (!ident.has_value()) return np::JsonResponse::ok(R"({"ok":true})");
        std::string roomId = resolveRoomId(ident->id, ident->role);
        std::string gameId = gJsonStr(req.body, "gameId");
        imagica::TableGameManager::leaveGame(roomId, gameId, ident->id);
        return np::JsonResponse::ok(R"({"ok":true})");
    });

    // Real-time instant-wake SSE stream for active table games & private UNO hands!
    app.get("/api/games/stream", [](const httplib::Request& req, httplib::Response& res) {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto ident = imagica::UserAuthService::getSessionIdentityFast(token);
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
            [uid, role](size_t /*offset*/, httplib::DataSink& sink) {
                uint64_t lastVer = 0;
                std::string lastRoom;
                while (sink.is_writable()) {
                    std::string roomId = resolveRoomId(uid, role);
                    if (roomId.empty()) {
                        std::this_thread::sleep_for(std::chrono::milliseconds(400));
                        continue;
                    }
                    if (roomId != lastRoom) {
                        lastRoom = roomId;
                        lastVer = 0;
                    }
                    uint64_t ver = 0;
                    std::string payload = imagica::TableGameManager::serializeViewerPayload(roomId, uid, ver);
                    if (ver != lastVer || lastVer == 0) {
                        lastVer = ver;
                        std::string frame = "event: game\ndata: " + payload + "\n\n";
                        if (!sink.write(frame.data(), frame.size())) break;
                    }
                    imagica::TableGameManager::waitForRoomGameChange(roomId, lastVer, 2500);
                }
                sink.done();
                return false;
            }
        );
    });
}
