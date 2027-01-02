#include "backend/UserAuthService.hpp"
#include "backend/TursoClient.hpp"
#include "novacpp/html.hpp"
#include "novacpp/platform.hpp"
#include <chrono>
#include <cctype>
#include <cstdint>
#include <iomanip>
#include <mutex>
#include <random>
#include <sstream>
#include <unordered_map>
#include <vector>

namespace imagica {

namespace {

struct CachedSession {
    SessionIdentity identity;
    int64_t expiresAt = 0;
    int64_t cachedAt = 0;
};

std::mutex g_sessionCacheMutex;
std::unordered_map<std::string, CachedSession> g_sessionCache;

// Compact RFC 6234 SHA-256 (zero external deps)
std::string sha256Hex(const std::string& input) {
    uint32_t h[8] = {
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    };
    static const uint32_t k[64] = {
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    };

    std::vector<uint8_t> msg(input.begin(), input.end());
    uint64_t bitLen = static_cast<uint64_t>(msg.size()) * 8;
    msg.push_back(0x80);
    while ((msg.size() % 64) != 56) msg.push_back(0x00);
    for (int i = 7; i >= 0; --i) {
        msg.push_back(static_cast<uint8_t>((bitLen >> (i * 8)) & 0xFF));
    }

    auto rotr = [](uint32_t x, uint32_t n) { return (x >> n) | (x << (32 - n)); };
    for (size_t chunk = 0; chunk < msg.size(); chunk += 64) {
        uint32_t w[64];
        for (int i = 0; i < 16; ++i) {
            w[i] = (uint32_t(msg[chunk + i * 4]) << 24) |
                   (uint32_t(msg[chunk + i * 4 + 1]) << 16) |
                   (uint32_t(msg[chunk + i * 4 + 2]) << 8) |
                   (uint32_t(msg[chunk + i * 4 + 3]));
        }
        for (int i = 16; i < 64; ++i) {
            uint32_t s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
            uint32_t s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }
        uint32_t a = h[0], b = h[1], c = h[2], d = h[3];
        uint32_t e = h[4], f = h[5], g = h[6], hh = h[7];
        for (int i = 0; i < 64; ++i) {
            uint32_t S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            uint32_t ch = (e & f) ^ ((~e) & g);
            uint32_t temp1 = hh + S1 + ch + k[i] + w[i];
            uint32_t S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
            uint32_t temp2 = S0 + maj;
            hh = g; g = f; f = e; e = d + temp1;
            d = c; c = b; b = a; a = temp1 + temp2;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d;
        h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }

    std::ostringstream oss;
    oss << std::hex << std::setfill('0');
    for (int i = 0; i < 8; ++i) oss << std::setw(8) << h[i];
    return oss.str();
}

std::string randomHex(size_t words32) {
    std::random_device rd;
    std::ostringstream oss;
    oss << std::hex << std::setfill('0');
    for (size_t i = 0; i < words32; ++i) {
        oss << std::setw(8) << rd();
    }
    return oss.str();
}

std::string hashPassword(const std::string& password, const std::string& salt) {
    std::string digest = sha256Hex(salt + ":" + password);
    for (int i = 0; i < 10000; ++i) {
        digest = sha256Hex(digest + ":" + salt);
    }
    return salt + "$" + digest;
}

bool constantTimeEquals(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    unsigned char diff = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        diff |= static_cast<unsigned char>(a[i] ^ b[i]);
    }
    return diff == 0;
}

bool verifyPassword(const std::string& password, const std::string& stored) {
    size_t sep = stored.find('$');
    if (sep == std::string::npos) return false;
    std::string salt = stored.substr(0, sep);
    return constantTimeEquals(hashPassword(password, salt), stored);
}

int64_t nowEpoch() {
    return std::chrono::duration_cast<std::chrono::seconds>(
        std::chrono::system_clock::now().time_since_epoch()
    ).count();
}

int64_t getSessionTtl() {
    try {
        int64_t v = std::stoll(np::getEnvOr("SESSION_TTL", "604800"));
        return (v > 60) ? v : 604800;
    } catch (...) {
        return 604800;
    }
}

std::string trim(const std::string& s) {
    size_t a = 0;
    while (a < s.size() && std::isspace(static_cast<unsigned char>(s[a]))) ++a;
    size_t b = s.size();
    while (b > a && std::isspace(static_cast<unsigned char>(s[b - 1]))) --b;
    return s.substr(a, b - a);
}

bool isValidUsername(const std::string& u) {
    if (u.size() < 3 || u.size() > 20) return false;
    for (char c : u) {
        unsigned char uc = static_cast<unsigned char>(c);
        if (!std::isalnum(uc) && c != '_' && c != '-') return false;
    }
    return true;
}

UserProfile loadFullProfile(int64_t userId, const std::string& username, const std::string& displayName) {
    UserProfile p;
    p.id = userId;
    p.username = username;
    p.displayName = displayName;

    // Assign role (Admin usernames are always admin; otherwise read from DB or default "player")
    std::string ulow = username;
    for (auto& ch : ulow) ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
    if (ulow == "radiance" || ulow == "inferno" || ulow == "nigga") {
        p.role = "admin";
    } else {
        auto rq = DbStore::execute("SELECT role FROM users WHERE id = ? LIMIT 1;", { SqlParam::integer(userId) });
        if (rq.ok && !rq.rows.empty() && rq.rows[0].count("role") && !rq.rows[0].at("role").empty()) {
            p.role = rq.rows[0].at("role");
        } else {
            p.role = "player";
        }
    }

    auto av = DbStore::execute(
        "SELECT skin_color, outfit_type, outfit_color, accent_color, "
        "lower_type, lower_color, shoe_type, shoe_color, face_style, hat_type, backpack_type "
        "FROM avatars WHERE user_id = ? LIMIT 1;",
        { SqlParam::integer(userId) }
    );
    if (av.ok && !av.rows.empty()) {
        const auto& r = av.rows[0];
        if (r.count("skin_color") && !r.at("skin_color").empty()) p.avatar.skinColor = r.at("skin_color");
        if (r.count("outfit_type") && !r.at("outfit_type").empty()) p.avatar.outfitType = r.at("outfit_type");
        if (r.count("outfit_color") && !r.at("outfit_color").empty()) p.avatar.outfitColor = r.at("outfit_color");
        if (r.count("accent_color") && !r.at("accent_color").empty()) p.avatar.accentColor = r.at("accent_color");
        if (r.count("lower_type") && !r.at("lower_type").empty()) p.avatar.lowerType = r.at("lower_type");
        if (r.count("lower_color") && !r.at("lower_color").empty()) p.avatar.lowerColor = r.at("lower_color");
        if (r.count("shoe_type") && !r.at("shoe_type").empty()) p.avatar.shoeType = r.at("shoe_type");
        if (r.count("shoe_color") && !r.at("shoe_color").empty()) p.avatar.shoeColor = r.at("shoe_color");
        if (r.count("face_style") && !r.at("face_style").empty()) p.avatar.faceStyle = r.at("face_style");
        if (r.count("hat_type") && !r.at("hat_type").empty()) p.avatar.hatType = r.at("hat_type");
        if (r.count("backpack_type") && !r.at("backpack_type").empty()) p.avatar.backpackType = r.at("backpack_type");
    }

    auto pet = DbStore::execute(
        "SELECT pet_type, pet_color, pet_name FROM pets WHERE user_id = ? LIMIT 1;",
        { SqlParam::integer(userId) }
    );
    if (pet.ok && !pet.rows.empty()) {
        const auto& r = pet.rows[0];
        if (r.count("pet_type") && !r.at("pet_type").empty()) p.pet.petType = r.at("pet_type");
        if (r.count("pet_color") && !r.at("pet_color").empty()) p.pet.petColor = r.at("pet_color");
        if (r.count("pet_name") && !r.at("pet_name").empty()) p.pet.petName = r.at("pet_name");
    }

    return p;
}

} // namespace

void UserAuthService::seedReservedAdmins() {
    static const char* kReservedAdmins[] = { "Radiance", "Inferno", "Nigga" };
    int64_t now = nowEpoch();
    for (const char* name : kReservedAdmins) {
        std::string uname(name);
        auto existing = DbStore::execute(
            "SELECT id FROM users WHERE username = ? LIMIT 1;",
            { SqlParam::text(uname) }
        );
        if (!existing.ok) continue;
        if (!existing.rows.empty()) {
            int64_t uid = std::stoll(existing.rows[0].at("id"));
            DbStore::execute("UPDATE users SET role = 'admin' WHERE id = ?;", { SqlParam::integer(uid) });
            continue;
        }
        std::string pwdHash = hashPassword("99999999", randomHex(4));
        auto ins = DbStore::execute(
            "INSERT INTO users (username, display_name, password_hash, role, created_at, last_login_at) "
            "VALUES (?, ?, ?, 'admin', ?, ?);",
            {
                SqlParam::text(uname),
                SqlParam::text(uname),
                SqlParam::text(pwdHash),
                SqlParam::integer(now),
                SqlParam::integer(now)
            }
        );
        if (!ins.ok) continue;
        int64_t uid = ins.lastInsertRowId;
        if (uid <= 0) {
            auto lk = DbStore::execute("SELECT id FROM users WHERE username = ? LIMIT 1;", { SqlParam::text(uname) });
            if (lk.ok && !lk.rows.empty() && lk.rows[0].count("id")) uid = std::stoll(lk.rows[0].at("id"));
        }
        if (uid > 0) {
            DbStore::execute("INSERT OR IGNORE INTO avatars (user_id, updated_at) VALUES (?, ?);", { SqlParam::integer(uid), SqlParam::integer(now) });
            DbStore::execute("INSERT OR IGNORE INTO pets (user_id, updated_at) VALUES (?, ?);", { SqlParam::integer(uid), SqlParam::integer(now) });
        }
    }
}

AuthResult UserAuthService::registerAccount(const std::string& rawUsername,
                                            const std::string& rawDisplayName,
                                            const std::string& password) {
    AuthResult res;
    std::string username = trim(rawUsername);
    std::string displayName = trim(rawDisplayName);
    if (displayName.empty()) displayName = username;

    std::string ulow = username;
    for (auto& ch : ulow) ch = static_cast<char>(std::tolower(static_cast<unsigned char>(ch)));
    if (ulow == "radiance" || ulow == "inferno" || ulow == "nigga") {
        res.httpStatus = 409;
        res.error = "That username is reserved for Tidehop Admins. Please sign in instead.";
        return res;
    }

    if (!isValidUsername(username)) {
        res.httpStatus = 400;
        res.error = "Username must be 3-20 characters (letters, numbers, _ or -).";
        return res;
    }
    if (displayName.size() > 24) {
        res.httpStatus = 400;
        res.error = "Display name must be 24 characters or fewer.";
        return res;
    }
    if (password.size() < 6 || password.size() > 128) {
        res.httpStatus = 400;
        res.error = "Password must be at least 6 characters.";
        return res;
    }

    auto existing = DbStore::execute(
        "SELECT id FROM users WHERE username = ? LIMIT 1;",
        { SqlParam::text(username) }
    );
    if (!existing.ok) {
        res.httpStatus = 500;
        res.error = "Database error: " + existing.error;
        return res;
    }
    if (!existing.rows.empty()) {
        res.httpStatus = 409;
        res.error = "That username is already taken on the island.";
        return res;
    }

    int64_t now = nowEpoch();
    std::string pwdHash = hashPassword(password, randomHex(4));

    auto ins = DbStore::execute(
        "INSERT INTO users (username, display_name, password_hash, created_at, last_login_at) "
        "VALUES (?, ?, ?, ?, ?);",
        {
            SqlParam::text(username),
            SqlParam::text(displayName),
            SqlParam::text(pwdHash),
            SqlParam::integer(now),
            SqlParam::integer(now)
        }
    );
    if (!ins.ok) {
        res.httpStatus = 500;
        res.error = "Could not create account: " + ins.error;
        return res;
    }

    int64_t userId = ins.lastInsertRowId;
    if (userId <= 0) {
        auto lookup = DbStore::execute(
            "SELECT id FROM users WHERE username = ? LIMIT 1;",
            { SqlParam::text(username) }
        );
        if (lookup.ok && !lookup.rows.empty() && lookup.rows[0].count("id")) {
            userId = std::stoll(lookup.rows[0].at("id"));
        }
    }

    DbStore::execute(
        "INSERT OR IGNORE INTO avatars (user_id, updated_at) VALUES (?, ?);",
        { SqlParam::integer(userId), SqlParam::integer(now) }
    );
    DbStore::execute(
        "INSERT OR IGNORE INTO pets (user_id, updated_at) VALUES (?, ?);",
        { SqlParam::integer(userId), SqlParam::integer(now) }
    );

    std::string token = randomHex(8); // 256-bit hex token
    int64_t expiresAt = now + getSessionTtl();
    auto sess = DbStore::execute(
        "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?);",
        { SqlParam::text(token), SqlParam::integer(userId), SqlParam::integer(expiresAt) }
    );
    if (!sess.ok) {
        res.httpStatus = 500;
        res.error = "Account created, but session failed: " + sess.error;
        return res;
    }

    res.ok = true;
    res.httpStatus = 201;
    res.sessionToken = token;
    res.user = loadFullProfile(userId, username, displayName);
    return res;
}

AuthResult UserAuthService::loginAccount(const std::string& rawUsername,
                                         const std::string& password) {
    AuthResult res;
    std::string username = trim(rawUsername);
    if (username.empty() || password.empty()) {
        res.httpStatus = 400;
        res.error = "Please enter both username and password.";
        return res;
    }

    auto q = DbStore::execute(
        "SELECT id, username, display_name, password_hash FROM users WHERE username = ? LIMIT 1;",
        { SqlParam::text(username) }
    );
    if (!q.ok) {
        res.httpStatus = 500;
        res.error = "Database error: " + q.error;
        return res;
    }
    if (q.rows.empty()) {
        res.httpStatus = 401;
        res.error = "Invalid username or password.";
        return res;
    }

    const auto& row = q.rows[0];
    std::string storedHash = row.count("password_hash") ? row.at("password_hash") : "";
    if (!verifyPassword(password, storedHash)) {
        res.httpStatus = 401;
        res.error = "Invalid username or password.";
        return res;
    }

    int64_t userId = std::stoll(row.at("id"));
    std::string dbUser = row.at("username");
    std::string dbDisplay = row.at("display_name");
    int64_t now = nowEpoch();

    DbStore::execute(
        "UPDATE users SET last_login_at = ? WHERE id = ?;",
        { SqlParam::integer(now), SqlParam::integer(userId) }
    );

    std::string token = randomHex(8);
    int64_t expiresAt = now + getSessionTtl();
    auto sess = DbStore::execute(
        "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?);",
        { SqlParam::text(token), SqlParam::integer(userId), SqlParam::integer(expiresAt) }
    );
    if (!sess.ok) {
        res.httpStatus = 500;
        res.error = "Failed to create session: " + sess.error;
        return res;
    }

    res.ok = true;
    res.httpStatus = 200;
    res.sessionToken = token;
    res.user = loadFullProfile(userId, dbUser, dbDisplay);
    return res;
}

std::optional<UserProfile> UserAuthService::getSessionUser(const std::string& token) {
    if (token.empty()) return std::nullopt;
    int64_t now = nowEpoch();

    auto q = DbStore::execute(
        "SELECT u.id, u.username, u.display_name, s.expires_at "
        "FROM sessions s JOIN users u ON u.id = s.user_id "
        "WHERE s.token = ? LIMIT 1;",
        { SqlParam::text(token) }
    );
    if (!q.ok || q.rows.empty()) return std::nullopt;

    const auto& r = q.rows[0];
    int64_t expiresAt = 0;
    try { expiresAt = std::stoll(r.at("expires_at")); } catch (...) {}
    if (expiresAt <= now) {
        logoutSession(token);
        return std::nullopt;
    }

    int64_t userId = std::stoll(r.at("id"));
    auto prof = loadFullProfile(userId, r.at("username"), r.at("display_name"));
    {
        std::lock_guard<std::mutex> lock(g_sessionCacheMutex);
        CachedSession cs;
        cs.identity = { prof.id, prof.username, prof.displayName, prof.role };
        cs.expiresAt = expiresAt;
        cs.cachedAt = now;
        g_sessionCache[token] = std::move(cs);
    }
    return prof;
}

std::optional<SessionIdentity> UserAuthService::getSessionIdentityFast(const std::string& token) {
    if (token.empty()) return std::nullopt;
    const int64_t now = nowEpoch();
    {
        std::lock_guard<std::mutex> lock(g_sessionCacheMutex);
        auto it = g_sessionCache.find(token);
        if (it != g_sessionCache.end()) {
            if (it->second.expiresAt > now && (now - it->second.cachedAt) < 120) {
                return it->second.identity;
            }
            g_sessionCache.erase(it);
        }
    }
    auto full = getSessionUser(token);
    if (!full.has_value()) return std::nullopt;
    return SessionIdentity{ full->id, full->username, full->displayName, full->role };
}

void UserAuthService::logoutSession(const std::string& token) {
    if (token.empty()) return;
    {
        std::lock_guard<std::mutex> lock(g_sessionCacheMutex);
        g_sessionCache.erase(token);
    }
    DbStore::execute("DELETE FROM sessions WHERE token = ?;", { SqlParam::text(token) });
}

bool UserAuthService::updateAvatar(int64_t userId, const AvatarProfile& a) {
    if (userId <= 0) return false;
    auto safeHex = [](const std::string& s, const std::string& fb) -> std::string {
        if (s.size() != 7 || s[0] != '#') return fb;
        for (size_t i = 1; i < 7; ++i) {
            if (!std::isxdigit(static_cast<unsigned char>(s[i]))) return fb;
        }
        return s;
    };
    auto safeId = [](const std::string& s, const std::string& fb) -> std::string {
        if (s.empty() || s.size() > 24) return fb;
        for (char c : s) {
            if (!std::isalnum(static_cast<unsigned char>(c)) && c != '_') return fb;
        }
        return s;
    };

    const std::string skin   = safeHex(a.skinColor,   "#ffd447");
    const std::string outfit = safeId(a.outfitType,   "scout_shirt");
    const std::string ocol   = safeHex(a.outfitColor, "#f5f7f2");
    const std::string acol   = safeHex(a.accentColor, "#2e7d32");
    const std::string ltype  = safeId(a.lowerType,    "scout_shorts");
    const std::string lcol   = safeHex(a.lowerColor,  "#2e6b34");
    const std::string stype  = safeId(a.shoeType,     "sneakers");
    const std::string scol   = safeHex(a.shoeColor,   "#5c3d2e");
    const std::string face   = safeId(a.faceStyle,    "happy");
    const std::string hat    = safeId(a.hatType,      "chef_hat");
    const std::string pack   = safeId(a.backpackType, "none");

    auto res = DbStore::execute(
        "UPDATE avatars SET skin_color = ?, outfit_type = ?, outfit_color = ?, accent_color = ?, "
        "lower_type = ?, lower_color = ?, shoe_type = ?, shoe_color = ?, "
        "face_style = ?, hat_type = ?, backpack_type = ?, updated_at = ? WHERE user_id = ?;",
        {
            SqlParam::text(skin),
            SqlParam::text(outfit),
            SqlParam::text(ocol),
            SqlParam::text(acol),
            SqlParam::text(ltype),
            SqlParam::text(lcol),
            SqlParam::text(stype),
            SqlParam::text(scol),
            SqlParam::text(face),
            SqlParam::text(hat),
            SqlParam::text(pack),
            SqlParam::integer(nowEpoch()),
            SqlParam::integer(userId)
        }
    );
    return res.ok;
}

std::string UserAuthService::extractSessionCookie(const std::string& cookieHeader) {
    const std::string key = "imagica_sid=";
    size_t pos = 0;
    while (pos < cookieHeader.size()) {
        size_t semi = cookieHeader.find(';', pos);
        std::string part = (semi == std::string::npos)
            ? cookieHeader.substr(pos)
            : cookieHeader.substr(pos, semi - pos);
        part = trim(part);
        if (part.rfind(key, 0) == 0) {
            return part.substr(key.size());
        }
        if (semi == std::string::npos) break;
        pos = semi + 1;
    }
    return "";
}

std::string UserAuthService::buildSetCookieHeader(const std::string& token, int maxAgeSeconds) {
    std::ostringstream oss;
    oss << "imagica_sid=" << token
        << "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" << maxAgeSeconds;
    return oss.str();
}

std::string UserAuthService::serializeUserJson(const UserProfile& u) {
    std::ostringstream oss;
    oss << "{"
        << "\"id\":" << u.id << ","
        << "\"username\":\"" << np::escapeJsonString(u.username) << "\","
        << "\"displayName\":\"" << np::escapeJsonString(u.displayName) << "\","
        << "\"role\":\"" << np::escapeJsonString(u.role) << "\","
        << "\"avatar\":{"
            << "\"skinColor\":\"" << np::escapeJsonString(u.avatar.skinColor) << "\","
            << "\"outfitType\":\"" << np::escapeJsonString(u.avatar.outfitType) << "\","
            << "\"outfitColor\":\"" << np::escapeJsonString(u.avatar.outfitColor) << "\","
            << "\"accentColor\":\"" << np::escapeJsonString(u.avatar.accentColor) << "\","
            << "\"lowerType\":\"" << np::escapeJsonString(u.avatar.lowerType) << "\","
            << "\"lowerColor\":\"" << np::escapeJsonString(u.avatar.lowerColor) << "\","
            << "\"shoeType\":\"" << np::escapeJsonString(u.avatar.shoeType) << "\","
            << "\"shoeColor\":\"" << np::escapeJsonString(u.avatar.shoeColor) << "\","
            << "\"faceStyle\":\"" << np::escapeJsonString(u.avatar.faceStyle) << "\","
            << "\"hatType\":\"" << np::escapeJsonString(u.avatar.hatType) << "\","
            << "\"backpackType\":\"" << np::escapeJsonString(u.avatar.backpackType) << "\""
        << "},"
        << "\"pet\":{"
            << "\"petType\":\"" << np::escapeJsonString(u.pet.petType) << "\","
            << "\"petColor\":\"" << np::escapeJsonString(u.pet.petColor) << "\","
            << "\"petName\":\"" << np::escapeJsonString(u.pet.petName) << "\""
        << "}"
        << "}";
    return oss.str();
}

} // namespace imagica
