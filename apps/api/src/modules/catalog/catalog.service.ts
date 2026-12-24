import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException
} from "@nestjs/common";

import { CatalogRepository } from "./catalog.repository";

import {
  paginate,
  type ReleaseType
} from "./catalog.types";

import {
  parseCatalogQuery,
  parseSlug,
  parseRecordingId
} from "./dto/catalog-query.dto";

const RELEASE_KEYS = [
  "page",
  "limit",
  "type",
  "q",
  "genre",
  "artist",
  "country"
];

const LIST_KEYS = [
  "page",
  "limit",
  "q"
];

const DETAIL_KEYS = [
  "page",
  "limit"
];

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(
    CatalogService.name
  );

  constructor(
    private readonly repository: CatalogRepository
  ) {}

  private restrictQuery(
    raw: unknown,
    allowed: readonly string[]
  ): Record<string, unknown> {
    if (
      !raw ||
      typeof raw !== "object" ||
      Array.isArray(raw)
    ) {
      throw new BadRequestException(
        "Invalid catalog query"
      );
    }

    const query = raw as Record<string, unknown>;

    for (const key of Object.keys(query)) {
      if (!allowed.includes(key)) {
        throw new BadRequestException(
          "Unsupported catalog parameter"
        );
      }
    }

    return query;
  }

  private async read<T>(
    operation: string,
    callback: () => Promise<T>
  ): Promise<T> {
    try {
      return await callback();
    } catch {
      this.logger.error(
        `Catalog database operation failed: ${operation}`
      );

      throw new ServiceUnavailableException(
        "Music catalog temporarily unavailable"
      );
    }
  }

  async listReleases(
    raw: unknown,
    forcedType?: ReleaseType
  ) {
    const query = parseCatalogQuery(
      this.restrictQuery(raw, RELEASE_KEYS),
      forcedType
    );

    const rows = await this.read(
      "listReleases",
      () => this.repository.listReleases(query)
    );

    return paginate(rows, query);
  }

  async listSingles(raw: unknown) {
    return this.listReleases(raw, "SINGLE");
  }

  async listAlbums(raw: unknown) {
    return this.listReleases(raw, "ALBUM");
  }

  async listEps(raw: unknown) {
    return this.listReleases(raw, "EP");
  }

  async getRelease(
    rawSlug: unknown,
    rawQuery: unknown
  ) {
    const slug = parseSlug(rawSlug);

    const query = parseCatalogQuery(
      this.restrictQuery(
        rawQuery,
        DETAIL_KEYS
      )
    );

    const release = await this.read(
      "findRelease",
      () => this.repository.findRelease(slug)
    );

    if (!release) {
      throw new NotFoundException(
        "Music release not found"
      );
    }

    const [tracks, artists] = await this.read(
      "getReleaseDetails",
      () => Promise.all([
        this.repository.listReleaseTracks(
          release.id,
          query.limit + 1,
          query.offset
        ),
        this.repository.listReleaseArtists(
          release.id,
          query.limit + 1,
          query.offset
        )
      ])
    );

    return {
      release,
      tracks: paginate(tracks, query),
      artists: paginate(artists, query)
    };
  }

  async listArtists(raw: unknown) {
    const query = parseCatalogQuery(
      this.restrictQuery(raw, [...LIST_KEYS,"country"])
    );

    const rows = await this.read(
      "listArtists",
      () => this.repository.listArtists(query)
    );

    return paginate(rows, query);
  }

  async getArtist(
    rawSlug: unknown,
    rawQuery: unknown
  ) {
    const slug = parseSlug(rawSlug);

    const query = parseCatalogQuery(
      this.restrictQuery(
        rawQuery,
        ["page", "limit", "type"]
      )
    );

    const artist = await this.read(
      "findArtist",
      () => this.repository.findArtist(slug)
    );

    if (!artist) {
      throw new NotFoundException(
        "Artist not found"
      );
    }

    const releases = await this.read(
      "listArtistReleases",
      () => this.repository.listReleases({
        ...query,
        artist: artist.slug
      })
    );

    return {
      artist,
      releases: paginate(releases, query)
    };
  }

  async getRecording(
    rawId: unknown,
    rawQuery: unknown
  ) {
    const id = parseRecordingId(rawId);

    const query = parseCatalogQuery(
      this.restrictQuery(
        rawQuery,
        DETAIL_KEYS
      )
    );

    const recording = await this.read(
      "findRecording",
      () => this.repository.findRecording(id)
    );

    if (!recording) {
      throw new NotFoundException(
        "Recording not found"
      );
    }

    const artists = await this.read(
      "listRecordingArtists",
      () => this.repository.listRecordingArtists(
        recording.id,
        query.limit + 1,
        query.offset
      )
    );

    return {
      recording,
      artists: paginate(artists, query)
    };
  }

  async search(raw: unknown) {
    const query = parseCatalogQuery(
      this.restrictQuery(raw, LIST_KEYS)
    );

    if (!query.q) {
      throw new BadRequestException(
        "Search query is required"
      );
    }

    const [
      releases,
      recordings,
      artists
    ] = await this.read(
      "searchCatalog",
      () => Promise.all([
        this.repository.listReleases(query),
        this.repository.listRecordings(query),
        this.repository.listArtists(query)
      ])
    );

    return {
      query: query.q,
      releases: paginate(releases, query),
      recordings: paginate(recordings, query),
      artists: paginate(artists, query)
    };
  }

  async listGenres(raw: unknown) {
    const query = parseCatalogQuery(
      this.restrictQuery(raw, LIST_KEYS)
    );

    const rows = await this.read(
      "listGenres",
      () => this.repository.listGenres(query)
    );

    return paginate(rows, query);
  }
}
