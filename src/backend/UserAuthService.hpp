#pragma once

#include <string>
#include <optional>
#include <cstdint>

namespace imagica {

struct AvatarProfile {
    std::string skinColor = "#ffd447";
    std::string outfitType = "scout_shirt";
    std::string outfitColor = "#f5f7f2";
    std::string accentColor = "#2e7d32";
    std::string lowerType = "scout_shorts";
    std::string lowerColor = "#2e6b34";
    std::string shoeType = "sneakers";
    std::string shoeColor = "#5c3d2e";
    std::string faceStyle = "happy";
    std::string hatType = "chef_hat";
    std::string backpackType = "none";
};

struct PetProfile {
    std::string petType = "cat";
    std::string petColor = "#e89b5a";
    std::string petName = "Mochi";
};

struct UserProfile {
    int64_t id = 0;
    std::string username;
    std::string displayName;
    std::string role = "player"; // "admin" (Radiance), "player"
    AvatarProfile avatar;
    PetProfile pet;
};

struct AuthResult {
    bool ok = false;
    int httpStatus = 200;
    std::string error;
    std::string sessionToken;
    UserProfile user;
};

struct SessionIdentity {
    int64_t id = 0;
    std::string username;
    std::string displayName;
    std::string role = "player";
};

class UserAuthService {
public:
    static void seedReservedAdmins();

    static AuthResult registerAccount(const std::string& username,
                                      const std::string& displayName,
                                      const std::string& password);

    static AuthResult loginAccount(const std::string& username,
                                   const std::string& password);

    static std::optional<UserProfile> getSessionUser(const std::string& token);

    // Ultra-fast RAM-cached session check (0 DB calls on hot multiplayer tick!)
    static std::optional<SessionIdentity> getSessionIdentityFast(const std::string& token);

    static void logoutSession(const std::string& token);

    static bool updateAvatar(int64_t userId, const AvatarProfile& avatar);

    static std::string extractSessionCookie(const std::string& cookieHeader);
    static std::string buildSetCookieHeader(const std::string& token, int maxAgeSeconds);
    static std::string serializeUserJson(const UserProfile& user);
};

} // namespace imagica
