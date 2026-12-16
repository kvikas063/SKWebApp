import { deflateRawSync } from "node:zlib";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  buildXlsxBuffer,
  excelSerialToISODate,
  indexToColRef,
  parseXlsxRows,
} from "../xlsx";

function createCustomZip(entries: Array<{ name: string; content: string }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, "utf8");
    const raw = Buffer.from(e.content, "utf8");
    const comp = deflateRawSync(raw);
    const crc = crc32(raw) >>> 0;

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    locals.push(lh, nameBuf, comp);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    centalsOrPush(centrals, cd, nameBuf);
    offset += lh.length + nameBuf.length + comp.length;
  }

  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, cdBuf, eocd]);
}

function centalsOrPush(arr: Buffer[], cd: Buffer, nameBuf: Buffer) {
  arr.push(cd, nameBuf);
}

describe("xlsx service", () => {
  it("converts 0-based column indices to Excel column letters", () => {
    expect(indexToColRef(0)).toBe("A");
    expect(indexToColRef(25)).toBe("Z");
    expect(indexToColRef(26)).toBe("AA");
    expect(indexToColRef(27)).toBe("AB");
  });

  it("converts Excel serial numbers to ISO dates", () => {
    expect(excelSerialToISODate(45658)).toBe("2025-01-01");
    expect(excelSerialToISODate(46113)).toBe("2026-04-01");
  });

  it("round-trips rows through buildXlsxBuffer and parseXlsxRows", () => {
    const input = [
      ["employeeCode", "firstName", "lastName", "email"],
      ["EMP101", "Aarav", "Sharma", "aarav@company.com"],
      ["EMP102", "Priya & Sons", "Nair", "priya@company.com"],
    ];

    const buf = buildXlsxBuffer(input, "Employees");
    const parsed = parseXlsxRows(buf);
    expect(parsed).toEqual(input);
  });

  it("parses shared strings, rich text runs, sparse cells, and date-formatted numbers", () => {
    const zip = createCustomZip([
      {
        name: "xl/workbook.xml",
        content: `<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Staff" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      },
      {
        name: "xl/_rels/workbook.xml.rels",
        content: `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
      },
      {
        name: "xl/sharedStrings.xml",
        content: `<sst><si><t>employeeCode</t></si><si><r><t>first</t></r><r><t>Name</t></r></si><si><t>dateOfJoining</t></si></sst>`,
      },
      {
        name: "xl/styles.xml",
        content: `<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
      },
      {
        name: "xl/worksheets/sheet1.xml",
        content: `<worksheet><sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="s"><v>2</v></c></row>
          <row r="2"><c r="A2" t="inlineStr"><is><t>EMP200</t></is></c><c r="D2" s="1"><v>46113</v></c></row>
        </sheetData></worksheet>`,
      },
    ]);

    const rows = parseXlsxRows(zip);
    expect(rows).toEqual([
      ["employeeCode", "firstName", "", "dateOfJoining"],
      ["EMP200", "", "", "2026-04-01"],
    ]);
  });

  it("rejects non-zip buffers with a clear error", () => {
    expect(() => parseXlsxRows(Buffer.from("not an excel file"))).toThrow(/Invalid Excel/i);
  });
});
