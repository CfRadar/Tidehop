#include "backend/TursoClient.hpp"
#include "backend/Database.hpp"
#include "novacpp/fetch.hpp"
#include "novacpp/html.hpp"
#include "novacpp/platform.hpp"
#include <iostream>
#include <sstream>
#include <cctype>

namespace imagica {

namespace {

std::string g_tursoHttpUrl;
std::string g_tursoDisplayUrl;
std::string g_tursoToken;
bool g_useTurso = false;

std::string toHttpsPipelineUrl(const std::string& rawUrl) {
    std::string url = rawUrl;
    if (url.rfind("libsql://", 0) == 0) {
        url = "https://" + url.substr(9);
    } else if (url.rfind("wss://", 0) == 0) {
        url = "https://" + url.substr(6);
    } else if (url.rfind("http://", 0) != 0 && url.rfind("https://", 0) != 0) {
        url = "https://" + url;
    }
    while (!url.empty() && url.back() == '/') {
        url.pop_back();
    }
    return url + "/v2/pipeline";
}

// Minimal, strict JSON parser sufficient for Turso Hrana v2 pipeline responses
struct JsonValue {
    enum class Kind { Null, Bool, Number, String, Array, Object };
    Kind kind = Kind::Null;
    std::string str;
    bool boolean = false;
    std::vector<JsonValue> arr;
    std::map<std::string, JsonValue> obj;

    const JsonValue* get(const std::string& key) const {
        if (kind != Kind::Object) return nullptr;
        auto it = obj.find(key);
        return (it == obj.end()) ? nullptr : &it->second;
    }
};

class MiniJsonParser {
public:
    explicit MiniJsonParser(const std::string& s) : s_(s) {}

    bool parse(JsonValue& out) {
        skipWs();
        if (!parseValue(out)) return false;
        skipWs();
        return pos_ == s_.size();
    }

private:
    const std::string& s_;
    size_t pos_ = 0;

    void skipWs() {
        while (pos_ < s_.size() && std::isspace(static_cast<unsigned char>(s_[pos_]))) {
            ++pos_;
        }
    }

    bool parseValue(JsonValue& out) {
        skipWs();
        if (pos_ >= s_.size()) return false;
        char c = s_[pos_];
        if (c == '{') return parseObject(out);
        if (c == '[') return parseArray(out);
        if (c == '"') {
            out.kind = JsonValue::Kind::String;
            return parseString(out.str);
        }
        if (c == 't' && s_.compare(pos_, 4, "true") == 0) {
            pos_ += 4;
            out.kind = JsonValue::Kind::Bool;
            out.boolean = true;
            return true;
        }
        if (c == 'f' && s_.compare(pos_, 5, "false") == 0) {
            pos_ += 5;
            out.kind = JsonValue::Kind::Bool;
            out.boolean = false;
            return true;
        }
        if (c == 'n' && s_.compare(pos_, 4, "null") == 0) {
            pos_ += 4;
            out.kind = JsonValue::Kind::Null;
            return true;
        }
        if (c == '-' || std::isdigit(static_cast<unsigned char>(c))) {
            return parseNumber(out);
        }
        return false;
    }

    bool parseString(std::string& out) {
        if (pos_ >= s_.size() || s_[pos_] != '"') return false;
        ++pos_;
        out.clear();
        while (pos_ < s_.size()) {
            char c = s_[pos_++];
            if (c == '"') return true;
            if (c == '\\') {
                if (pos_ >= s_.size()) return false;
                char esc = s_[pos_++];
                switch (esc) {
                    case '"':  out.push_back('"'); break;
                    case '\\': out.push_back('\\'); break;
                    case '/':  out.push_back('/'); break;
                    case 'b':  out.push_back('\b'); break;
                    case 'f':  out.push_back('\f'); break;
                    case 'n':  out.push_back('\n'); break;
                    case 'r':  out.push_back('\r'); break;
                    case 't':  out.push_back('\t'); break;
                    case 'u': {
                        if (pos_ + 4 > s_.size()) return false;
                        unsigned int code = 0;
                        for (int i = 0; i < 4; ++i) {
                            char h = s_[pos_++];
                            code <<= 4;
                            if (h >= '0' && h <= '9') code |= static_cast<unsigned int>(h - '0');
                            else if (h >= 'a' && h <= 'f') code |= static_cast<unsigned int>(h - 'a' + 10);
                            else if (h >= 'A' && h <= 'F') code |= static_cast<unsigned int>(h - 'A' + 10);
                            else return false;
                        }
                        if (code < 0x80) {
                            out.push_back(static_cast<char>(code));
                        } else if (code < 0x800) {
                            out.push_back(static_cast<char>(0xC0 | (code >> 6)));
                            out.push_back(static_cast<char>(0x80 | (code & 0x3F)));
                        } else {
                            out.push_back(static_cast<char>(0xE0 | (code >> 12)));
                            out.push_back(static_cast<char>(0x80 | ((code >> 6) & 0x3F)));
                            out.push_back(static_cast<char>(0x80 | (code & 0x3F)));
                        }
                        break;
                    }
                    default: out.push_back(esc); break;
                }
            } else {
                out.push_back(c);
            }
        }
        return false;
    }

    bool parseNumber(JsonValue& out) {
        size_t start = pos_;
        if (s_[pos_] == '-') ++pos_;
        while (pos_ < s_.size() && (std::isdigit(static_cast<unsigned char>(s_[pos_])) ||
               s_[pos_] == '.' || s_[pos_] == 'e' || s_[pos_] == 'E' ||
               s_[pos_] == '+' || s_[pos_] == '-')) {
            ++pos_;
        }
        out.kind = JsonValue::Kind::Number;
        out.str = s_.substr(start, pos_ - start);
        return !out.str.empty();
    }

    bool parseArray(JsonValue& out) {
        ++pos_; // '['
        out.kind = JsonValue::Kind::Array;
        out.arr.clear();
        skipWs();
        if (pos_ < s_.size() && s_[pos_] == ']') {
            ++pos_;
            return true;
        }
        while (pos_ < s_.size()) {
            JsonValue elem;
            if (!parseValue(elem)) return false;
            out.arr.push_back(std::move(elem));
            skipWs();
            if (pos_ >= s_.size()) return false;
            if (s_[pos_] == ']') {
                ++pos_;
                return true;
            }
            if (s_[pos_] != ',') return false;
            ++pos_;
        }
        return false;
    }

    bool parseObject(JsonValue& out) {
        ++pos_; // '{'
        out.kind = JsonValue::Kind::Object;
        out.obj.clear();
        skipWs();
        if (pos_ < s_.size() && s_[pos_] == '}') {
            ++pos_;
            return true;
        }
        while (pos_ < s_.size()) {
            skipWs();
            std::string key;
            if (!parseString(key)) return false;
            skipWs();
            if (pos_ >= s_.size() || s_[pos_] != ':') return false;
            ++pos_;
            JsonValue val;
            if (!parseValue(val)) return false;
            out.obj[std::move(key)] = std::move(val);
            skipWs();
            if (pos_ >= s_.size()) return false;
            if (s_[pos_] == '}') {
                ++pos_;
                return true;
            }
            if (s_[pos_] != ',') return false;
            ++pos_;
        }
        return false;
    }
};

std::string buildHranaPayload(const std::string& sql, const std::vector<SqlParam>& params) {
    std::ostringstream oss;
    oss << R"({"requests":[{"type":"execute","stmt":{"sql":")"
        << np::escapeJsonString(sql) << "\"";
    if (!params.empty()) {
        oss << R"(,"args":[)";
        for (size_t i = 0; i < params.size(); ++i) {
            if (i > 0) oss << ',';
            if (params[i].type == SqlParam::Type::Null) {
                oss << R"({"type":"null"})";
            } else if (params[i].type == SqlParam::Type::Integer) {
                oss << R"({"type":"integer","value":")"
                    << np::escapeJsonString(params[i].value) << "\"}";
            } else {
                oss << R"({"type":"text","value":")"
                    << np::escapeJsonString(params[i].value) << "\"}";
            }
        }
        oss << "]";
    }
    oss << R"(}},{"type":"close"}]})";
    return oss.str();
}

} // namespace

void DbStore::initialize() {
    std::string rawUrl = np::getEnvOr("TURSO_DATABASE_URL", "libsql://linkedin-cfradar.aws-ap-south-1.turso.io");
    std::string token = np::getEnvOr("TURSO_AUTH_TOKEN", "");

    g_tursoDisplayUrl = rawUrl;
    g_tursoToken = token;

    if (!rawUrl.empty() && !token.empty() && token != "your_turso_auth_token_here") {
        g_tursoHttpUrl = toHttpsPipelineUrl(rawUrl);
        g_useTurso = true;
        std::cout << "[DB] Turso (libSQL) HTTPS pipeline enabled: " << g_tursoDisplayUrl << "\n";
    } else {
        g_useTurso = false;
        Database::connect();
        std::cout << "[DB] TURSO_AUTH_TOKEN not set; using local SQLite WAL fallback ("
                  << np::getEnvOr("DATABASE_URL", "sqlite://./data/imagica.db") << ").\n"
                  << "[DB] Add TURSO_AUTH_TOKEN to .env to connect directly to "
                  << (rawUrl.empty() ? "Turso" : rawUrl) << ".\n";
    }
}

bool DbStore::isUsingTurso() { return g_useTurso; }
std::string DbStore::modeName() { return g_useTurso ? "turso" : "local_sqlite"; }
std::string DbStore::endpointDisplay() {
    return g_useTurso ? g_tursoDisplayUrl : np::getEnvOr("DATABASE_URL", "sqlite://./data/imagica.db");
}

QueryResult DbStore::execute(const std::string& sql, const std::vector<SqlParam>& params) {
    if (g_useTurso) {
        return executeTurso(sql, params);
    }
    return executeLocalSqlite(sql, params);
}

QueryResult DbStore::executeTurso(const std::string& sql, const std::vector<SqlParam>& params) {
    QueryResult res;
    std::string payload = buildHranaPayload(sql, params);

    std::map<std::string, std::string> headers = {
        { "Authorization", "Bearer " + g_tursoToken },
        { "Content-Type", "application/json" }
    };

    np::FetchResponse httpRes = np::post(g_tursoHttpUrl, payload, headers);
    if (!httpRes.ok()) {
        res.ok = false;
        res.error = "Turso HTTP " + std::to_string(httpRes.status) + ": " + httpRes.body;
        return res;
    }

    JsonValue root;
    MiniJsonParser parser(httpRes.body);
    if (!parser.parse(root)) {
        res.ok = false;
        res.error = "Failed to parse Turso JSON response";
        return res;
    }

    const JsonValue* results = root.get("results");
    if (!results || results->kind != JsonValue::Kind::Array || results->arr.empty()) {
        res.ok = false;
        res.error = "Turso response missing results array";
        return res;
    }

    const JsonValue& first = results->arr[0];
    const JsonValue* typeVal = first.get("type");
    if (typeVal && typeVal->str == "error") {
        const JsonValue* errObj = first.get("error");
        const JsonValue* msg = errObj ? errObj->get("message") : nullptr;
        res.ok = false;
        res.error = msg ? msg->str : "Turso SQL error";
        return res;
    }

    const JsonValue* responseObj = first.get("response");
    const JsonValue* resultObj = responseObj ? responseObj->get("result") : nullptr;
    if (!resultObj) {
        res.ok = true;
        return res;
    }

    if (const JsonValue* rowId = resultObj->get("last_insert_rowid")) {
        if (rowId->kind == JsonValue::Kind::String && !rowId->str.empty()) {
            try { res.lastInsertRowId = std::stoll(rowId->str); } catch (...) {}
        } else if (rowId->kind == JsonValue::Kind::Number && !rowId->str.empty()) {
            try { res.lastInsertRowId = std::stoll(rowId->str); } catch (...) {}
        }
    }
    if (const JsonValue* aff = resultObj->get("affected_row_count")) {
        if (!aff->str.empty()) {
            try { res.affectedRows = std::stoll(aff->str); } catch (...) {}
        }
    }

    std::vector<std::string> colNames;
    if (const JsonValue* cols = resultObj->get("cols"); cols && cols->kind == JsonValue::Kind::Array) {
        for (const auto& c : cols->arr) {
            const JsonValue* n = c.get("name");
            colNames.push_back(n ? n->str : "");
        }
    }

    if (const JsonValue* rows = resultObj->get("rows"); rows && rows->kind == JsonValue::Kind::Array) {
        for (const auto& r : rows->arr) {
            if (r.kind != JsonValue::Kind::Array) continue;
            std::map<std::string, std::string> rowMap;
            for (size_t i = 0; i < r.arr.size() && i < colNames.size(); ++i) {
                const JsonValue& cell = r.arr[i];
                const JsonValue* cellType = cell.get("type");
                if (cellType && cellType->str == "null") {
                    rowMap[colNames[i]] = "";
                } else if (const JsonValue* cellVal = cell.get("value")) {
                    rowMap[colNames[i]] = cellVal->str;
                } else {
                    rowMap[colNames[i]] = "";
                }
            }
            res.rows.push_back(std::move(rowMap));
        }
    }

    res.ok = true;
    return res;
}

QueryResult DbStore::executeLocalSqlite(const std::string& sql, const std::vector<SqlParam>& params) {
    QueryResult res;
    try {
        auto guard = Database::acquire();
        auto* sqliteConn = dynamic_cast<np::SQLiteConnection*>(guard.get());
        if (!sqliteConn) {
            res.ok = false;
            res.error = "Local fallback requires SQLite connection";
            return res;
        }

        // Convert SqlParam list to np::SqlValue list via ISqlConnection prepared API
        std::vector<np::SqlValue> bound;
        bound.reserve(params.size());
        for (const auto& p : params) {
            if (p.type == SqlParam::Type::Null) {
                bound.push_back(nullptr);
            } else if (p.type == SqlParam::Type::Integer) {
                bound.push_back(static_cast<int64_t>(std::stoll(p.value)));
            } else {
                bound.push_back(p.value);
            }
        }

        std::string trimmed = sql;
        while (!trimmed.empty() && std::isspace(static_cast<unsigned char>(trimmed.front()))) {
            trimmed.erase(0, 1);
        }
        std::string upper = trimmed.substr(0, 6);
        for (auto& c : upper) c = static_cast<char>(std::toupper(static_cast<unsigned char>(c)));

        if (upper == "SELECT" || upper == "PRAGMA") {
            res.rows = guard->queryAllParams(sql, bound);
        } else {
            guard->executeParams(sql, bound);
            if (upper == "INSERT") {
                auto idRows = guard->queryAllParams("SELECT last_insert_rowid() AS id;", {});
                if (!idRows.empty() && idRows[0].count("id")) {
                    try { res.lastInsertRowId = std::stoll(idRows[0].at("id")); } catch (...) {}
                }
            }
        }
        res.ok = true;
    } catch (const std::exception& ex) {
        res.ok = false;
        res.error = ex.what();
    }
    return res;
}

void DbStore::runMigrations() {
    const std::vector<std::string> statements = {
        R"sql(
            CREATE TABLE IF NOT EXISTS users (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
                display_name  TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at    INTEGER NOT NULL,
                last_login_at INTEGER NOT NULL
            );
        )sql",
        R"sql(
            CREATE TABLE IF NOT EXISTS sessions (
                token         TEXT PRIMARY KEY,
                user_id       INTEGER NOT NULL,
                expires_at    INTEGER NOT NULL
            );
        )sql",
        R"sql(
            CREATE TABLE IF NOT EXISTS avatars (
                user_id       INTEGER PRIMARY KEY,
                skin_color    TEXT NOT NULL DEFAULT '#f2c29b',
                outfit_type   TEXT NOT NULL DEFAULT 'hoodie',
                outfit_color  TEXT NOT NULL DEFAULT '#5b8c5a',
                accent_color  TEXT NOT NULL DEFAULT '#e6a15c',
                face_style    TEXT NOT NULL DEFAULT 'happy',
                hat_type      TEXT NOT NULL DEFAULT 'none',
                backpack_type TEXT NOT NULL DEFAULT 'scout_pack',
                updated_at    INTEGER NOT NULL
            );
        )sql",
        R"sql(
            CREATE TABLE IF NOT EXISTS pets (
                user_id       INTEGER PRIMARY KEY,
                pet_type      TEXT NOT NULL DEFAULT 'cat',
                pet_color     TEXT NOT NULL DEFAULT '#e89b5a',
                pet_name      TEXT NOT NULL DEFAULT 'Mochi',
                updated_at    INTEGER NOT NULL
            );
        )sql",
        R"sql(
            CREATE TABLE IF NOT EXISTS boards (
                board_id      TEXT PRIMARY KEY,
                island_id     TEXT NOT NULL DEFAULT 'middle_island',
                strokes_json  TEXT NOT NULL DEFAULT '[]',
                updated_at    INTEGER NOT NULL
            );
        )sql"
    };

    for (const auto& stmt : statements) {
        auto r = execute(stmt);
        if (!r.ok) {
            std::cerr << "[DB] Migration error: " << r.error << "\n";
        }
    }

    // Safe additive column migrations for existing databases (ignore "duplicate column" errors)
    const std::vector<std::string> alterCols = {
        "ALTER TABLE users   ADD COLUMN role        TEXT NOT NULL DEFAULT 'player';",
        "ALTER TABLE avatars ADD COLUMN lower_type  TEXT NOT NULL DEFAULT 'scout_shorts';",
        "ALTER TABLE avatars ADD COLUMN lower_color TEXT NOT NULL DEFAULT '#2e6b34';",
        "ALTER TABLE avatars ADD COLUMN shoe_type   TEXT NOT NULL DEFAULT 'sneakers';",
        "ALTER TABLE avatars ADD COLUMN shoe_color  TEXT NOT NULL DEFAULT '#5c3d2e';"
    };
    for (const auto& alt : alterCols) {
        execute(alt);
    }
    std::cout << "[DB] Schema migrations verified (" << modeName() << ").\n";
}

} // namespace imagica
