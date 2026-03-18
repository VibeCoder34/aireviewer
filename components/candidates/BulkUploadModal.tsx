"use client";

import {
  ChevronRight,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  UserPlus,
} from "lucide-react";
import Papa from "papaparse";
import * as React from "react";
import { useDropzone } from "react-dropzone";
import * as XLSX from "xlsx";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { JOB_STATUS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const TEMPLATE_HEADERS = ["name", "email", "phone", "source"];
const REQUIRED_COLUMNS = ["name", "email"];

type Job = { id: string; title: string; status: string };

type BulkUploadModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  liveJobs: Job[];
  onSuccess?: (importedCount: number, jobId: string) => void;
};

function normalizeHeader(h: string): string {
  return String(h ?? "").trim().toLowerCase().replace(/\s+/g, "_");
}

function downloadCsvTemplate() {
  const csv = [TEMPLATE_HEADERS.join(","), "John Doe,john@example.com,+1234567890,LinkedIn"].join(
    "\n",
  );
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "candidates-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function downloadExcelTemplate() {
  const wsData = [TEMPLATE_HEADERS, ["John Doe", "john@example.com", "+1234567890", "LinkedIn"]];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Candidates");
  XLSX.writeFile(wb, "aihr_candidate_template.xlsx");
}

function parseFile(file: File): Promise<Record<string, string>[]> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  return new Promise((resolve, reject) => {
    if (ext === "csv") {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        const result = Papa.parse<Record<string, string>>(text, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => normalizeHeader(h),
        });
        resolve(result.data ?? []);
      };
      reader.onerror = () => reject(new Error("Failed to read CSV"));
      reader.readAsText(file, "UTF-8");
      return;
    }
    if (ext === "xlsx" || ext === "xls") {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = reader.result as ArrayBuffer;
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
            defval: "",
            raw: false,
          });
          const normalized = rows.map((row) => {
            const out: Record<string, string> = {};
            for (const [k, v] of Object.entries(row)) {
              out[normalizeHeader(k)] = String(v ?? "").trim();
            }
            return out;
          });
          resolve(normalized);
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(new Error("Failed to read Excel file"));
      reader.readAsArrayBuffer(file);
      return;
    }
    reject(new Error("Unsupported format. Use CSV or Excel (.xlsx, .xls)."));
  });
}

function validateRows(rows: Record<string, string>[]): { valid: Record<string, string>[]; errors: string[] } {
  const valid: Record<string, string>[] = [];
  const errors: string[] = [];
  const seenEmails = new Set<string>();

  rows.forEach((row, idx) => {
    const line = idx + 2;
    const name = (row.name ?? row.full_name ?? "").trim();
    const email = (row.email ?? "").trim().toLowerCase();

    if (!name) {
      errors.push(`Row ${line}: missing name`);
      return;
    }
    if (!email) {
      errors.push(`Row ${line}: missing email`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Row ${line}: invalid email "${email}"`);
      return;
    }
    if (seenEmails.has(email)) {
      errors.push(`Row ${line}: duplicate email "${email}"`);
      return;
    }
    seenEmails.add(email);
    valid.push({
      name,
      email,
      phone: (row.phone ?? "").trim(),
      source: (row.source ?? "Bulk Upload").trim() || "Bulk Upload",
    });
  });

  return { valid, errors };
}

export function BulkUploadModal({
  open,
  onOpenChange,
  liveJobs,
  onSuccess,
}: BulkUploadModalProps) {
  const [step, setStep] = React.useState(1);
  const [selectedJobId, setSelectedJobId] = React.useState<string>("");
  const [file, setFile] = React.useState<File | null>(null);
  const [parsedRows, setParsedRows] = React.useState<Record<string, string>[]>([]);
  const [validationErrors, setValidationErrors] = React.useState<string[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);

  const liveJobsList = React.useMemo(
    () => liveJobs.filter((j) => j.status === JOB_STATUS.LIVE),
    [liveJobs],
  );

  const reset = React.useCallback(() => {
    setStep(1);
    setSelectedJobId("");
    setFile(null);
    setParsedRows([]);
    setValidationErrors([]);
    setUploading(false);
    setUploadProgress(0);
  }, []);

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      if (!next) reset();
      onOpenChange(next);
    },
    [onOpenChange, reset],
  );

  const onDrop = React.useCallback(
    (acceptedFiles: File[]) => {
      const f = acceptedFiles[0];
      if (!f) return;
      setFile(f);
      setValidationErrors([]);
      setParsedRows([]);
      parseFile(f)
        .then((rows) => {
          if (rows.length === 0) {
            setValidationErrors(["File has no data rows."]);
            return;
          }
          const first = rows[0];
          const headers = Object.keys(first).map(normalizeHeader);
          const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
          if (missing.length > 0) {
            setValidationErrors([
              `Missing required columns: ${missing.join(", ")}. Expected: ${REQUIRED_COLUMNS.join(", ")}.`,
            ]);
            return;
          }
          const { valid, errors } = validateRows(rows);
          setValidationErrors(errors);
          setParsedRows(valid);
        })
        .catch((err) => {
          setValidationErrors([err instanceof Error ? err.message : "Failed to parse file."]);
        });
    },
    [],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
    },
    maxFiles: 1,
    disabled: uploading,
  });

  const canProceedStep1 = selectedJobId.trim() !== "";
  const validCount = parsedRows.length;
  const hasValidationErrors = validationErrors.length > 0;
  const canUpload = selectedJobId && validCount > 0 && !hasValidationErrors;

  const handleUpload = async () => {
    if (!canUpload) return;
    setUploading(true);
    setUploadProgress(0);
    const progressInterval = window.setInterval(() => {
      setUploadProgress((p) => (p >= 90 ? 90 : p + Math.random() * 12 + 5));
    }, 200);
    try {
      const body = {
        jobId: selectedJobId,
        candidates: parsedRows.map((r) => ({
          full_name: r.name,
          email: r.email,
          phone: r.phone ?? "",
          source: r.source,
        })),
      };
      const res = await fetch("/api/candidates/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      clearInterval(progressInterval);
      setUploadProgress(100);
      const data = (await res.json().catch(() => ({}))) as {
        imported?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Bulk upload failed");
        return;
      }
      const count = data.imported ?? 0;
      toast.success(`Successfully imported ${count} candidate${count !== 1 ? "s" : ""}!`);
      onSuccess?.(count, selectedJobId);
      handleOpenChange(false);
    } catch (e) {
      clearInterval(progressInterval);
      setUploadProgress(0);
      toast.error("Upload failed");
      console.error(e);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Bulk candidate upload
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Step indicator */}
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <React.Fragment key={s}>
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium",
                    step >= s
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {s}
                </div>
                {s < 3 && (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Step 1: Select Job */}
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Choose the job these candidates will be added to.
              </p>
              <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {liveJobsList.length === 0 ? (
                    <SelectItem value="__none__" disabled>
                      No Live jobs found
                    </SelectItem>
                  ) : (
                    liveJobsList.map((job) => (
                      <SelectItem key={job.id} value={job.id}>
                        {job.title}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <div className="flex justify-end">
                <Button
                  onClick={() => setStep(2)}
                  disabled={!canProceedStep1 || liveJobsList.length === 0}
                >
                  Next
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Download Template */}
          {step === 2 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Download a template and fill in name, email, and optionally phone and source.
              </p>
              <div className="flex flex-col gap-2">
                <Button variant="outline" className="w-full" onClick={downloadCsvTemplate}>
                  <Download className="mr-2 h-4 w-4" />
                  Download CSV Template
                </Button>
                <Button variant="outline" className="w-full" onClick={downloadExcelTemplate}>
                  <Download className="mr-2 h-4 w-4" />
                  Download Excel Template
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Accepted formats: .csv, .xlsx, .xls
              </p>
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>
                  Next
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Upload File */}
          {step === 3 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Upload a .csv, .xlsx, or .xls file with columns: name, email, phone (optional),
                source (optional).
              </p>
              <div
                {...getRootProps()}
                className={cn(
                  "flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 text-center transition-colors",
                  isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/50",
                )}
              >
                <input {...getInputProps()} />
                <FileSpreadsheet className="mb-2 h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {isDragActive ? "Drop the file here" : "Drag & drop CSV or Excel here, or click to browse"}
                </p>
              </div>
              {file && (
                <p className="text-xs text-muted-foreground">
                  Selected: {file.name} ({file.size} bytes)
                </p>
              )}
              {validationErrors.length > 0 && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm text-destructive">
                  <ul className="list-inside list-disc space-y-0.5">
                    {validationErrors.slice(0, 5).map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                    {validationErrors.length > 5 && (
                      <li>… and {validationErrors.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}
              {validCount > 0 && !hasValidationErrors && (
                <p className="text-sm text-green-600 dark:text-green-400">
                  {validCount} valid row{validCount !== 1 ? "s" : ""} ready to import.
                </p>
              )}
              {uploading && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Importing candidates…
                  </p>
                  <Progress value={uploadProgress} className="h-2" />
                </div>
              )}
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(2)} disabled={uploading}>
                  Back
                </Button>
                <Button
                  onClick={handleUpload}
                  disabled={!canUpload || uploading}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing…
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Import {validCount > 0 ? validCount : ""} candidate
                      {validCount !== 1 ? "s" : ""}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

