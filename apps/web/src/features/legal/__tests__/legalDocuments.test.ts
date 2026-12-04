import {
  LEGAL_DOCUMENTS,
  LEGAL_CATEGORIES,
  getLegalDocument,
} from "../data/legalDocuments";

describe("Ködörö Legal Center", () => {
  test("contains the 24 planned documents", () => {
    expect(LEGAL_DOCUMENTS).toHaveLength(24);
  });

  test("uses unique document slugs", () => {
    const slugs = LEGAL_DOCUMENTS.map(
      document => document.slug
    );

    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("uses valid document categories", () => {
    for (const document of LEGAL_DOCUMENTS) {
      expect(LEGAL_CATEGORIES).toContain(
        document.category
      );
    }
  });

  test("contains non-empty document sections", () => {
    for (const document of LEGAL_DOCUMENTS) {
      expect(document.sections.length).toBeGreaterThan(0);

      for (const section of document.sections) {
        expect(section.title.trim()).not.toBe("");
        expect(section.content.trim()).not.toBe("");
      }
    }
  });

  test("resolves copyright and related rights separately", () => {
    expect(
      getLegalDocument("droits-auteur")
    ).toBeDefined();

    expect(
      getLegalDocument("droits-voisins")
    ).toBeDefined();
  });

  test("returns undefined for unknown documents", () => {
    expect(
      getLegalDocument("unknown-document")
    ).toBeUndefined();
  });
});
