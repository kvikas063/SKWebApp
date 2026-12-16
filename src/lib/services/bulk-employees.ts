import { z } from "zod";
import { EmployeeType, TaxRegime } from "@prisma/client";

export const BULK_MAX_ROWS = 500;

export const BULK_EMPLOYEE_HEADERS = [
  "employeeCode",
  "firstName",
  "lastName",
  "email",
  "phone",
  "dateOfJoining",
  "dateOfBirth",
  "employeeType",
  "taxRegime",
  "designation",
  "department",
  "bankName",
  "bankAccountNo",
  "bankIfsc",
  "pan",
  "uan",
  "esiNumber",
  "address",
] as const;

export const SAMPLE_EMPLOYEE_ROWS: string[][] = [
  [...BULK_EMPLOYEE_HEADERS],
  [
    "EMP101",
    "Aarav",
    "Sharma",
    "aarav.sharma@company.com",
    "+91 9876543210",
    "2026-04-01",
    "1996-08-15",
    "REGULAR",
    "NEW",
    "Software Engineer",
    "Engineering",
    "HDFC Bank",
    "50100012345678",
    "HDFC0001234",
    "ABCDE1234F",
    "101234567890",
    "",
    "Bengaluru, Karnataka",
  ],
  [
    "EMP102",
    "Priya",
    "Nair",
    "priya.nair@company.com",
    "+91 9812345670",
    "2026-04-15",
    "1994-11-22",
    "PROBATION",
    "OLD",
    "HR Executive",
    "Human Resources",
    "ICICI Bank",
    "000401234567",
    "ICIC0000004",
    "FGHIJ5678K",
    "",
    "",
    "Mumbai, Maharashtra",
  ],
];

type CanonicalField =
  | (typeof BULK_EMPLOYEE_HEADERS)[number]
  | "password";

const HEADER_ALIASES: Record<string, CanonicalField> = {
  employeecode: "employeeCode",
  empcode: "employeeCode",
  code: "employeeCode",
  firstname: "firstName",
  fname: "firstName",
  lastname: "lastName",
  lname: "lastName",
  email: "email",
  emailaddress: "email",
  phone: "phone",
  phonenumber: "phone",
  mobile: "phone",
  dateofjoining: "dateOfJoining",
  joiningdate: "dateOfJoining",
  doj: "dateOfJoining",
  dateofbirth: "dateOfBirth",
  dob: "dateOfBirth",
  employeetype: "employeeType",
  type: "employeeType",
  taxregime: "taxRegime",
  regime: "taxRegime",
  designation: "designation",
  role: "designation",
  title: "designation",
  department: "department",
  dept: "department",
  bankname: "bankName",
  bankaccountno: "bankAccountNo",
  accountnumber: "bankAccountNo",
  accountno: "bankAccountNo",
  bankifsc: "bankIfsc",
  ifsc: "bankIfsc",
  ifsccode: "bankIfsc",
  pan: "pan",
  pannumber: "pan",
  uan: "uan",
  uannumber: "uan",
  esinumber: "esiNumber",
  esi: "esiNumber",
  address: "address",
  password: "password",
};

function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeDateString(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T00:00:00.000Z`;
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime()) && d.getUTCDate() === day) return d;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

function normalizeEmployeeType(raw: string): EmployeeType | null {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!cleaned) return EmployeeType.REGULAR;
  if (cleaned in EmployeeType) return cleaned as EmployeeType;
  return null;
}

function normalizeTaxRegime(raw: string): TaxRegime | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+REGIME$/i, "").trim();
  if (!cleaned) return TaxRegime.NEW;
  if (cleaned === "NEW" || cleaned === "OLD") return cleaned as TaxRegime;
  return null;
}

const bulkRowSchema = z.object({
  employeeCode: z.string().trim().min(1, "Employee code is required").max(40),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  phone: z.string().trim().max(30).optional(),
  dateOfJoining: z.date(),
  dateOfBirth: z.date().optional(),
  employeeType: z.nativeEnum(EmployeeType),
  taxRegime: z.nativeEnum(TaxRegime),
  designation: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
  bankName: z.string().trim().max(100).optional(),
  bankAccountNo: z.string().trim().max(40).optional(),
  bankIfsc: z.string().trim().max(20).optional(),
  pan: z.string().trim().max(20).optional(),
  uan: z.string().trim().max(30).optional(),
  esiNumber: z.string().trim().max(30).optional(),
  address: z.string().trim().max(500).optional(),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
});

export type ValidBulkEmployee = z.infer<typeof bulkRowSchema>;

export type ParsedBulkRow = {
  rowNumber: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  designation: string;
  dateOfJoining: string;
  employeeType: string;
  taxRegime: string;
  errors: string[];
  data: ValidBulkEmployee | null;
};

export function parseBulkEmployeeRows(sheetRows: string[][]): {
  headerError: string | null;
  rows: ParsedBulkRow[];
} {
  if (sheetRows.length === 0) {
    return { headerError: "The uploaded Excel sheet is empty.", rows: [] };
  }

  const headerRow = sheetRows[0];
  const colToField = new Map<number, CanonicalField>();
  const seenFields = new Set<CanonicalField>();

  headerRow.forEach((rawHeader, idx) => {
    const normalized = normalizeHeaderKey(rawHeader);
    const field = HEADER_ALIASES[normalized];
    if (field && !seenFields.has(field)) {
      colToField.set(idx, field);
      seenFields.add(field);
    }
  });

  const requiredHeaders: CanonicalField[] = [
    "employeeCode",
    "firstName",
    "lastName",
    "email",
    "dateOfJoining",
  ];
  const missingHeaders = requiredHeaders.filter((f) => !seenFields.has(f));
  if (missingHeaders.length > 0) {
    return {
      headerError: `Missing required column(s): ${missingHeaders.join(", ")}. Download the sample Excel template for the expected columns.`,
      rows: [],
    };
  }

  const dataRows = sheetRows.slice(1);
  if (dataRows.length === 0) {
    return { headerError: "No employee data rows found below the header row.", rows: [] };
  }
  if (dataRows.length > BULK_MAX_ROWS) {
    return {
      headerError: `Too many rows (${dataRows.length}). Maximum ${BULK_MAX_ROWS} employees per upload.`,
      rows: [],
    };
  }

  const seenCodes = new Map<string, number>();
  const seenEmails = new Map<string, number>();
  const rows: ParsedBulkRow[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const rawCells = dataRows[i];
    const rowNumber = i + 2; // 1-based Excel row (row 1 is header)

    const record: Partial<Record<CanonicalField, string>> = {};
    for (const [colIdx, field] of colToField.entries()) {
      record[field] = (rawCells[colIdx] ?? "").trim();
    }

    const errors: string[] = [];

    const dojRaw = record.dateOfJoining ?? "";
    const doj = normalizeDateString(dojRaw);
    if (!dojRaw) {
      errors.push("Date of joining is required");
    } else if (!doj) {
      errors.push(`Invalid dateOfJoining "${dojRaw}" (use YYYY-MM-DD)`);
    }

    const dobRaw = record.dateOfBirth ?? "";
    let dob: Date | undefined;
    if (dobRaw) {
      const parsedDob = normalizeDateString(dobRaw);
      if (!parsedDob) {
        errors.push(`Invalid dateOfBirth "${dobRaw}" (use YYYY-MM-DD)`);
      } else {
        dob = parsedDob;
      }
    }

    const empTypeRaw = record.employeeType ?? "";
    const employeeType = normalizeEmployeeType(empTypeRaw);
    if (!employeeType) {
      errors.push(
        `Invalid employeeType "${empTypeRaw}" (expected REGULAR, PART_TIME, PROBATION, or CONTRACTUAL)`
      );
    }

    const regimeRaw = record.taxRegime ?? "";
    const taxRegime = normalizeTaxRegime(regimeRaw);
    if (!taxRegime) {
      errors.push(`Invalid taxRegime "${regimeRaw}" (expected NEW or OLD)`);
    }

    const opt = (v?: string) => (v && v.length > 0 ? v : undefined);

    const candidate = {
      employeeCode: record.employeeCode ?? "",
      firstName: record.firstName ?? "",
      lastName: record.lastName ?? "",
      email: record.email ?? "",
      phone: opt(record.phone),
      dateOfJoining: doj ?? new Date(0),
      dateOfBirth: dob,
      employeeType: employeeType ?? EmployeeType.REGULAR,
      taxRegime: taxRegime ?? TaxRegime.NEW,
      designation: opt(record.designation),
      department: opt(record.department),
      bankName: opt(record.bankName),
      bankAccountNo: opt(record.bankAccountNo),
      bankIfsc: opt(record.bankIfsc)?.toUpperCase(),
      pan: opt(record.pan)?.toUpperCase(),
      uan: opt(record.uan),
      esiNumber: opt(record.esiNumber),
      address: opt(record.address),
      password: opt(record.password),
    };

    const validated = bulkRowSchema.safeParse(candidate);
    if (!validated.success) {
      for (const issue of validated.error.issues) {
        if (!errors.includes(issue.message)) {
          errors.push(issue.message);
        }
      }
    }

    const codeKey = (record.employeeCode ?? "").toLowerCase();
    if (codeKey) {
      const prevRow = seenCodes.get(codeKey);
      if (prevRow !== undefined) {
        errors.push(`Duplicate employeeCode in file (matches row ${prevRow})`);
      } else {
        seenCodes.set(codeKey, rowNumber);
      }
    }

    const emailKey = (record.email ?? "").toLowerCase();
    if (emailKey) {
      const prevRow = seenEmails.get(emailKey);
      if (prevRow !== undefined) {
        errors.push(`Duplicate email in file (matches row ${prevRow})`);
      } else {
        seenEmails.set(emailKey, rowNumber);
      }
    }

    rows.push({
      rowNumber,
      employeeCode: record.employeeCode ?? "",
      firstName: record.firstName ?? "",
      lastName: record.lastName ?? "",
      email: (record.email ?? "").toLowerCase(),
      department: record.department ?? "",
      designation: record.designation ?? "",
      dateOfJoining: doj ? doj.toISOString().slice(0, 10) : dojRaw,
      employeeType: employeeType ?? empTypeRaw,
      taxRegime: taxRegime ?? regimeRaw,
      errors,
      data: errors.length === 0 && validated.success ? validated.data : null,
    });
  }

  return { headerError: null, rows };
}
