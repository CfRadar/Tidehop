#pragma once

#include "backend/UserAuthService.hpp"
#include <cstdint>
#include <string>
#include <vector>

namespace imagica {

struct PlayerMotionState {
    uint64_t seq = 0;
    double x = 0.0;
    double y = 0.2;
    double z = 8.5;
    double vx = 0.0;
    double vz = 0.0;
    double yaw = 0.0;
    double velY = 0.0;
    double lookYaw = 0.0;
    double lookPitch = 0.0;
    bool isMoving = false;
    bool isJogging = false;
    bool onGround = true;
    bool inWater = false;
    bool seated = false;
    bool flying = false;
    std::string seatKind;
    std::string seatId;
    std::string emote;
};

struct RoomInfo {
    bool ok = false;
    std::string error;
    std::string roomId;
    std::string name;
    std::string code;
    bool isPrivate = false;
    int64_t hostUserId = 0;
    int playerCount = 0;
    int maxPlayers = 20;
    int publicServerCount = 1;
    std::string effectiveRole = "player"; // "admin", "host", "player"
    std::string timeMode = "realtime";    // "realtime", "morning", "golden", "night"
};

class WorldRoomManager {
public:
    static constexpr int MAX_PLAYERS_PER_ROOM = 20;
    static constexpr int64_t STALE_TIMEOUT_MS = 15000;

    // Join normal public server (auto-fills existing rooms < 20; ONLY expands if all are full!)
    static RoomInfo joinPublicServer(const UserProfile& user);

    // Create a brand new 20-player private server with a 6-char invite code (creator becomes Host)
    static RoomInfo createPrivateServer(const UserProfile& user);

    // Join an existing private server by its 6-char invite code
    static RoomInfo joinPrivateByCode(const UserProfile& user, const std::string& rawCode);

    // Remove player from whichever room they are in
    static void leaveCurrentRoom(int64_t userId);

    // Update live movement/animation state for player in their current room
    static bool updatePlayerState(int64_t userId, const PlayerMotionState& motion);

    // Push updated avatar (clothes, skin, face expression) to player's current room immediately
    static void syncPlayerAvatar(int64_t userId, const AvatarProfile& avatar);

    // Admin-only (Radiance): change sky timeMode for everyone in the admin's current server!
    static bool setRoomTimeMode(int64_t userId, const std::string& accountRole, const std::string& mode);

    // Get current room info for a user
    static RoomInfo getUserRoomInfo(int64_t userId, const std::string& accountRole);

    // Serialize all players & room metadata in the user's current room to JSON
    static std::string serializeRoomSnapshot(int64_t viewerUserId, uint64_t& outVersion);

    // Grant a temporary 3D golden champion crown (e.g. for Skribble winner!) for durationMs
    static void grantTempCrown(int64_t userId, int64_t durationMs = 180000);

    // Broadcast a Roblox-style head speech bubble chat message to the player's current room (7s)
    static bool sendRoomChat(int64_t userId, const std::string& message);

    // Block SSE stream thread until the user's room version changes (instant wake-up!) or timeout expires
    static bool waitForRoomChange(int64_t viewerUserId, uint64_t lastVersion, int maxWaitMs);
};

} // namespace imagica
