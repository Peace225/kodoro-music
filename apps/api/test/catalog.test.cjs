require("reflect-metadata");

const assert = require("node:assert/strict");
const { test, before, after } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

const { Module } = require("@nestjs/common");
const { NestFactory } = require("@nestjs/core");
const { ThrottlerModule } = require("@nestjs/throttler");

function compiled(filename) {
  const root = path.resolve(__dirname, "../dist");

  function walk(dir) {
    return fs.readdirSync(dir, {
      withFileTypes: true
    }).flatMap(entry => {
      const target = path.join(dir, entry.name);

      return entry.isDirectory()
        ? walk(target)
        : entry.name === filename
          ? [target]
          : [];
    });
  }

  const matches = walk(root);

  assert.equal(
    matches.length,
    1,
    `Expected one compiled file: ${filename}`
  );

  return require(matches[0]);
}

const {
  CatalogService
} = compiled("catalog.service.js");

const {
  CatalogController
} = compiled("catalog.controller.js");

const {
  CatalogRepository
} = compiled("catalog.repository.js");

const {
  parseCatalogQuery,
  parseSlug,
  parseRecordingId
} = compiled("catalog-query.dto.js");

const {
  paginate
} = compiled("catalog.types.js");

const RELEASE_ID =
  "11111111-1111-4111-8111-111111111111";

const ARTIST_ID =
  "22222222-2222-4222-8222-222222222222";

const RECORDING_ID =
  "33333333-3333-4333-8333-333333333333";

const UNKNOWN_ID =
  "99999999-9999-4999-8999-999999999999";

const release = {
  id: RELEASE_ID,
  slug: "album-test",
  title: "Album Test",
  description: "Test fixture",
  type: "ALBUM",
  release_date: "2026-12-01",
  published_at: new Date(
    "2026-12-01T12:00:00Z"
  ),
  track_count: 1
};

const artist = {
  id: ARTIST_ID,
  slug: "artiste-test",
  stage_name: "Artiste Test",
  biography: null,
  country_code: "CF"
};

const recording = {
  id: RECORDING_ID,
  title: "Titre Test",
  duration_seconds: 180,
  genre_slug: "afro",
  genre_name: "Afro"
};

const credit = {
  artist_id: ARTIST_ID,
  slug: artist.slug,
  stage_name: artist.stage_name,
  role: "PRIMARY",
  position: 0
};

const track = {
  release_id: RELEASE_ID,
  recording_id: RECORDING_ID,
  disc_number: 1,
  track_number: 1,
  title: recording.title,
  duration_seconds: 180,
  genre_slug: "afro",
  genre_name: "Afro"
};

function makeRepository(overrides = {}) {
  return {
    listReleases: async () => [release],

    findRelease: async slug =>
      slug === release.slug ? release : null,

    listReleaseTracks: async () => [track],

    listReleaseArtists: async () => [credit],

    listArtists: async () => [artist],

    findArtist: async slug =>
      slug === artist.slug ? artist : null,

    findRecording: async id =>
      id === recording.id ? recording : null,

    listRecordings: async () => [recording],

    listRecordingArtists: async () => [credit],

    listGenres: async () => [{
      id: "44444444-4444-4444-8444-444444444444",
      slug: "afro",
      name: "Afro"
    }],

    ...overrides
  };
}

function hasStatus(status) {
  return error =>
    typeof error.getStatus === "function" &&
    error.getStatus() === status;
}

// ========================================
// VALIDATION DES PARAMETRES
// ========================================

test("catalog default pagination", () => {
  const query = parseCatalogQuery({});

  assert.equal(query.page, 1);
  assert.equal(query.limit, 20);
  assert.equal(query.offset, 0);
  assert.equal(query.type, null);
});

test("catalog pagination offset", () => {
  const query = parseCatalogQuery({
    page: "3",
    limit: "10"
  });

  assert.equal(query.offset, 20);
});

test("catalog maximum pagination accepted", () => {
  const query = parseCatalogQuery({
    page: "1000",
    limit: "50"
  });

  assert.equal(query.offset, 49950);
});

const invalidQueries = [
  ["zero page", { page: "0" }],
  ["negative page", { page: "-1" }],
  ["decimal page", { page: "1.5" }],
  ["excessive page", { page: "1001" }],
  ["zero limit", { limit: "0" }],
  ["excessive limit", { limit: "51" }],
  ["duplicate page", { page: ["1", "2"] }],
  ["nested limit", { limit: { value: "10" } }],
  ["unknown parameter", { admin: "true" }],
  ["invalid type", { type: "VIDEO" }],
  ["short search", { q: "a" }],
  ["long search", { q: "a".repeat(101) }],
  ["control character", { q: "ab\u0000cd" }],
  ["invalid genre", { genre: "../private" }],
  ["invalid artist", { artist: "artist name" }]
];

for (const [name, query] of invalidQueries) {
  test(`catalog rejects ${name}`, () => {
    assert.throws(
      () => parseCatalogQuery(query),
      hasStatus(400)
    );
  });
}

test("catalog trims search", () => {
  assert.equal(
    parseCatalogQuery({ q: "  afro  " }).q,
    "afro"
  );
});

test("catalog validates forced release type", () => {
  assert.equal(
    parseCatalogQuery({}, "SINGLE").type,
    "SINGLE"
  );

  assert.throws(
    () => parseCatalogQuery(
      { type: "ALBUM" },
      "SINGLE"
    ),
    hasStatus(400)
  );
});

test("catalog validates slug", () => {
  assert.equal(
    parseSlug("album-test"),
    "album-test"
  );

  assert.throws(
    () => parseSlug("../private"),
    hasStatus(400)
  );
});

test("catalog validates recording UUID", () => {
  assert.equal(
    parseRecordingId(RECORDING_ID),
    RECORDING_ID
  );

  assert.throws(
    () => parseRecordingId("invalid-id"),
    hasStatus(400)
  );
});

test("catalog pagination removes extra row", () => {
  const result = paginate(
    [1, 2, 3],
    { page: 1, limit: 2, offset: 0 }
  );

  assert.deepEqual(result.items, [1, 2]);
  assert.equal(result.pagination.hasMore, true);
});

test("catalog empty pagination", () => {
  const result = paginate(
    [],
    { page: 1, limit: 20, offset: 0 }
  );

  assert.deepEqual(result.items, []);
  assert.equal(result.pagination.hasMore, false);
});

// ========================================
// SERVICE METIER
// ========================================

test("catalog release filters reach repository", async () => {
  let received;

  const service = new CatalogService(
    makeRepository({
      listReleases: async query => {
        received = query;
        return [release];
      }
    })
  );

  const result = await service.listReleases({
    type: "ALBUM",
    genre: "afro",
    artist: "artiste-test",
    page: "2",
    limit: "10"
  });

  assert.equal(received.type, "ALBUM");
  assert.equal(received.genre, "afro");
  assert.equal(received.artist, artist.slug);
  assert.equal(received.offset, 10);
  assert.equal(result.items[0].id, RELEASE_ID);
});

for (const [method, type] of [
  ["listSingles", "SINGLE"],
  ["listAlbums", "ALBUM"],
  ["listEps", "EP"]
]) {
  test(`catalog ${method} forces ${type}`, async () => {
    let received;

    const service = new CatalogService(
      makeRepository({
        listReleases: async query => {
          received = query;
          return [];
        }
      })
    );

    await service[method]({});

    assert.equal(received.type, type);
  });
}

test("catalog album detail includes tracks and credits", async () => {
  const service = new CatalogService(makeRepository());

  const result = await service.getRelease(
    release.slug,
    {}
  );

  assert.equal(result.release.id, RELEASE_ID);

  assert.equal(
    result.tracks.items[0].recording_id,
    RECORDING_ID
  );

  assert.equal(
    result.artists.items[0].artist_id,
    ARTIST_ID
  );
});

test("catalog artist detail filters discography", async () => {
  let received;

  const service = new CatalogService(
    makeRepository({
      listReleases: async query => {
        received = query;
        return [release];
      }
    })
  );

  const result = await service.getArtist(
    artist.slug,
    { type: "ALBUM" }
  );

  assert.equal(result.artist.id, ARTIST_ID);
  assert.equal(received.artist, artist.slug);
  assert.equal(received.type, "ALBUM");
});

test("catalog recording detail includes credits", async () => {
  const service = new CatalogService(makeRepository());

  const result = await service.getRecording(
    RECORDING_ID,
    {}
  );

  assert.equal(result.recording.id, RECORDING_ID);

  assert.equal(
    result.artists.items[0].artist_id,
    ARTIST_ID
  );
});

test("catalog search returns three categories", async () => {
  const service = new CatalogService(makeRepository());

  const result = await service.search({
    q: "test"
  });

  assert.equal(result.query, "test");
  assert.equal(result.releases.items.length, 1);
  assert.equal(result.recordings.items.length, 1);
  assert.equal(result.artists.items.length, 1);
});

test("catalog missing search returns 400", async () => {
  const service = new CatalogService(makeRepository());

  await assert.rejects(
    () => service.search({}),
    hasStatus(400)
  );
});

test("catalog rejects unsupported artist filters", async () => {
  const service = new CatalogService(makeRepository());

  await assert.rejects(
    () => service.listArtists({ type: "ALBUM" }),
    hasStatus(400)
  );
});

test("catalog missing release returns 404", async () => {
  const service = new CatalogService(makeRepository());

  await assert.rejects(
    () => service.getRelease("unknown", {}),
    hasStatus(404)
  );
});

test("catalog missing artist returns 404", async () => {
  const service = new CatalogService(makeRepository());

  await assert.rejects(
    () => service.getArtist("unknown", {}),
    hasStatus(404)
  );
});

test("catalog missing recording returns 404", async () => {
  const service = new CatalogService(makeRepository());

  await assert.rejects(
    () => service.getRecording(UNKNOWN_ID, {}),
    hasStatus(404)
  );
});

test("catalog database failure is masked", async () => {
  const service = new CatalogService(
    makeRepository({
      listReleases: async () => {
        throw new Error("PRIVATE_DATABASE_ERROR");
      }
    })
  );

  await assert.rejects(
    () => service.listReleases({}),
    error => {
      assert.equal(error.getStatus(), 503);

      assert.ok(
        !error.message.includes(
          "PRIVATE_DATABASE_ERROR"
        )
      );

      return true;
    }
  );
});

// ========================================
// REQUETES SQL PARAMETREES
// ========================================

test("catalog search keeps SQL input parameterized", async () => {
  let captured;

  const repository = new CatalogRepository({
    getClient: () => ({
      $queryRaw: async (strings, ...values) => {
        captured = { strings, values };
        return [];
      }
    })
  });

  const payload = "' OR 1=1 --";

  await repository.listReleases(
    parseCatalogQuery({ q: payload })
  );

  assert.ok(captured.values.includes(payload));

  assert.ok(
    !captured.strings.join("").includes(payload)
  );

  assert.match(
    captured.strings.join(""),
    /kodoro_catalog\.public_releases/
  );
});

// ========================================
// TESTS HTTP NESTJS
// ========================================

let app;
let baseUrl;
let failDatabase = false;

const repository = makeRepository({
  listReleases: async query => {
    if (failDatabase) {
      throw new Error("PRIVATE_DATABASE_ERROR");
    }

    return query.type && query.type !== "ALBUM"
      ? []
      : [release];
  }
});

class CatalogTestModule {}

Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 20
      }
    ])
  ],
  controllers: [CatalogController],
  providers: [
    CatalogService,
    {
      provide: CatalogRepository,
      useValue: repository
    }
  ]
})(CatalogTestModule);

before(async () => {
  app = await NestFactory.create(
    CatalogTestModule,
    {
      logger: false,
      abortOnError: false
    }
  );

  app.setGlobalPrefix("api/v1");

  await app.listen(0, "127.0.0.1");

  baseUrl = await app.getUrl();
});

after(async () => {
  if (app) {
    await app.close();
  }
});

const endpoints = [
  "/releases",
  "/releases/album-test",
  "/singles",
  "/albums",
  "/eps",
  "/artists",
  "/artists/artiste-test",
  `/recordings/${RECORDING_ID}`,
  "/search?q=test",
  "/genres"
];

for (const endpoint of endpoints) {
  test(`HTTP GET catalog${endpoint}`, async () => {
    const response = await fetch(
      `${baseUrl}/api/v1/catalog${endpoint}`
    );

    assert.equal(response.status, 200);

    assert.equal(
      response.headers.get("cache-control"),
      "no-store"
    );

    const body = await response.json();

    assert.ok(body && typeof body === "object");
  });
}

const invalidEndpoints = [
  "/releases?page=0",
  "/releases?limit=51",
  "/releases?page=1&page=2",
  "/releases?admin=true",
  "/singles?type=ALBUM",
  "/artists?genre=afro",
  "/recordings/not-a-uuid",
  "/search",
  "/search?q=a"
];

for (const endpoint of invalidEndpoints) {
  test(`HTTP 400 catalog${endpoint}`, async () => {
    const response = await fetch(
      `${baseUrl}/api/v1/catalog${endpoint}`
    );

    assert.equal(response.status, 400);
    await response.json();
  });
}

for (const endpoint of [
  "/releases/unknown",
  "/artists/unknown",
  `/recordings/${UNKNOWN_ID}`
]) {
  test(`HTTP 404 catalog${endpoint}`, async () => {
    const response = await fetch(
      `${baseUrl}/api/v1/catalog${endpoint}`
    );

    assert.equal(response.status, 404);
    await response.json();
  });
}

test("HTTP catalog refuses POST", async () => {
  const response = await fetch(
    `${baseUrl}/api/v1/catalog/releases`,
    { method: "POST" }
  );

  assert.equal(response.status, 404);
  await response.json();
});

test("HTTP catalog refuses unversioned route", async () => {
  const response = await fetch(
    `${baseUrl}/catalog/releases`
  );

  assert.equal(response.status, 404);
  await response.json();
});

test("HTTP catalog masks database outage", async () => {
  failDatabase = true;

  try {
    const response = await fetch(
      `${baseUrl}/api/v1/catalog/releases`
    );

    assert.equal(response.status, 503);

    const body = await response.text();

    assert.ok(
      !body.includes("PRIVATE_DATABASE_ERROR")
    );
  } finally {
    failDatabase = false;
  }
});

test("HTTP catalog recovers after database outage", async () => {
  const response = await fetch(
    `${baseUrl}/api/v1/catalog/releases`
  );

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.equal(body.items[0].id, RELEASE_ID);
});


// KODORO_CATALOG_THROTTLE_TESTS

async function withRealCatalogApp(callback) {
  const { createApp } = require("../dist/app.js");

  const instance = await createApp();

  let releaseReads = 0;
  let genreReads = 0;

  try {
    const repo = instance.get(CatalogRepository);

    Object.assign(
      repo,
      makeRepository({
        listReleases: async () => {
          releaseReads++;
          return [];
        },

        listGenres: async () => {
          genreReads++;
          return [];
        }
      })
    );

    await instance.listen(0, "127.0.0.1");

    const base = await instance.getUrl();

    await callback({
      base,
      releaseReads: () => releaseReads,
      genreReads: () => genreReads
    });

  } finally {
    await instance.close();
  }
}

async function catalogRequest(
  base,
  endpoint,
  expected,
  headers = {}
) {
  const response = await fetch(
    `${base}/api/v1/catalog${endpoint}`,
    {
      headers,
      signal: AbortSignal.timeout(10000)
    }
  );

  const body = await response.json();

  assert.equal(
    response.status,
    expected,
    `Unexpected status: ${endpoint}`
  );

  return body;
}

test(
  "catalog search limits requests to 30 per minute",
  { timeout: 45000 },
  async () => {
    await withRealCatalogApp(async context => {

      for (let i = 0; i < 30; i++) {
        await catalogRequest(
          context.base,
          "/search?q=afro",
          200
        );
      }

      assert.equal(
        context.releaseReads(),
        30
      );

      await catalogRequest(
        context.base,
        "/search?q=afro",
        429
      );

      assert.equal(
        context.releaseReads(),
        30,
        "Blocked request reached repository"
      );

      // Le changement de header ne doit pas
      // contourner la limite sur le serveur local.

      await catalogRequest(
        context.base,
        "/search?q=autre",
        429,
        {
          "X-Forwarded-For": "192.0.2.55"
        }
      );

      assert.equal(
        context.releaseReads(),
        30
      );

      // Le quota de recherche ne bloque pas
      // les autres endpoints.

      await catalogRequest(
        context.base,
        "/genres",
        200
      );
    });
  }
);

test(
  "catalog consultation limits requests to 120 per minute",
  { timeout: 45000 },
  async () => {
    await withRealCatalogApp(async context => {

      for (let i = 0; i < 120; i++) {
        await catalogRequest(
          context.base,
          "/genres",
          200
        );
      }

      assert.equal(
        context.genreReads(),
        120
      );

      await catalogRequest(
        context.base,
        "/genres",
        429
      );

      assert.equal(
        context.genreReads(),
        120,
        "Blocked request reached repository"
      );

      await catalogRequest(
        context.base,
        "/releases",
        200
      );
    });
  }
);

test("market filtering accepts CF/CI and binds country to public views",async()=>{
 let received;
 const service=new CatalogService(makeRepository({listReleases:async q=>{received=q;return[release]},listArtists:async q=>{received=q;return[artist]}}));
 await service.listReleases({country:"CI"});assert.equal(received.country,"CI");
 await service.listArtists({country:"CF"});assert.equal(received.country,"CF");
 for(const country of ["FR","ci","CI' OR 1=1",["CI","CF"]])assert.throws(()=>parseCatalogQuery({country}),hasStatus(400));
 await assert.rejects(service.listGenres({country:"CI"}),hasStatus(400));
 await assert.rejects(service.getArtist(artist.slug,{country:"CI"}),hasStatus(400));
 const calls=[];const repo=new CatalogRepository({getClient:()=>({$queryRaw:async(strings,...values)=>{calls.push({strings:strings.join("?"),values});return[]}})});
 await repo.listReleases(parseCatalogQuery({country:"CI"}));await repo.listArtists(parseCatalogQuery({country:"CF"}));
 assert.ok(calls[0].strings.includes("kodoro_catalog.public_release_artists"));assert.ok(calls[0].strings.includes("kodoro_catalog.public_artists"));
 assert.ok(calls[0].values.includes("CI")&&!calls[0].strings.includes("'CI'"));assert.ok(calls[1].values.includes("CF")&&calls[1].strings.includes("country_code"));
});
