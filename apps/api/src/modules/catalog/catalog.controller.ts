import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  UseGuards
} from "@nestjs/common";

import {
  Throttle,
  ThrottlerGuard
} from "@nestjs/throttler";

import { CatalogService } from "./catalog.service";

@UseGuards(ThrottlerGuard)
@Throttle({
  default: {
    limit: 120,
    ttl: 60_000
  }
})
@Controller("catalog")
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService
  ) {}

  @Get("releases")
  @Header("Cache-Control", "no-store")
  listReleases(@Query() query: unknown) {
    return this.catalog.listReleases(query);
  }

  @Get("releases/:slug")
  @Header("Cache-Control", "no-store")
  getRelease(
    @Param("slug") slug: string,
    @Query() query: unknown
  ) {
    return this.catalog.getRelease(slug, query);
  }

  @Get("singles")
  @Header("Cache-Control", "no-store")
  listSingles(@Query() query: unknown) {
    return this.catalog.listSingles(query);
  }

  @Get("albums")
  @Header("Cache-Control", "no-store")
  listAlbums(@Query() query: unknown) {
    return this.catalog.listAlbums(query);
  }

  @Get("eps")
  @Header("Cache-Control", "no-store")
  listEps(@Query() query: unknown) {
    return this.catalog.listEps(query);
  }

  @Get("artists")
  @Header("Cache-Control", "no-store")
  listArtists(@Query() query: unknown) {
    return this.catalog.listArtists(query);
  }

  @Get("artists/:slug")
  @Header("Cache-Control", "no-store")
  getArtist(
    @Param("slug") slug: string,
    @Query() query: unknown
  ) {
    return this.catalog.getArtist(slug, query);
  }

  @Get("recordings/:id")
  @Header("Cache-Control", "no-store")
  getRecording(
    @Param("id") id: string,
    @Query() query: unknown
  ) {
    return this.catalog.getRecording(id, query);
  }

  @Throttle({
    default: {
      limit: 30,
      ttl: 60_000
    }
  })
  @Get("search")
  @Header("Cache-Control", "no-store")
  search(@Query() query: unknown) {
    return this.catalog.search(query);
  }

  @Get("genres")
  @Header("Cache-Control", "no-store")
  listGenres(@Query() query: unknown) {
    return this.catalog.listGenres(query);
  }
}
