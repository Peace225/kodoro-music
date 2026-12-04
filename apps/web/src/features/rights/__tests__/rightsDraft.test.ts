import {
  EMPTY_RIGHTS_DRAFT,
  validateRightsStep,
  validateRightsDraft,
  type RightsDraft,
} from "../data/rightsDraft";

const validDraft: RightsDraft = {
  ...EMPTY_RIGHTS_DRAFT,
  title: "Œuvre de test",
  genre: "Rumba",
  language: "Sango",
  author: "Auteur test",
  composer: "Compositeur test",
  performer: "Interprète test",
  producer: "Producteur test",
  masterOwner: "Titulaire test",
  rightsBasis: "holder",
  territories: "Centrafrique",
  licenceStart: "2026-12-04",
  streaming: true,
  declaration: true,
};

describe("Ködörö Rights Management", () => {
  test("rejects empty identification", () => {
    expect(
      validateRightsStep(EMPTY_RIGHTS_DRAFT, 0)
    ).toHaveLength(3);
  });

  test("requires contributors and master owner", () => {
    expect(
      validateRightsStep(EMPTY_RIGHTS_DRAFT, 1)
    ).toHaveLength(5);
  });

  test("rejects invalid ISRC format", () => {
    expect(
      validateRightsStep({
        ...validDraft,
        isrc: "INVALID",
      }, 1)
    ).not.toHaveLength(0);
  });

  test("rejects reversed licence dates", () => {
    expect(
      validateRightsStep({
        ...validDraft,
        licenceEnd: "2026-01-01",
      }, 2)
    ).not.toHaveLength(0);
  });

  test("requires exploitation modes", () => {
    expect(
      validateRightsStep(EMPTY_RIGHTS_DRAFT, 3)
    ).not.toHaveLength(0);
  });

  test("rejects invalid commercial price", () => {
    expect(
      validateRightsStep({
        ...validDraft,
        sale: true,
        price: -100,
      }, 3)
    ).not.toHaveLength(0);
  });

  test("requires the declaration", () => {
    expect(
      validateRightsStep({
        ...validDraft,
        declaration: false,
      }, 4)
    ).not.toHaveLength(0);
  });

  test("accepts a complete documentary draft", () => {
    expect(
      validateRightsDraft(validDraft)
    ).toEqual([]);
  });
});
