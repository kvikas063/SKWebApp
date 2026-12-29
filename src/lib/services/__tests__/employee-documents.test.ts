import { describe, it, expect, vi, beforeEach } from "vitest";

const { findManyMock, createMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
  createMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employeeDocument: {
      findMany: findManyMock,
      create: createMock,
    },
  },
}));

import {
  LEGACY_DOCUMENT_SELECT,
  isMissingColumnError,
  findEmployeeDocumentsSlice,
  createEmployeeDocument,
} from "../employee-documents";

describe("employee-documents schema drift fallback", () => {
  beforeEach(() => {
    findManyMock.mockReset();
    createMock.mockReset();
  });

  it("detects P2022 / ColumnNotFound errors and ignores unrelated errors", () => {
    expect(isMissingColumnError({ code: "P2022" })).toBe(true);
    expect(isMissingColumnError({ code: "42703" })).toBe(true);
    expect(
      isMissingColumnError(
        new Error("The column `EmployeeDocument.expiresAt` does not exist in the current database.")
      )
    ).toBe(true);
    expect(isMissingColumnError(new Error("Connection refused"))).toBe(false);
    expect(isMissingColumnError(null)).toBe(false);
  });

  it("falls back to legacy select when findMany throws P2022", async () => {
    const legacyRow = {
      id: "doc-1",
      employeeId: "emp-1",
      type: "OTHER",
      fileName: "offer.pdf",
      filePath: "/tmp/offer.pdf",
      mimeType: "application/pdf",
      fileSize: 1024,
      uploadedAt: new Date("2026-01-01T00:00:00.000Z"),
    };

    findManyMock
      .mockRejectedValueOnce({ code: "P2022" })
      .mockResolvedValueOnce([legacyRow]);

    const rows = await findEmployeeDocumentsSlice("emp-1", { take: 10, skip: 0 });
    expect(findManyMock).toHaveBeenCalledTimes(2);
    expect(findManyMock.mock.calls[1][0]).toMatchObject({
      where: { employeeId: "emp-1" },
      select: LEGACY_DOCUMENT_SELECT,
      take: 10,
      skip: 0,
    });
    expect(rows).toEqual([{ ...legacyRow, expiresAt: null, uploadedBy: null }]);
  });

  it("falls back to legacy create when create throws P2022", async () => {
    const legacyCreated = {
      id: "doc-2",
      employeeId: "emp-1",
      type: "PAN",
      fileName: "pan.pdf",
      filePath: "/tmp/pan.pdf",
      mimeType: "application/pdf",
      fileSize: 2048,
      uploadedAt: new Date("2026-01-02T00:00:00.000Z"),
    };

    createMock
      .mockRejectedValueOnce({ code: "P2022" })
      .mockResolvedValueOnce(legacyCreated);

    const created = await createEmployeeDocument({
      employeeId: "emp-1",
      type: "PAN",
      fileName: "pan.pdf",
      filePath: "/tmp/pan.pdf",
      mimeType: "application/pdf",
      fileSize: 2048,
      expiresAt: new Date("2028-01-01T00:00:00.000Z"),
      uploadedBy: "user-1",
    });

    expect(createMock).toHaveBeenCalledTimes(2);
    expect(createMock.mock.calls[1][0]).toMatchObject({
      select: LEGACY_DOCUMENT_SELECT,
    });
    expect(created).toEqual({ ...legacyCreated, expiresAt: null, uploadedBy: null });
  });
});
