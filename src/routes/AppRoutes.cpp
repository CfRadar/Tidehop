#include "routes/AppRoutes.hpp"
#include "routes/AuthRoutes.hpp"
#include "routes/WorldRoutes.hpp"
#include "routes/GameRoutes.hpp"
#include "routes/SkribbleRoutes.hpp"
#include "pages/IslandPage.hpp"

void registerAppRoutes(np::NovaBuilder& app) {
    app.route("/", renderIslandPage);

    app.get("/favicon.ico", [](const httplib::Request&, httplib::Response& res) {
        res.set_redirect("/assets/NovaCPP.png", 302);
    });

    // Serve 3D Blender-exported GLB models
    app.get("/models/middle_island.glb", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/assets/models/middle_island.glb", "model/gltf-binary", req, res);
    });
    app.get("/models/islander_character.glb", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/assets/models/islander_character.glb", "model/gltf-binary", req, res);
    });
    app.get("/models/table_games.glb", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/assets/models/table_games.glb", "model/gltf-binary", req, res);
    });

    // Serve 3D Three.js client modules
    app.get("/game/island3d.js", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/game/island3d.js", "application/javascript; charset=utf-8", req, res);
    });
    app.get("/game/avatar.js", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/game/avatar.js", "application/javascript; charset=utf-8", req, res);
    });
    app.get("/game/table_games.js", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/game/table_games.js", "application/javascript; charset=utf-8", req, res);
    });
    app.get("/game/table_games_3d.js", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/game/table_games_3d.js", "application/javascript; charset=utf-8", req, res);
    });
    app.get("/game/skribble.js", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/game/skribble.js", "application/javascript; charset=utf-8", req, res);
    });
    app.get("/game/audio.js", [](const httplib::Request& req, httplib::Response& res) {
        np::serveStaticFile("render/game/audio.js", "application/javascript; charset=utf-8", req, res);
    });

    // Serve 3D Blender-rendered wardrobe thumbnail PNGs (safe regex: lowercase alnum + underscore only)
    app.get(R"(/wardrobe/([a-z0-9_]+\.png))", [](const httplib::Request& req, httplib::Response& res) {
        if (req.matches.size() < 2) {
            res.status = 400;
            return;
        }
        std::string fname = req.matches[1].str();
        np::serveStaticFile("render/assets/wardrobe/" + fname, "image/png", req, res);
    });

    registerAuthRoutes(app);
    registerWorldRoutes(app);
    registerGameRoutes(app);
    registerSkribbleRoutes(app);
}
