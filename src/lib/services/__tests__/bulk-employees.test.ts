import { describe, expect, it } from "vitest";
import { parseBulkEmployeeRows, SAMPLE_EMPLOYEE_ROWS } from "../bulk-employees";

describe("parseBulkEmployeeRows", () => {
  it("parses valid sample rows cleanly", () => {
    const res = parseBulkEmployeeRows(SAMPLE_EMPLOYEE_ROWS);
    expect(res.headerError).toBeNull();
    expect(res.rows).toHaveLength(2);
    expect(res.rows[0].errors).toEqual([]);
    expect(res.rows[0].data?.employeeCode).toBe("EMP101");
    expect(res.rows[0].data?.employeeType).toBe("REGULAR");
    expect(res.rows[1].errors).toEqual([]);
    expect(res.rows[1].data?.taxRegime).toBe("OLD");
  });

  it("supports human-friendly column header aliases and DD/MM/YYYY dates", () => {
    const res = parseBulkEmployeeRows([
      ["Employee Code", "First Name", "Last Name", "Email Address", "DOJ", "Employee Type", "Tax Regime"],
      ["EMP301", "Rohan", "Verma", "ROHAN@COMPANY.COM", "15/05/2026", "Part Time", "New Regime"],
    ]);

    expect(res.headerError).toBeNull();
    expect(res.rows[0].errors).toEqual([]);
    expect(res.rows[0].data?.email).toBe("rohan@company.com");
    expect(res.rows[0].data?.employeeType).toBe("PART_TIME");
    expect(res.rows[0].data?.taxRegime).toBe("NEW");
    expect(res.rows[0].dateOfJoining).toBe("2026-05-15");
  });

  it("reports missing required columns in headerError", () => {
    const res = parseBulkEmployeeRows([
      ["employeeCode", "firstName"],
      ["EMP1", "John"],
    ]);
    expect(res.headerError).toMatch(/Missing required column/i);
    expect(res.rows).toEqual([]);
  });

  it("flags invalid emails, invalid dates, and duplicate codes/emails within the file", () => {
    const res = parseBulkEmployeeRows([
      ["employeeCode", "firstName", "lastName", "email", "dateOfJoining"],
      ["EMP101", "Alice", "Roy", "alice@company.com", "2026-04-01"],
      ["emp101", "Bob", "Roy", "alice@company.com", "not-a-date"],
      ["EMP102", "Charlie", "Sen", "bad-email", "2026-04-02"],
    ]);

    expect(res.headerError).toBeNull();
    expect(res.rows[0].errors).toEqual([]);
    expect(res.rows[1].errors.some((e) => /Duplicate employeeCode/i.test(e))).toBe(true);
    expect(res.rows[1].errors.some((e) => /Duplicate email/i.test(e))).toBe(true);
    expect(res.rows[1].errors.some((e) => /Invalid dateOfJoining/i.test(e))).toBe(true);
    expect(res.rows[2].errors.some((e) => /Invalid email/i.test(e))).toBe(true);
  });
});
