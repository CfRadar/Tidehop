#include "routes/AuthRoutes.hpp"
#include "backend/TursoClient.hpp"
#include "backend/UserAuthService.hpp"
#include "backend/WorldRoomManager.hpp"
#include "novacpp/fetch.hpp"
#include "novacpp/platform.hpp"
#include <sstream>

namespace {

std::string extractJsonString(const std::string& body, const std::string& key) {
    np::FetchResponse tmp;
    tmp.body = body;
    return tmp.jsonField(key);
}

int getCookieMaxAge() {
    try {
        int v = std::stoi(np::getEnvOr("SESSION_TTL", "604800"));
        return (v > 60) ? v : 604800;
    } catch (...) {
        return 604800;
    }
}

} // namespace

void registerAuthRoutes(np::NovaBuilder& app) {
    // Health & DB mode check
    app.json("/api/health", "GET", [](const httplib::Request&) -> np::JsonResponse {
        std::ostringstream oss;
        oss << "{"
            << "\"status\":\"ok\","
            << "\"app\":\"Tidehop\","
            << "\"phase\":\"milestone-1\","
            << "\"dbMode\":\"" << np::escapeJsonString(imagica::DbStore::modeName()) << "\","
            << "\"dbEndpoint\":\"" << np::escapeJsonString(imagica::DbStore::endpointDisplay()) << "\""
            << "}";
        return np::JsonResponse::ok(oss.str());
    });

    // Current authenticated session
    app.json("/api/auth/me", "GET", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (!user.has_value()) {
            return np::JsonResponse::ok(R"({"authenticated":false,"user":null})");
        }
        return np::JsonResponse::ok(
            std::string(R"({"authenticated":true,"user":)") +
            imagica::UserAuthService::serializeUserJson(*user) + "}"
        );
    });

    // Register new islander account
    app.json("/api/auth/register", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string username = extractJsonString(req.body, "username");
        std::string displayName = extractJsonString(req.body, "displayName");
        std::string password = extractJsonString(req.body, "password");

        auto result = imagica::UserAuthService::registerAccount(username, displayName, password);
        if (!result.ok) {
            return np::JsonResponse(
                std::string(R"({"ok":false,"error":")") + np::escapeJsonString(result.error) + "\"}",
                result.httpStatus
            );
        }

        std::string body = std::string(R"({"ok":true,"user":)") +
            imagica::UserAuthService::serializeUserJson(result.user) + "}";
        return np::JsonResponse::created(body)
            .withHeader("Set-Cookie", imagica::UserAuthService::buildSetCookieHeader(result.sessionToken, getCookieMaxAge()));
    });

    // Login existing account
    app.json("/api/auth/login", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string username = extractJsonString(req.body, "username");
        std::string password = extractJsonString(req.body, "password");

        auto result = imagica::UserAuthService::loginAccount(username, password);
        if (!result.ok) {
            return np::JsonResponse(
                std::string(R"({"ok":false,"error":")") + np::escapeJsonString(result.error) + "\"}",
                result.httpStatus
            );
        }

        std::string body = std::string(R"({"ok":true,"user":)") +
            imagica::UserAuthService::serializeUserJson(result.user) + "}";
        return np::JsonResponse::ok(body)
            .withHeader("Set-Cookie", imagica::UserAuthService::buildSetCookieHeader(result.sessionToken, getCookieMaxAge()));
    });

    // Logout & revoke session
    app.json("/api/auth/logout", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (user.has_value()) {
            imagica::WorldRoomManager::leaveCurrentRoom(user->id);
        }
        imagica::UserAuthService::logoutSession(token);
        return np::JsonResponse::ok(R"({"ok":true})")
            .withHeader("Set-Cookie", imagica::UserAuthService::buildSetCookieHeader("", 0));
    });

    // Save customized character avatar
    app.json("/api/avatar", "POST", [](const httplib::Request& req) -> np::JsonResponse {
        std::string token = imagica::UserAuthService::extractSessionCookie(req.get_header_value("Cookie"));
        auto user = imagica::UserAuthService::getSessionUser(token);
        if (!user.has_value()) {
            return np::JsonResponse(R"({"ok":false,"error":"Not signed in."})", 401);
        }

        imagica::AvatarProfile next = user->avatar;
        std::string v;
        if (!(v = extractJsonString(req.body, "skinColor")).empty())    next.skinColor = v;
        if (!(v = extractJsonString(req.body, "outfitType")).empty())   next.outfitType = v;
        if (!(v = extractJsonString(req.body, "outfitColor")).empty())  next.outfitColor = v;
        if (!(v = extractJsonString(req.body, "accentColor")).empty())  next.accentColor = v;
        if (!(v = extractJsonString(req.body, "lowerType")).empty())    next.lowerType = v;
        if (!(v = extractJsonString(req.body, "lowerColor")).empty())   next.lowerColor = v;
        if (!(v = extractJsonString(req.body, "shoeType")).empty())     next.shoeType = v;
        if (!(v = extractJsonString(req.body, "shoeColor")).empty())    next.shoeColor = v;
        if (!(v = extractJsonString(req.body, "faceStyle")).empty())    next.faceStyle = v;
        if (!(v = extractJsonString(req.body, "hatType")).empty())      next.hatType = v;
        if (!(v = extractJsonString(req.body, "backpackType")).empty()) next.backpackType = v;

        // Enforce Admin-only Mythic Wardrobe items (Tops, Lowers, Shoes, Hats)
        const bool usesMythic =
            next.outfitType == "seraphim_gold"    || next.outfitType == "abyssal_void" ||
            next.lowerType  == "seraphim_greaves" || next.lowerType  == "abyssal_greaves" ||
            next.shoeType   == "seraphim_boots"   || next.shoeType   == "abyssal_boots" ||
            next.hatType    == "seraphim_crown"   || next.hatType    == "abyssal_horns";
        if (usesMythic && user->role != "admin") {
            return np::JsonResponse(R"({"ok":false,"error":"Mythic gear is exclusive to Admins."})", 403);
        }

        if (!imagica::UserAuthService::updateAvatar(user->id, next)) {
            return np::JsonResponse(R"({"ok":false,"error":"Failed to save avatar."})", 500);
        }
        imagica::WorldRoomManager::syncPlayerAvatar(user->id, next);
        auto updated = imagica::UserAuthService::getSessionUser(token);
        return np::JsonResponse::ok(
            std::string(R"({"ok":true,"user":)") +
            imagica::UserAuthService::serializeUserJson(updated.value_or(*user)) + "}"
        );
    });
}
