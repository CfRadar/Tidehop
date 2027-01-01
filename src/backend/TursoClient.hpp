#pragma once

#include <string>
#include <vector>
#include <map>
#include <cstdint>

namespace imagica {

struct SqlParam {
    enum class Type { Text, Integer, Null };
    Type type = Type::Text;
    std::string value;

    static SqlParam text(std::string v) { return { Type::Text, std::move(v) }; }
    static SqlParam integer(int64_t v) { return { Type::Integer, std::to_string(v) }; }
    static SqlParam nullVal() { return { Type::Null, "" }; }
};

struct QueryResult {
    bool ok = false;
    std::string error;
    std::vector<std::map<std::string, std::string>> rows;
    int64_t lastInsertRowId = 0;
    int64_t affectedRows = 0;
};

// Unified SQL store for Imagica:
// Uses Turso (libSQL) Hrana v2 HTTPS pipeline when TURSO_DATABASE_URL & TURSO_AUTH_TOKEN are set,
// and gracefully falls back to NovaCPP's local SQLite WAL pool when TURSO_AUTH_TOKEN is empty.
class DbStore {
public:
    static void initialize();
    static bool isUsingTurso();
    static std::string modeName();
    static std::string endpointDisplay();

    static QueryResult execute(const std::string& sql, const std::vector<SqlParam>& params = {});
    static void runMigrations();

private:
    static QueryResult executeTurso(const std::string& sql, const std::vector<SqlParam>& params);
    static QueryResult executeLocalSqlite(const std::string& sql, const std::vector<SqlParam>& params);
};

} // namespace imagica
