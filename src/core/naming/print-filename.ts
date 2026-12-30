/**
 * SPEC §8.3: OrderID_ProductType_Date_Output
 * Underscores separate only those four parts.
 */

export const BUSINESS_TIME_ZONE = "Europe/London";

export type PrintFilenameInput = {
  orderNumber: string;
  productCode: string;
  approvalDate: Date;
  jobNo: number;
  output: string;
  extension: "pdf" | "png";
  timeZone?: string;
};

/** Calendar date of `instant` in the business time zone, as YYYYMMDD. */
export function approvalDateStamp(
  instant: Date,
  timeZone: string = BUSINESS_TIME_ZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Could not format approval date");
  }
  return `${year}${month}${day}`;
}

export function csvRowSuffix(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 20);
}

export function printOutputLabel(args: {
  jobNo: number;
  rowNo?: number;
  firstMappedValue?: string;
}): string {
  const job = `J${args.jobNo}`;
  if (args.rowNo === undefined) {
    return `${job}-PRINT`;
  }
  const row = String(args.rowNo).padStart(4, "0");
  const suffix = args.firstMappedValue
    ? csvRowSuffix(args.firstMappedValue)
    : "";
  return suffix.length > 0
    ? `${job}-ROW-${row}-${suffix}`
    : `${job}-ROW-${row}`;
}

export function printFilename(input: PrintFilenameInput): string {
  const date = approvalDateStamp(input.approvalDate, input.timeZone);
  return `${input.orderNumber}_${input.productCode}_${date}_${input.output}.${input.extension}`;
}

export function productionObjectPath(
  orderNumber: string,
  filename: string,
): string {
  return `${orderNumber}/${filename}`;
}
