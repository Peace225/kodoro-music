require("reflect-metadata");

const assert = require("node:assert/strict");
const { test } = require("node:test");

const { createApp } = require("../dist/app.js");

const { DatabaseService } = require(
  "../dist/database/database.service.js"
);

const { CatalogRepository } = require(
  "../dist/modules/catalog/catalog.repository.js"
);

test(
  "real PostgreSQL catalog integration with publication lock",
  { timeout: 60000 },
  async () => {
    const url = new URL(
      process.env.DATABASE_URL || ""
    );

    assert.equal(url.protocol, "postgresql:");
    assert.equal(url.hostname, "127.0.0.1");
    assert.equal(url.port, "5434");
    assert.equal(url.pathname, "/kodoro_music_dev");
    assert.equal(url.username, "kodoro_app");
    assert.equal(url.search, "?schema=public");
    assert.equal(url.hash, "");

    const app = await createApp();

    try {
      await app.listen(0, "127.0.0.1");

      const base = await app.getUrl();

      const database = app.get(DatabaseService);
      const client = database.getClient();
      const repository = app.get(CatalogRepository);

      const [identity] = await client.$queryRaw`
        SELECT
          current_database()::text AS database,
          current_user::text AS username
      `;

      assert.equal(identity.database, "kodoro_music_dev");
      assert.equal(identity.username, "kodoro_app");

      console.log("PASS : role PostgreSQL reel");

      const privateTables = [
        "artists",
        "recordings",
        "recording_artists",
        "releases",
        "release_tracks",
        "release_artists",
        "music_products",
        "music_prices",
        "audio_assets"
      ];

      for (const table of privateTables) {
        const [permission] = await client.$queryRaw`
          SELECT
            has_table_privilege(
              current_user,
              ${"public." + table}::text,
              'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'
            ) AS table_access,

            has_any_column_privilege(
              current_user,
              ${"public." + table}::text,
              'SELECT,INSERT,UPDATE,REFERENCES'
            ) AS column_access
        `;

        assert.equal(permission.table_access, false);
        assert.equal(permission.column_access, false);

        console.log(
          `PASS : table privee ${table}`
        );
      }

      const publicViews = [
        "public_releases",
        "public_recordings",
        "public_release_tracks",
        "public_artists",
        "public_release_artists",
        "public_recording_artists",
        "public_genres"
      ];

      for (const view of publicViews) {
        const [permission] = await client.$queryRaw`
          SELECT
            has_table_privilege(
              current_user,
              ${"kodoro_catalog." + view}::text,
              'SELECT'
            ) AS can_read
        `;

        assert.equal(permission.can_read, true);

        console.log(`PASS : lecture ${view}`);
      }

      let passed = 0;

      async function check(endpoint, expected, validate) {
        const response = await fetch(
          `${base}/api/v1/catalog${endpoint}`,
          {
            signal: AbortSignal.timeout(10000)
          }
        );

        const body = await response.json();

        assert.equal(
          response.status,
          expected,
          `Unexpected status: ${endpoint}`
        );

        if (validate) {
          validate(body);
        }

        passed++;

        console.log(
          `PASS ${expected} ${endpoint}`
        );
      }

      function emptyPage(body) {
        assert.deepEqual(body.items, []);
        assert.equal(body.pagination.hasMore, false);
      }

      for (const endpoint of [
        "/releases",
        "/singles",
        "/albums",
        "/eps",
        "/artists",
        "/releases?page=2&limit=10",
        "/releases?type=ALBUM",
        "/releases?genre=afro",
        "/releases?artist=artiste-test",
        "/releases?q=afro"
      ]) {
        await check(endpoint, 200, emptyPage);
      }

      await check("/genres", 200, body => {
        assert.ok(Array.isArray(body.items));
      });

      await check("/search?q=afro", 200, body => {
        emptyPage(body.releases);
        emptyPage(body.recordings);
        emptyPage(body.artists);
      });

      await check(
        "/releases?q=" +
        encodeURIComponent("' OR 1=1 --"),
        200,
        emptyPage
      );

      const unknownId =
        "99999999-9999-4999-8999-999999999999";

      await check("/releases/album-inexistant", 404);

      await check("/artists/artiste-inexistant", 404);

      await check(`/recordings/${unknownId}`, 404);

      await check("/releases?page=0", 400);

      await check("/releases?limit=51", 400);

      await check("/search", 400);

      await check("/singles?type=ALBUM", 400);

      await check("/recordings/invalid", 400);

      assert.equal(passed, 21);

      // Verification directe des requetes detail
      // non atteintes par les routes HTTP 404.

      assert.deepEqual(
        await repository.listReleaseTracks(
          unknownId, 21, 0
        ),
        []
      );

      assert.deepEqual(
        await repository.listReleaseArtists(
          unknownId, 21, 0
        ),
        []
      );

      assert.deepEqual(
        await repository.listRecordingArtists(
          unknownId, 21, 0
        ),
        []
      );

      console.log("21 TESTS HTTP REELS VALIDES");
      console.log("3 REQUETES DETAIL SQL VALIDEES");

    } finally {
      await app.close();
    }
  }
);
