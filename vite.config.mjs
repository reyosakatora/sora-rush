// Dev-server middleware agar /api/leaderboard berjalan tanpa 404 saat npm run dev / test.mjs.
function leaderboardDevPlugin() {
  const board = new Map();

  return {
    name: "sora-rush-leaderboard-dev",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (!url.pathname.endsWith("/api/leaderboard")) return next();
        if (req.method === "GET") {
          const sort = url.searchParams.get("sort") === "time" ? "time" : "points";
          const cParam = url.searchParams.get("course");
          let list = [...board.values()];
          if (cParam !== null && cParam !== "all") {
            const c = Number(cParam);
            if (Number.isInteger(c)) list = list.filter((e) => e.course === c);
          }
          list.sort((a, b) =>
            sort === "time"
              ? (a.bestTime || 9999) - (b.bestTime || 9999) || b.points - a.points
              : b.points - a.points || (a.bestTime || 9999) - (b.bestTime || 9999),
          );
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true, top: list.slice(0, 30), updatedAt: Date.now() }));
          return;
        }
        if (req.method === "POST") {
          let raw = "";
          req.on("data", (ch) => {
            raw += ch;
            if (raw.length > 16384) raw = raw.slice(0, 16384);
          });
          req.on("end", () => {
            let body = {};
            try {
              body = JSON.parse(raw || "{}");
            } catch {}
            const id = String(body.id || "dev").slice(0, 32);
            const name =
              String(body.name || "PEMAIN")
                .replace(/[^\p{L}\p{N} _.-]/gu, "")
                .trim()
                .slice(0, 12)
                .toUpperCase() || "PEMAIN";
            const pts = Math.max(0, Math.min(500, Number(body.points) | 0));
            const time = Number.isFinite(+body.time) && +body.time > 0 ? +body.time : 0;
            const course = Math.max(0, Math.min(4, Number(body.course) | 0));
            const mode = String(body.mode || "race").slice(0, 12);
            const prev = board.get(id);
            const entry = prev
              ? {
                  ...prev,
                  name,
                  points: prev.points + pts,
                  races: prev.races + 1,
                  wins: prev.wins + (body.won ? 1 : 0),
                  bestTime:
                    time > 0 && (!prev.bestTime || time < prev.bestTime)
                      ? time
                      : prev.bestTime,
                  course:
                    time > 0 && (!prev.bestTime || time < prev.bestTime)
                      ? course
                      : prev.course,
                  mode,
                  updatedAt: Date.now(),
                }
              : {
                  id,
                  name,
                  points: pts,
                  bestTime: time,
                  races: 1,
                  wins: body.won ? 1 : 0,
                  course,
                  mode,
                  updatedAt: Date.now(),
                };
            board.set(id, entry);
            const top = [...board.values()]
              .sort((a, b) => b.points - a.points || (a.bestTime || 9999) - (b.bestTime || 9999))
              .slice(0, 30);
            const rank = top.findIndex((e) => e.id === id) + 1;
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, rank, entry, top }));
          });
          return;
        }
        next();
      });
    },
  };
}

export default {
  plugins: [leaderboardDevPlugin()],
};
