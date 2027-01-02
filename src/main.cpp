/* ============================================================================
   IMAGICA SERVER ENTRYPOINT (Thin Composition Root)
   ============================================================================ */

#include "novacpp/html.hpp"
#include "novacpp/env.hpp"
#include "novacpp/redis_state.hpp"
#include "backend/TursoClient.hpp"
#include "backend/UserAuthService.hpp"
#include "backend/Auth.hpp"
#include "routes/AppRoutes.hpp"
#include <atomic>
#include <chrono>
#include <csignal>
#include <iostream>
#include <thread>

#if defined(__MINGW32__)
namespace np::Context {
    thread_local std::string current_session_id = "default";
    thread_local std::map<std::string, std::string> current_params;
}
#endif

static volatile std::sig_atomic_t g_shutdownRequested = 0;

void signalHandler(int /*signum*/) {
    g_shutdownRequested = 1;
}

int main() {
    np::loadEnv(".env");

    std::signal(SIGINT, signalHandler);
#if defined(SIGTERM)
    std::signal(SIGTERM, signalHandler);
#endif

    np::NovaBuilder app;
    std::atomic<bool> appDone{false};
    std::thread signalWatcher([&app, &appDone]() {
        while (!appDone.load()) {
            if (g_shutdownRequested) {
                std::cout << "\n[Imagica] Caught termination signal. Draining..." << std::endl;
                app.stop();
                break;
            }
            std::this_thread::sleep_for(std::chrono::milliseconds(50));
        }
    });

    std::string redisUrl = np::getEnvOr("REDIS_URL", "");
    if (!redisUrl.empty()) {
        np::useStateStore(np::RedisStateStore::fromUri(redisUrl));
    }

    imagica::DbStore::initialize();
    imagica::DbStore::runMigrations();
    imagica::UserAuthService::seedReservedAdmins();
    Auth::initializeSessions();

    registerAppRoutes(app);

    int port = std::stoi(np::getEnvOr("PORT", "8080"));
    app.listen(port);

    appDone.store(true);
    if (signalWatcher.joinable()) signalWatcher.join();
    return 0;
}
