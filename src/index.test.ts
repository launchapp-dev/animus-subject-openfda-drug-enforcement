import { describe, expect, it } from "vitest";
import {
  classificationKey,
  labelsFromRecord,
  matchesConfiguredFilters,
  matchesFilters,
  nativeStatus,
  normalized,
  parseOpenFdaDate,
  parseRecallSubjectId,
  priorityFromRecord,
  quoteSearchValue,
  recallNumberFromRecord,
  recallSubjectId,
  statusFromRecord,
  subjectFromRecord,
} from "./index";

const config = {
  apiUrl: "https://api.fda.gov",
  search: "product_description:aspirin",
  limit: 50,
};

const record = {
  event_id: "99341",
  recall_number: "D-1234-2025",
  status: "Ongoing",
  classification: "Class II",
  product_type: "Drugs",
  product_description: "Ibuprofen tablets distributed in retail bottles",
  product_quantity: "120 bottles",
  reason_for_recall: "Bottle label may include an incorrect strength statement.",
  recalling_firm: "Example Pharma LLC",
  distribution_pattern: "Distributed nationwide in the United States.",
  address_1: "100 Pharma Way",
  state: "NJ",
  city: "Princeton",
  country: "United States",
  postal_code: "08540",
  voluntary_mandated: "Voluntary: Firm initiated",
  initial_firm_notification: "Letter",
  report_date: "20250507",
  recall_initiation_date: "20250421",
  center_classification_date: "20250501",
  code_info: "Lot ABC123",
  openfda: {},
};

describe("openFDA drug enforcement helpers", () => {
  it("builds ids", () => {
    expect(recallSubjectId("D-1234-2025")).toBe("openfda.drug_enforcement:D-1234-2025");
    expect(parseRecallSubjectId("openfda.drug_enforcement:D-1234-2025")).toBe("D-1234-2025");
    expect(quoteSearchValue('F "quoted"')).toBe('"F \\"quoted\\""');
  });

  it("maps records to subjects", () => {
    const subject = subjectFromRecord(config, record, "2026-05-29T16:00:00Z");
    expect(subject.id).toBe("openfda.drug_enforcement:D-1234-2025");
    expect(subject.kind).toBe("openfda.drug_enforcement");
    expect(subject.title).toBe("Class II: Ibuprofen tablets distributed in retail bottles");
    expect(subject.status).toBe("in-progress");
    expect(subject.native_status).toBe("ongoing");
    expect(subject.assignee).toBe("Example Pharma LLC");
    expect(subject.priority).toBe(1);
    expect(subject.custom?.recall_number).toBe("D-1234-2025");
    expect(subject.custom?.event_id).toBe("99341");
  });

  it("extracts enforcement fields", () => {
    expect(recallNumberFromRecord(record)).toBe("D-1234-2025");
    expect(normalized("Class II")).toBe("class-ii");
    expect(classificationKey(record)).toBe("class-ii");
    expect(nativeStatus(record)).toBe("ongoing");
    expect(statusFromRecord(record)).toBe("in-progress");
    expect(statusFromRecord({ ...record, status: "Completed" })).toBe("done");
    expect(statusFromRecord({ ...record, status: "Ongoing", classification: "Class I" })).toBe("blocked");
    expect(priorityFromRecord({ ...record, classification: "Class III" })).toBe(2);
  });

  it("labels and filters records", () => {
    expect(labelsFromRecord(config, record)).toEqual([
      "openfda",
      "drug-enforcement",
      "ongoing",
      "search:product_description:aspirin",
      "classification:class-ii",
      "status:ongoing",
      "product_type:Drugs",
      "country:United States",
      "state:NJ",
      "firm:Example Pharma LLC",
      "report_year:2025",
    ]);
    expect(matchesConfiguredFilters({ ...config, localClassification: "Class II", localStatus: "ongoing" }, record)).toBe(true);
    expect(matchesConfiguredFilters({ ...config, localClassification: "Class I" }, record)).toBe(false);
    expect(matchesConfiguredFilters({ ...config, localQuery: "ibuprofen" }, record)).toBe(true);
    expect(matchesFilters(config, record, { labels_all: ["openfda", "drug-enforcement", "ongoing"] })).toBe(true);
  });

  it("normalizes openFDA dates", () => {
    expect(parseOpenFdaDate("20250507")).toBe("2025-05-07T00:00:00.000Z");
    expect(parseOpenFdaDate(undefined)).toBeUndefined();
  });
});
