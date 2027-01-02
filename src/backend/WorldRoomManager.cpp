#include "backend/WorldRoomManager.hpp"
#include "novacpp/html.hpp"

#include <algorithm>
#include <cctype>
#include <chrono>
#include <condition_variable>
#include <iomanip>
#include <map>
#include <mutex>
#include <random>
#include <sstream>
#include <unordered_map>

namespace imagica {

namespace {

int64_t nowMs() {
    return std::chrono::duration_cast<std::chrono::milliseconds>(
        std::chrono::steady_clock::now().time_since_epoch()
    ).count();
}

struct RoomPlayer {
    int64_t userId = 0;
    std::string username;
    std::string displayName;
    std::string accountRole = "player";
    AvatarProfile avatar;
    PlayerMotionState motion;
    int64_t lastSeenMs = 0;
    int64_t crownUntilMs = 0;
    std::string chatText;
    int64_t chatUntilMs = 0;
    uint64_t chatSeq = 0;
};

struct Room {
    std::string id;
    std::string name;
    std::string code; // Empty for public servers, 6-char code for private servers
    bool isPrivate = false;
    int64_t hostUserId = 0;
    std::string timeMode = "realtime";
    uint64_t version = 1;
    std::map<int64_t, RoomPlayer> players;
};

std::mutex g_roomMutex;
std::condition_variable g_roomCv;
std::map<std::string, Room> g_rooms;               // roomId -> Room
std::unordered_map<std::string, std::string> g_codeToRoom; // CODE -> roomId
std::unordered_map<int64_t, std::string> g_userToRoom;     // userId -> roomId
int g_nextPublicIndex = 1;

std::string normalizeCode(const std::string& raw) {
    std::string out;
    for (char c : raw) {
        if (std::isalnum(static_cast<unsigned char>(c))) {
            out.push_back(static_cast<char>(std::toupper(static_cast<unsigned char>(c))));
        }
    }
    return out;
}

std::string generateInviteCode() {
    static const char* kChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    thread_local std::mt19937 rng{std::random_device{}()};
    std::uniform_int_distribution<int> dist(0, 31);
    for (int attempt = 0; attempt < 32; ++attempt) {
        std::string code;
        code.reserve(6);
        for (int i = 0; i < 6; ++i) code.push_back(kChars[dist(rng)]);
        if (g_codeToRoom.find(code) == g_codeToRoom.end()) return code;
    }
    return "TIDE99";
}

void ensureBasePublicRoomLocked() {
    for (const auto& kv : g_rooms) {
        if (!kv.second.isPrivate) return;
    }
    Room pub;
    pub.id = "PUB-1";
    pub.name = "Middle Island #1";
    pub.isPrivate = false;
    g_rooms[pub.id] = std::move(pub);
    if (g_nextPublicIndex < 2) g_nextPublicIndex = 2;
}

void pruneStaleLocked() {
    const int64_t now = nowMs();
    std::vector<std::string> emptyRooms;

    for (auto& kv : g_rooms) {
        Room& room = kv.second;
        bool changed = false;
        for (auto it = room.players.begin(); it != room.players.end(); ) {
            if (now - it->second.lastSeenMs > WorldRoomManager::STALE_TIMEOUT_MS) {
                g_userToRoom.erase(it->first);
                it = room.players.erase(it);
                changed = true;
            } else {
                ++it;
            }
        }
        if (changed) room.version++;

        // Remove empty private rooms or empty overflow public rooms (keep PUB-1 always alive!)
        if (room.players.empty() && (room.isPrivate || room.id != "PUB-1")) {
            emptyRooms.push_back(kv.first);
        }
    }

    for (const auto& rid : emptyRooms) {
        auto it = g_rooms.find(rid);
        if (it != g_rooms.end()) {
            if (!it->second.code.empty()) g_codeToRoom.erase(it->second.code);
            g_rooms.erase(it);
        }
    }
    ensureBasePublicRoomLocked();
}

void removeUserFromCurrentLocked(int64_t userId) {
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) return;
    auto rit = g_rooms.find(uit->second);
    if (rit != g_rooms.end()) {
        rit->second.players.erase(userId);
        rit->second.version++;
        if (rit->second.players.empty() && (rit->second.isPrivate || rit->second.id != "PUB-1")) {
            if (!rit->second.code.empty()) g_codeToRoom.erase(rit->second.code);
            g_rooms.erase(rit);
        }
    }
    g_userToRoom.erase(uit);
}

int countPublicRoomsLocked() {
    int count = 0;
    for (const auto& kv : g_rooms) {
        if (!kv.second.isPrivate) ++count;
    }
    return count;
}

std::string effectiveRoleFor(const Room& room, int64_t userId, const std::string& accountRole) {
    if (accountRole == "admin") return "admin";
    if (room.isPrivate && room.hostUserId == userId) return "host";
    return "player";
}

RoomInfo buildRoomInfoLocked(const Room& room, int64_t userId, const std::string& accountRole) {
    RoomInfo info;
    info.ok = true;
    info.roomId = room.id;
    info.name = room.name;
    info.code = room.code;
    info.isPrivate = room.isPrivate;
    info.hostUserId = room.hostUserId;
    info.playerCount = static_cast<int>(room.players.size());
    info.maxPlayers = WorldRoomManager::MAX_PLAYERS_PER_ROOM;
    info.publicServerCount = countPublicRoomsLocked();
    info.effectiveRole = effectiveRoleFor(room, userId, accountRole);
    info.timeMode = room.timeMode;
    return info;
}

RoomPlayer makeRoomPlayer(const UserProfile& user) {
    RoomPlayer rp;
    rp.userId = user.id;
    rp.username = user.username;
    rp.displayName = user.displayName;
    rp.accountRole = user.role;
    rp.avatar = user.avatar;
    rp.lastSeenMs = nowMs();
    return rp;
}

} // namespace

RoomInfo WorldRoomManager::joinPublicServer(const UserProfile& user) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    pruneStaleLocked();

    // If user is already in a public room, keep them there cleanly
    auto existingIt = g_userToRoom.find(user.id);
    if (existingIt != g_userToRoom.end()) {
        auto rit = g_rooms.find(existingIt->second);
        if (rit != g_rooms.end() && !rit->second.isPrivate) {
            auto& p = rit->second.players[user.id];
            p.avatar = user.avatar;
            p.displayName = user.displayName;
            p.accountRole = user.role;
            p.lastSeenMs = nowMs();
            rit->second.version++;
            return buildRoomInfoLocked(rit->second, user.id, user.role);
        }
        removeUserFromCurrentLocked(user.id);
    }

    // Find first public server with < 20 players
    Room* target = nullptr;
    for (auto& kv : g_rooms) {
        if (!kv.second.isPrivate && static_cast<int>(kv.second.players.size()) < MAX_PLAYERS_PER_ROOM) {
            target = &kv.second;
            break;
        }
    }

    // Auto-expand ONLY when every existing public server has reached 20 players!
    if (!target) {
        int idx = g_nextPublicIndex++;
        std::string newId = "PUB-" + std::to_string(idx);
        Room pub;
        pub.id = newId;
        pub.name = "Middle Island #" + std::to_string(idx);
        pub.isPrivate = false;
        auto ins = g_rooms.emplace(newId, std::move(pub));
        target = &ins.first->second;
    }

    target->players[user.id] = makeRoomPlayer(user);
    target->version++;
    g_userToRoom[user.id] = target->id;
    g_roomCv.notify_all();
    return buildRoomInfoLocked(*target, user.id, user.role);
}

RoomInfo WorldRoomManager::createPrivateServer(const UserProfile& user) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    pruneStaleLocked();
    removeUserFromCurrentLocked(user.id);

    std::string code = generateInviteCode();
    Room priv;
    priv.id = "PRIV-" + code;
    priv.name = user.displayName + "'s Private Island";
    priv.code = code;
    priv.isPrivate = true;
    priv.hostUserId = user.id;
    priv.players[user.id] = makeRoomPlayer(user);
    priv.version = 1;

    g_codeToRoom[code] = priv.id;
    g_userToRoom[user.id] = priv.id;
    auto ins = g_rooms.emplace(priv.id, std::move(priv));
    g_roomCv.notify_all();
    return buildRoomInfoLocked(ins.first->second, user.id, user.role);
}

RoomInfo WorldRoomManager::joinPrivateByCode(const UserProfile& user, const std::string& rawCode) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    pruneStaleLocked();

    std::string code = normalizeCode(rawCode);
    RoomInfo err;
    if (code.size() != 6) {
        err.error = "Enter a valid 6-character server code.";
        return err;
    }

    auto cit = g_codeToRoom.find(code);
    if (cit == g_codeToRoom.end()) {
        err.error = "No private server found for code " + code + ".";
        return err;
    }
    auto rit = g_rooms.find(cit->second);
    if (rit == g_rooms.end()) {
        g_codeToRoom.erase(cit);
        err.error = "That private server has closed.";
        return err;
    }

    Room& room = rit->second;
    bool alreadyInside = (room.players.find(user.id) != room.players.end());
    if (!alreadyInside && static_cast<int>(room.players.size()) >= MAX_PLAYERS_PER_ROOM) {
        err.error = "Private server " + code + " is full (20/20 players).";
        return err;
    }

    if (!alreadyInside) {
        removeUserFromCurrentLocked(user.id);
        room.players[user.id] = makeRoomPlayer(user);
        g_userToRoom[user.id] = room.id;
    } else {
        room.players[user.id].lastSeenMs = nowMs();
        room.players[user.id].avatar = user.avatar;
    }
    room.version++;
    g_roomCv.notify_all();
    return buildRoomInfoLocked(room, user.id, user.role);
}

void WorldRoomManager::leaveCurrentRoom(int64_t userId) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    removeUserFromCurrentLocked(userId);
    ensureBasePublicRoomLocked();
    g_roomCv.notify_all();
}

bool WorldRoomManager::updatePlayerState(int64_t userId, const PlayerMotionState& motion) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) return false;
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) return false;
    auto pit = rit->second.players.find(userId);
    if (pit == rit->second.players.end()) return false;

    // Drop stale out-of-order pipelined packets so a late HTTP packet never rewinds a player!
    if (motion.seq > 0 && motion.seq <= pit->second.motion.seq) {
        pit->second.lastSeenMs = nowMs();
        return true;
    }

    PlayerMotionState next = motion;
    if (next.seated && !next.seatId.empty()) {
        // Prevent two players from occupying the same seat!
        for (const auto& kv : rit->second.players) {
            if (kv.first != userId && kv.second.motion.seated && kv.second.motion.seatId == next.seatId) {
                next.seated = false;
                next.seatId.clear();
                next.seatKind.clear();
                break;
            }
        }
    }
    pit->second.motion = next;
    pit->second.lastSeenMs = nowMs();
    rit->second.version++;
    g_roomCv.notify_all();
    return true;
}

void WorldRoomManager::syncPlayerAvatar(int64_t userId, const AvatarProfile& avatar) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) return;
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) return;
    auto pit = rit->second.players.find(userId);
    if (pit == rit->second.players.end()) return;

    pit->second.avatar = avatar;
    pit->second.lastSeenMs = nowMs();
    rit->second.version++;
    g_roomCv.notify_all();
}

bool WorldRoomManager::setRoomTimeMode(int64_t userId, const std::string& accountRole, const std::string& mode) {
    if (accountRole != "admin") return false;
    if (mode != "realtime" && mode != "morning" && mode != "golden" && mode != "night") return false;
    std::lock_guard<std::mutex> lock(g_roomMutex);
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) return false;
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) return false;
    rit->second.timeMode = mode;
    rit->second.version++;
    g_roomCv.notify_all();
    return true;
}

void WorldRoomManager::grantTempCrown(int64_t userId, int64_t durationMs) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) return;
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) return;
    int64_t expiry = nowMs() + durationMs;
    // Clear previous temp crown in this room and award to the new champion!
    for (auto& kv : rit->second.players) {
        kv.second.crownUntilMs = (kv.first == userId) ? expiry : 0;
    }
    rit->second.version++;
    g_roomCv.notify_all();
}

bool WorldRoomManager::sendRoomChat(int64_t userId, const std::string& message) {
    std::string clean = message;
    if (clean.size() > 120) clean = clean.substr(0, 120);
    // Strip control chars
    for (char& ch : clean) {
        if (static_cast<unsigned char>(ch) < 32) ch = ' ';
    }
    size_t a = clean.find_first_not_of(' ');
    if (a == std::string::npos) return false;
    size_t b = clean.find_last_not_of(' ');
    clean = clean.substr(a, b - a + 1);

    std::lock_guard<std::mutex> lock(g_roomMutex);
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) return false;
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) return false;
    auto pit = rit->second.players.find(userId);
    if (pit == rit->second.players.end()) return false;

    pit->second.chatText = clean;
    pit->second.chatUntilMs = nowMs() + 7000; // 7 seconds floating above head!
    pit->second.chatSeq++;
    pit->second.lastSeenMs = nowMs();
    rit->second.version++;
    g_roomCv.notify_all();
    return true;
}

RoomInfo WorldRoomManager::getUserRoomInfo(int64_t userId, const std::string& accountRole) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    pruneStaleLocked();
    auto uit = g_userToRoom.find(userId);
    if (uit == g_userToRoom.end()) {
        RoomInfo empty;
        empty.ok = false;
        return empty;
    }
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) {
        RoomInfo empty;
        empty.ok = false;
        return empty;
    }
    return buildRoomInfoLocked(rit->second, userId, accountRole);
}

std::string WorldRoomManager::serializeRoomSnapshot(int64_t viewerUserId, uint64_t& outVersion) {
    std::lock_guard<std::mutex> lock(g_roomMutex);
    pruneStaleLocked();

    auto uit = g_userToRoom.find(viewerUserId);
    if (uit == g_userToRoom.end()) {
        outVersion = 0;
        return R"({"ok":false,"players":[]})";
    }
    auto rit = g_rooms.find(uit->second);
    if (rit == g_rooms.end()) {
        outVersion = 0;
        return R"({"ok":false,"players":[]})";
    }

    const Room& room = rit->second;
    outVersion = room.version;
    const int64_t srvNow = nowMs();

    std::ostringstream oss;
    oss << std::fixed << std::setprecision(3);
    oss << "{"
        << "\"ok\":true,"
        << "\"t\":" << srvNow << ","
        << "\"room\":{"
            << "\"roomId\":\"" << np::escapeJsonString(room.id) << "\","
            << "\"name\":\"" << np::escapeJsonString(room.name) << "\","
            << "\"code\":\"" << np::escapeJsonString(room.code) << "\","
            << "\"isPrivate\":" << (room.isPrivate ? "true" : "false") << ","
            << "\"playerCount\":" << room.players.size() << ","
            << "\"maxPlayers\":" << MAX_PLAYERS_PER_ROOM << ","
            << "\"publicServerCount\":" << countPublicRoomsLocked() << ","
            << "\"timeMode\":\"" << np::escapeJsonString(room.timeMode) << "\""
        << "},"
        << "\"players\":[";

    bool first = true;
    for (const auto& kv : room.players) {
        const RoomPlayer& rp = kv.second;
        if (rp.userId == viewerUserId) continue; // Client renders its own local player!
        if (!first) oss << ",";
        first = false;
        const auto& m = rp.motion;
        const auto& a = rp.avatar;
        std::string effRole = effectiveRoleFor(room, rp.userId, rp.accountRole);
        oss << "{"
            << "\"id\":" << rp.userId << ","
            << "\"ts\":" << rp.lastSeenMs << ","
            << "\"username\":\"" << np::escapeJsonString(rp.username) << "\","
            << "\"displayName\":\"" << np::escapeJsonString(rp.displayName) << "\","
            << "\"role\":\"" << np::escapeJsonString(effRole) << "\","
            << "\"x\":" << m.x << ",\"y\":" << m.y << ",\"z\":" << m.z << ","
            << "\"vx\":" << m.vx << ",\"vz\":" << m.vz << ","
            << "\"yaw\":" << m.yaw << ",\"velY\":" << m.velY << ","
            << "\"lookYaw\":" << m.lookYaw << ",\"lookPitch\":" << m.lookPitch << ","
            << "\"mv\":" << (m.isMoving ? "true" : "false") << ","
            << "\"jg\":" << (m.isJogging ? "true" : "false") << ","
            << "\"gd\":" << (m.onGround ? "true" : "false") << ","
            << "\"wt\":" << (m.inWater ? "true" : "false") << ","
            << "\"st\":" << (m.seated ? "true" : "false") << ","
            << "\"sk\":\"" << np::escapeJsonString(m.seatKind) << "\","
            << "\"sid\":\"" << np::escapeJsonString(m.seatId) << "\","
            << "\"fl\":" << (m.flying ? "true" : "false") << ","
            << "\"cr\":" << (rp.crownUntilMs > srvNow ? "true" : "false") << ","
            << "\"em\":\"" << np::escapeJsonString(m.emote) << "\","
            << "\"ch\":\"" << (rp.chatUntilMs > srvNow ? np::escapeJsonString(rp.chatText) : "") << "\","
            << "\"chs\":" << rp.chatSeq << ","
            << "\"avatar\":{"
                << "\"skinColor\":\"" << np::escapeJsonString(a.skinColor) << "\","
                << "\"outfitType\":\"" << np::escapeJsonString(a.outfitType) << "\","
                << "\"outfitColor\":\"" << np::escapeJsonString(a.outfitColor) << "\","
                << "\"accentColor\":\"" << np::escapeJsonString(a.accentColor) << "\","
                << "\"lowerType\":\"" << np::escapeJsonString(a.lowerType) << "\","
                << "\"lowerColor\":\"" << np::escapeJsonString(a.lowerColor) << "\","
                << "\"shoeType\":\"" << np::escapeJsonString(a.shoeType) << "\","
                << "\"shoeColor\":\"" << np::escapeJsonString(a.shoeColor) << "\","
                << "\"faceStyle\":\"" << np::escapeJsonString(a.faceStyle) << "\","
                << "\"hatType\":\"" << np::escapeJsonString(a.hatType) << "\""
            << "}"
            << "}";
    }
    oss << "]}";
    return oss.str();
}

bool WorldRoomManager::waitForRoomChange(int64_t viewerUserId, uint64_t lastVersion, int maxWaitMs) {
    std::unique_lock<std::mutex> lock(g_roomMutex);
    auto changed = [&]() {
        auto uit = g_userToRoom.find(viewerUserId);
        if (uit == g_userToRoom.end()) return lastVersion != 0;
        auto rit = g_rooms.find(uit->second);
        if (rit == g_rooms.end()) return lastVersion != 0;
        return rit->second.version != lastVersion;
    };
    return g_roomCv.wait_for(lock, std::chrono::milliseconds(maxWaitMs), changed);
}

} // namespace imagica
