import { z } from "zod";

export const catalogIdSchema = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
);

export const catalogSlugSchema = z.string()
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const releaseTypeSchema = z.enum([
  "SINGLE",
  "EP",
  "ALBUM",
]);

export const paginationSchema = z.object({
  page: z.number().int().min(1).max(1000),
  limit: z.number().int().min(1).max(50),
  hasMore: z.boolean(),
});

export function catalogPageSchema<T extends z.ZodType>(
  item: T
) {
  return z.object({
    items: z.array(item).max(50),
    pagination: paginationSchema,
  }).refine(
    (value) => value.items.length <= value.pagination.limit,
    "Invalid catalog pagination"
  );
}

export const releaseSchema = z.object({
  id: catalogIdSchema,
  slug: catalogSlugSchema,
  title: z.string(),
  description: z.string().nullable(),
  type: releaseTypeSchema,
  release_date: z.string().regex(
    /^\d{4}-\d{2}-\d{2}$/
  ).nullable(),
  published_at: z.string().datetime({
    offset: true,
  }),
  track_count: z.number().int().nonnegative(),
});

export const artistSchema = z.object({
  id: catalogIdSchema,
  slug: catalogSlugSchema,
  stage_name: z.string(),
  biography: z.string().nullable(),
  country_code: z.string().nullable(),
});

export const genreSchema = z.object({
  id: catalogIdSchema,
  slug: catalogSlugSchema,
  name: z.string(),
});

export const recordingSchema = z.object({
  id: catalogIdSchema,
  title: z.string(),
  duration_seconds: z.number().int().nonnegative().nullable(),
  genre_slug: catalogSlugSchema.nullable(),
  genre_name: z.string().nullable(),
});

export const releaseTrackSchema = z.object({
  release_id: catalogIdSchema,
  recording_id: catalogIdSchema,
  disc_number: z.number().int().positive(),
  track_number: z.number().int().positive(),
  title: z.string(),
  duration_seconds: z.number().int().nonnegative().nullable(),
  genre_slug: catalogSlugSchema.nullable(),
  genre_name: z.string().nullable(),
});

export const artistCreditSchema = z.object({
  artist_id: catalogIdSchema,
  slug: catalogSlugSchema,
  stage_name: z.string(),
  role: z.string(),
  position: z.number().int().nonnegative(),
});

export const releaseListSchema = catalogPageSchema(
  releaseSchema
);

export const artistListSchema = catalogPageSchema(
  artistSchema
);

export const genreListSchema = catalogPageSchema(
  genreSchema
);

export const recordingListSchema = catalogPageSchema(
  recordingSchema
);

export const releaseDetailSchema = z.object({
  release: releaseSchema,
  tracks: catalogPageSchema(releaseTrackSchema),
  artists: catalogPageSchema(artistCreditSchema),
});

export const artistDetailSchema = z.object({
  artist: artistSchema,
  releases: releaseListSchema,
});

export const recordingDetailSchema = z.object({
  recording: recordingSchema,
  artists: catalogPageSchema(artistCreditSchema),
});

export const searchResultSchema = z.object({
  query: z.string().min(2).max(100),
  releases: releaseListSchema,
  recordings: recordingListSchema,
  artists: artistListSchema,
});

export const catalogSchemas = {
  releases: releaseListSchema,
  singles: releaseListSchema,
  albums: releaseListSchema,
  eps: releaseListSchema,
  artists: artistListSchema,
  genres: genreListSchema,
  releaseDetail: releaseDetailSchema,
  artistDetail: artistDetailSchema,
  recordingDetail: recordingDetailSchema,
  search: searchResultSchema,
};

export type CatalogRelease = z.infer<typeof releaseSchema>;

export type CatalogArtist = z.infer<typeof artistSchema>;

export type CatalogGenre = z.infer<typeof genreSchema>;

export type CatalogRecording = z.infer<
  typeof recordingSchema
>;

export type CatalogReleaseTrack = z.infer<
  typeof releaseTrackSchema
>;

export type CatalogArtistCredit = z.infer<
  typeof artistCreditSchema
>;

export type CatalogPagination = z.infer<
  typeof paginationSchema
>;

export type CatalogReleaseDetail = z.infer<
  typeof releaseDetailSchema
>;

export type CatalogArtistDetail = z.infer<
  typeof artistDetailSchema
>;

export type CatalogRecordingDetail = z.infer<
  typeof recordingDetailSchema
>;

export type CatalogSearchResult = z.infer<
  typeof searchResultSchema
>;

export type CatalogEndpoint = keyof typeof catalogSchemas;

export type CatalogResponse<K extends CatalogEndpoint> =
  z.infer<(typeof catalogSchemas)[K]>;

export type CatalogReleaseType = z.infer<
  typeof releaseTypeSchema
>;
